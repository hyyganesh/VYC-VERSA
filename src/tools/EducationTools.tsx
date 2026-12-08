import React, { useMemo, useState } from 'react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { ToolRuntimeProps } from '../types/tool';
import { isValidNumericInput } from '../utils/numericInput';

// All 118 chemical elements: [atomicNumber, symbol, name, atomicMass, category]
const ELEMENTS: Array<[number, string, string, string, string]> = [
  [1,'H','Hydrogen','1.008','Nonmetal'],[2,'He','Helium','4.0026','Noble Gas'],
  [3,'Li','Lithium','6.94','Alkali Metal'],[4,'Be','Beryllium','9.0122','Alkaline Earth'],[5,'B','Boron','10.81','Metalloid'],[6,'C','Carbon','12.011','Nonmetal'],[7,'N','Nitrogen','14.007','Nonmetal'],[8,'O','Oxygen','15.999','Nonmetal'],[9,'F','Fluorine','18.998','Halogen'],[10,'Ne','Neon','20.180','Noble Gas'],
  [11,'Na','Sodium','22.990','Alkali Metal'],[12,'Mg','Magnesium','24.305','Alkaline Earth'],[13,'Al','Aluminum','26.982','Post-Transition'],[14,'Si','Silicon','28.085','Metalloid'],[15,'P','Phosphorus','30.974','Nonmetal'],[16,'S','Sulfur','32.06','Nonmetal'],[17,'Cl','Chlorine','35.45','Halogen'],[18,'Ar','Argon','39.948','Noble Gas'],
  [19,'K','Potassium','39.098','Alkali Metal'],[20,'Ca','Calcium','40.078','Alkaline Earth'],[21,'Sc','Scandium','44.956','Transition'],[22,'Ti','Titanium','47.867','Transition'],[23,'V','Vanadium','50.942','Transition'],[24,'Cr','Chromium','51.996','Transition'],[25,'Mn','Manganese','54.938','Transition'],[26,'Fe','Iron','55.845','Transition'],[27,'Co','Cobalt','58.933','Transition'],[28,'Ni','Nickel','58.693','Transition'],[29,'Cu','Copper','63.546','Transition'],[30,'Zn','Zinc','65.38','Transition'],[31,'Ga','Gallium','69.723','Post-Transition'],[32,'Ge','Germanium','72.630','Metalloid'],[33,'As','Arsenic','74.922','Metalloid'],[34,'Se','Selenium','78.971','Nonmetal'],[35,'Br','Bromine','79.904','Halogen'],[36,'Kr','Krypton','83.798','Noble Gas'],
  [37,'Rb','Rubidium','85.468','Alkali Metal'],[38,'Sr','Strontium','87.62','Alkaline Earth'],[39,'Y','Yttrium','88.906','Transition'],[40,'Zr','Zirconium','91.224','Transition'],[41,'Nb','Niobium','92.906','Transition'],[42,'Mo','Molybdenum','95.95','Transition'],[43,'Tc','Technetium','98','Transition'],[44,'Ru','Ruthenium','101.07','Transition'],[45,'Rh','Rhodium','102.91','Transition'],[46,'Pd','Palladium','106.42','Transition'],[47,'Ag','Silver','107.87','Transition'],[48,'Cd','Cadmium','112.41','Transition'],[49,'In','Indium','114.82','Post-Transition'],[50,'Sn','Tin','118.71','Post-Transition'],[51,'Sb','Antimony','121.76','Metalloid'],[52,'Te','Tellurium','127.60','Metalloid'],[53,'I','Iodine','126.90','Halogen'],[54,'Xe','Xenon','131.29','Noble Gas'],
  [55,'Cs','Cesium','132.91','Alkali Metal'],[56,'Ba','Barium','137.33','Alkaline Earth'],[57,'La','Lanthanum','138.91','Lanthanide'],[58,'Ce','Cerium','140.12','Lanthanide'],[59,'Pr','Praseodymium','140.91','Lanthanide'],[60,'Nd','Neodymium','144.24','Lanthanide'],[61,'Pm','Promethium','145','Lanthanide'],[62,'Sm','Samarium','150.36','Lanthanide'],[63,'Eu','Europium','151.96','Lanthanide'],[64,'Gd','Gadolinium','157.25','Lanthanide'],[65,'Tb','Terbium','158.93','Lanthanide'],[66,'Dy','Dysprosium','162.50','Lanthanide'],[67,'Ho','Holmium','164.93','Lanthanide'],[68,'Er','Erbium','167.26','Lanthanide'],[69,'Tm','Thulium','168.93','Lanthanide'],[70,'Yb','Ytterbium','173.05','Lanthanide'],[71,'Lu','Lutetium','174.97','Lanthanide'],[72,'Hf','Hafnium','178.49','Transition'],[73,'Ta','Tantalum','180.95','Transition'],[74,'W','Tungsten','183.84','Transition'],[75,'Re','Rhenium','186.21','Transition'],[76,'Os','Osmium','190.23','Transition'],[77,'Ir','Iridium','192.22','Transition'],[78,'Pt','Platinum','195.08','Transition'],[79,'Au','Gold','196.97','Transition'],[80,'Hg','Mercury','200.59','Transition'],[81,'Tl','Thallium','204.38','Post-Transition'],[82,'Pb','Lead','207.2','Post-Transition'],[83,'Bi','Bismuth','208.98','Post-Transition'],[84,'Po','Polonium','209','Metalloid'],[85,'At','Astatine','210','Halogen'],[86,'Rn','Radon','222','Noble Gas'],
  [87,'Fr','Francium','223','Alkali Metal'],[88,'Ra','Radium','226','Alkaline Earth'],[89,'Ac','Actinium','227','Actinide'],[90,'Th','Thorium','232.04','Actinide'],[91,'Pa','Protactinium','231.04','Actinide'],[92,'U','Uranium','238.03','Actinide'],[93,'Np','Neptunium','237','Actinide'],[94,'Pu','Plutonium','244','Actinide'],[95,'Am','Americium','243','Actinide'],[96,'Cm','Curium','247','Actinide'],[97,'Bk','Berkelium','247','Actinide'],[98,'Cf','Californium','251','Actinide'],[99,'Es','Einsteinium','252','Actinide'],[100,'Fm','Fermium','257','Actinide'],[101,'Md','Mendelevium','258','Actinide'],[102,'No','Nobelium','259','Actinide'],[103,'Lr','Lawrencium','266','Actinide'],[104,'Rf','Rutherfordium','267','Transition'],[105,'Db','Dubnium','268','Transition'],[106,'Sg','Seaborgium','269','Transition'],[107,'Bh','Bohrium','270','Transition'],[108,'Hs','Hassium','277','Transition'],[109,'Mt','Meitnerium','278','Transition'],[110,'Ds','Darmstadtium','281','Transition'],[111,'Rg','Roentgenium','282','Transition'],[112,'Cn','Copernicium','285','Transition'],[113,'Nh','Nihonium','286','Post-Transition'],[114,'Fl','Flerovium','289','Post-Transition'],[115,'Mc','Moscovium','290','Post-Transition'],[116,'Lv','Livermorium','293','Post-Transition'],[117,'Ts','Tennessine','294','Halogen'],[118,'Og','Oganesson','294','Noble Gas'],
];

