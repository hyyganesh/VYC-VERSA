import React, { useEffect, useMemo, useState } from 'react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { ToolRuntimeProps } from '../types/tool';
import { parseNumericInput } from '../utils/numericInput';

// RFC 1321 MD5 implementation for offline digest calculation
export function md5Hex(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const origBitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 8, origBitLen >>> 0, true);
  dv.setUint32(paddedLen - 4, Math.floor(origBitLen / 0x100000000) >>> 0, true);

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    const M = Array.from({ length: 16 }, (_, j) => dv.getUint32(offset + j * 4, true));
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0, g = 0;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      const temp = (A + F + K[i] + M[g]) >>> 0;
      const rot = ((temp << s[i]) | (temp >>> (32 - s[i]))) >>> 0;
      A = D; D = C; C = B; B = (B + rot) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  return [a0, b0, c0, d0]
    .map((word) =>
      [word & 0xff, (word >>> 8) & 0xff, (word >>> 16) & 0xff, (word >>> 24) & 0xff]
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    )
    .join('');
}

export async function computeHashes(data: BufferSource) {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const toHex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    crypto.subtle.digest('SHA-1', bytes),
    crypto.subtle.digest('SHA-256', bytes),
    crypto.subtle.digest('SHA-384', bytes),
    crypto.subtle.digest('SHA-512', bytes),
  ]);
  return {
    MD5: md5Hex(bytes),
    'SHA-1': toHex(sha1),
    'SHA-256': toHex(sha256),
    'SHA-384': toHex(sha384),
    'SHA-512': toHex(sha512),
  };
}

function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJsonKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((k) => [k, sortJsonKeys((value as Record<string, unknown>)[k])])
    );
  }
  return value;
}

function formatXml(xml: string): string {
  const cleaned = xml.replace(/>\s*</g, '><').trim();
  const tokens = cleaned.replace(/(>)(<)(\/*)/g, '$1\n$2$3').split('\n');
  let indent = 0;
  return tokens
    .map((line) => {
      if (/^<\/\w/.test(line)) indent = Math.max(0, indent - 1);
      const pad = '  '.repeat(indent);
      if (/^<\w[^>]*[^/]>.*$/.test(line) && !/<\/\w+>$/.test(line)) indent += 1;
      return pad + line;
    })
    .join('\n');
}

function formatCss(css: string): string {
  return css
    .replace(/\s+/g, ' ')
    .replace(/\s*\{\s*/g, ' {\n  ')
    .replace(/;\s*/g, ';\n  ')
    .replace(/\s*\}\s*/g, '\n}\n\n')
    .replace(/\n  \n\}/g, '\n}')
    .trim();
}

function formatJs(code: string): string {
  let indent = 0;
  const raw = code
    .replace(/\s*{\s*/g, ' {\n')
    .replace(/\s*}\s*/g, '\n}\n')
    .replace(/;\s*/g, ';\n');
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (line.startsWith('}')) indent = Math.max(0, indent - 1);
      const out = '  '.repeat(indent) + line;
      if (line.endsWith('{')) indent += 1;
      return out;
    })
    .join('\n');
}

