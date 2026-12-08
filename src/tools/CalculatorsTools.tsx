import React, { useMemo, useState } from 'react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { ToolRuntimeProps } from '../types/tool';

// Safe recursive-descent math expression evaluator (no eval/Function)
function evaluateMathExpression(expr: string, angleMode: 'DEG' | 'RAD' = 'DEG'): number {
  const s = expr.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!s) throw new Error('Empty expression');
  let pos = 0;

  const peek = () => s[pos];
  const consume = (ch?: string) => {
    if (ch && s[pos] !== ch) throw new Error(`Expected '${ch}' at position ${pos + 1}`);
    return s[pos++];
  };

  function factorial(n: number): number {
    if (n < 0 || !Number.isInteger(n) || n > 170) throw new Error('Invalid factorial');
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        val /= right;
      } else {
        val %= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume('^');
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume('+');
      return parseUnary();
    }
    if (peek() === '-') {
      consume('-');
      return -parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek() === '!') {
      consume('!');
      val = factorial(val);
    }
    return val;
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume('(');
      const val = parseExpression();
      consume(')');
      return val;
    }

    const start = pos;
    if (/[a-zA-Zπ]/.test(peek() || '')) {
      while (/[a-zA-Z0-9π]/.test(peek() || '')) pos++;
      const ident = s.slice(start, pos).toLowerCase();
      if (ident === 'pi' || ident === 'π') return Math.PI;
      if (ident === 'e') return Math.E;
      if (peek() === '(') {
        consume('(');
        const arg = parseExpression();
        consume(')');
        const toRad = (x: number) => (angleMode === 'DEG' ? (x * Math.PI) / 180 : x);
        const fromRad = (x: number) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);
        switch (ident) {
          case 'sin': return Math.sin(toRad(arg));
          case 'cos': return Math.cos(toRad(arg));
          case 'tan': return Math.tan(toRad(arg));
          case 'asin': return fromRad(Math.asin(arg));
          case 'acos': return fromRad(Math.acos(arg));
          case 'atan': return fromRad(Math.atan(arg));
          case 'sqrt': return Math.sqrt(arg);
          case 'cbrt': return Math.cbrt(arg);
          case 'abs': return Math.abs(arg);
          case 'log': return Math.log10(arg);
          case 'ln': return Math.log(arg);
          case 'exp': return Math.exp(arg);
          case 'floor': return Math.floor(arg);
          case 'ceil': return Math.ceil(arg);
          default: throw new Error(`Unknown function "${ident}"`);
        }
      }
      throw new Error(`Unexpected identifier "${ident}"`);
    }

    const numMatch = s.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (!numMatch) throw new Error(`Unexpected token at position ${pos + 1}`);
    pos += numMatch[0].length;
    return Number(numMatch[0]);
  }

  const result = parseExpression();
  if (pos < s.length) throw new Error(`Unexpected character '${s[pos]}'`);
  if (!Number.isFinite(result)) throw new Error('Result is undefined or infinite');
  return result;
}

