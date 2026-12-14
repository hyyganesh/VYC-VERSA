import crypto from 'node:crypto';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import dns from 'node:dns/promises';
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// Simple in-memory TTL caches for public read-only APIs
const currencyCache = new Map<string, { data: unknown; expiresAt: number }>();
let countriesCache: { data: unknown; expiresAt: number } | null = null;

// Strict SSRF validation: ensure hostname/IP resolves strictly to public internet space
const HOSTNAME_REGEX = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;

function isPrivateOrReservedIP(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.') ||
      normalized.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

function normalizeHostname(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (!trimmed || trimmed === 'localhost' || trimmed.endsWith('.local') || trimmed.endsWith('.internal')) {
    return null;
  }
  if (!HOSTNAME_REGEX.test(trimmed)) return null;
  return trimmed;
}

async function assertPublicHostname(hostname: string): Promise<string[]> {
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('Domain could not be resolved.');
  }
  const ips = records.map((r) => r.address);
  for (const ip of ips) {
    if (isPrivateOrReservedIP(ip)) {
      throw new Error('Private, loopback, or internal network targets are not permitted.');
    }
  }
  return ips;
}

function parsePublicUrl(raw: string): URL | null {
  let candidate = raw.trim();
  if (!candidate) return null;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = normalizeHostname(parsed.hostname);
    if (!host) return null;
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null;
    return parsed;
  } catch {
    return null;
  }
}

// 1. Live Currency Rates (15-min cache)
app.get('/api/currency', async (req, res) => {
  try {
    const base = String(req.query.base || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'USD';
    const cached = currencyCache.get(base);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const upstream = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      res.status(502).json({ error: `Exchange rate provider returned HTTP ${upstream.status}` });
      return;
    }
    const json = (await upstream.json()) as {
      result?: string;
      base_code?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };
    if (json.result !== 'success' || !json.rates) {
      res.status(502).json({ error: 'Invalid response from exchange rate service.' });
      return;
    }

    const payload = {
      base: json.base_code || base,
      updatedAt: json.time_last_update_utc || new Date().toUTCString(),
      rates: json.rates,
      source: 'open.er-api.com',
    };
    currencyCache.set(base, { data: payload, expiresAt: Date.now() + 15 * 60 * 1000 });
    res.json(payload);
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Unable to reach exchange rate API.' });
  }
});

// 2. Public IP Checker
app.get('/api/net/ip', async (req, res) => {
  try {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.socket.remoteAddress || '';

    let geo: Record<string, unknown> = {};
    try {
      const target = clientIp && !isPrivateOrReservedIP(clientIp.replace(/^::ffff:/, ''))
        ? `https://ipwho.is/${encodeURIComponent(clientIp.replace(/^::ffff:/, ''))}`
        : 'https://ipwho.is/';
      const geoRes = await fetch(target, { signal: AbortSignal.timeout(6000) });
      if (geoRes.ok) {
        geo = (await geoRes.json()) as Record<string, unknown>;
      }
    } catch {
      // Fallback gracefully to request metadata
    }

    res.json({
      ip: typeof geo.ip === 'string' ? geo.ip : clientIp || 'Unavailable',
      type: typeof geo.type === 'string' ? geo.type : 'IPv4',
      city: typeof geo.city === 'string' ? geo.city : null,
      region: typeof geo.region === 'string' ? geo.region : null,
      country: typeof geo.country === 'string' ? geo.country : null,
      isp:
        geo.connection && typeof (geo.connection as Record<string, unknown>).isp === 'string'
          ? (geo.connection as Record<string, unknown>).isp
          : null,
      asn:
        geo.connection && typeof (geo.connection as Record<string, unknown>).asn === 'number'
          ? `AS${(geo.connection as Record<string, unknown>).asn}`
          : null,
      timezone:
        geo.timezone && typeof (geo.timezone as Record<string, unknown>).id === 'string'
          ? (geo.timezone as Record<string, unknown>).id
          : null,
      userAgent: req.headers['user-agent'] || '',
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'IP lookup failed.' });
  }
});