const FORMULAS = [
  { group: 'Physics', name: 'Newton’s Second Law', formula: 'F = m × a', note: 'Force (N) = mass (kg) × acceleration (m/s²)' },
  { group: 'Physics', name: 'Kinetic Energy', formula: 'KE = ½ m v²', note: 'Energy in Joules' },
  { group: 'Physics', name: 'Potential Energy', formula: 'PE = m × g × h', note: 'g ≈ 9.80665 m/s²' },
  { group: 'Physics', name: 'Ohm’s Law', formula: 'V = I × R', note: 'Voltage = Current × Resistance' },
  { group: 'Physics', name: 'Electrical Power', formula: 'P = V × I = I²R', note: 'Power in Watts' },
  { group: 'Physics', name: 'Wave Speed', formula: 'v = f × λ', note: 'Velocity = frequency × wavelength' },
  { group: 'Physics', name: 'Ideal Gas Law', formula: 'P V = n R T', note: 'R = 8.314 J/(mol·K)' },
  { group: 'Physics', name: 'Density', formula: 'ρ = m / V', note: 'Mass per unit volume' },
  { group: 'Geometry', name: 'Circle Area', formula: 'A = π r²', note: 'Circumference C = 2πr' },
  { group: 'Geometry', name: 'Sphere Volume', formula: 'V = (4/3) π r³', note: 'Surface Area = 4πr²' },
  { group: 'Geometry', name: 'Cylinder Volume', formula: 'V = π r² h', note: 'Lateral Area = 2πrh' },
  { group: 'Geometry', name: 'Pythagorean Theorem', formula: 'a² + b² = c²', note: 'Right triangle hypotenuse' },
  { group: 'Algebra', name: 'Quadratic Formula', formula: 'x = (-b ± √(b² - 4ac)) / 2a', note: 'Discriminant Δ = b² - 4ac' },
  { group: 'Algebra', name: 'Compound Interest', formula: 'A = P (1 + r/n)^(nt)', note: 'Compounded n times/year' },
  { group: 'Units', name: 'Celsius to Fahrenheit', formula: '°F = (°C × 9/5) + 32', note: 'K = °C + 273.15' },
  { group: 'Units', name: 'Degrees to Radians', formula: 'rad = deg × (π / 180)', note: '180° = π rad' },
];

