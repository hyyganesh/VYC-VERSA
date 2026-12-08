import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { storageService } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';

interface UnitDef {
  id: string;
  label: string;
  symbol: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

const linear = (id: string, label: string, symbol: string, factorToBase: number): UnitDef => ({
  id,
  label,
  symbol,
  toBase: (v) => v * factorToBase,
  fromBase: (v) => v / factorToBase,
});

const UNIT_GROUPS: Record<string, { defaultFrom: string; defaultTo: string; units: UnitDef[] }> = {
  'length-converter': {
    defaultFrom: 'm',
    defaultTo: 'ft',
    units: [
      linear('mm', 'Millimeters', 'mm', 0.001),
      linear('cm', 'Centimeters', 'cm', 0.01),
      linear('m', 'Meters', 'm', 1),
      linear('km', 'Kilometers', 'km', 1000),
      linear('in', 'Inches', 'in', 0.0254),
      linear('ft', 'Feet', 'ft', 0.3048),
      linear('yd', 'Yards', 'yd', 0.9144),
      linear('mi', 'Miles', 'mi', 1609.344),
      linear('nmi', 'Nautical Miles', 'nmi', 1852),
    ],
  },
  'weight-converter': {
    defaultFrom: 'kg',
    defaultTo: 'lb',
    units: [
      linear('mg', 'Milligrams', 'mg', 0.000001),
      linear('g', 'Grams', 'g', 0.001),
      linear('kg', 'Kilograms', 'kg', 1),
      linear('t', 'Metric Tons', 't', 1000),
      linear('oz', 'Ounces', 'oz', 0.028349523125),
      linear('lb', 'Pounds', 'lb', 0.45359237),
      linear('st', 'Stones', 'st', 6.35029318),
    ],
  },
  'temperature-converter': {
    defaultFrom: 'c',
    defaultTo: 'f',
    units: [
      { id: 'c', label: 'Celsius', symbol: '°C', toBase: (v) => v, fromBase: (v) => v },
      { id: 'f', label: 'Fahrenheit', symbol: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: 'k', label: 'Kelvin', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
      { id: 'r', label: 'Rankine', symbol: '°R', toBase: (v) => ((v - 491.67) * 5) / 9, fromBase: (v) => ((v + 273.15) * 9) / 5 },
    ],
  },
  'area-converter': {
    defaultFrom: 'sqm',
    defaultTo: 'sqft',
    units: [
      linear('sqcm', 'Square Centimeters', 'cm²', 0.0001),
      linear('sqm', 'Square Meters', 'm²', 1),
      linear('sqkm', 'Square Kilometers', 'km²', 1_000_000),
      linear('ha', 'Hectares', 'ha', 10_000),
      linear('sqft', 'Square Feet', 'ft²', 0.09290304),
      linear('sqyd', 'Square Yards', 'yd²', 0.83612736),
      linear('acre', 'Acres', 'ac', 4046.8564224),
      linear('sqmi', 'Square Miles', 'mi²', 2_589_988.110336),
    ],
  },
  'volume-converter': {
    defaultFrom: 'l',
    defaultTo: 'gal_us',
    units: [
      linear('ml', 'Milliliters', 'mL', 0.001),
      linear('l', 'Liters', 'L', 1),
      linear('m3', 'Cubic Meters', 'm³', 1000),
      linear('tsp', 'Teaspoons (US)', 'tsp', 0.00492892159375),
      linear('tbsp', 'Tablespoons (US)', 'tbsp', 0.01478676478125),
      linear('floz', 'Fluid Ounces (US)', 'fl oz', 0.0295735295625),
      linear('cup', 'Cups (US)', 'cup', 0.2365882365),
      linear('pt', 'Pints (US)', 'pt', 0.473176473),
      linear('qt', 'Quarts (US)', 'qt', 0.946352946),
      linear('gal_us', 'Gallons (US)', 'gal', 3.785411784),
      linear('gal_uk', 'Gallons (UK)', 'imp gal', 4.54609),
    ],
  },
  'speed-converter': {
    defaultFrom: 'kmh',
    defaultTo: 'mph',
    units: [
      linear('mps', 'Meters / second', 'm/s', 1),
      linear('kmh', 'Kilometers / hour', 'km/h', 1 / 3.6),
      linear('mph', 'Miles / hour', 'mph', 0.44704),
      linear('fps', 'Feet / second', 'ft/s', 0.3048),
      linear('kt', 'Knots', 'kn', 1852 / 3600),
      linear('mach', 'Mach (sea level)', 'M', 340.29),
    ],
  },
  'time-converter': {
    defaultFrom: 'hr',
    defaultTo: 'min',
    units: [
      linear('ms', 'Milliseconds', 'ms', 0.001),
      linear('s', 'Seconds', 's', 1),
      linear('min', 'Minutes', 'min', 60),
      linear('hr', 'Hours', 'h', 3600),
      linear('day', 'Days', 'd', 86400),
      linear('wk', 'Weeks', 'wk', 604800),
      linear('mo', 'Months (30.44d)', 'mo', 2629746),
      linear('yr', 'Years (365.25d)', 'yr', 31557600),
    ],
  },
  'data-storage-converter': {
    defaultFrom: 'gb',
    defaultTo: 'mb',
    units: [
      linear('bit', 'Bits', 'b', 0.125),
      linear('byte', 'Bytes', 'B', 1),
      linear('kb', 'Kilobytes (Decimal)', 'KB', 1000),
      linear('mb', 'Megabytes (Decimal)', 'MB', 1_000_000),
      linear('gb', 'Gigabytes (Decimal)', 'GB', 1_000_000_000),
      linear('tb', 'Terabytes (Decimal)', 'TB', 1_000_000_000_000),
      linear('kib', 'Kibibytes (Binary)', 'KiB', 1024),
      linear('mib', 'Mebibytes (Binary)', 'MiB', 1024 ** 2),
      linear('gib', 'Gibibytes (Binary)', 'GiB', 1024 ** 3),
      linear('tib', 'Tebibytes (Binary)', 'TiB', 1024 ** 4),
    ],
  },
  'energy-converter': {
    defaultFrom: 'kcal',
    defaultTo: 'kj',
    units: [
      linear('j', 'Joules', 'J', 1),
      linear('kj', 'Kilojoules', 'kJ', 1000),
      linear('cal', 'Calories', 'cal', 4.184),
      linear('kcal', 'Kilocalories', 'kcal', 4184),
      linear('wh', 'Watt-hours', 'Wh', 3600),
      linear('kwh', 'Kilowatt-hours', 'kWh', 3_600_000),
      linear('btu', 'British Thermal Units', 'BTU', 1055.05585262),
      linear('ev', 'Electronvolts', 'eV', 1.602176634e-19),
    ],
  },
  'pressure-converter': {
    defaultFrom: 'bar',
    defaultTo: 'psi',
    units: [
      linear('pa', 'Pascals', 'Pa', 1),
      linear('kpa', 'Kilopascals', 'kPa', 1000),
      linear('mpa', 'Megapascals', 'MPa', 1_000_000),
      linear('bar', 'Bar', 'bar', 100_000),
      linear('psi', 'Pounds / sq inch', 'PSI', 6894.757293168),
      linear('atm', 'Atmospheres', 'atm', 101325),
      linear('torr', 'Torr / mmHg', 'mmHg', 133.322368421),
    ],
  },
  'power-converter': {
    defaultFrom: 'kw',
    defaultTo: 'hp',
    units: [
      linear('w', 'Watts', 'W', 1),
      linear('kw', 'Kilowatts', 'kW', 1000),
      linear('mw', 'Megawatts', 'MW', 1_000_000),
      linear('hp', 'Mechanical Horsepower', 'hp', 745.699871582),
      linear('ps', 'Metric Horsepower', 'PS', 735.49875),
      linear('btuh', 'BTU / hour', 'BTU/h', 0.29307107),
    ],
  },
  'angle-converter': {
    defaultFrom: 'deg',
    defaultTo: 'rad',
    units: [
      linear('deg', 'Degrees', '°', 1),
      linear('rad', 'Radians', 'rad', 180 / Math.PI),
      linear('grad', 'Gradians', 'gon', 0.9),
      linear('arcmin', 'Arcminutes', '′', 1 / 60),
      linear('arcsec', 'Arcseconds', '″', 1 / 3600),
      linear('turn', 'Full Turns', 'turn', 360),
    ],
  },
  'fuel-economy-converter': {
    defaultFrom: 'kml',
    defaultTo: 'mpg_us',
    units: [
      { id: 'kml', label: 'Kilometers / Liter', symbol: 'km/L', toBase: (v) => v, fromBase: (v) => v },
      { id: 'l100', label: 'Liters / 100 km', symbol: 'L/100km', toBase: (v) => (v === 0 ? 0 : 100 / v), fromBase: (v) => (v === 0 ? 0 : 100 / v) },
      { id: 'mpg_us', label: 'Miles / Gallon (US)', symbol: 'MPG (US)', toBase: (v) => v * 0.425143707, fromBase: (v) => v / 0.425143707 },
      { id: 'mpg_uk', label: 'Miles / Gallon (UK)', symbol: 'MPG (UK)', toBase: (v) => v * 0.35400619, fromBase: (v) => v / 0.35400619 },
    ],
  },
};

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) return n.toExponential(6);
  return Number(n.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 8 });
}