// 3. DNS Lookup
app.get('/api/net/dns', async (req, res) => {
  const domain = normalizeHostname(String(req.query.domain || ''));
  if (!domain) {
    res.status(400).json({ error: 'Enter a valid public domain name (e.g. example.com).' });
    return;
  }

  try {
    const [a, aaaa, mx, txt, ns, cname, soa] = await Promise.allSettled([
      dns.resolve4(domain),
      dns.resolve6(domain),
      dns.resolveMx(domain),
      dns.resolveTxt(domain),
      dns.resolveNs(domain),
      dns.resolveCname(domain),
      dns.resolveSoa(domain),
    ]);

    res.json({
      domain,
      checkedAt: new Date().toISOString(),
      records: {
        A: a.status === 'fulfilled' ? a.value : [],
        AAAA: aaaa.status === 'fulfilled' ? aaaa.value : [],
        MX: mx.status === 'fulfilled' ? mx.value.sort((x, y) => x.priority - y.priority) : [],
        TXT: txt.status === 'fulfilled' ? txt.value.map((chunks) => chunks.join('')) : [],
        NS: ns.status === 'fulfilled' ? ns.value : [],
        CNAME: cname.status === 'fulfilled' ? cname.value : [],
        SOA: soa.status === 'fulfilled' ? soa.value : null,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DNS lookup failed.' });
  }
});

// 4. Domain / RDAP Lookup
app.get('/api/net/domain', async (req, res) => {
  const domain = normalizeHostname(String(req.query.domain || ''));
  if (!domain) {
    res.status(400).json({ error: 'Enter a valid public domain name (e.g. cloudflare.com).' });
    return;
  }

  try {
    const tld = domain.split('.').pop()?.toLowerCase() || '';
    const candidates = [
      ...(tld === 'com' ? [`https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(domain)}`] : []),
      ...(tld === 'net' ? [`https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(domain)}`] : []),
      ...(tld === 'org' ? [`https://rdap.publicinterestregistry.org/rdap/domain/${encodeURIComponent(domain)}`] : []),
      `https://rdap.org/domain/${encodeURIComponent(domain)}`,
    ];

    let rdapRes: Response | null = null;
    for (const url of candidates) {
      try {
        const attempt = await fetch(url, {
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'VycVersa/1.0 (+https://vycversa.app)',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (attempt.ok || attempt.status === 404) {
          rdapRes = attempt;
          break;
        }
        rdapRes = attempt;
      } catch {
        // try next endpoint
      }
    }

    if (!rdapRes || !rdapRes.ok) {
      const code = rdapRes?.status || 503;
      res.status(code === 404 ? 404 : 502).json({
        error:
          code === 404
            ? `No RDAP registration record found for ${domain}.`
            : `RDAP registry returned HTTP ${code}.`,
      });
      return;
    }

    const data = (await rdapRes.json()) as {
      ldhName?: string;
      handle?: string;
      status?: string[];
      events?: Array<{ eventAction?: string; eventDate?: string }>;
      nameservers?: Array<{ ldhName?: string }>;
      entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
    };

    const findEvent = (action: string) =>
      data.events?.find((e) => e.eventAction?.toLowerCase().includes(action))?.eventDate || null;

    let registrar: string | null = null;
    const registrarEntity = data.entities?.find((e) => e.roles?.includes('registrar'));
    if (registrarEntity && Array.isArray(registrarEntity.vcardArray) && Array.isArray(registrarEntity.vcardArray[1])) {
      const fnEntry = (registrarEntity.vcardArray[1] as unknown[][]).find((item) => item[0] === 'fn');
      if (fnEntry && typeof fnEntry[3] === 'string') {
        registrar = fnEntry[3];
      }
    }

    res.json({
      domain: data.ldhName || domain,
      handle: data.handle || null,
      registrar,
      status: data.status || [],
      registeredAt: findEvent('registration'),
      expiresAt: findEvent('expiration'),
      lastUpdatedAt: findEvent('last changed'),
      nameservers: (data.nameservers || []).map((n) => n.ldhName).filter(Boolean),
    });
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Domain RDAP query failed.' });
  }
});

// 5. HTTP Header Checker
app.get('/api/net/headers', async (req, res) => {
  const parsed = parsePublicUrl(String(req.query.url || ''));
  if (!parsed) {
    res.status(400).json({ error: 'Enter a valid public http:// or https:// URL.' });
    return;
  }

  try {
    await assertPublicHostname(parsed.hostname);
    const start = performance.now();
    let response = await fetch(parsed.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 405 || response.status === 501) {
      response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
    }
    const elapsedMs = Math.round(performance.now() - start);
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });

    res.json({
      url: parsed.toString(),
      status: response.status,
      statusText: response.statusText,
      elapsedMs,
      headers,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to fetch HTTP headers.' });
  }
});

// 6. SSL / TLS Certificate Checker
app.get('/api/net/ssl', async (req, res) => {
  const host = normalizeHostname(String(req.query.domain || ''));
  if (!host) {
    res.status(400).json({ error: 'Enter a valid public domain name (e.g. google.com).' });
    return;
  }

  try {
    const ips = await assertPublicHostname(host);
    const certInfo = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const socket = tls.connect(
        {
          host: ips[0],
          port: 443,
          servername: host,
          rejectUnauthorized: false,
          timeout: 7000,
        },
        () => {
          try {
            const cert = socket.getPeerCertificate(false);
            const protocol = socket.getProtocol();
            const cipher = socket.getCipher();
            const authorized = socket.authorized;
            const authError = socket.authorizationError || null;
            socket.end();

            if (!cert || !Object.keys(cert).length) {
              reject(new Error('No peer TLS certificate presented.'));
              return;
            }

            const validToDate = cert.valid_to ? new Date(cert.valid_to) : null;
            const daysRemaining = validToDate
              ? Math.floor((validToDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
              : null;

            resolve({
              host,
              authorized,
              authorizationError: authError ? String(authError) : null,
              protocol,
              cipher: cipher ? cipher.name : null,
              subject: cert.subject || {},
              issuer: cert.issuer || {},
              validFrom: cert.valid_from || null,
              validTo: cert.valid_to || null,
              daysRemaining,
              serialNumber: cert.serialNumber || null,
              fingerprint256: cert.fingerprint256 || null,
              subjectAltName: cert.subjectaltname || null,
            });
          } catch (e) {
            socket.destroy();
            reject(e);
          }
        }
      );

      socket.on('timeout', () => {
        socket.destroy();
        reject(new Error('TLS handshake timed out.'));
      });
      socket.on('error', (err) => {
        socket.destroy();
        reject(err);
      });
    });

    res.json(certInfo);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'SSL inspection failed.' });
  }
});

// 7. Ping / TCP Handshake Latency Test
app.get('/api/net/ping', async (req, res) => {
  const host = normalizeHostname(String(req.query.host || ''));
  if (!host) {
    res.status(400).json({ error: 'Enter a valid public domain name (e.g. cloudflare.com).' });
    return;
  }

  try {
    const ips = await assertPublicHostname(host);
    const targetIp = ips[0];
    const samples: number[] = [];

    for (let i = 0; i < 4; i++) {
      const ms = await new Promise<number>((resolve, reject) => {
        const start = performance.now();
        const socket = net.createConnection({ host: targetIp, port: 443, timeout: 4000 }, () => {
          const duration = Math.round((performance.now() - start) * 10) / 10;
          socket.end();
          resolve(duration);
        });
        socket.on('timeout', () => {
          socket.destroy();
          reject(new Error('Connection timed out.'));
        });
        socket.on('error', (e) => {
          socket.destroy();
          reject(e);
        });
      });
      samples.push(ms);
    }

    const min = Math.min(...samples);
    const max = Math.max(...samples);
    const avg = Math.round((samples.reduce((a, b) => a + b, 0) / samples.length) * 10) / 10;
    const jitter = Math.round((max - min) * 10) / 10;

    res.json({ host, resolvedIp: targetIp, port: 443, samples, min, avg, max, jitter });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Ping test failed.' });
  }
});

// 8. Real Internet Speed Test (Download payload + Upload sink)
app.get('/api/net/speed-download', (req, res) => {
  const requested = Number(req.query.bytes) || 2 * 1024 * 1024;
  const size = Math.min(Math.max(requested, 64 * 1024), 6 * 1024 * 1024);
  const chunk = Buffer.alloc(64 * 1024);
  for (let i = 0; i < chunk.length; i++) {
    chunk[i] = (i * 31 + 17) & 0xff;
  }

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', String(size));
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  let remaining = size;
  while (remaining > 0) {
    const toWrite = Math.min(remaining, chunk.length);
    res.write(toWrite === chunk.length ? chunk : chunk.subarray(0, toWrite));
    remaining -= toWrite;
  }
  res.end();
});

app.post('/api/net/speed-upload', express.raw({ type: '*/*', limit: '5mb' }), (req, res) => {
  const bytesReceived = Buffer.isBuffer(req.body) ? req.body.length : 0;
  res.setHeader('Cache-Control', 'no-store');
  res.json({ bytesReceived, timestamp: Date.now() });
});

// 9. Country Information Proxy (1-hour cache)
app.get('/api/countries', async (_req, res) => {
  try {
    if (countriesCache && countriesCache.expiresAt > Date.now()) {
      res.json(countriesCache.data);
      return;
    }

    const response = await fetch(
      'https://restcountries.com/v3.1/all?fields=name,cca2,cca3,capital,region,subregion,population,area,currencies,languages,timezones,idd',
      { signal: AbortSignal.timeout(8000) }
    );
    if (!response.ok) {
      res.status(502).json({ error: `Country service returned HTTP ${response.status}` });
      return;
    }
    const data = await response.json();
    countriesCache = { data, expiresAt: Date.now() + 60 * 60 * 1000 };
    res.json(data);
  } catch (err) {
    res.status(503).json({ error: err instanceof Error ? err.message : 'Country directory unavailable.' });
  }
});

// 10. Real-Time Feedback Email Delivery (never exposes API keys client-side)
const recentFeedbackSubmissions = new Map<string, number>();
const FEEDBACK_DEDUP_MS = 5 * 60 * 1000;
const ALLOWED_FEEDBACK_CATEGORIES = new Set([
  'General Feedback',
  'Bug Report',
  'Feature Request',
  'UI/UX Suggestions',
  'Other',
]);

app.post('/api/feedback', async (req, res) => {
  const {
    submissionId,
    userName,
    category,
    rating,
    message,
    suggestions,
    appVersion,
    submittedAt,
    deviceInfo,
  } = req.body ?? {};

  if (typeof category !== 'string' || !ALLOWED_FEEDBACK_CATEGORIES.has(category)) {
    res.status(400).json({ ok: false, error: 'Invalid feedback category.' });
    return;
  }
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ ok: false, error: 'Rating must be an integer between 1 and 5.' });
    return;
  }
  const cleanMsg = typeof message === 'string' ? message.trim() : '';
  if (!cleanMsg || cleanMsg.length < 3 || cleanMsg.length > 2000) {
    res.status(400).json({ ok: false, error: 'Feedback message must be 3 to 2000 characters.' });
    return;
  }
  const cleanUserName = typeof userName === 'string' ? userName.trim().slice(0, 80) : '';
  const cleanSuggestions = typeof suggestions === 'string' ? suggestions.trim().slice(0, 1000) : '';

  const now = Date.now();
  for (const [k, ts] of recentFeedbackSubmissions.entries()) {
    if (now - ts > FEEDBACK_DEDUP_MS) recentFeedbackSubmissions.delete(k);
  }
  const dedupKey =
    typeof submissionId === 'string' && submissionId.trim()
      ? `id:${submissionId.trim()}`
      : `msg:${category}:${rating}:${cleanMsg}`;
  if (recentFeedbackSubmissions.has(dedupKey)) {
    res.status(409).json({ ok: false, error: 'Duplicate feedback submission prevented.' });
    return;
  }
  recentFeedbackSubmissions.set(dedupKey, now);

  const recipient = process.env.FEEDBACK_TO_EMAIL || 'vycversa07@gmail.com';
  const resendApiKey = process.env.RESEND_API_KEY;
  const webhookUrl = process.env.FEEDBACK_WEBHOOK_URL;
  const fromEmail = process.env.FEEDBACK_FROM_EMAIL || 'Vyc Versa <onboarding@resend.dev>';

  const safeVersion = typeof appVersion === 'string' ? appVersion : '3.0.0';
  const safeSubmittedAt = typeof submittedAt === 'string' ? submittedAt : new Date().toISOString();
  const deviceLabel = deviceInfo
    ? `${deviceInfo.manufacturer || ''} ${deviceInfo.model || 'Unknown'}`.trim()
    : 'Unknown device';
  const osLabel = deviceInfo
    ? `${deviceInfo.osVersion || 'Unknown'}${deviceInfo.sdkInt ? ` (API ${deviceInfo.sdkInt})` : ''}`
    : 'Unknown OS';

  const textEmail = [
    `App: Vyc Versa`,
    `User Name: ${cleanUserName || 'Anonymous'}`,
    `Category: ${category}`,
    `Rating: ${rating} / 5`,
    `Feedback: ${cleanMsg}`,
    `Suggestions: ${cleanSuggestions || 'None'}`,
    `Submitted At: ${safeSubmittedAt}`,
    `App Version: ${safeVersion}`,
    `Device: ${deviceLabel}`,
    `Operating System: ${osLabel}`,
  ].join('\n');

  if (resendApiKey) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject: `Vyc Versa – ${category} (${rating}/5)`,
          text: textEmail,
        }),
      });
      const resendJson = (await resendRes.json().catch(() => null)) as {
        id?: string;
        message?: string;
      } | null;
      if (!resendRes.ok || !resendJson?.id) {
        recentFeedbackSubmissions.delete(dedupKey);
        res.status(502).json({
          ok: false,
          error: `Email provider error (${resendRes.status}): ${
            resendJson?.message || 'Unable to confirm delivery.'
          }`,
        });
        return;
      }
      res.json({ ok: true, id: resendJson.id, deliveredTo: recipient });
      return;
    } catch {
      recentFeedbackSubmissions.delete(dedupKey);
      res.status(502).json({ ok: false, error: 'Failed to reach email delivery provider.' });
      return;
    }
  }

  if (webhookUrl) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: `Vyc Versa – ${category} (${rating}/5)`,
          to: recipient,
          app: 'Vyc Versa',
          userName: cleanUserName || 'Anonymous',
          category,
          rating,
          feedback: cleanMsg,
          suggestions: cleanSuggestions || '',
          date: safeSubmittedAt,
          appVersion: safeVersion,
          device: deviceLabel,
          operatingSystem: osLabel,
          text: textEmail,
        }),
      });
      if (!hookRes.ok) {
        recentFeedbackSubmissions.delete(dedupKey);
        res.status(502).json({ ok: false, error: `Webhook delivery failed (${hookRes.status}).` });
        return;
      }
      res.json({ ok: true, deliveredTo: recipient });
      return;
    } catch {
      recentFeedbackSubmissions.delete(dedupKey);
      res.status(502).json({ ok: false, error: 'Failed to deliver to feedback webhook.' });
      return;
    }
  }

  recentFeedbackSubmissions.delete(dedupKey);
  res.status(503).json({
    ok: false,
    error: `Email delivery service is not configured yet. Configure RESEND_API_KEY on the backend to deliver to ${recipient}.`,
  });
});