const KeypadCalculator: React.FC<ToolRuntimeProps & { scientific?: boolean }> = ({
  scientific = false,
  onLogHistory,
}) => {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [error, setError] = useState('');
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG');
  const [tape, setTape] = useState<Array<{ expr: string; ans: string }>>([]);

  const append = (token: string) => {
    setError('');
    setExpr((prev) => prev + token);
  };

  const evaluate = () => {
    if (!expr.trim()) return;
    try {
      const val = evaluateMathExpression(expr, angleMode);
      const formatted = Number(val.toPrecision(12)).toString();
      setResult(formatted);
      setError('');
      setTape((prev) => [{ expr, ans: formatted }, ...prev].slice(0, 8));
      onLogHistory(`${expr} = ${formatted}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid expression');
    }
  };

  const sciButtons = [
    ['sin(', 'cos(', 'tan(', 'log(', 'ln('],
    ['asin(', 'acos(', 'atan(', 'sqrt(', 'abs('],
    ['(', ')', '^', '!', 'π'],
  ];

  const stdButtons = [
    ['C', '⌫', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['00', '0', '.', '='],
  ];

  const handleKey = (key: string) => {
    if (key === 'C') {
      setExpr('');
      setResult('0');
      setError('');
    } else if (key === '⌫') {
      setExpr((prev) => prev.slice(0, -1));
    } else if (key === '=') {
      evaluate();
    } else {
      append(key);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className={`lg:col-span-2 ${MonoSurface} space-y-4`}>
        <div className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 text-right">
          {scientific && (
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                className="px-2.5 py-1 rounded-lg border border-white/20 text-xs font-mono text-neutral-300 hover:bg-white/10"
              >
                {angleMode}
              </button>
              <span className="text-xs text-neutral-500 font-mono">Expression parser</span>
            </div>
          )}
          <input
            type="text"
            value={expr}
            onChange={(e) => {
              setExpr(e.target.value);
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') evaluate();
            }}
            placeholder="0"
            className="w-full bg-transparent text-right font-mono text-base text-neutral-400 focus:outline-none"
          />
          <div className="mt-1 font-mono text-3xl sm:text-4xl font-semibold tabular-nums truncate">
            {error || result}
          </div>
        </div>

        {scientific && (
          <div className="grid grid-cols-5 gap-2">
            {sciButtons.flat().map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => append(b)}
                className="min-h-[42px] rounded-xl bg-neutral-200/80 dark:bg-neutral-900 border border-black/10 dark:border-white/10 font-mono text-xs sm:text-sm font-medium hover:bg-neutral-300 dark:hover:bg-neutral-800 active:scale-95 transition-all"
              >
                {b}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-4 gap-2">
          {stdButtons.flat().map((key) => {
            const isEquals = key === '=';
            const isOp = ['÷', '×', '−', '+', '%', 'C', '⌫'].includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleKey(key)}
                className={`min-h-[52px] rounded-xl font-mono text-lg font-medium active:scale-95 transition-all ${
                  isEquals
                    ? 'bg-black text-white dark:bg-white dark:text-black font-semibold'
                    : isOp
                      ? 'bg-neutral-200 dark:bg-neutral-800 text-black dark:text-white'
                      : 'bg-neutral-100 dark:bg-neutral-900 border border-black/10 dark:border-white/10 text-black dark:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800/80'
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>

        <ResultActionBar
          copyText={result}
          shareTitle={scientific ? 'Scientific Calculation' : 'Calculation'}
          onReset={() => {
            setExpr('');
            setResult('0');
            setError('');
          }}
        />
      </div>

      <div className={MonoSurface}>
        <h2 className="text-sm font-semibold mb-3">Calculation Tape</h2>
        {tape.length === 0 ? (
          <p className="text-xs text-neutral-500">Evaluated calculations appear here for quick reuse.</p>
        ) : (
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {tape.map((item, idx) => (
              <button
                key={`${item.expr}-${idx}`}
                type="button"
                onClick={() => setExpr(item.ans)}
                className="w-full py-2.5 text-left hover:opacity-75 transition-opacity"
              >
                <div className="text-xs font-mono text-neutral-500 truncate">{item.expr}</div>
                <div className="text-sm font-mono font-semibold tabular-nums">= {item.ans}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const PercentageCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [a1, setA1] = useState('15');
  const [b1, setB1] = useState('240');
  const [a2, setA2] = useState('45');
  const [b2, setB2] = useState('180');
  const [a3, setA3] = useState('120');
  const [b3, setB3] = useState('150');

  const r1 = (Number(a1) / 100) * Number(b1);
  const r2 = Number(b2) !== 0 ? (Number(a2) / Number(b2)) * 100 : NaN;
  const r3 = Number(a3) !== 0 ? ((Number(b3) - Number(a3)) / Math.abs(Number(a3))) * 100 : NaN;

  const summary = `1) ${a1}% of ${b1} = ${r1.toFixed(4)}\n2) ${a2} is ${Number.isFinite(r2) ? r2.toFixed(2) : '—'}% of ${b2}\n3) Change from ${a3} to ${b3} = ${Number.isFinite(r3) ? `${r3 >= 0 ? '+' : ''}${r3.toFixed(2)}%` : '—'}`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">What is X%</label>
          <NumericInput allowDecimal allowNegative value={a1} onValueChange={setA1} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">of Y</label>
          <NumericInput allowDecimal allowNegative value={b1} onValueChange={setB1} className={`${MonoInputClass} font-mono`} />
        </div>
        <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono font-semibold tabular-nums flex items-center justify-between">
          <span className="text-xs opacity-70">Result</span>
          <span>{Number.isFinite(r1) ? Number(r1.toFixed(4)) : '—'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-4 border-t border-black/10 dark:border-white/10">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Value X</label>
          <NumericInput allowDecimal allowNegative value={a2} onValueChange={setA2} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">is what % of Y</label>
          <NumericInput allowDecimal allowNegative value={b2} onValueChange={setB2} className={`${MonoInputClass} font-mono`} />
        </div>
        <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-neutral-200 dark:bg-neutral-800 font-mono font-semibold tabular-nums flex items-center justify-between">
          <span className="text-xs text-neutral-500">Share</span>
          <span>{Number.isFinite(r2) ? `${r2.toFixed(2)}%` : '—'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end pt-4 border-t border-black/10 dark:border-white/10">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">From Initial</label>
          <NumericInput allowDecimal allowNegative value={a3} onValueChange={setA3} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">To Final</label>
          <NumericInput allowDecimal allowNegative value={b3} onValueChange={setB3} className={`${MonoInputClass} font-mono`} />
        </div>
        <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-neutral-200 dark:bg-neutral-800 font-mono font-semibold tabular-nums flex items-center justify-between">
          <span className="text-xs text-neutral-500">Change</span>
          <span>{Number.isFinite(r3) ? `${r3 >= 0 ? '+' : ''}${r3.toFixed(2)}%` : '—'}</span>
        </div>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="Percentage Calculation"
        onReset={() => {
          setA1('15'); setB1('240'); setA2('45'); setB2('180'); setA3('120'); setB3('150');
        }}
        extra={
          <button
            type="button"
            onClick={() => onLogHistory(`${a1}% of ${b1} = ${r1.toFixed(2)}`)}
            className={MonoButtonSecondary}
          >
            Save to History
          </button>
        }
      />
    </div>
  );
};

const AgeAndDateDiffCalculator: React.FC<ToolRuntimeProps & { mode: 'age' | 'diff' }> = ({
  mode,
  onLogHistory,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [dateA, setDateA] = useState(mode === 'age' ? '1998-06-15' : '2026-01-01');
  const [dateB, setDateB] = useState(today);

  const stats = useMemo(() => {
    const start = new Date(`${dateA}T00:00:00`);
    const end = new Date(`${dateB}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
    const swapped = start > end;
    const d1 = swapped ? end : start;
    const d2 = swapped ? start : end;

    let years = d2.getFullYear() - d1.getFullYear();
    let months = d2.getMonth() - d1.getMonth();
    let days = d2.getDate() - d1.getDate();

    if (days < 0) {
      const prevMonthDays = new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
      days += prevMonthDays;
      months -= 1;
    }
    if (months < 0) {
      months += 12;
      years -= 1;
    }

    const totalDays = Math.round((d2.getTime() - d1.getTime()) / 86400000);
    let workDays = 0;
    if (totalDays <= 40000) {
      const cur = new Date(d1);
      while (cur <= d2) {
        const wd = cur.getDay();
        if (wd !== 0 && wd !== 6) workDays++;
        cur.setDate(cur.getDate() + 1);
      }
    }

    let nextBirthdayDays = 0;
    if (mode === 'age') {
      const next = new Date(d2.getFullYear(), d1.getMonth(), d1.getDate());
      if (next <= d2) next.setFullYear(d2.getFullYear() + 1);
      nextBirthdayDays = Math.ceil((next.getTime() - d2.getTime()) / 86400000);
    }

    return { years, months, days, totalDays, weeks: Math.floor(totalDays / 7), workDays, nextBirthdayDays, swapped };
  }, [dateA, dateB, mode]);

  const resultStr = stats
    ? `${stats.years} years, ${stats.months} months, ${stats.days} days (${stats.totalDays.toLocaleString()} total days)`
    : '';

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">
            {mode === 'age' ? 'Date of Birth' : 'Start Date'}
          </label>
          <input type="date" value={dateA} onChange={(e) => setDateA(e.target.value)} className={MonoInputClass} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">
            {mode === 'age' ? 'Calculate Age As Of' : 'End Date'}
          </label>
          <input type="date" value={dateB} onChange={(e) => setDateB(e.target.value)} className={MonoInputClass} />
        </div>
      </div>

      {stats && (
        <>
          <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">{mode === 'age' ? 'Exact Age' : 'Exact Difference'}</div>
            <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums">
              {stats.years}y · {stats.months}m · {stats.days}d
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">Total Days</div>
              <div className="mt-1 font-mono font-semibold tabular-nums">{stats.totalDays.toLocaleString()}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">Total Weeks</div>
              <div className="mt-1 font-mono font-semibold tabular-nums">{stats.weeks.toLocaleString()}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">Working Days</div>
              <div className="mt-1 font-mono font-semibold tabular-nums">{stats.workDays.toLocaleString()}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">{mode === 'age' ? 'Next Birthday' : 'Total Hours'}</div>
              <div className="mt-1 font-mono font-semibold tabular-nums">
                {mode === 'age' ? `${stats.nextBirthdayDays} days` : (stats.totalDays * 24).toLocaleString()}
              </div>
            </div>
          </div>
        </>
      )}

      <ResultActionBar
        copyText={resultStr}
        shareTitle={mode === 'age' ? 'Age Calculation' : 'Date Difference'}
        onReset={() => {
          setDateA(mode === 'age' ? '1998-06-15' : '2026-01-01');
          setDateB(today);
        }}
        extra={
          stats ? (
            <button type="button" onClick={() => onLogHistory(resultStr)} className={MonoButtonSecondary}>
              Save to History
            </button>
          ) : null
        }
      />
    </div>
  );
};

const BmiCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric');
  const [weight, setWeight] = useState('70');
  const [height, setHeight] = useState('175');
  const [feet, setFeet] = useState('5');
  const [inches, setInches] = useState('9');

  const weightKg = unit === 'metric' ? Number(weight) : Number(weight) * 0.45359237;
  const heightM = unit === 'metric' ? Number(height) / 100 : (Number(feet) * 12 + Number(inches)) * 0.0254;
  const bmi = weightKg > 0 && heightM > 0 ? weightKg / (heightM * heightM) : NaN;

  const category = !Number.isFinite(bmi)
    ? '—'
    : bmi < 18.5
      ? 'Underweight'
      : bmi < 25
        ? 'Normal weight'
        : bmi < 30
          ? 'Overweight'
          : 'Obese';

  const minHealthyKg = heightM > 0 ? 18.5 * heightM * heightM : 0;
  const maxHealthyKg = heightM > 0 ? 24.9 * heightM * heightM : 0;
  const summary = Number.isFinite(bmi)
    ? `BMI: ${bmi.toFixed(1)} (${category}) · Healthy range: ${minHealthyKg.toFixed(1)}–${maxHealthyKg.toFixed(1)} kg`
    : '';

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
        {(['metric', 'imperial'] as const).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
              unit === u ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {u}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Weight ({unit === 'metric' ? 'kg' : 'lbs'})</label>
          <NumericInput allowDecimal allowNegative={false} value={weight} onValueChange={setWeight} className={`${MonoInputClass} font-mono`} />
        </div>
        {unit === 'metric' ? (
          <div>
            <label className="block text-xs text-neutral-500 mb-1.5">Height (cm)</label>
            <NumericInput allowDecimal allowNegative={false} value={height} onValueChange={setHeight} className={`${MonoInputClass} font-mono`} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-500 mb-1.5">Feet</label>
              <NumericInput allowDecimal={false} allowNegative={false} value={feet} onValueChange={setFeet} className={`${MonoInputClass} font-mono`} />
            </div>
            <div>
              <label className="block text-xs text-neutral-500 mb-1.5">Inches</label>
              <NumericInput allowDecimal={false} allowNegative={false} value={inches} onValueChange={setInches} className={`${MonoInputClass} font-mono`} />
            </div>
          </div>
        )}
      </div>

      {Number.isFinite(bmi) && (
        <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs opacity-70">Body Mass Index</div>
            <div className="font-mono text-3xl font-bold tabular-nums">{bmi.toFixed(1)}</div>
          </div>
          <div className="sm:text-right">
            <div className="text-sm font-semibold">{category}</div>
            <div className="text-xs opacity-75 font-mono tabular-nums">
              Healthy: {minHealthyKg.toFixed(1)} – {maxHealthyKg.toFixed(1)} kg
            </div>
          </div>
        </div>
      )}

      <ResultActionBar
        copyText={summary}
        shareTitle="BMI Calculation"
        onReset={() => { setWeight('70'); setHeight('175'); setFeet('5'); setInches('9'); }}
        extra={
          summary ? (
            <button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>
              Save to History
            </button>
          ) : null
        }
      />
    </div>
  );
};

const EmiAndLoanCalculator: React.FC<ToolRuntimeProps & { showSchedule?: boolean }> = ({
  showSchedule = false,
  onLogHistory,
}) => {
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('8.5');
  const [years, setYears] = useState('5');

  const P = Number(principal);
  const annualRate = Number(rate);
  const months = Math.max(1, Math.round(Number(years) * 12));
  const r = annualRate / 12 / 100;

  const emi = P > 0 && months > 0 ? (r === 0 ? P / months : (P * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)) : NaN;
  const totalPayment = emi * months;
  const totalInterest = totalPayment - P;

  const schedule = useMemo(() => {
    if (!showSchedule || !Number.isFinite(emi) || P <= 0) return [];
    let balance = P;
    const rows: Array<{ year: number; principalPaid: number; interestPaid: number; balance: number }> = [];
    const totalYears = Math.ceil(months / 12);
    for (let yr = 1; yr <= Math.min(totalYears, 40); yr++) {
      let yrPrincipal = 0;
      let yrInterest = 0;
      for (let m = 0; m < 12 && balance > 0.01; m++) {
        const interest = balance * r;
        const princ = Math.min(balance, emi - interest);
        yrInterest += interest;
        yrPrincipal += princ;
        balance = Math.max(0, balance - princ);
      }
      rows.push({ year: yr, principalPaid: yrPrincipal, interestPaid: yrInterest, balance });
    }
    return rows;
  }, [showSchedule, emi, P, months, r]);

  const summary = Number.isFinite(emi)
    ? `EMI: ${emi.toFixed(2)}/mo · Total Interest: ${totalInterest.toFixed(2)} · Total Payable: ${totalPayment.toFixed(2)}`
    : '';

  return (
    <div className="space-y-5">
      <div className={`${MonoSurface} space-y-5`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-neutral-500 mb-1.5">Loan Principal</label>
            <NumericInput allowDecimal allowNegative={false} value={principal} onValueChange={setPrincipal} className={`${MonoInputClass} font-mono`} />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 mb-1.5">Annual Interest (%)</label>
            <NumericInput allowDecimal allowNegative={false} value={rate} onValueChange={setRate} className={`${MonoInputClass} font-mono`} />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 mb-1.5">Tenure (Years)</label>
            <NumericInput allowDecimal allowNegative={false} value={years} onValueChange={setYears} className={`${MonoInputClass} font-mono`} />
          </div>
        </div>

        {Number.isFinite(emi) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
              <div className="text-xs opacity-70">Monthly EMI</div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                {emi.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">Total Interest</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {totalInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
              <div className="text-xs text-neutral-500">Total Payable</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {totalPayment.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        )}

        <ResultActionBar
          copyText={summary}
          shareTitle={showSchedule ? 'Loan Amortization' : 'EMI Calculation'}
          onReset={() => { setPrincipal('500000'); setRate('8.5'); setYears('5'); }}
          extra={summary ? <button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button> : null}
        />
      </div>

      {showSchedule && schedule.length > 0 && (
        <div className={`${MonoSurface} overflow-x-auto`}>
          <h2 className="text-sm font-semibold mb-3">Yearly Amortization Schedule</h2>
          <table className="w-full text-xs sm:text-sm font-mono tabular-nums">
            <thead>
              <tr className="border-b border-black/10 dark:border-white/10 text-neutral-500 text-left">
                <th className="py-2 pr-3">Year</th>
                <th className="py-2 pr-3 text-right">Principal</th>
                <th className="py-2 pr-3 text-right">Interest</th>
                <th className="py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/8 dark:divide-white/8">
              {schedule.map((row) => (
                <tr key={row.year}>
                  <td className="py-2 pr-3">Year {row.year}</td>
                  <td className="py-2 pr-3 text-right">{row.principalPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                  <td className="py-2 pr-3 text-right">{row.interestPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                  <td className="py-2 text-right font-semibold">{row.balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const GstCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [amount, setAmount] = useState('1000');
  const [gstRate, setGstRate] = useState('18');
  const [mode, setMode] = useState<'add' | 'remove'>('add');

  const val = Number(amount);
  const rate = Number(gstRate);
  const net = mode === 'add' ? val : val / (1 + rate / 100);
  const gstAmt = mode === 'add' ? (val * rate) / 100 : val - net;
  const gross = mode === 'add' ? val + gstAmt : val;
  const summary = `Net: ${net.toFixed(2)} | GST (${rate}%): ${gstAmt.toFixed(2)} (CGST ${(gstAmt / 2).toFixed(2)} + SGST ${(gstAmt / 2).toFixed(2)}) | Gross: ${gross.toFixed(2)}`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => setMode('add')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${mode === 'add' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-600 dark:text-neutral-400'}`}
          >
            Add GST (Exclusive)
          </button>
          <button
            type="button"
            onClick={() => setMode('remove')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${mode === 'remove' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-600 dark:text-neutral-400'}`}
          >
            Remove GST (Inclusive)
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {['3', '5', '12', '18', '28'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setGstRate(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                gstRate === r
                  ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                  : 'border-black/15 dark:border-white/15'
              }`}
            >
              {r}%
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Amount</label>
          <NumericInput allowDecimal allowNegative={false} value={amount} onValueChange={setAmount} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">GST Rate (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={gstRate} onValueChange={setGstRate} className={`${MonoInputClass} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">Net Price</div>
          <div className="mt-1 font-mono font-semibold tabular-nums">{net.toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">CGST ({rate / 2}%)</div>
          <div className="mt-1 font-mono font-semibold tabular-nums">{(gstAmt / 2).toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">SGST ({rate / 2}%)</div>
          <div className="mt-1 font-mono font-semibold tabular-nums">{(gstAmt / 2).toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <div className="text-xs opacity-70">Gross Total</div>
          <div className="mt-1 font-mono font-bold tabular-nums">{gross.toFixed(2)}</div>
        </div>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="GST Calculation"
        onReset={() => { setAmount('1000'); setGstRate('18'); setMode('add'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

const DiscountCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [price, setPrice] = useState('250');
  const [disc1, setDisc1] = useState('20');
  const [disc2, setDisc2] = useState('0');
  const [tax, setTax] = useState('0');

  const p = Number(price);
  const after1 = p * (1 - Number(disc1) / 100);
  const after2 = after1 * (1 - Number(disc2) / 100);
  const saved = p - after2;
  const finalPrice = after2 * (1 + Number(tax) / 100);
  const summary = `Final: ${finalPrice.toFixed(2)} (Saved ${saved.toFixed(2)} from ${p.toFixed(2)})`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Original Price</label>
          <NumericInput allowDecimal allowNegative={false} value={price} onValueChange={setPrice} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Discount (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={disc1} onValueChange={setDisc1} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Extra Off (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={disc2} onValueChange={setDisc2} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Sales Tax (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={tax} onValueChange={setTax} className={`${MonoInputClass} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <div className="text-xs opacity-70">Final Price</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{finalPrice.toFixed(2)}</div>
        </div>
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">You Save</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">{saved.toFixed(2)}</div>
        </div>
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">Effective Discount</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {p > 0 ? `${((saved / p) * 100).toFixed(2)}%` : '0%'}
          </div>
        </div>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="Discount Calculation"
        onReset={() => { setPrice('250'); setDisc1('20'); setDisc2('0'); setTax('0'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

const ProfitLossCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [cost, setCost] = useState('400');
  const [sell, setSell] = useState('520');
  const [qty, setQty] = useState('1');

  const c = Number(cost) * Number(qty);
  const s = Number(sell) * Number(qty);
  const diff = s - c;
  const markup = c > 0 ? (diff / c) * 100 : 0;
  const margin = s > 0 ? (diff / s) * 100 : 0;
  const label = diff >= 0 ? 'Net Profit' : 'Net Loss';
  const summary = `${label}: ${Math.abs(diff).toFixed(2)} | Markup: ${markup.toFixed(2)}% | Margin: ${margin.toFixed(2)}%`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Cost Price (per unit)</label>
          <NumericInput allowDecimal allowNegative={false} value={cost} onValueChange={setCost} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Selling Price (per unit)</label>
          <NumericInput allowDecimal allowNegative={false} value={sell} onValueChange={setSell} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Quantity</label>
          <NumericInput allowDecimal={false} allowNegative={false} value={qty} onValueChange={setQty} className={`${MonoInputClass} font-mono`} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <div className="text-xs opacity-70">{label}</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{Math.abs(diff).toFixed(2)}</div>
        </div>
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">Profit Margin</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">{margin.toFixed(2)}%</div>
        </div>
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">Markup on Cost</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums">{markup.toFixed(2)}%</div>
        </div>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="Profit & Loss"
        onReset={() => { setCost('400'); setSell('520'); setQty('1'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

const InterestCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [principal, setPrincipal] = useState('10000');
  const [rate, setRate] = useState('7');
  const [years, setYears] = useState('5');
  const [freq, setFreq] = useState('12');

  const P = Number(principal);
  const r = Number(rate) / 100;
  const t = Number(years);
  const n = Number(freq);

  const simpleInterest = P * r * t;
  const simpleTotal = P + simpleInterest;
  const compoundTotal = P * Math.pow(1 + r / n, n * t);
  const compoundInterest = compoundTotal - P;

  const summary = `Simple: ${simpleTotal.toFixed(2)} (+${simpleInterest.toFixed(2)}) | Compound: ${compoundTotal.toFixed(2)} (+${compoundInterest.toFixed(2)})`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Principal</label>
          <NumericInput allowDecimal allowNegative={false} value={principal} onValueChange={setPrincipal} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Annual Rate (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={rate} onValueChange={setRate} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Time (Years)</label>
          <NumericInput allowDecimal allowNegative={false} value={years} onValueChange={setYears} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Compounding</label>
          <select value={freq} onChange={(e) => setFreq(e.target.value)} className={MonoInputClass}>
            <option value="1">Annually (1x)</option>
            <option value="2">Semi-Annually (2x)</option>
            <option value="4">Quarterly (4x)</option>
            <option value="12">Monthly (12x)</option>
            <option value="365">Daily (365x)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500">Simple Interest Total</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{simpleTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
          <div className="text-xs font-mono text-neutral-500 mt-1">Interest earned: +{simpleInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
        <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <div className="text-xs opacity-70">Compound Interest Total</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums">{compoundTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
          <div className="text-xs font-mono opacity-80 mt-1">Interest earned: +{compoundInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="Interest Comparison"
        onReset={() => { setPrincipal('10000'); setRate('7'); setYears('5'); setFreq('12'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

const SalaryCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [amount, setAmount] = useState('72000');
  const [basis, setBasis] = useState<'annual' | 'monthly' | 'hourly'>('annual');
  const [hoursPerWeek, setHoursPerWeek] = useState('40');
  const [taxRate, setTaxRate] = useState('18');

  const hrs = Math.max(1, Number(hoursPerWeek));
  const annualGross =
    basis === 'annual' ? Number(amount) : basis === 'monthly' ? Number(amount) * 12 : Number(amount) * hrs * 52;
  const netFactor = 1 - Math.max(0, Math.min(95, Number(taxRate))) / 100;
  const annualNet = annualGross * netFactor;

  const rows = [
    { period: 'Annual', gross: annualGross, net: annualNet },
    { period: 'Monthly', gross: annualGross / 12, net: annualNet / 12 },
    { period: 'Bi-Weekly', gross: annualGross / 26, net: annualNet / 26 },
    { period: 'Weekly', gross: annualGross / 52, net: annualNet / 52 },
    { period: 'Daily (5d/wk)', gross: annualGross / 260, net: annualNet / 260 },
    { period: 'Hourly', gross: annualGross / (hrs * 52), net: annualNet / (hrs * 52) },
  ];

  const summary = `Gross Annual: ${annualGross.toFixed(2)} | Net Annual: ${annualNet.toFixed(2)} | Net Monthly: ${(annualNet / 12).toFixed(2)}`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Pay Amount</label>
          <NumericInput allowDecimal allowNegative={false} value={amount} onValueChange={setAmount} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Pay Period</label>
          <select value={basis} onChange={(e) => setBasis(e.target.value as 'annual' | 'monthly' | 'hourly')} className={MonoInputClass}>
            <option value="annual">Annual</option>
            <option value="monthly">Monthly</option>
            <option value="hourly">Hourly</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Hours / Week</label>
          <NumericInput allowDecimal allowNegative={false} value={hoursPerWeek} onValueChange={setHoursPerWeek} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1.5">Est. Tax / Ded. (%)</label>
          <NumericInput allowDecimal allowNegative={false} value={taxRate} onValueChange={setTaxRate} className={`${MonoInputClass} font-mono`} />
        </div>
      </div>

      <table className="w-full text-sm font-mono tabular-nums">
        <thead>
          <tr className="border-b border-black/10 dark:border-white/10 text-xs text-neutral-500 text-left">
            <th className="py-2">Period</th>
            <th className="py-2 text-right">Gross</th>
            <th className="py-2 text-right">Take-Home (Net)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/8 dark:divide-white/8">
          {rows.map((r) => (
            <tr key={r.period}>
              <td className="py-2.5 font-sans text-neutral-600 dark:text-neutral-400">{r.period}</td>
              <td className="py-2.5 text-right">{r.gross.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
              <td className="py-2.5 text-right font-semibold">{r.net.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ResultActionBar
        copyText={summary}
        shareTitle="Salary Breakdown"
        onReset={() => { setAmount('72000'); setBasis('annual'); setHoursPerWeek('40'); setTaxRate('18'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

const UnitPriceCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [priceA, setPriceA] = useState('4.99');
  const [qtyA, setQtyA] = useState('500');
  const [priceB, setPriceB] = useState('8.49');
  const [qtyB, setQtyB] = useState('1000');
  const [unit, setUnit] = useState('g');

  const uA = Number(qtyA) > 0 ? Number(priceA) / Number(qtyA) : NaN;
  const uB = Number(qtyB) > 0 ? Number(priceB) / Number(qtyB) : NaN;
  const winner = Number.isFinite(uA) && Number.isFinite(uB) ? (uA < uB ? 'Option A' : uB < uA ? 'Option B' : 'Equal Value') : '—';
  const savingsPct =
    Number.isFinite(uA) && Number.isFinite(uB) && Math.max(uA, uB) > 0
      ? ((Math.abs(uA - uB) / Math.max(uA, uB)) * 100).toFixed(1)
      : '0';

  const summary = `Option A: ${(uA * 100).toFixed(3)} / 100${unit} vs Option B: ${(uB * 100).toFixed(3)} / 100${unit} → Best value: ${winner} (${savingsPct}% cheaper)`;

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex items-center gap-3">
        <label className="text-xs text-neutral-500">Unit label</label>
        <select value={unit} onChange={(e) => setUnit(e.target.value)} className={`${MonoInputClass} max-w-[140px]`}>
          <option value="g">Grams (g)</option>
          <option value="ml">Milliliters (ml)</option>
          <option value="oz">Ounces (oz)</option>
          <option value="pcs">Pieces (pcs)</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-black/12 dark:border-white/14 space-y-3">
          <div className="text-sm font-semibold">Option A</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Price</label>
              <NumericInput allowDecimal allowNegative={false} value={priceA} onValueChange={setPriceA} className={`${MonoInputClass} font-mono`} />
            </div>
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Quantity ({unit})</label>
              <NumericInput allowDecimal allowNegative={false} value={qtyA} onValueChange={setQtyA} className={`${MonoInputClass} font-mono`} />
            </div>
          </div>
          <div className="text-xs font-mono text-neutral-500 tabular-nums">
            Per 100 {unit}: <strong className="text-black dark:text-white">{Number.isFinite(uA) ? (uA * 100).toFixed(4) : '—'}</strong>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-black/12 dark:border-white/14 space-y-3">
          <div className="text-sm font-semibold">Option B</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Price</label>
              <NumericInput allowDecimal allowNegative={false} value={priceB} onValueChange={setPriceB} className={`${MonoInputClass} font-mono`} />
            </div>
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Quantity ({unit})</label>
              <NumericInput allowDecimal allowNegative={false} value={qtyB} onValueChange={setQtyB} className={`${MonoInputClass} font-mono`} />
            </div>
          </div>
          <div className="text-xs font-mono text-neutral-500 tabular-nums">
            Per 100 {unit}: <strong className="text-black dark:text-white">{Number.isFinite(uB) ? (uB * 100).toFixed(4) : '—'}</strong>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black flex items-center justify-between">
        <span className="text-sm font-semibold">Best Deal: {winner}</span>
        <span className="font-mono text-sm tabular-nums">{savingsPct}% lower unit cost</span>
      </div>

      <ResultActionBar
        copyText={summary}
        shareTitle="Unit Price Comparison"
        onReset={() => { setPriceA('4.99'); setQtyA('500'); setPriceB('8.49'); setQtyB('1000'); }}
        extra={<button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonSecondary}>Save to History</button>}
      />
    </div>
  );
};

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const FractionCalculator: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [n1, setN1] = useState('3');
  const [d1, setD1] = useState('4');
  const [op, setOp] = useState<'+' | '-' | '*' | '/'>('+');
  const [n2, setN2] = useState('2');
  const [d2, setD2] = useState('5');

  const computed = useMemo(() => {
    const a = Math.trunc(Number(n1));
    const b = Math.trunc(Number(d1));
    const c = Math.trunc(Number(n2));
    const d = Math.trunc(Number(d2));
    if (!b || !d || Number.isNaN(a) || Number.isNaN(c)) return { error: 'Denominators must be non-zero integers.' };
    if (op === '/' && c === 0) return { error: 'Cannot divide by zero.' };

    let num = 0;
    let den = 1;
    if (op === '+') { num = a * d + c * b; den = b * d; }
    else if (op === '-') { num = a * d - c * b; den = b * d; }
    else if (op === '*') { num = a * c; den = b * d; }
    else { num = a * d; den = b * c; }

    if (den < 0) { num = -num; den = -den; }
    const g = gcd(num, den);
    num /= g;
    den /= g;
    const whole = Math.trunc(num / den);
    const rem = Math.abs(num % den);
    const mixed = Math.abs(num) >= den && rem !== 0 ? `${whole} ${rem}/${den}` : den === 1 ? `${num}` : `${num}/${den}`;
    return { num, den, mixed, decimal: num / den, error: '' };
  }, [n1, d1, op, n2, d2]);

  const summary = !computed.error
    ? `${n1}/${d1} ${op} ${n2}/${d2} = ${computed.num}/${computed.den} (${computed.mixed}, decimal ${computed.decimal?.toFixed(6)})`
    : '';

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-4 items-center">
        <div className="space-y-2">
          <NumericInput allowDecimal={false} allowNegative value={n1} onValueChange={setN1} className={`${MonoInputClass} font-mono text-center`} placeholder="Numerator" />
          <div className="h-[2px] bg-black dark:bg-white rounded-full" />
          <NumericInput allowDecimal={false} allowNegative value={d1} onValueChange={setD1} className={`${MonoInputClass} font-mono text-center`} placeholder="Denominator" />
        </div>

        <div className="flex sm:flex-col gap-1.5 justify-center">
          {(['+', '-', '*', '/'] as const).map((symbol) => (
            <button
              key={symbol}
              type="button"
              onClick={() => setOp(symbol)}
              className={`min-w-[44px] min-h-[40px] rounded-xl font-mono text-base font-semibold ${
                op === symbol ? 'bg-black text-white dark:bg-white dark:text-black' : 'border border-black/15 dark:border-white/15'
              }`}
            >
              {symbol === '*' ? '×' : symbol === '/' ? '÷' : symbol}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <NumericInput allowDecimal={false} allowNegative value={n2} onValueChange={setN2} className={`${MonoInputClass} font-mono text-center`} placeholder="Numerator" />
          <div className="h-[2px] bg-black dark:bg-white rounded-full" />
          <NumericInput allowDecimal={false} allowNegative value={d2} onValueChange={setD2} className={`${MonoInputClass} font-mono text-center`} placeholder="Denominator" />
        </div>
      </div>

      {computed.error ? (
        <p className="text-sm text-neutral-500">{computed.error}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">Simplified Fraction</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {computed.den === 1 ? computed.num : `${computed.num}/${computed.den}`}
            </div>
          </div>
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">Mixed Form</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums">{computed.mixed}</div>
          </div>
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">Decimal</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums">{computed.decimal?.toFixed(6)}</div>
          </div>
        </div>
      )}

      <ResultActionBar
        copyText={summary}
        shareTitle="Fraction Calculation"
        onReset={() => { setN1('3'); setD1('4'); setOp('+'); setN2('2'); setD2('5'); }}
        extra={summary ? <button type="button" onClick={() => onLogHistory(summary)} className={MonoButtonPrimary}>Log</button> : null}
      />
    </div>
  );
};

export const CalculatorsToolView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'standard-calculator': return <KeypadCalculator {...props} scientific={false} />;
    case 'scientific-calculator': return <KeypadCalculator {...props} scientific={true} />;
    case 'percentage-calculator': return <PercentageCalculator {...props} />;
    case 'age-calculator': return <AgeAndDateDiffCalculator {...props} mode="age" />;
    case 'date-difference-calculator': return <AgeAndDateDiffCalculator {...props} mode="diff" />;
    case 'bmi-calculator': return <BmiCalculator {...props} />;
    case 'emi-calculator': return <EmiAndLoanCalculator {...props} showSchedule={false} />;
    case 'loan-calculator': return <EmiAndLoanCalculator {...props} showSchedule={true} />;
    case 'gst-calculator': return <GstCalculator {...props} />;
    case 'discount-calculator': return <DiscountCalculator {...props} />;
    case 'profit-loss-calculator': return <ProfitLossCalculator {...props} />;
    case 'interest-calculator': return <InterestCalculator {...props} />;
    case 'salary-calculator': return <SalaryCalculator {...props} />;
    case 'unit-price-calculator': return <UnitPriceCalculator {...props} />;
    case 'fraction-calculator': return <FractionCalculator {...props} />;
    default: return null;
  }
};