const GenericUnitConverter: React.FC<ToolRuntimeProps> = ({ tool, onLogHistory }) => {
  const group = UNIT_GROUPS[tool.id];
  const [value, setValue] = useState('1');
  const [fromId, setFromId] = useState(group.defaultFrom);
  const [toId, setToId] = useState(group.defaultTo);

  useEffect(() => {
    setFromId(group.defaultFrom);
    setToId(group.defaultTo);
    setValue('1');
  }, [tool.id, group.defaultFrom, group.defaultTo]);

  const numeric = Number(value);
  const isValid = value.trim() !== '' && Number.isFinite(numeric);
  const fromUnit = group.units.find((u) => u.id === fromId) || group.units[0];
  const toUnit = group.units.find((u) => u.id === toId) || group.units[1];

  const baseValue = isValid ? fromUnit.toBase(numeric) : NaN;
  const converted = isValid ? toUnit.fromBase(baseValue) : NaN;
  const resultText = isValid ? `${formatNum(converted)} ${toUnit.symbol}` : '';

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
  };

  useEffect(() => {
    if (isValid && value !== '1') {
      const timer = setTimeout(() => {
        onLogHistory(`${value} ${fromUnit.symbol} → ${formatNum(converted)} ${toUnit.symbol}`);
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [value, fromId, toId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-5">
      <div className={MonoSurface}>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">From</label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className={MonoInputClass}
            >
              {group.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
            <NumericInput
              allowDecimal
              allowNegative
              value={value}
              onValueChange={setValue}
              placeholder="Enter value"
              className={`${MonoInputClass} font-mono text-lg tabular-nums`}
            />
          </div>

          <button
            type="button"
            onClick={swap}
            aria-label="Swap units"
            className="min-h-[44px] min-w-[44px] self-center md:self-end rounded-xl border border-black/15 dark:border-white/15 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">To</label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className={MonoInputClass}
            >
              {group.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} ({u.symbol})
                </option>
              ))}
            </select>
            <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono text-lg font-semibold tabular-nums flex items-center justify-between">
              <span className="truncate">{isValid ? formatNum(converted) : 'Invalid input'}</span>
              <span className="text-xs opacity-70 ml-2 shrink-0">{toUnit.symbol}</span>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <ResultActionBar
            copyText={resultText}
            shareTitle={tool.name}
            extra={
              <button
                type="button"
                onClick={() => {
                  if (!isValid || !Number.isFinite(converted)) {
                    notify({
                      type: 'error',
                      title: 'Conversion Failed',
                      message: 'Enter a valid numeric value to convert.',
                    });
                    return;
                  }
                  onLogHistory(`${value} ${fromUnit.symbol} → ${formatNum(converted)} ${toUnit.symbol}`);
                  notify({
                    type: 'success',
                    title: 'Conversion Finished',
                    message: `${value} ${fromUnit.symbol} = ${formatNum(converted)} ${toUnit.symbol}`,
                  });
                }}
                className={MonoButtonPrimary}
              >
                <CheckCircle2 className="w-4 h-4" /> Convert
              </button>
            }
            onReset={() => {
              setValue('1');
              setFromId(group.defaultFrom);
              setToId(group.defaultTo);
            }}
          />
        </div>
      </div>

      {isValid && (
        <div className={MonoSurface}>
          <h2 className="text-sm font-semibold text-black dark:text-white mb-3">All Equivalent Units</h2>
          <div className="divide-y divide-black/8 dark:divide-white/8">
            {group.units.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <span className="text-neutral-600 dark:text-neutral-400">{u.label}</span>
                <span className="font-mono tabular-nums font-medium text-black dark:text-white">
                  {formatNum(u.fromBase(baseValue))} <span className="text-neutral-500 text-xs">{u.symbol}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const NumberSystemConverter: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [input, setInput] = useState('255');
  const [base, setBase] = useState<number>(10);

  const parsed = useMemo(() => {
    const cleaned = input.trim().replace(/\s+/g, '');
    if (!cleaned) return { ok: false, error: 'Enter an integer value.', value: 0n };
    const neg = cleaned.startsWith('-');
    const digits = neg ? cleaned.slice(1) : cleaned;
    const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
    const validChars = alphabet.slice(0, base);
    if (!digits || [...digits.toLowerCase()].some((ch) => !validChars.includes(ch))) {
      return { ok: false, error: `Invalid digit for base-${base}.`, value: 0n };
    }
    let acc = 0n;
    const b = BigInt(base);
    for (const ch of digits.toLowerCase()) {
      acc = acc * b + BigInt(alphabet.indexOf(ch));
    }
    return { ok: true, error: '', value: neg ? -acc : acc };
  }, [input, base]);

  const toRadix = (n: bigint, radix: number) => {
    const neg = n < 0n;
    const abs = neg ? -n : n;
    return (neg ? '-' : '') + abs.toString(radix).toUpperCase();
  };

  const outputs = parsed.ok
    ? [
        { label: 'Binary (Base 2)', value: toRadix(parsed.value, 2) },
        { label: 'Octal (Base 8)', value: toRadix(parsed.value, 8) },
        { label: 'Decimal (Base 10)', value: toRadix(parsed.value, 10) },
        { label: 'Hexadecimal (Base 16)', value: toRadix(parsed.value, 16) },
        { label: 'Base 36', value: toRadix(parsed.value, 36) },
      ]
    : [];

  useEffect(() => {
    if (parsed.ok && input !== '255') {
      const t = setTimeout(() => {
        onLogHistory(`Base-${base} ${input} → DEC ${toRadix(parsed.value, 10)} / HEX ${toRadix(parsed.value, 16)}`);
      }, 900);
      return () => clearTimeout(t);
    }
  }, [input, base]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={MonoSurface}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <label className="block text-xs font-medium text-neutral-500">Input Integer</label>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. 255 or FF or 101010"
            className={`${MonoInputClass} font-mono text-base`}
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-neutral-500">Input Base</label>
          <select value={base} onChange={(e) => setBase(Number(e.target.value))} className={MonoInputClass}>
            <option value={2}>Binary (2)</option>
            <option value={8}>Octal (8)</option>
            <option value={10}>Decimal (10)</option>
            <option value={16}>Hexadecimal (16)</option>
            <option value={36}>Base 36</option>
          </select>
        </div>
      </div>

      {!parsed.ok ? (
        <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">{parsed.error}</p>
      ) : (
        <div className="mt-5 divide-y divide-black/10 dark:divide-white/10">
          {outputs.map((row) => (
            <div key={row.label} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">{row.label}</span>
              <span className="font-mono text-sm sm:text-base font-medium break-all text-black dark:text-white tabular-nums">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4">
        <ResultActionBar
          copyText={outputs.map((o) => `${o.label}: ${o.value}`).join('\n')}
          shareTitle="Number System Conversion"
          extra={
            <button
              type="button"
              onClick={() => {
                if (!parsed.ok) {
                  notify({
                    type: 'error',
                    title: 'Conversion Failed',
                    message: parsed.error || 'Invalid integer for selected base.',
                  });
                  return;
                }
                const summary = `Base-${base} ${input} → DEC ${toRadix(parsed.value, 10)} · HEX ${toRadix(parsed.value, 16)}`;
                onLogHistory(summary);
                notify({
                  type: 'success',
                  title: 'Conversion Finished',
                  message: summary,
                });
              }}
              className={MonoButtonPrimary}
            >
              <CheckCircle2 className="w-4 h-4" /> Convert
            </button>
          }
          onReset={() => {
            setInput('255');
            setBase(10);
          }}
        />
      </div>
    </div>
  );
};

const POPULAR_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'AED', 'SGD', 'KRW'];

const CurrencyConverter: React.FC<ToolRuntimeProps> = ({ isOnline, onLogHistory }) => {
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('INR');
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCachedFallback, setIsCachedFallback] = useState(false);

  const fetchRates = async (baseCode: string, userTriggered = false) => {
    setLoading(true);
    setError(null);
    setIsCachedFallback(false);
    try {
      let data: { rates: Record<string, number>; updatedAt: string } | null = null;
      try {
        const res = await fetch(`/api/currency?base=${encodeURIComponent(baseCode)}`);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          data = await res.json();
        }
      } catch {
        // Fall through to direct public exchange rate API (works in standalone APK / static preview)
      }

      if (!data) {
        const upstream = await fetch(
          `https://open.er-api.com/v6/latest/${encodeURIComponent(baseCode)}`,
          { signal: AbortSignal.timeout(8000) }
        );
        if (!upstream.ok) throw new Error(`Exchange rate provider returned HTTP ${upstream.status}`);
        const json = (await upstream.json()) as {
          result?: string;
          time_last_update_utc?: string;
          rates?: Record<string, number>;
        };
        if (json.result !== 'success' || !json.rates) {
          throw new Error('Failed to fetch live exchange rates.');
        }
        data = {
          rates: json.rates,
          updatedAt: json.time_last_update_utc || new Date().toUTCString(),
        };
      }

      setRates(data.rates);
      setUpdatedAt(data.updatedAt);
      storageService.setCurrencyCache({ base: baseCode, updatedAt: data.updatedAt, rates: data.rates });
      if (userTriggered) {
        notify({
          type: 'success',
          title: 'Live Rates Updated',
          message: `Synced ${baseCode} exchange rates (${data.updatedAt}).`,
        });
      }
    } catch (err) {
      const cached = storageService.getCurrencyCache();
      if (cached && cached.rates[baseCode]) {
        const factor = cached.rates[baseCode];
        const rebased: Record<string, number> = {};
        Object.entries(cached.rates).forEach(([k, v]) => {
          rebased[k] = v / factor;
        });
        setRates(rebased);
        setUpdatedAt(cached.updatedAt);
        setIsCachedFallback(true);
        setError('Live rates unavailable right now. Showing last cached rates.');
        if (userTriggered) {
          notify({
            type: 'info',
            title: 'Using Cached Rates',
            message: 'Live currency API unreachable; loaded offline cached rates.',
          });
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to load exchange rates.';
        setError(msg);
        notify({
          type: 'error',
          title: 'Currency Conversion Failed',
          message: msg,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRates(from, false);
  }, [from]);

  const currencyCodes = useMemo(() => {
    if (!rates) return POPULAR_CURRENCIES;
    return Object.keys(rates).sort();
  }, [rates]);

  const numericAmount = Number(amount);
  const rate = rates ? rates[to] : undefined;
  const converted = Number.isFinite(numericAmount) && rate ? numericAmount * rate : NaN;

  useEffect(() => {
    if (Number.isFinite(converted) && amount !== '100') {
      const t = setTimeout(() => {
        onLogHistory(`${amount} ${from} → ${converted.toFixed(2)} ${to}`);
      }, 900);
      return () => clearTimeout(t);
    }
  }, [amount, from, to, converted]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-5">
      <div className={MonoSurface}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs text-neutral-500">
          <span>
            {loading
              ? 'Fetching live exchange rates...'
              : updatedAt
                ? `${isCachedFallback ? 'Cached rates' : 'Live rates'} · Updated ${updatedAt}`
                : isOnline
                  ? 'Ready'
                  : 'Offline'}
          </span>
          <button
            type="button"
            onClick={() => fetchRates(from, true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-black dark:text-white hover:underline disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl border border-black/15 dark:border-white/15 bg-neutral-100 dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 items-end">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-neutral-500">Amount & Source Currency</label>
            <select value={from} onChange={(e) => setFrom(e.target.value)} className={MonoInputClass}>
              {currencyCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <NumericInput
              allowDecimal
              allowNegative={false}
              value={amount}
              onValueChange={setAmount}
              placeholder="Amount"
              className={`${MonoInputClass} font-mono text-lg tabular-nums`}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setFrom(to);
              setTo(from);
            }}
            aria-label="Swap currencies"
            className={MonoButtonSecondary}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-neutral-500">Target Currency</label>
            <select value={to} onChange={(e) => setTo(e.target.value)} className={MonoInputClass}>
              {currencyCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono text-lg font-semibold tabular-nums flex items-center justify-between">
              <span>{Number.isFinite(converted) ? converted.toLocaleString(undefined, { maximumFractionDigits: 4 }) : '—'}</span>
              <span className="text-xs opacity-70">{to}</span>
            </div>
          </div>
        </div>

        {rate && (
          <p className="mt-3 text-xs font-mono text-neutral-500 tabular-nums">
            1 {from} = {rate.toFixed(6)} {to} · 1 {to} = {(1 / rate).toFixed(6)} {from}
          </p>
        )}

        <div className="mt-4">
          <ResultActionBar
            copyText={Number.isFinite(converted) ? `${amount} ${from} = ${converted.toFixed(4)} ${to}` : ''}
            shareTitle="Currency Conversion"
            extra={
              <button
                type="button"
                onClick={() => {
                  if (!Number.isFinite(converted)) {
                    notify({
                      type: 'error',
                      title: 'Conversion Failed',
                      message: 'Enter a valid amount and wait for exchange rates to load.',
                    });
                    return;
                  }
                  notify({
                    type: 'success',
                    title: 'Conversion Finished',
                    message: `${amount} ${from} = ${converted.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${to}`,
                  });
                }}
                className={MonoButtonPrimary}
              >
                <CheckCircle2 className="w-4 h-4" /> Convert
              </button>
            }
            onReset={() => {
              setAmount('100');
              setFrom('USD');
              setTo('INR');
            }}
          />
        </div>
      </div>

      {rates && (
        <div className={MonoSurface}>
          <h2 className="text-sm font-semibold mb-3">Major Currencies ({amount || 0} {from})</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {POPULAR_CURRENCIES.filter((c) => rates[c]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setTo(code)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  to === code
                    ? 'border-black dark:border-white bg-black/5 dark:bg-white/10'
                    : 'border-black/10 dark:border-white/10 hover:border-black/30 dark:hover:border-white/30'
                }`}
              >
                <div className="text-xs text-neutral-500">{code}</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
                  {Number.isFinite(numericAmount) ? (numericAmount * rates[code]).toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—'}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const ConvertersToolView: React.FC<ToolRuntimeProps> = (props) => {
  if (props.tool.id === 'number-system-converter') return <NumberSystemConverter {...props} />;
  if (props.tool.id === 'currency-converter') return <CurrencyConverter {...props} />;
  if (UNIT_GROUPS[props.tool.id]) return <GenericUnitConverter {...props} />;
  return null;
};