app.get('/api/v1/ai/models', (_req, res) => {
  const cloudConfigured = Boolean(process.env.GEMINI_API_KEY);
  res.json({
    offlineModels: [{ id: 'vyc-local-rules', name: 'Vyc Offline NLU & Math', available: true }],
    cloudConfigured,
    cloudModels: cloudConfigured
      ? [{ id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Server Proxy)', available: true }]
      : [],
  });
});

app.post('/api/v1/ai/chat', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'Cloud AI provider is not configured on the server. Offline mode remains available.',
    });
    return;
  }

  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt || prompt.length > 4000) {
    res.status(400).json({ error: 'Prompt must be 1 to 4000 characters.' });
    return;
  }

  const memoryList = Array.isArray(req.body?.memory)
    ? req.body.memory.filter((x: unknown): x is string => typeof x === 'string').slice(0, 15)
    : [];
  const historyList: Array<{ role: string; content: string }> = Array.isArray(req.body?.history)
    ? req.body.history
        .filter((h: unknown): h is { role: string; content: string } => Boolean(h && typeof (h as { content?: unknown }).content === 'string'))
        .slice(-10)
    : [];

  try {
    const ai = new GoogleGenAI({ apiKey });
    const systemPrompt = [
      'You are Vyc AI inside Vyc Versa 3.0, a helpful concise productivity and utility assistant.',
      memoryList.length ? `User preferences/memory:\n- ${memoryList.join('\n- ')}` : '',
      historyList.length
        ? `Recent conversation:\n${historyList.map((h) => `${h.role}: ${String(h.content).slice(0, 400)}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `${systemPrompt}\n\nUser: ${prompt}`,
    });
    const text = response.text?.trim() || 'No response generated.';
    res.json({ reply: text, model: 'gemini-2.5-flash' });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Cloud AI request failed.',
    });
  }
});