function formatSql(sql: string): string {
  const keywords = ['SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'JOIN', 'ON', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'AND', 'OR'];
  let out = sql.replace(/\s+/g, ' ').trim();
  for (const kw of keywords) {
    const re = new RegExp(`\\b${kw}\\b`, 'gi');
    const nl = kw === 'AND' || kw === 'OR' ? `\n  ${kw}` : `\n${kw}`;
    out = out.replace(re, nl);
  }
  return out.trim();
}

function generateUuidV4(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateUuidV7(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  const ms = BigInt(Date.now());
  b[0] = Number((ms >> 40n) & 0xffn);
  b[1] = Number((ms >> 32n) & 0xffn);
  b[2] = Number((ms >> 24n) & 0xffn);
  b[3] = Number((ms >> 16n) & 0xffn);
  b[4] = Number((ms >> 8n) & 0xffn);
  b[5] = Number(ms & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const CodeFormatterTool: React.FC<ToolRuntimeProps & { lang: 'json' | 'json-validate' | 'html' | 'css' | 'js' | 'xml' | 'sql' }> = ({
  lang,
  onLogHistory,
}) => {
  const samples: Record<string, string> = {
    json: '{"app":"Vyc Versa","tools":130,"theme":"monochrome","offline":true}',
    'json-validate': '{"status":"ok","items":[1,2,3],"meta":{"version":1}}',
    html: '<section class="card"><h2>Vyc Versa</h2><p>Monochrome Toolbox</p></section>',
    css: '.dock{display:flex;gap:12px;background:#000;color:#fff;border-radius:999px;}',
    js: 'function sum(a,b){if(!a){return b;}return a+b;}',
    xml: '<toolbox name="VycVersa"><category id="dev"><tool>XML Formatter</tool></category></toolbox>',
    sql: 'select id, name, category from tools where offline = true and category = "developer" order by name asc limit 12;',
  };

  const [input, setInput] = useState(samples[lang]);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [metaMsg, setMetaMsg] = useState('');

  const runFormat = (minify = false, sortKeys = false) => {
    setError('');
    setMetaMsg('');
    try {
      if (lang === 'json' || lang === 'json-validate') {
        const parsed = JSON.parse(input);
        const finalVal = sortKeys ? sortJsonKeys(parsed) : parsed;
        const formatted = minify ? JSON.stringify(finalVal) : JSON.stringify(finalVal, null, 2);
        setOutput(formatted);
        const keys = JSON.stringify(finalVal).length;
        setMetaMsg(`Valid JSON · Root: ${Array.isArray(parsed) ? 'Array' : typeof parsed} · ${keys} chars`);
        onLogHistory(`${lang === 'json-validate' ? 'Validated' : 'Formatted'} JSON (${keys} chars)`);
      } else if (lang === 'html' || lang === 'xml') {
        if (lang === 'xml') {
          const doc = new DOMParser().parseFromString(input, 'application/xml');
          const parserErr = doc.querySelector('parsererror');
          if (parserErr) throw new Error(parserErr.textContent || 'Invalid XML syntax');
        }
        setOutput(minify ? input.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim() : formatXml(input));
        setMetaMsg(minify ? 'Minified markup' : 'Formatted cleanly');
      } else if (lang === 'css') {
        setOutput(minify ? input.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,])\s*/g, '$1').trim() : formatCss(input));
      } else if (lang === 'js') {
        setOutput(minify ? input.replace(/\s+/g, ' ').trim() : formatJs(input));
      } else if (lang === 'sql') {
        setOutput(minify ? input.replace(/\s+/g, ' ').trim() : formatSql(input));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Syntax error');
      setOutput('');
    }
  };

  useEffect(() => {
    runFormat(false, false);
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => runFormat(false, false)} className={MonoButtonPrimary}>
          {lang === 'json-validate' ? 'Validate JSON' : 'Format'}
        </button>
        {lang !== 'json-validate' && (
          <button type="button" onClick={() => runFormat(true, false)} className={MonoButtonSecondary}>
            Minify
          </button>
        )}
        {lang === 'json' && (
          <button type="button" onClick={() => runFormat(false, true)} className={MonoButtonSecondary}>
            Sort Keys
          </button>
        )}
      </div>

      {error && <div className="p-3 rounded-xl border border-black/20 dark:border-white/20 text-xs font-mono">{error}</div>}
      {metaMsg && !error && <div className="text-xs font-mono text-neutral-500">{metaMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea rows={10} value={input} onChange={(e) => setInput(e.target.value)} className={`${MonoInputClass} font-mono text-xs`} />
        <textarea rows={10} readOnly value={output} className={`${MonoInputClass} font-mono text-xs`} />
      </div>

      <ResultActionBar copyText={output} shareTitle={`${lang.toUpperCase()} Output`} onReset={() => { setInput(''); setOutput(''); setError(''); }} />
    </div>
  );
};

const UuidGeneratorTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [version, setVersion] = useState<'v4' | 'v7'>('v4');
  const [count, setCount] = useState('5');
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [list, setList] = useState<string[]>(() => Array.from({ length: 5 }, () => generateUuidV4()));

  const generate = () => {
    const parsedCount = parseNumericInput(count, 1, { min: 1, max: 25, integer: true });
    setCount(String(parsedCount));
    const next = Array.from({ length: parsedCount }, () => {
      let id = version === 'v7' ? generateUuidV7() : generateUuidV4();
      if (noHyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      return id;
    });
    setList(next);
    onLogHistory(`Generated ${next.length} UUID ${version}`);
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Version</label>
          <select value={version} onChange={(e) => setVersion(e.target.value as 'v4' | 'v7')} className={MonoInputClass}>
            <option value="v4">UUID v4 (Random)</option>
            <option value="v7">UUID v7 (Time-ordered)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Count (1–25)</label>
          <NumericInput
            allowDecimal={false}
            allowNegative={false}
            value={count}
            placeholder="1–25"
            onValueChange={setCount}
            className={`${MonoInputClass} font-mono`}
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs min-h-[44px]"><input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} /> Uppercase</label>
        <label className="inline-flex items-center gap-2 text-xs min-h-[44px]"><input type="checkbox" checked={noHyphens} onChange={(e) => setNoHyphens(e.target.checked)} /> No hyphens</label>
      </div>

      <button type="button" onClick={generate} className={MonoButtonPrimary}>Generate UUIDs</button>

      <pre className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs sm:text-sm overflow-x-auto space-y-1">
        {list.join('\n')}
      </pre>

      <ResultActionBar copyText={list.join('\n')} shareTitle="Generated UUIDs" />
    </div>
  );
};

const HashGeneratorTool: React.FC<ToolRuntimeProps> = () => {
  const [input, setInput] = useState('Vyc Versa');
  const [hashes, setHashes] = useState<Record<string, string>>({});

  useEffect(() => {
    computeHashes(new TextEncoder().encode(input)).then(setHashes);
  }, [input]);

  const copyAll = Object.entries(hashes).map(([k, v]) => `${k}: ${v}`).join('\n');

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <textarea rows={4} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter text to hash..." className={`${MonoInputClass} font-mono`} />
      <div className="divide-y divide-black/10 dark:divide-white/10">
        {Object.entries(hashes).map(([algo, val]) => (
          <div key={algo} className="py-3 space-y-1">
            <div className="text-xs text-neutral-500 font-mono">{algo}</div>
            <div className="font-mono text-xs sm:text-sm break-all">{val}</div>
          </div>
        ))}
      </div>
      <ResultActionBar copyText={copyAll} shareTitle="Cryptographic Hashes" onReset={() => setInput('')} />
    </div>
  );
};

const RegexTesterTool: React.FC<ToolRuntimeProps> = () => {
  const [pattern, setPattern] = useState('\\b[A-Z][a-z]+\\b');
  const [flags, setFlags] = useState('g');
  const [sample, setSample] = useState('Vyc Versa has 130 Tools built for Speed, Clarity, and Privacy.');

  const analysis = useMemo(() => {
    if (!pattern) return { error: '', matches: [] as RegExpExecArray[], segments: [{ text: sample, hit: false }] };
    try {
      const safeFlags = flags.includes('g') ? flags : `${flags}g`;
      const re = new RegExp(pattern, safeFlags);
      const matches: RegExpExecArray[] = [];
      const segments: Array<{ text: string; hit: boolean }> = [];
      let lastIdx = 0;
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(sample)) !== null && guard++ < 500) {
        matches.push(m);
        if (m.index > lastIdx) segments.push({ text: sample.slice(lastIdx, m.index), hit: false });
        segments.push({ text: m[0], hit: true });
        lastIdx = m.index + m[0].length;
        if (m[0].length === 0) re.lastIndex++;
      }
      if (lastIdx < sample.length) segments.push({ text: sample.slice(lastIdx), hit: false });
      return { error: '', matches, segments };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid regular expression', matches: [], segments: [{ text: sample, hit: false }] };
    }
  }, [pattern, flags, sample]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-3">
          <label className="block text-xs text-neutral-500 mb-1">Regular Expression Pattern</label>
          <input type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Flags</label>
          <input type="text" value={flags} onChange={(e) => setFlags(e.target.value.replace(/[^gimsuy]/g, ''))} className={`${MonoInputClass} font-mono`} />
        </div>
      </div>

      <textarea rows={4} value={sample} onChange={(e) => setSample(e.target.value)} className={`${MonoInputClass} font-mono text-sm`} />

      {analysis.error ? (
        <div className="text-xs font-mono text-neutral-500">{analysis.error}</div>
      ) : (
        <>
          <div className="text-xs font-mono text-neutral-500">{analysis.matches.length} match(es) found</div>
          <div className="p-4 rounded-xl border border-black/12 dark:border-white/14 font-mono text-sm leading-relaxed whitespace-pre-wrap">
            {analysis.segments.map((seg, idx) =>
              seg.hit ? (
                <mark key={idx} className="bg-black text-white dark:bg-white dark:text-black px-0.5 rounded">
                  {seg.text}
                </mark>
              ) : (
                <span key={idx}>{seg.text}</span>
              )
            )}
          </div>
        </>
      )}

      <ResultActionBar copyText={analysis.matches.map((m) => m[0]).join('\n')} shareTitle="Regex Matches" />
    </div>
  );
};

const HexRgbConverterTool: React.FC<ToolRuntimeProps> = () => {
  const [hex, setHex] = useState('#171717');

  const parsed = useMemo(() => {
    const clean = hex.trim().replace(/^#/, '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      else if (max === gn) h = ((bn - rn) / d + 2) / 6;
      else h = ((rn - gn) / d + 4) / 6;
    }
    const k = 1 - max;
    const c = k === 1 ? 0 : (1 - rn - k) / (1 - k);
    const m = k === 1 ? 0 : (1 - gn - k) / (1 - k);
    const y = k === 1 ? 0 : (1 - bn - k) / (1 - k);
    const relLum = [rn, gn, bn].map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    const L = 0.2126 * relLum[0] + 0.7152 * relLum[1] + 0.0722 * relLum[2];
    return {
      hex: `#${full.toUpperCase()}`,
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
      cmyk: `cmyk(${Math.round(c * 100)}%, ${Math.round(m * 100)}%, ${Math.round(y * 100)}%, ${Math.round(k * 100)}%)`,
      contrastWhite: ((1.05) / (L + 0.05)).toFixed(2),
      contrastBlack: ((L + 0.05) / 0.05).toFixed(2),
    };
  }, [hex]);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex items-center gap-4">
        <input
          type="color"
          value={parsed?.hex || '#000000'}
          onChange={(e) => setHex(e.target.value)}
          className="w-16 h-12 rounded-xl border border-black/15 dark:border-white/15 cursor-pointer bg-transparent"
        />
        <input type="text" value={hex} onChange={(e) => setHex(e.target.value)} placeholder="#000000" className={`${MonoInputClass} font-mono`} />
      </div>

      {parsed ? (
        <div className="divide-y divide-black/10 dark:divide-white/10 font-mono text-sm">
          {[
            ['HEX', parsed.hex],
            ['RGB', parsed.rgb],
            ['HSL', parsed.hsl],
            ['CMYK', parsed.cmyk],
            ['WCAG Contrast vs White', `${parsed.contrastWhite}:1`],
            ['WCAG Contrast vs Black', `${parsed.contrastBlack}:1`],
          ].map(([k, v]) => (
            <div key={k} className="py-2.5 flex justify-between gap-4">
              <span className="font-sans text-xs text-neutral-500">{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-neutral-500">Enter a valid 3-digit or 6-digit HEX color.</p>
      )}

      <ResultActionBar copyText={parsed ? `${parsed.hex}\n${parsed.rgb}\n${parsed.hsl}\n${parsed.cmyk}` : ''} shareTitle="Color Values" />
    </div>
  );
};

const JwtDecoderTool: React.FC<ToolRuntimeProps> = () => {
  const [token, setToken] = useState(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ2eWNfMTAxIiwibmFtZSI6IlZ5YyBWZXJzYSBVc2VyIiwiaWF0IjoxNzMwMDAwMDAwLCJleHAiOjE5MDAwMDAwMDB9.signature_placeholder'
  );

  const decoded = useMemo(() => {
    const parts = token.trim().split('.');
    if (parts.length < 2) return { error: 'Enter a valid 3-segment JWT (header.payload.signature).' };
    try {
      const decodePart = (seg: string) => {
        let s = seg.replace(/-/g, '+').replace(/_/g, '/');
        while (s.length % 4) s += '=';
        return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))));
      };
      const header = decodePart(parts[0]);
      const payload = decodePart(parts[1]);
      const exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
      const expired = exp ? exp.getTime() < Date.now() : null;
      return { header, payload, exp, expired, error: '' };
    } catch {
      return { error: 'Unable to Base64URL-decode JWT header or payload.' };
    }
  }, [token]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <textarea rows={4} value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste JWT token..." className={`${MonoInputClass} font-mono text-xs`} />
      <p className="text-xs text-neutral-500">Decoded locally in your browser · Never sent over the network or logged to history.</p>

      {decoded.error ? (
        <div className="text-xs font-mono text-neutral-500">{decoded.error}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-neutral-500 mb-1.5">Header</div>
            <pre className="p-3.5 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto">
              {JSON.stringify(decoded.header, null, 2)}
            </pre>
          </div>
          <div>
            <div className="text-xs text-neutral-500 mb-1.5">
              Payload {decoded.exp ? `· ${decoded.expired ? 'Expired' : 'Active'} (${decoded.exp.toUTCString()})` : ''}
            </div>
            <pre className="p-3.5 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto">
              {JSON.stringify(decoded.payload, null, 2)}
            </pre>
          </div>
        </div>
      )}

      <ResultActionBar
        copyText={decoded.payload ? JSON.stringify(decoded.payload, null, 2) : ''}
        shareTitle="Decoded JWT Payload"
        onReset={() => setToken('')}
      />
    </div>
  );
};

export const DeveloperToolsView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'json-formatter': return <CodeFormatterTool {...props} lang="json" />;
    case 'json-validator': return <CodeFormatterTool {...props} lang="json-validate" />;
    case 'html-formatter': return <CodeFormatterTool {...props} lang="html" />;
    case 'css-formatter': return <CodeFormatterTool {...props} lang="css" />;
    case 'javascript-formatter': return <CodeFormatterTool {...props} lang="js" />;
    case 'xml-formatter': return <CodeFormatterTool {...props} lang="xml" />;
    case 'sql-formatter': return <CodeFormatterTool {...props} lang="sql" />;
    case 'uuid-generator': return <UuidGeneratorTool {...props} />;
    case 'hash-generator': return <HashGeneratorTool {...props} />;
    case 'regex-tester': return <RegexTesterTool {...props} />;
    case 'hex-rgb-converter': return <HexRgbConverterTool {...props} />;
    case 'jwt-decoder': return <JwtDecoderTool {...props} />;
    default: return null;
  }
};
