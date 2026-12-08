import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Lock, Pause, Play, RefreshCw, Unlock } from 'lucide-react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { copyToClipboard, downloadBlob, downloadText } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';
import { isValidNumericInput, parseNumericInput } from '../utils/numericInput';
import { formatStopwatch } from './ProductivityTools';

function secureRandInt(min: number, max: number): number {
  const span = max - min + 1;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return min + (arr[0] % span);
}

const LapManagerTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [lapName, setLapName] = useState('');
  const [laps, setLaps] = useState<Array<{ id: number; label: string; split: number; total: number }>>([]);
  const startRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now() - elapsed;
    const loop = () => {
      setElapsed(performance.now() - startRef.current);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps

  const addLap = () => {
    const prevTotal = laps[0]?.total || 0;
    const next = { id: laps.length + 1, label: lapName.trim() || `Lap ${laps.length + 1}`, split: elapsed - prevTotal, total: elapsed };
    setLaps((prev) => [next, ...prev]);
    setLapName('');
  };

  const fastest = laps.length ? Math.min(...laps.map((l) => l.split)) : 0;
  const slowest = laps.length ? Math.max(...laps.map((l) => l.split)) : 0;
  const csv = ['Lap,Label,Split,Total', ...laps.map((l) => `${l.id},"${l.label}",${formatStopwatch(l.split)},${formatStopwatch(l.total)}`)].join('\n');

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="p-6 rounded-2xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-center font-mono text-4xl sm:text-5xl font-semibold tabular-nums">
        {formatStopwatch(elapsed)}
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button type="button" onClick={() => setRunning((r) => !r)} className={MonoButtonPrimary}>
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />} {running ? 'Pause' : 'Start'}
        </button>
        <input type="text" value={lapName} onChange={(e) => setLapName(e.target.value)} placeholder="Optional lap label (e.g. Mile 1)" className={MonoInputClass} />
        <button type="button" onClick={addLap} disabled={!running} className={MonoButtonSecondary}>Record Lap</button>
      </div>

      {laps.length > 0 && (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {laps.map((l) => (
            <div key={l.id} className="py-2.5 flex items-center justify-between text-sm font-mono tabular-nums">
              <span className="font-sans">
                {l.label}
                {laps.length > 1 && l.split === fastest && <span className="ml-2 text-xs text-neutral-500">· Fastest</span>}
                {laps.length > 1 && l.split === slowest && <span className="ml-2 text-xs text-neutral-500">· Slowest</span>}
              </span>
              <span>+{formatStopwatch(l.split)} / {formatStopwatch(l.total)}</span>
            </div>
          ))}
        </div>
      )}

      <ResultActionBar
        copyText={csv}
        shareTitle="Lap Splits"
        onReset={() => { setRunning(false); setElapsed(0); setLaps([]); }}
        extra={
          laps.length > 0 ? (
            <button type="button" onClick={() => { downloadText(csv, 'vyc-laps.csv', 'text/csv'); onLogHistory(`Exported ${laps.length} lap splits`); }} className={MonoButtonSecondary}>
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          ) : null
        }
      />
    </div>
  );
};