const BinaryCalculatorTool: React.FC<ToolRuntimeProps> = () => {
  const [a, setA] = useState('10110');
  const [b, setB] = useState('01101');
  const [op, setOp] = useState<'+' | '-' | '*' | '/' | 'AND' | 'OR' | 'XOR'>('+');

  const computed = useMemo(() => {
    if (!/^[01]+$/.test(a) || !/^[01]+$/.test(b)) return { error: 'Enter valid binary digits (0 and 1 only).' };
    const x = parseInt(a, 2);
    const y = parseInt(b, 2);
    let res = 0;
    if (op === '+') res = x + y;
    else if (op === '-') res = x - y;
    else if (op === '*') res = x * y;
    else if (op === '/') {
      if (y === 0) return { error: 'Cannot divide by zero.' };
      res = Math.trunc(x / y);
    } else if (op === 'AND') res = x & y;
    else if (op === 'OR') res = x | y;
    else res = x ^ y;
    const bin = (res < 0 ? '-' : '') + Math.abs(res).toString(2);
    return { error: '', bin, dec: res, hex: (res < 0 ? '-' : '') + Math.abs(res).toString(16).toUpperCase() };
  }, [a, b, op]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input type="text" value={a} onChange={(e) => setA(e.target.value.replace(/[^01]/g, ''))} placeholder="Binary A" className={`${MonoInputClass} font-mono`} />
        <select value={op} onChange={(e) => setOp(e.target.value as typeof op)} className={`${MonoInputClass} font-mono`}>
          <option value="+">ADD (+)</option>
          <option value="-">SUB (−)</option>
          <option value="*">MUL (×)</option>
          <option value="/">DIV (÷)</option>
          <option value="AND">BITWISE AND</option>
          <option value="OR">BITWISE OR</option>
          <option value="XOR">BITWISE XOR</option>
        </select>
        <input type="text" value={b} onChange={(e) => setB(e.target.value.replace(/[^01]/g, ''))} placeholder="Binary B" className={`${MonoInputClass} font-mono`} />
      </div>

      {computed.error ? (
        <p className="text-xs text-neutral-500">{computed.error}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">Binary</div>
            <div className="font-mono text-xl font-bold break-all">{computed.bin}</div>
          </div>
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">Decimal</div>
            <div className="font-mono text-xl font-semibold">{computed.dec}</div>
          </div>
          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">Hexadecimal</div>
            <div className="font-mono text-xl font-semibold">0x{computed.hex}</div>
          </div>
        </div>
      )}

      <ResultActionBar copyText={computed.bin || ''} shareTitle="Binary Result" />
    </div>
  );
};

function toRoman(num: number): string {
  const table: Array<[number, string]> = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let n = num;
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) { out += sym; n -= val; }
  }
  return out;
}

