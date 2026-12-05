import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { MonoButtonPrimary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { ToolRuntimeProps } from '../types/tool';

function normalizeHost(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, '').split('/')[0].split(':')[0];
}

async function tryLocalApiJson(path: string, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(path, { signal });
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    const json = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(typeof json.error === 'string' ? json.error : `HTTP ${res.status}`);
    }
    return json;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    // If local server returned a structured error, rethrow it; otherwise fall back to direct API
    if (err instanceof Error && !err.message.includes('Failed to fetch') && !err.message.includes('Unexpected token')) {
      // Only rethrow explicit HTTP errors from our backend, otherwise allow fallback
      if (/^HTTP \d+/.test(err.message) || /not permitted|Invalid|valid public/i.test(err.message)) {
        throw err;
      }
    }
    return null;
  }
}

export const NetworkToolsView: React.FC<ToolRuntimeProps> = ({ tool, isOnline, onLogHistory }) => {
  const [query, setQuery] = useState(
    tool.id === 'http-header-checker' ? 'https://example.com' : 'cloudflare.com'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [speedResult, setSpeedResult] = useState<{ latencyMs: number; downloadMbps: number; uploadMbps: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const runLookup = useCallback(async () => {
    if (!isOnline && tool.id !== 'network-information') {
      setError('You are currently offline. Connect to the internet to run live network checks.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setLoading(true);
    setError('');
    setData(null);

    try {
      const host = normalizeHost(query);

      if (tool.id === 'public-ip-checker') {
        let json = await tryLocalApiJson('/api/net/ip', signal);
        if (!json) {
          const direct = await fetch('https://ipwho.is/', { signal });
          if (!direct.ok) throw new Error(`IP lookup failed (HTTP ${direct.status})`);
          const geo = (await direct.json()) as Record<string, unknown>;
          const conn = geo.connection as Record<string, unknown> | undefined;
          const tz = geo.timezone as Record<string, unknown> | undefined;
          json = {
            ip: typeof geo.ip === 'string' ? geo.ip : 'Unavailable',
            type: typeof geo.type === 'string' ? geo.type : 'IPv4',
            city: typeof geo.city === 'string' ? geo.city : null,
            region: typeof geo.region === 'string' ? geo.region : null,
            country: typeof geo.country === 'string' ? geo.country : null,
            isp: conn && typeof conn.isp === 'string' ? conn.isp : null,
            asn: conn && typeof conn.asn === 'number' ? `AS${conn.asn}` : null,
            timezone: tz && typeof tz.id === 'string' ? tz.id : null,
            checkedAt: new Date().toISOString(),
          };
        }
        setData(json);
        onLogHistory(`Checked Public IP: ${json.ip}`);
      } else if (tool.id === 'dns-lookup') {
        if (!host) throw new Error('Enter a valid domain name (e.g. cloudflare.com).');
        let json = await tryLocalApiJson(`/api/net/dns?domain=${encodeURIComponent(host)}`, signal);
        if (!json) {
          const types = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME', 'SOA'] as const;
          const results = await Promise.all(
            types.map(async (type) => {
              const r = await fetch(
                `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
                { headers: { Accept: 'application/dns-json' }, signal }
              );
              if (!r.ok) return [];
              const d = (await r.json()) as { Answer?: Array<{ data: string }> };
              return (d.Answer || []).map((ans) => ans.data);
            })
          );
          json = {
            domain: host,
            checkedAt: new Date().toISOString(),
            resolver: 'Cloudflare DoH',
            records: {
              A: results[0],
              AAAA: results[1],
              MX: results[2],
              TXT: results[3],
              NS: results[4],
              CNAME: results[5],
              SOA: results[6][0] || null,
            },
          };
        }
        setData(json);
        onLogHistory(`DNS Lookup: ${json.domain}`);
      } else if (tool.id === 'domain-lookup') {
        if (!host) throw new Error('Enter a valid domain name (e.g. cloudflare.com).');
        let json = await tryLocalApiJson(`/api/net/domain?domain=${encodeURIComponent(host)}`, signal);
        if (!json) {
          const tld = host.split('.').pop()?.toLowerCase() || '';
          const url =
            tld === 'com'
              ? `https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(host)}`
              : tld === 'net'
                ? `https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(host)}`
                : `https://rdap.org/domain/${encodeURIComponent(host)}`;
          const direct = await fetch(url, { headers: { Accept: 'application/rdap+json, application/json' }, signal });
          if (!direct.ok) throw new Error(`RDAP lookup returned HTTP ${direct.status}`);
          const raw = (await direct.json()) as {
            ldhName?: string;
            handle?: string;
            status?: string[];
            events?: Array<{ eventAction?: string; eventDate?: string }>;
            nameservers?: Array<{ ldhName?: string }>;
          };
          const findEv = (action: string) =>
            raw.events?.find((e) => e.eventAction?.toLowerCase().includes(action))?.eventDate || null;
          json = {
            domain: raw.ldhName || host,
            handle: raw.handle || null,
            status: raw.status || [],
            registeredAt: findEv('registration'),
            expiresAt: findEv('expiration'),
            lastChangedAt: findEv('last changed'),
            nameservers: (raw.nameservers || []).map((n) => n.ldhName).filter(Boolean),
          };
        }
        setData(json);
        onLogHistory(`Domain RDAP: ${json.domain}`);
      } else if (tool.id === 'ping-test') {
        if (!host) throw new Error('Enter a valid hostname (e.g. cloudflare.com).');
        let json = await tryLocalApiJson(`/api/net/ping?host=${encodeURIComponent(host)}`, signal);
        if (!json) {
          const samples: number[] = [];
          for (let i = 0; i < 4; i++) {
            const start = performance.now();
            await fetch(`https://${host}/`, { mode: 'no-cors', cache: 'no-store', signal });
            samples.push(Math.round(performance.now() - start));
          }
          const min = Math.min(...samples);
          const max = Math.max(...samples);
          const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
          const jitter = Math.round(
            samples.reduce((acc, s) => acc + Math.abs(s - avg), 0) / samples.length
          );
          json = {
            host,
            probe: 'HTTPS RTT (4 samples)',
            min,
            avg,
            max,
            jitter,
            samples,
          };
        }
        setData(json);
        onLogHistory(`Ping ${json.host}: avg ${json.avg} ms`);
      } else if (tool.id === 'http-header-checker') {
        const target = /^https?:\/\//i.test(query.trim()) ? query.trim() : `https://${query.trim()}`;
        let json = await tryLocalApiJson(`/api/net/headers?url=${encodeURIComponent(target)}`, signal);
        if (!json) {
          try {
            const direct = await fetch(target, { method: 'HEAD', signal });
            const headers: Record<string, string> = {};
            direct.headers.forEach((val, key) => {
              headers[key] = val;
            });
            json = {
              url: target,
              status: direct.status,
              statusText: direct.statusText,
              headers,
              note: Object.keys(headers).length === 0 ? 'Remote server limited exposed headers via CORS.' : undefined,
            };
          } catch {
            throw new Error(`Unable to inspect headers directly from ${target} due to remote CORS policy.`);
          }
        }
        setData(json);
        onLogHistory(`HTTP ${json.status} · ${target}`);
      } else if (tool.id === 'ssl-certificate-checker') {
        if (!host) throw new Error('Enter a valid domain name (e.g. cloudflare.com).');
        let json = await tryLocalApiJson(`/api/net/ssl?domain=${encodeURIComponent(host)}`, signal);
        if (!json) {
          const ctRes = await fetch(`https://crt.sh/?q=${encodeURIComponent(host)}&output=json`, { signal });
          if (!ctRes.ok) throw new Error(`Certificate lookup failed (HTTP ${ctRes.status})`);
          const entries = (await ctRes.json()) as Array<{
            issuer_name?: string;
            common_name?: string;
            not_before?: string;
            not_after?: string;
          }>;
          const latest = entries[0];
          if (!latest) throw new Error(`No public SSL certificate logs found for ${host}.`);
          const expiresMs = latest.not_after ? Date.parse(latest.not_after) : NaN;
          const daysRemaining = Number.isFinite(expiresMs)
            ? Math.max(0, Math.round((expiresMs - Date.now()) / 86_400_000))
            : null;
          json = {
            host,
            commonName: latest.common_name || host,
            issuer: latest.issuer_name || 'Unknown CA',
            validFrom: latest.not_before || null,
            validTo: latest.not_after || null,
            daysRemaining,
            source: 'crt.sh Certificate Transparency',
          };
        }
        setData(json);
        onLogHistory(`SSL ${json.host}: ${json.daysRemaining ?? '?'}d remaining`);
      } else if (tool.id === 'internet-speed-test') {
        let useDirect = false;
        const pingStart = performance.now();
        const probeRes = await fetch('/api/net/speed-download?bytes=65536', { cache: 'no-store', signal }).catch(() => null);
        if (!probeRes || !probeRes.ok || (probeRes.headers.get('content-type') || '').includes('text/html')) {
          useDirect = true;
        }
        let latencyMs = Math.round(performance.now() - pingStart);
        if (useDirect) {
          const p2 = performance.now();
          await fetch('https://speed.cloudflare.com/__down?bytes=32768', { cache: 'no-store', signal });
          latencyMs = Math.round(performance.now() - p2);
        }

        const dlBytes = 2 * 1024 * 1024;
        const dlStart = performance.now();
        const dlUrl = useDirect
          ? `https://speed.cloudflare.com/__down?bytes=${dlBytes}`
          : `/api/net/speed-download?bytes=${dlBytes}`;
        const dlRes = await fetch(dlUrl, { cache: 'no-store', signal });
        if (!dlRes.ok) throw new Error(`Download probe failed (HTTP ${dlRes.status})`);
        const dlBuf = await dlRes.arrayBuffer();
        const dlSec = Math.max(0.001, (performance.now() - dlStart) / 1000);
        const downloadMbps = Math.round(((dlBuf.byteLength * 8) / dlSec / 1_000_000) * 100) / 100;

        const ulPayload = new Uint8Array(512 * 1024);
        const ulStart = performance.now();
        const ulUrl = useDirect ? 'https://speed.cloudflare.com/__up' : '/api/net/speed-upload';
        const ulRes = await fetch(ulUrl, { method: 'POST', body: ulPayload, signal });
        if (!ulRes.ok) throw new Error(`Upload probe failed (HTTP ${ulRes.status})`);
        const ulSec = Math.max(0.001, (performance.now() - ulStart) / 1000);
        const uploadMbps = Math.round(((ulPayload.byteLength * 8) / ulSec / 1_000_000) * 100) / 100;

        const result = { latencyMs, downloadMbps, uploadMbps };
        setSpeedResult(result);
        onLogHistory(`Speed Test: ${downloadMbps} Mbps ↓ / ${uploadMbps} Mbps ↑ (${latencyMs} ms)`);
        notify({
          type: 'success',
          title: 'Speed Test Finished',
          message: `${downloadMbps} Mbps down · ${uploadMbps} Mbps up · ${latencyMs} ms RTT`,
        });
      }

      if (tool.id !== 'internet-speed-test' && tool.id !== 'public-ip-checker') {
        notify({
          type: 'success',
          title: `${tool.name} Complete`,
          message: `Lookup finished for ${query.trim()}.`,
        });
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      const msg = e instanceof Error ? e.message : 'Network request failed.';
      setError(msg);
      notify({
        type: 'error',
        title: `${tool.name} Failed`,
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  }, [isOnline, onLogHistory, query, tool.id, tool.name]);

  useEffect(() => {
    setData(null);
    setError('');
    setSpeedResult(null);
    setQuery(tool.id === 'http-header-checker' ? 'https://example.com' : 'cloudflare.com');
    if (tool.id === 'public-ip-checker') {
      void runLookup();
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [tool.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tool.id === 'network-information') {
    const conn = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } }).connection;
    const rows: Array<[string, string]> = [
      ['Connectivity Status', isOnline ? 'Online' : 'Offline'],
      ['Effective Network Type', conn?.effectiveType || 'Not exposed by browser'],
      ['Estimated Downlink', conn?.downlink ? `${conn.downlink} Mbps` : 'Not exposed'],
      ['Estimated RTT', conn?.rtt ? `${conn.rtt} ms` : 'Not exposed'],
      ['Data Saver Enabled', conn?.saveData !== undefined ? (conn.saveData ? 'Yes' : 'No') : 'Not exposed'],
      ['Browser Language', navigator.language],
      ['CPU Logical Cores', String(navigator.hardwareConcurrency || 'Unknown')],
      ['Viewport', `${window.innerWidth} × ${window.innerHeight}px (DPR ${window.devicePixelRatio})`],
    ];
    return (
      <div className={MonoSurface}>
        <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2.5 flex justify-between gap-4">
              <span className="text-neutral-500">{k}</span>
              <span className="font-mono text-right">{v}</span>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <ResultActionBar copyText={rows.map(([k, v]) => `${k}: ${v}`).join('\n')} shareTitle="Network Information" />
        </div>
      </div>
    );
  }

  const needsDomainInput = ['dns-lookup', 'domain-lookup', 'ping-test', 'http-header-checker', 'ssl-certificate-checker'].includes(tool.id);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-col sm:flex-row gap-3">
        {needsDomainInput && (
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runLookup();
            }}
            placeholder={tool.id === 'http-header-checker' ? 'https://example.com' : 'example.com'}
            className={`${MonoInputClass} font-mono`}
          />
        )}
        <button type="button" onClick={() => void runLookup()} disabled={loading || !isOnline} className={MonoButtonPrimary}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Testing...' : tool.id === 'internet-speed-test' ? 'Run Speed Test' : tool.id === 'public-ip-checker' ? 'Refresh IP' : 'Run Lookup'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-black/15 dark:border-white/15 bg-neutral-100 dark:bg-neutral-900 text-xs font-mono">
          {error}
        </div>
      )}

      {tool.id === 'internet-speed-test' && speedResult && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">Download</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.downloadMbps} <span className="text-sm font-normal">Mbps</span></div>
          </div>
          <div className="p-5 rounded-xl border border-black/12 dark:border-white/14">
            <div className="text-xs text-neutral-500">Upload</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.uploadMbps} <span className="text-sm font-normal">Mbps</span></div>
          </div>
          <div className="p-5 rounded-xl border border-black/12 dark:border-white/14">
            <div className="text-xs text-neutral-500">Latency (RTT)</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.latencyMs} <span className="text-sm font-normal">ms</span></div>
          </div>
        </div>
      )}

      {data && (
        <div className="space-y-3">
          {tool.id === 'ping-test' && Array.isArray(data.samples) ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Average', `${data.avg} ms`],
                ['Minimum', `${data.min} ms`],
                ['Maximum', `${data.max} ms`],
                ['Jitter', `${data.jitter} ms`],
              ].map(([k, v]) => (
                <div key={k} className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
                  <div className="text-xs text-neutral-500">{k}</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">{v}</div>
                </div>
              ))}
            </div>
          ) : null}

          <pre className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto max-h-96 whitespace-pre-wrap">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}

      <ResultActionBar
        copyText={speedResult ? `Download: ${speedResult.downloadMbps} Mbps | Upload: ${speedResult.uploadMbps} Mbps | Latency: ${speedResult.latencyMs} ms` : data ? JSON.stringify(data, null, 2) : ''}
        shareTitle={tool.name}
        onReset={() => {
          setData(null);
          setSpeedResult(null);
          setError('');
        }}
      />
    </div>
  );
};