// Optional account & sync stores (for Node/hosted API mode; local-first mobile never requires an account)
const authUsers = new Map<
  string,
  { id: string; email: string; username: string; passwordHash: string; createdAt: number }
>();
const authTokens = new Map<string, { userId: string; email: string }>();
const cloudSyncData = new Map<string, Map<string, Record<string, unknown>>>();

function hashPasswordScrypt(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

app.post('/api/v1/auth/register', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : email.split('@')[0];
  if (!email.includes('@') || password.length < 6) {
    res.status(400).json({ ok: false, error: 'Valid email and password (6+ chars) required.' });
    return;
  }
  if (authUsers.has(email)) {
    res.status(409).json({ ok: false, error: 'Account already exists. Please sign in.' });
    return;
  }
  const userId = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();
  authUsers.set(email, {
    id: userId,
    email,
    username: username || 'User',
    passwordHash: hashPasswordScrypt(password),
    createdAt: now,
  });
  const token = crypto.randomBytes(32).toString('hex');
  authTokens.set(token, { userId, email });
  res.json({
    ok: true,
    token,
    user: { userId, email, username: username || 'User', signedInAt: now },
  });
});

app.post('/api/v1/auth/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = authUsers.get(email);
  if (!user || !verifyPasswordScrypt(password, user.passwordHash)) {
    res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  authTokens.set(token, { userId: user.id, email: user.email });
  res.json({
    ok: true,
    token,
    user: { userId: user.id, email: user.email, username: user.username, signedInAt: Date.now() },
  });
});