function fromRoman(str: string): number | null {
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const s = str.toUpperCase().trim();
  if (!/^[IVXLCDM]+$/.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = map[s[i]];
    const next = map[s[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total >= 1 && total <= 3999 && toRoman(total) === s ? total : null;
}

const RomanNumeralTool: React.FC<ToolRuntimeProps> = () => {
  const [arabic, setArabic] = useState('2026');
  const [roman, setRoman] = useState('MMXXVI');
  const [error, setError] = useState('');

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Arabic Integer (1 – 3999)</label>
          <NumericInput
            allowDecimal={false}
            allowNegative={false}
            value={arabic}
            onValueChange={(next) => {
              setArabic(next);
              if (!isValidNumericInput(next)) {
                setError('Enter an integer between 1 and 3999.');
                return;
              }
              const n = Math.trunc(Number(next));
              if (n >= 1 && n <= 3999) { setRoman(toRoman(n)); setError(''); }
              else setError('Enter an integer between 1 and 3999.');
            }}
            className={`${MonoInputClass} font-mono text-lg`}
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Roman Numeral</label>
          <input
            type="text"
            value={roman}
            onChange={(e) => {
              const v = e.target.value.toUpperCase();
              setRoman(v);
              const n = fromRoman(v);
              if (n !== null) { setArabic(String(n)); setError(''); }
              else setError('Not a standard Roman numeral (1–3999).');
            }}
            className={`${MonoInputClass} font-mono text-lg uppercase`}
          />
        </div>
      </div>
      {error && <p className="text-xs text-neutral-500">{error}</p>}
      <ResultActionBar copyText={`${arabic} = ${roman}`} shareTitle="Roman Numeral" />
    </div>
  );
};

const ScientificNotationTool: React.FC<ToolRuntimeProps> = () => {
  const [raw, setRaw] = useState('299792458');
  const num = Number(raw);
  const valid = raw.trim() !== '' && Number.isFinite(num);
  const [mantissa, exp] = valid ? num.toExponential(6).split('e') : ['—', '0'];
  const expInt = Number(exp);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <input type="text" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Enter decimal or e-notation (e.g. 6.022e23)" className={`${MonoInputClass} font-mono text-lg`} />
      {valid ? (
        <div className="divide-y divide-black/10 dark:divide-white/10 font-mono text-sm">
          <div className="py-3 flex justify-between"><span className="font-sans text-xs text-neutral-500">Scientific Notation</span><span>{Number(mantissa)} × 10^{expInt}</span></div>
          <div className="py-3 flex justify-between"><span className="font-sans text-xs text-neutral-500">E-Notation</span><span>{num.toExponential()}</span></div>
          <div className="py-3 flex justify-between"><span className="font-sans text-xs text-neutral-500">Standard Decimal</span><span className="break-all">{num.toLocaleString('fullwide', { maximumFractionDigits: 12 })}</span></div>
        </div>
      ) : (
        <p className="text-xs text-neutral-500">Enter a valid real number.</p>
      )}
      <ResultActionBar copyText={valid ? `${Number(mantissa)} × 10^${expInt}` : ''} shareTitle="Scientific Notation" />
    </div>
  );
};

const EquationSolverTool: React.FC<ToolRuntimeProps> = () => {
  const [mode, setMode] = useState<'quadratic' | 'linear'>('quadratic');
  const [a, setA] = useState('1');
  const [b, setB] = useState('-5');
  const [c, setC] = useState('6');

  const solution = useMemo(() => {
    if (!isValidNumericInput(a) || !isValidNumericInput(b) || !isValidNumericInput(c)) {
      return { title: '—', detail: 'Enter numeric values for a, b, and c.' };
    }
    const A = Number(a), B = Number(b), C = Number(c);
    if (mode === 'linear') {
      if (A === 0) return { title: 'No unique solution', detail: 'Coefficient a must be non-zero for ax + b = c.' };
      const x = (C - B) / A;
      return { title: `x = ${Number(x.toFixed(8))}`, detail: `Step 1: ${A}x = ${C} - (${B}) = ${C - B}\nStep 2: x = ${C - B} / ${A} = ${x}` };
    }
    if (A === 0) return { title: 'Linear equation (a = 0)', detail: B !== 0 ? `x = ${(-C / B).toFixed(6)}` : 'No solution' };
    const disc = B * B - 4 * A * C;
    if (disc > 0) {
      const r1 = (-B + Math.sqrt(disc)) / (2 * A);
      const r2 = (-B - Math.sqrt(disc)) / (2 * A);
      return { title: `x₁ = ${Number(r1.toFixed(6))},  x₂ = ${Number(r2.toFixed(6))}`, detail: `Discriminant Δ = ${disc} > 0 (Two real roots)` };
    }
    if (disc === 0) {
      const r = -B / (2 * A);
      return { title: `x = ${Number(r.toFixed(6))}`, detail: `Discriminant Δ = 0 (Repeated real root)` };
    }
    const real = -B / (2 * A);
    const imag = Math.sqrt(-disc) / (2 * A);
    return {
      title: `x = ${real.toFixed(4)} ± ${Math.abs(imag).toFixed(4)}i`,
      detail: `Discriminant Δ = ${disc} < 0 (Complex conjugate roots)`,
    };
  }, [mode, a, b, c]);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
        <button type="button" onClick={() => setMode('quadratic')} className={`px-4 py-1.5 rounded-lg text-xs font-medium ${mode === 'quadratic' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}>Quadratic (ax²+bx+c=0)</button>
        <button type="button" onClick={() => setMode('linear')} className={`px-4 py-1.5 rounded-lg text-xs font-medium ${mode === 'linear' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}>Linear (ax+b=c)</button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div><label className="block text-xs text-neutral-500 mb-1">a</label><NumericInput allowDecimal allowNegative value={a} onValueChange={setA} className={`${MonoInputClass} font-mono`} /></div>
        <div><label className="block text-xs text-neutral-500 mb-1">b</label><NumericInput allowDecimal allowNegative value={b} onValueChange={setB} className={`${MonoInputClass} font-mono`} /></div>
        <div><label className="block text-xs text-neutral-500 mb-1">c</label><NumericInput allowDecimal allowNegative value={c} onValueChange={setC} className={`${MonoInputClass} font-mono`} /></div>
      </div>

      <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
        <div className="font-mono text-xl font-bold">{solution.title}</div>
        <pre className="mt-2 text-xs font-mono opacity-80 whitespace-pre-wrap">{solution.detail}</pre>
      </div>

      <ResultActionBar copyText={`${solution.title}\n${solution.detail}`} shareTitle="Equation Solution" />
    </div>
  );
};

function isPrime(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  if (n === 2 || n === 3) return true;
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false;
  }
  return true;
}