const QrWifiShareCardTool: React.FC<ToolRuntimeProps> = () => {
  const [ssid, setSsid] = useState('Guest_Network');
  const [pass, setPass] = useState('');
  const [sec, setSec] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!ssid.trim()) { setQrUrl(''); return; }
    const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
    const payload = `WIFI:T:${sec};S:${esc(ssid)};P:${sec === 'nopass' ? '' : esc(pass)};;`;
    QRCode.toDataURL(payload, { width: 320, margin: 2 }).then(setQrUrl).catch(() => setQrUrl(''));
  }, [ssid, pass, sec]);

  const exportCard = async () => {
    if (!qrUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 920;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WI-FI ACCESS', 360, 96);
    ctx.font = '400 22px sans-serif';
    ctx.fillStyle = '#A3A3A3';
    ctx.fillText('Scan with your phone camera to connect', 360, 138);

    const img = new Image();
    await new Promise((res) => { img.onload = res; img.src = qrUrl; });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(160, 190, 400, 400);
    ctx.drawImage(img, 180, 210, 360, 360);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 30px monospace';
    ctx.fillText(ssid, 360, 680);
    ctx.fillStyle = '#A3A3A3';
    ctx.font = '400 22px monospace';
    ctx.fillText(sec === 'nopass' ? 'Open Network' : `Security: ${sec}`, 360, 730);
    canvas.toBlob((b) => b && downloadBlob(b, `wifi-card-${ssid}.png`));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className={`${MonoSurface} space-y-4`}>
        <div><label className="block text-xs text-neutral-500 mb-1">Network Name (SSID)</label><input type="text" value={ssid} onChange={(e) => setSsid(e.target.value)} className={MonoInputClass} /></div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Security</label>
          <select value={sec} onChange={(e) => setSec(e.target.value as 'WPA' | 'WEP' | 'nopass')} className={MonoInputClass}>
            <option value="WPA">WPA / WPA2 / WPA3</option>
            <option value="WEP">WEP</option>
            <option value="nopass">Open</option>
          </select>
        </div>
        {sec !== 'nopass' && (
          <div><label className="block text-xs text-neutral-500 mb-1">Password</label><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} className={MonoInputClass} /></div>
        )}
        <button type="button" onClick={exportCard} disabled={!qrUrl} className={MonoButtonPrimary}>
          <Download className="w-4 h-4" /> Download Printable Card PNG
        </button>
      </div>

      <div className="p-8 rounded-2xl bg-black text-white border border-white/15 flex flex-col items-center text-center">
        <div className="text-xs tracking-[0.2em] text-neutral-400">WI-FI ACCESS</div>
        <div className="mt-1 text-xl font-bold">{ssid || 'Network'}</div>
        {qrUrl && <img src={qrUrl} alt="Wi-Fi QR" className="mt-5 w-48 h-48 rounded-xl bg-white p-2" />}
        <div className="mt-4 text-xs text-neutral-400">Point camera to join instantly</div>
      </div>
    </div>
  );
};

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100, ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => Math.round(255 * (ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return '#' + [f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const ColorPaletteTool: React.FC<ToolRuntimeProps> = () => {
  const [scheme, setScheme] = useState<'monochrome' | 'analogous' | 'complementary'>('monochrome');
  const [swatches, setSwatches] = useState<Array<{ hex: string; locked: boolean }>>([
    { hex: '#000000', locked: false },
    { hex: '#262626', locked: false },
    { hex: '#525252', locked: false },
    { hex: '#A3A3A3', locked: false },
    { hex: '#FFFFFF', locked: false },
  ]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const regenerate = (nextScheme = scheme) => {
    const baseHue = secureRandInt(0, 359);
    setSwatches((prev) =>
      prev.map((sw, i) => {
        if (sw.locked) return sw;
        if (nextScheme === 'monochrome') {
          const lum = [5, 22, 48, 76, 95][i] + secureRandInt(-4, 4);
          return { hex: hslToHex(baseHue, 0, Math.max(0, Math.min(100, lum))), locked: false };
        }
        if (nextScheme === 'analogous') {
          return { hex: hslToHex((baseHue + i * 24) % 360, 58, 25 + i * 14), locked: false };
        }
        const hue = i < 3 ? baseHue : (baseHue + 180) % 360;
        return { hex: hslToHex(hue, 52, 22 + i * 15), locked: false };
      })
    );
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          {(['monochrome', 'analogous', 'complementary'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setScheme(s); regenerate(s); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize ${scheme === s ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
            >
              {s}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => regenerate()} className={MonoButtonPrimary}>
          <RefreshCw className="w-4 h-4" /> Generate
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {swatches.map((sw, idx) => (
          <div key={idx} className="rounded-2xl overflow-hidden border border-black/15 dark:border-white/15">
            <button
              type="button"
              onClick={() => {
                copyToClipboard(sw.hex);
                setCopiedIdx(idx);
                setTimeout(() => setCopiedIdx(null), 1200);
              }}
              className="w-full h-28 block"
              style={{ backgroundColor: sw.hex }}
              aria-label={`Copy ${sw.hex}`}
            />
            <div className="p-2.5 flex items-center justify-between text-xs font-mono">
              <span>{copiedIdx === idx ? 'Copied' : sw.hex}</span>
              <button
                type="button"
                onClick={() => setSwatches((arr) => arr.map((item, i) => (i === idx ? { ...item, locked: !item.locked } : item)))}
                aria-label="Lock swatch"
                className="p-1 text-neutral-500 hover:text-black dark:hover:text-white"
              >
                {sw.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>

      <ResultActionBar copyText={swatches.map((s) => s.hex).join(', ')} shareTitle="Color Palette" />
    </div>
  );
};

const RandomNumberTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [min, setMin] = useState('1');
  const [max, setMax] = useState('100');
  const [count, setCount] = useState('1');
  const [unique, setUnique] = useState(true);
  const [results, setResults] = useState<number[]>([42]);

  const roll = () => {
    if (!isValidNumericInput(min) || !isValidNumericInput(max) || !isValidNumericInput(count)) {
      notify({
        type: 'error',
        title: 'Invalid Range',
        message: 'Enter valid integers for Min, Max, and Count.',
        source: 'Random Number',
      });
      return;
    }
    const minVal = Math.trunc(Number(min));
    const maxVal = Math.trunc(Number(max));
    const lo = Math.min(minVal, maxVal);
    const hi = Math.max(minVal, maxVal);
    const span = hi - lo + 1;
    const target = parseNumericInput(count, 1, { min: 1, max: 50, integer: true });
    if (unique && target <= span) {
      const set = new Set<number>();
      while (set.size < target) set.add(secureRandInt(lo, hi));
      const arr = [...set];
      setResults(arr);
      onLogHistory(`Random (${lo}–${hi}): ${arr.join(', ')}`);
    } else {
      const arr = Array.from({ length: target }, () => secureRandInt(lo, hi));
      setResults(arr);
      onLogHistory(`Random (${lo}–${hi}): ${arr.join(', ')}`);
    }
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-3 gap-3">
        <div><label className="block text-xs text-neutral-500 mb-1">Min</label><NumericInput allowDecimal={false} allowNegative value={min} onValueChange={setMin} placeholder="Min" className={`${MonoInputClass} font-mono`} /></div>
        <div><label className="block text-xs text-neutral-500 mb-1">Max</label><NumericInput allowDecimal={false} allowNegative value={max} onValueChange={setMax} placeholder="Max" className={`${MonoInputClass} font-mono`} /></div>
        <div><label className="block text-xs text-neutral-500 mb-1">Count</label><NumericInput allowDecimal={false} allowNegative={false} value={count} onValueChange={setCount} placeholder="1–50" className={`${MonoInputClass} font-mono`} /></div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={unique} onChange={(e) => setUnique(e.target.checked)} /> Non-repeating unique draws</label>

      <div className="p-6 rounded-2xl bg-black text-white dark:bg-white dark:text-black text-center font-mono text-3xl font-bold tabular-nums">
        {results.join(' · ')}
      </div>

      <button type="button" onClick={roll} className={MonoButtonPrimary}>Draw Random Number(s)</button>
      <ResultActionBar copyText={results.join(', ')} shareTitle="Random Numbers" />
    </div>
  );
};

const DiceRollerTool: React.FC<ToolRuntimeProps> = () => {
  const [sides, setSides] = useState(6);
  const [count, setCount] = useState(2);
  const [rolls, setRolls] = useState<number[]>([4, 6]);

  const roll = () => setRolls(Array.from({ length: count }, () => secureRandInt(1, sides)));
  const total = rolls.reduce((a, b) => a + b, 0);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap gap-2">
        {[4, 6, 8, 10, 12, 20, 100].map((s) => (
          <button key={s} type="button" onClick={() => setSides(s)} className={sides === s ? MonoButtonPrimary : MonoButtonSecondary}>
            D{s}
          </button>
        ))}
      </div>
      <div>
        <label className="block text-xs text-neutral-500 mb-1">Number of Dice ({count})</label>
        <input type="range" min={1} max={10} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
      </div>

      <div className="flex flex-wrap gap-3 justify-center py-4">
        {rolls.map((r, i) => (
          <div key={i} className="w-16 h-16 rounded-2xl bg-black text-white dark:bg-white dark:text-black font-mono text-2xl font-bold flex items-center justify-center tabular-nums">
            {r}
          </div>
        ))}
      </div>
      <div className="text-center font-mono text-sm text-neutral-500">Total Sum: <strong className="text-black dark:text-white">{total}</strong></div>

      <button type="button" onClick={roll} className={`${MonoButtonPrimary} w-full`}>Roll {count}×D{sides}</button>
    </div>
  );
};

const CoinTossTool: React.FC<ToolRuntimeProps> = () => {
  const [side, setSide] = useState<'Heads' | 'Tails'>('Heads');
  const [flipping, setFlipping] = useState(false);
  const [stats, setStats] = useState({ heads: 0, tails: 0 });

  const toss = () => {
    setFlipping(true);
    setTimeout(() => {
      const next: 'Heads' | 'Tails' = secureRandInt(0, 1) === 0 ? 'Heads' : 'Tails';
      setSide(next);
      setStats((s) => ({ heads: s.heads + (next === 'Heads' ? 1 : 0), tails: s.tails + (next === 'Tails' ? 1 : 0) }));
      setFlipping(false);
    }, 220);
  };

  return (
    <div className={`${MonoSurface} flex flex-col items-center space-y-6 py-8`}>
      <div
        className={`w-36 h-36 rounded-full bg-black text-white dark:bg-white dark:text-black flex items-center justify-center font-display text-2xl font-bold transition-transform duration-200 ${
          flipping ? 'scale-y-0' : 'scale-y-100'
        }`}
      >
        {side}
      </div>
      <button type="button" onClick={toss} disabled={flipping} className={MonoButtonPrimary}>
        Flip Coin
      </button>
      <div className="flex gap-6 font-mono text-xs text-neutral-500 tabular-nums">
        <span>Heads: {stats.heads}</span>
        <span>Tails: {stats.tails}</span>
        <span>Total: {stats.heads + stats.tails}</span>
      </div>
    </div>
  );
};

const AgeInDaysTool: React.FC<ToolRuntimeProps> = () => {
  const [dob, setDob] = useState('1998-06-15');
  const parsed = new Date(`${dob}T00:00:00`);
  const valid = !Number.isNaN(parsed.getTime());
  const days = valid ? Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 86400000)) : 0;

  const milestones = [5000, 10000, 15000, 20000, 25000].map((m) => {
    const d = new Date(parsed.getTime() + m * 86400000);
    return { m, date: d.toDateString(), passed: days >= m };
  });

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div>
        <label className="block text-xs text-neutral-500 mb-1.5">Date of Birth</label>
        <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={MonoInputClass} />
      </div>

      {valid && (
        <>
          <div className="p-5 rounded-2xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">Days Lived</div>
            <div className="font-mono text-4xl font-bold tabular-nums">{days.toLocaleString()} days</div>
            <div className="mt-1 font-mono text-xs opacity-75 tabular-nums">
              {(days * 24).toLocaleString()} hours · {(days * 1440).toLocaleString()} minutes
            </div>
          </div>

          <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
            {milestones.map((ms) => (
              <div key={ms.m} className="py-2.5 flex justify-between font-mono">
                <span>{ms.m.toLocaleString()} days</span>
                <span className={ms.passed ? 'text-neutral-500' : 'font-semibold'}>{ms.date}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <ResultActionBar copyText={`${days.toLocaleString()} days lived`} shareTitle="Age in Days" />
    </div>
  );
};

interface CountryRecord {
  name: { common: string; official?: string };
  cca2: string;
  capital?: string[];
  region?: string;
  subregion?: string;
  population?: number;
  area?: number;
  timezones?: string[];
  currencies?: Record<string, { name: string; symbol?: string }>;
  languages?: Record<string, string>;
  idd?: { root?: string; suffixes?: string[] };
}

const OFFLINE_COUNTRIES: CountryRecord[] = [
  { name: { common: 'United States', official: 'United States of America' }, cca2: 'US', capital: ['Washington, D.C.'], region: 'Americas', population: 334914895, area: 9833517, timezones: ['UTC-05:00'], currencies: { USD: { name: 'US Dollar', symbol: '$' } }, languages: { eng: 'English' }, idd: { root: '+1', suffixes: [''] } },
  { name: { common: 'India', official: 'Republic of India' }, cca2: 'IN', capital: ['New Delhi'], region: 'Asia', population: 1428627663, area: 3287263, timezones: ['UTC+05:30'], currencies: { INR: { name: 'Indian Rupee', symbol: '₹' } }, languages: { hin: 'Hindi', eng: 'English' }, idd: { root: '+9', suffixes: ['1'] } },
  { name: { common: 'United Kingdom', official: 'United Kingdom of Great Britain and Northern Ireland' }, cca2: 'GB', capital: ['London'], region: 'Europe', population: 67736802, area: 242900, timezones: ['UTC+00:00'], currencies: { GBP: { name: 'British Pound', symbol: '£' } }, languages: { eng: 'English' }, idd: { root: '+4', suffixes: ['4'] } },
  { name: { common: 'Japan', official: 'Japan' }, cca2: 'JP', capital: ['Tokyo'], region: 'Asia', population: 124516650, area: 377930, timezones: ['UTC+09:00'], currencies: { JPY: { name: 'Japanese Yen', symbol: '¥' } }, languages: { jpn: 'Japanese' }, idd: { root: '+8', suffixes: ['1'] } },
  { name: { common: 'Germany', official: 'Federal Republic of Germany' }, cca2: 'DE', capital: ['Berlin'], region: 'Europe', population: 84482267, area: 357114, timezones: ['UTC+01:00'], currencies: { EUR: { name: 'Euro', symbol: '€' } }, languages: { deu: 'German' }, idd: { root: '+4', suffixes: ['9'] } },
];

const COUNTRIES_CACHE_KEY = 'vyc_versa_countries_cache';

const CountryInfoTool: React.FC<ToolRuntimeProps> = ({ isOnline }) => {
  const [countries, setCountries] = useState<CountryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(COUNTRIES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CountryRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return OFFLINE_COUNTRIES;
  });
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CountryRecord>(OFFLINE_COUNTRIES[1]);
  const [sourceNote, setSourceNote] = useState('Loading live directory...');

  useEffect(() => {
    let cancelled = false;
    if (!isOnline) {
      setSourceNote(countries.length > OFFLINE_COUNTRIES.length ? `Cached directory · ${countries.length} countries` : 'Offline core index');
      return;
    }

    const loadCountries = async () => {
      try {
        let list: CountryRecord[] | null = null;
        try {
          const r = await fetch('/api/countries');
          const ct = r.headers.get('content-type') || '';
          if (r.ok && ct.includes('application/json')) {
            list = (await r.json()) as CountryRecord[];
          }
        } catch {
          // Fallback to public RestCountries endpoint for Capacitor APK / static preview
        }

        if (!list) {
          const direct = await fetch(
            'https://restcountries.com/v3.1/all?fields=name,cca2,cca3,capital,region,subregion,population,area,currencies,languages,timezones,idd',
            { signal: AbortSignal.timeout(9000) }
          );
          if (direct.ok) {
            list = (await direct.json()) as CountryRecord[];
          }
        }

        if (!cancelled && Array.isArray(list) && list.length > 0) {
          const sorted = list.sort((a, b) => a.name.common.localeCompare(b.name.common));
          setCountries(sorted);
          setSourceNote(`Live directory · ${sorted.length} countries`);
          try {
            localStorage.setItem(COUNTRIES_CACHE_KEY, JSON.stringify(sorted));
          } catch {
            // ignore quota errors
          }
        }
      } catch {
        if (!cancelled) {
          setSourceNote(countries.length > OFFLINE_COUNTRIES.length ? `Cached directory · ${countries.length} countries` : 'Offline core index');
        }
      }
    };

    void loadCountries();
    return () => {
      cancelled = true;
    };
  }, [isOnline]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(
    () =>
      countries
        .filter((c) => `${c.name.common} ${c.cca2} ${c.capital?.[0] || ''} ${c.region || ''}`.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 12),
    [countries, query]
  );

  const calling = selected.idd?.root ? `${selected.idd.root}${selected.idd.suffixes?.[0] || ''}` : '—';
  const curList = selected.currencies ? Object.entries(selected.currencies).map(([k, v]) => `${k} (${v.name})`).join(', ') : '—';
  const langList = selected.languages ? Object.values(selected.languages).join(', ') : '—';

  return (
    <div className="space-y-5">
      <div className={`${MonoSurface} space-y-3`}>
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span>Search Country</span>
          <span>{sourceNote}</span>
        </div>
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type country name, capital, or ISO code..." className={MonoInputClass} />
        <div className="flex flex-wrap gap-1.5">
          {filtered.map((c) => (
            <button
              key={c.cca2}
              type="button"
              onClick={() => setSelected(c)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                selected.cca2 === c.cca2
                  ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                  : 'border-black/12 dark:border-white/12'
              }`}
            >
              {c.name.common}
            </button>
          ))}
        </div>
      </div>

      <div className={MonoSurface}>
        <h2 className="text-xl font-bold">{selected.name.common} <span className="font-mono text-sm text-neutral-500">({selected.cca2})</span></h2>
        <div className="mt-4 divide-y divide-black/10 dark:divide-white/10 text-sm">
          {[
            ['Capital', selected.capital?.join(', ') || '—'],
            ['Region', [selected.region, selected.subregion].filter(Boolean).join(' · ') || '—'],
            ['Population', selected.population ? selected.population.toLocaleString() : '—'],
            ['Area', selected.area ? `${selected.area.toLocaleString()} km²` : '—'],
            ['Currencies', curList],
            ['Languages', langList],
            ['Calling Code', calling],
            ['Timezones', selected.timezones?.slice(0, 3).join(', ') || '—'],
          ].map(([k, v]) => (
            <div key={k} className="py-2.5 flex justify-between gap-4">
              <span className="text-neutral-500">{k}</span>
              <span className="font-mono text-right">{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const WorldTimeCompareTool: React.FC<ToolRuntimeProps> = () => {
  const [baseUtcHour, setBaseUtcHour] = useState(() => new Date().getUTCHours());
  const zones = [
    { city: 'San Francisco', offset: -8 },
    { city: 'New York', offset: -5 },
    { city: 'London', offset: 0 },
    { city: 'Mumbai (IST)', offset: 5.5 },
    { city: 'Tokyo', offset: 9 },
  ];

  const fmtHour = (offset: number) => {
    const raw = (baseUtcHour + offset + 24) % 24;
    const h = Math.floor(raw);
    const m = Math.round((raw - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div>
        <div className="flex justify-between text-xs text-neutral-500 mb-1.5">
          <span>Slide UTC Reference Hour</span>
          <span className="font-mono font-semibold">{String(baseUtcHour).padStart(2, '0')}:00 UTC</span>
        </div>
        <input type="range" min={0} max={23} value={baseUtcHour} onChange={(e) => setBaseUtcHour(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
      </div>

      <div className="divide-y divide-black/10 dark:divide-white/10">
        {zones.map((z) => {
          const localHour = (baseUtcHour + z.offset + 24) % 24;
          const workHours = localHour >= 9 && localHour < 18;
          return (
            <div key={z.city} className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold">{z.city}</div>
                <div className="text-xs text-neutral-500">UTC{z.offset >= 0 ? `+${z.offset}` : z.offset} · {workHours ? 'Business hours' : 'Off hours'}</div>
              </div>
              <div className={`font-mono text-xl font-bold tabular-nums px-3 py-1 rounded-xl ${workHours ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}>
                {fmtHour(z.offset)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const EverydayToolsView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'stopwatch-lap-manager': return <LapManagerTool {...props} />;
    case 'qr-wifi-sharing': return <QrWifiShareCardTool {...props} />;
    case 'color-palette-generator': return <ColorPaletteTool {...props} />;
    case 'random-number-generator': return <RandomNumberTool {...props} />;
    case 'dice-roller': return <DiceRollerTool {...props} />;
    case 'coin-toss': return <CoinTossTool {...props} />;
    case 'age-in-days-calculator': return <AgeInDaysTool {...props} />;
    case 'country-information': return <CountryInfoTool {...props} />;
    case 'world-time-comparison': return <WorldTimeCompareTool {...props} />;
    default: return null;
  }
};