app.post('/api/v1/auth/recover', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email.includes('@')) {
    res.status(400).json({ ok: false, error: 'Valid email address is required.' });
    return;
  }
  const exists = authUsers.has(email);
  res.json({
    ok: true,
    message: exists
      ? 'If automated SMTP recovery is configured on your server, a reset link will be sent. Otherwise contact vycversa07@gmail.com for manual account assistance.'
      : 'If an account matches this email, recovery instructions apply. Local offline data on your device remains unaffected.',
  });
});

app.post('/api/v1/auth/delete', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const session = authTokens.get(token);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Authentication required to delete cloud account.' });
    return;
  }
  authUsers.delete(session.email);
  cloudSyncData.delete(session.userId);
  for (const [tok, sess] of authTokens.entries()) {
    if (sess.userId === session.userId) authTokens.delete(tok);
  }
  res.json({ ok: true });
});

app.post('/api/v1/sync', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const session = authTokens.get(token);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Authentication required for cloud sync.' });
    return;
  }
  const bucket = cloudSyncData.get(session.userId) ?? new Map<string, Record<string, unknown>>();
  cloudSyncData.set(session.userId, bucket);

  const ops = Array.isArray(req.body?.operations) ? req.body.operations : [];
  for (const op of ops) {
    if (!op || typeof op.recordId !== 'string' || !op.payload) continue;
    const existing = bucket.get(op.recordId);
    const existingTs = Number(existing?.updated_at ?? 0);
    const incomingTs = Number(op.updatedAt ?? Date.now());
    if (!existing || incomingTs >= existingTs) {
      bucket.set(op.recordId, { ...op.payload, id: op.recordId, updated_at: incomingTs });
    }
  }
  res.json({ ok: true, pulledTasks: Array.from(bucket.values()) });
});

app.get(['/privacy-policy', '/privacy-policy.html'], (_req, res) => {
  const distFile = path.resolve(__dirname, 'dist', 'privacy-policy.html');
  const publicFile = path.resolve(__dirname, 'public', 'privacy-policy.html');
  res.sendFile(publicFile, (err) => {
    if (err) {
      res.sendFile(distFile);
    }
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`
export class ErrorOverlay {}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    if (style.parentNode) style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
`);
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vyc Versa server listening on http://localhost:${PORT}`);
  });
}

startServer();