function factorize(n: number): number[] {
  const factors: number[] = [];
  let x = n;
  let d = 2;
  while (d * d <= x) {
    while (x % d === 0) {
      factors.push(d);
      x /= d;
    }
    d = d === 2 ? 3 : d + 2;
  }
  if (x > 1) factors.push(x);
  return factors;
}

const PrimeCheckerTool: React.FC<ToolRuntimeProps> = () => {
  const [val, setVal] = useState('7919');
  const validNum = isValidNumericInput(val);
  const n = validNum ? Math.trunc(Number(val)) : NaN;
  const valid = Number.isFinite(n) && n >= 2 && n <= 1e12;
  const prime = valid ? isPrime(n) : false;
  const factors = valid ? factorize(n) : [];
  let nextP = valid ? n + 1 : 2;
  if (valid) while (!isPrime(nextP) && nextP - n < 10000) nextP++;

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <NumericInput allowDecimal={false} allowNegative={false} value={val} onValueChange={setVal} placeholder="Enter integer ≥ 2" className={`${MonoInputClass} font-mono text-lg`} />
      {valid ? (
        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black font-semibold">
            {n.toLocaleString()} is {prime ? 'a Prime Number' : 'a Composite Number'}
          </div>
          <div className="text-sm font-mono">Prime Factorization: {factors.join(' × ')}</div>
          <div className="text-xs font-mono text-neutral-500">Next Prime: {nextP.toLocaleString()}</div>
        </div>
      ) : (
        <p className="text-xs text-neutral-500">Enter an integer ≥ 2 (up to 1 trillion).</p>
      )}
      <ResultActionBar copyText={valid ? `${n}: ${prime ? 'Prime' : factors.join(' × ')}` : ''} shareTitle="Prime Check" />
    </div>
  );
};

const MultiplicationTableTool: React.FC<ToolRuntimeProps> = () => {
  const [base, setBase] = useState('12');
  const [rows, setRows] = useState('15');
  const validInputs = isValidNumericInput(base) && isValidNumericInput(rows);
  const baseNum = validInputs ? Math.trunc(Number(base)) : 0;
  const rowsNum = validInputs ? Math.min(100, Math.max(1, Math.trunc(Number(rows)))) : 0;
  const lines = validInputs
    ? Array.from({ length: rowsNum }, (_, i) => ({
        i: i + 1,
        val: baseNum * (i + 1),
      }))
    : [];

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="block text-xs text-neutral-500 mb-1">Number</label><NumericInput allowDecimal={false} allowNegative value={base} onValueChange={setBase} placeholder="12" className={`${MonoInputClass} font-mono`} /></div>
        <div><label className="block text-xs text-neutral-500 mb-1">Rows (1–100)</label><NumericInput allowDecimal={false} allowNegative={false} value={rows} onValueChange={setRows} placeholder="1–100" className={`${MonoInputClass} font-mono`} /></div>
      </div>
      {lines.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 font-mono text-sm tabular-nums">
          {lines.map((l) => (
            <div key={l.i} className="px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/10 flex justify-between">
              <span className="text-neutral-500">{baseNum} × {l.i}</span>
              <span className="font-semibold">{l.val.toLocaleString()}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-neutral-500">Enter a number and row count (1–100).</p>
      )}
      <ResultActionBar copyText={lines.map((l) => `${baseNum} × ${l.i} = ${l.val}`).join('\n')} shareTitle={`Table of ${baseNum}`} />
    </div>
  );
};

const FormulaReferenceTool: React.FC<ToolRuntimeProps> = () => {
  const [q, setQ] = useState('');
  const filtered = FORMULAS.filter((f) => `${f.group} ${f.name} ${f.formula} ${f.note}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search physics, geometry, algebra, or unit formulas..." className={MonoInputClass} />
      <div className="divide-y divide-black/10 dark:divide-white/10">
        {filtered.map((f) => (
          <div key={f.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs text-neutral-500">{f.group}</div>
              <div className="text-sm font-semibold">{f.name}</div>
              <div className="text-xs text-neutral-500">{f.note}</div>
            </div>
            <div className="font-mono text-sm sm:text-base font-semibold bg-black/5 dark:bg-white/10 px-3 py-1.5 rounded-lg self-start sm:self-center">
              {f.formula}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const PeriodicTableTool: React.FC<ToolRuntimeProps> = () => {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(ELEMENTS[5]); // Carbon

  const filtered = useMemo(
    () =>
      ELEMENTS.filter(([num, sym, name, , cat]) =>
        `${num} ${sym} ${name} ${cat}`.toLowerCase().includes(search.toLowerCase())
      ),
    [search]
  );

  return (
    <div className="space-y-5">
      <div className={`${MonoSurface} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-black text-white dark:bg-white dark:text-black flex flex-col items-center justify-center shrink-0">
            <span className="text-[10px] font-mono opacity-75">{selected[0]}</span>
            <span className="text-2xl font-bold leading-none">{selected[1]}</span>
          </div>
          <div>
            <div className="text-xs text-neutral-500">{selected[4]} · Element #{selected[0]}</div>
            <h2 className="text-xl font-bold">{selected[2]}</h2>
            <div className="text-xs font-mono text-neutral-500">Atomic Mass: {selected[3]} u</div>
          </div>
        </div>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search 118 elements..." className={`${MonoInputClass} sm:max-w-xs`} />
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-9 gap-2">
        {filtered.map((el) => {
          const isSel = el[0] === selected[0];
          return (
            <button
              key={el[0]}
              type="button"
              onClick={() => setSelected(el)}
              className={`p-2.5 rounded-xl border text-left transition-colors ${
                isSel
                  ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                  : 'border-black/12 dark:border-white/12 hover:border-black/40 dark:hover:border-white/40'
              }`}
            >
              <div className="text-[10px] font-mono opacity-65">{el[0]}</div>
              <div className="text-base font-bold leading-tight">{el[1]}</div>
              <div className="text-[10px] truncate opacity-75">{el[2]}</div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <button type="button" onClick={() => setSearch('')} className={MonoButtonSecondary}>Clear Filter</button>
      )}
    </div>
  );
};

export const EducationToolsView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'binary-calculator': return <BinaryCalculatorTool {...props} />;
    case 'roman-numeral-converter': return <RomanNumeralTool {...props} />;
    case 'scientific-notation-converter': return <ScientificNotationTool {...props} />;
    case 'equation-solver': return <EquationSolverTool {...props} />;
    case 'prime-number-checker': return <PrimeCheckerTool {...props} />;
    case 'multiplication-tables': return <MultiplicationTableTool {...props} />;
    case 'unit-formula-reference': return <FormulaReferenceTool {...props} />;
    case 'periodic-table': return <PeriodicTableTool {...props} />;
    default: return null;
  }
};
