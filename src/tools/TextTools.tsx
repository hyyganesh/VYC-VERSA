import React, { useMemo, useState } from 'react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { ClipboardManagerPanel } from '../modules/clipboard/ClipboardManagerPanel';
import { ToolRuntimeProps } from '../types/tool';

function utf8ToBase64(str: string, urlSafe = false): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

function base64ToUtf8(b64: string): string {
  let normalized = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
  while (normalized.length % 4 !== 0) normalized += '=';
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function cryptoRandomInt(max: number): number {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / max) * max;
  let val = 0;
  do {
    crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return val % max;
}

const WordOrCharCounter: React.FC<ToolRuntimeProps & { mode: 'word' | 'char' }> = ({ mode }) => {
  const [text, setText] = useState(
    'Vyc Versa brings 130 practical utilities into one crisp monochrome workspace designed for speed and offline reliability.'
  );

  const stats = useMemo(() => {
    const chars = text.length;
    const charsNoSpaces = text.replace(/\s/g, '').length;
    const bytes = new TextEncoder().encode(text).length;
    const wordsList = text.trim() ? text.trim().split(/\s+/) : [];
    const words = wordsList.length;
    const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = text.trim() ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const readingMin = words / 200;

    const freq = new Map<string, number>();
    wordsList.forEach((w) => {
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (clean.length > 2) freq.set(clean, (freq.get(clean) || 0) + 1);
    });
    const topWords = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

    return { chars, charsNoSpaces, bytes, words, sentences, paragraphs, lines, readingMin, topWords };
  }, [text]);

  const limits = [
    { label: 'SMS Segment', max: 160 },
    { label: 'X / Post', max: 280 },
    { label: 'SEO Meta Description', max: 155 },
  ];

  return (
    <div className="space-y-5">
      <div className={`${MonoSurface} space-y-4`}>
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or paste your text..."
          className={`${MonoInputClass} min-h-[150px] resize-y`}
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">{mode === 'word' ? 'Words' : 'Characters'}</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
              {(mode === 'word' ? stats.words : stats.chars).toLocaleString()}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">{mode === 'word' ? 'Characters' : 'No Spaces'}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
              {(mode === 'word' ? stats.chars : stats.charsNoSpaces).toLocaleString()}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">{mode === 'word' ? 'Sentences' : 'UTF-8 Bytes'}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
              {(mode === 'word' ? stats.sentences : stats.bytes).toLocaleString()}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
            <div className="text-xs text-neutral-500">{mode === 'word' ? 'Reading Time' : 'Lines'}</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums">
              {mode === 'word' ? `${Math.max(1, Math.ceil(stats.readingMin * 60))}s` : stats.lines}
            </div>
          </div>
        </div>

        {mode === 'char' ? (
          <div className="space-y-2.5 pt-2">
            {limits.map((lim) => {
              const pct = Math.min(100, (stats.chars / lim.max) * 100);
              return (
                <div key={lim.label} className="space-y-1">
                  <div className="flex justify-between text-xs text-neutral-500 font-mono">
                    <span className="font-sans">{lim.label}</span>
                    <span>{stats.chars} / {lim.max}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full bg-black dark:bg-white transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          stats.topWords.length > 0 && (
            <div className="pt-2">
              <div className="text-xs text-neutral-500 mb-2">Top Keywords</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono">
                {stats.topWords.map(([word, count]) => (
                  <span key={word}>
                    {word} <span className="text-neutral-500">×{count}</span>
                  </span>
                ))}
              </div>
            </div>
          )
        )}

        <ResultActionBar
          copyText={`Words: ${stats.words} | Characters: ${stats.chars} (${stats.charsNoSpaces} without spaces) | Bytes: ${stats.bytes} | Sentences: ${stats.sentences} | Paragraphs: ${stats.paragraphs}`}
          shareTitle="Text Metrics"
          onReset={() => setText('')}
        />
      </div>
    </div>
  );
};

const CaseConverter: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [input, setInput] = useState('vyc versa ultimate monochrome toolbox');
  const [output, setOutput] = useState('Vyc Versa Ultimate Monochrome Toolbox');

  const words = (s: string) =>
    s
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_\-]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  const transforms: Array<{ label: string; fn: (s: string) => string }> = [
    { label: 'UPPERCASE', fn: (s) => s.toUpperCase() },
    { label: 'lowercase', fn: (s) => s.toLowerCase() },
    { label: 'Title Case', fn: (s) => s.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()) },
    { label: 'Sentence case', fn: (s) => s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (m) => m.toUpperCase()) },
    { label: 'camelCase', fn: (s) => words(s).map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('') },
    { label: 'PascalCase', fn: (s) => words(s).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('') },
    { label: 'snake_case', fn: (s) => words(s).map((w) => w.toLowerCase()).join('_') },
    { label: 'kebab-case', fn: (s) => words(s).map((w) => w.toLowerCase()).join('-') },
    { label: 'CONSTANT_CASE', fn: (s) => words(s).map((w) => w.toUpperCase()).join('_') },
  ];

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <textarea
        rows={4}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Enter text to transform..."
        className={MonoInputClass}
      />
      <div className="flex flex-wrap gap-2">
        {transforms.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => {
              const res = t.fn(input);
              setOutput(res);
              onLogHistory(`${t.label}: ${res.slice(0, 48)}`);
            }}
            className={MonoButtonSecondary}
          >
            {t.label}
          </button>
        ))}
      </div>
      <textarea rows={4} readOnly value={output} className={`${MonoInputClass} font-mono`} />
      <ResultActionBar copyText={output} shareTitle="Case Converted Text" onReset={() => { setInput(''); setOutput(''); }} />
    </div>
  );
};

const TextFormatterTool: React.FC<ToolRuntimeProps> = () => {
  const [text, setText] = useState('  Hello   world!  \n\n\n  Line   two   here.  ');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');

  const apply = (fn: (s: string) => string) => setText((prev) => fn(prev));

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} className={`${MonoInputClass} font-mono`} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => apply((s) => s.split('\n').map((l) => l.trim()).join('\n'))} className={MonoButtonSecondary}>Trim Lines</button>
        <button type="button" onClick={() => apply((s) => s.replace(/[ \t]+/g, ' '))} className={MonoButtonSecondary}>Collapse Spaces</button>
        <button type="button" onClick={() => apply((s) => s.split('\n').filter((l) => l.trim() !== '').join('\n'))} className={MonoButtonSecondary}>Remove Empty Lines</button>
        <button type="button" onClick={() => apply((s) => s.replace(/\s*\n\s*/g, ' ').trim())} className={MonoButtonSecondary}>Join Into Single Line</button>
        <button type="button" onClick={() => apply((s) => s.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n'))} className={MonoButtonSecondary}>Number Lines</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <input type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="Line prefix" className={MonoInputClass} />
        <input type="text" value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="Line suffix" className={MonoInputClass} />
        <button
          type="button"
          onClick={() => apply((s) => s.split('\n').map((l) => `${prefix}${l}${suffix}`).join('\n'))}
          className={MonoButtonPrimary}
        >
          Apply Wrap
        </button>
      </div>
      <ResultActionBar copyText={text} shareTitle="Formatted Text" onReset={() => setText('')} />
    </div>
  );
};

const RemoveDuplicatesTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [input, setInput] = useState('apple\nbanana\napple\norange\nBANANA\ngrape');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [trimLines, setTrimLines] = useState(true);

  const { output, removed } = useMemo(() => {
    const lines = input.split(/\r?\n/);
    const seen = new Set<string>();
    const kept: string[] = [];
    for (const raw of lines) {
      const val = trimLines ? raw.trim() : raw;
      const key = caseSensitive ? val : val.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        kept.push(val);
      }
    }
    return { output: kept.join('\n'), removed: lines.length - kept.length };
  }, [input, caseSensitive, trimLines]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
          Case sensitive
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={trimLines} onChange={(e) => setTrimLines(e.target.checked)} />
          Trim surrounding whitespace
        </label>
        <span className="ml-auto font-mono text-neutral-500">Removed {removed} duplicate(s)</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={`${MonoInputClass} font-mono`} />
        <textarea rows={7} readOnly value={output} className={`${MonoInputClass} font-mono`} />
      </div>
      <ResultActionBar
        copyText={output}
        shareTitle="Deduplicated Lines"
        onReset={() => setInput('')}
        extra={<button type="button" onClick={() => onLogHistory(`Removed ${removed} duplicate lines`)} className={MonoButtonSecondary}>Log</button>}
      />
    </div>
  );
};

const TextSorterTool: React.FC<ToolRuntimeProps> = () => {
  const [input, setInput] = useState('Zebra\nApple\nMango\nBanana\nCherry');
  const [output, setOutput] = useState('Apple\nBanana\nCherry\nMango\nZebra');

  const sortBy = (mode: 'az' | 'za' | 'len' | 'num' | 'rev' | 'shuffle') => {
    const lines = input.split(/\r?\n/);
    const copy = [...lines];
    if (mode === 'az') copy.sort((a, b) => a.localeCompare(b));
    else if (mode === 'za') copy.sort((a, b) => b.localeCompare(a));
    else if (mode === 'len') copy.sort((a, b) => a.length - b.length);
    else if (mode === 'num') copy.sort((a, b) => parseFloat(a) - parseFloat(b));
    else if (mode === 'rev') copy.reverse();
    else {
      for (let i = copy.length - 1; i > 0; i--) {
        const j = cryptoRandomInt(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
    }
    setOutput(copy.join('\n'));
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => sortBy('az')} className={MonoButtonSecondary}>A → Z</button>
        <button type="button" onClick={() => sortBy('za')} className={MonoButtonSecondary}>Z → A</button>
        <button type="button" onClick={() => sortBy('num')} className={MonoButtonSecondary}>Numeric</button>
        <button type="button" onClick={() => sortBy('len')} className={MonoButtonSecondary}>By Length</button>
        <button type="button" onClick={() => sortBy('rev')} className={MonoButtonSecondary}>Reverse</button>
        <button type="button" onClick={() => sortBy('shuffle')} className={MonoButtonSecondary}>Shuffle</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={7} value={input} onChange={(e) => setInput(e.target.value)} className={`${MonoInputClass} font-mono`} />
        <textarea rows={7} readOnly value={output} className={`${MonoInputClass} font-mono`} />
      </div>
      <ResultActionBar copyText={output} shareTitle="Sorted Text" onReset={() => { setInput(''); setOutput(''); }} />
    </div>
  );
};

const FindReplaceTool: React.FC<ToolRuntimeProps> = () => {
  const [text, setText] = useState('The quick brown fox jumps over the lazy dog. The fox is quick.');
  const [find, setFind] = useState('fox');
  const [replaceWith, setReplaceWith] = useState('wolf');
  const [useRegex, setUseRegex] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(true);

  const { output, count, error } = useMemo(() => {
    if (!find) return { output: text, count: 0, error: '' };
    try {
      const flags = ignoreCase ? 'gi' : 'g';
      const regex = useRegex ? new RegExp(find, flags) : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
      const matches = text.match(regex);
      return { output: text.replace(regex, replaceWith), count: matches ? matches.length : 0, error: '' };
    } catch (e) {
      return { output: text, count: 0, error: e instanceof Error ? e.message : 'Invalid regex' };
    }
  }, [text, find, replaceWith, useRegex, ignoreCase]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="text" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find text or pattern" className={`${MonoInputClass} font-mono`} />
        <input type="text" value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} placeholder="Replace with" className={`${MonoInputClass} font-mono`} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} /> Ignore case</label>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} /> Use RegExp</label>
        <span className="ml-auto font-mono text-neutral-500">{error || `${count} match(es)`}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} className={MonoInputClass} />
        <textarea rows={6} readOnly value={output} className={MonoInputClass} />
      </div>
      <ResultActionBar copyText={output} shareTitle="Find & Replace Result" onReset={() => { setFind(''); setReplaceWith(''); }} />
    </div>
  );
};

const PasswordGeneratorTool: React.FC<ToolRuntimeProps> = () => {
  const [length, setLength] = useState(18);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [nums, setNums] = useState(true);
  const [syms, setSyms] = useState(true);
  const [noAmbiguous, setNoAmbiguous] = useState(false);

  const generateOne = () => {
    let pool = '';
    if (upper) pool += noAmbiguous ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (lower) pool += noAmbiguous ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
    if (nums) pool += noAmbiguous ? '23456789' : '0123456789';
    if (syms) pool += '!@#$%^&*()-_=+[]{}|;:,.?';
    if (!pool) return '';
    let out = '';
    for (let i = 0; i < length; i++) out += pool[cryptoRandomInt(pool.length)];
    return out;
  };

  const [password, setPassword] = useState(() => generateOne());

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono text-lg sm:text-xl break-all tracking-wider">
        {password || 'Select at least one character set'}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span>Length</span>
          <span className="font-mono font-semibold">{length} chars</span>
        </div>
        <input type="range" min={8} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <label className="flex items-center gap-2"><input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} /> Uppercase (A-Z)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={lower} onChange={(e) => setLower(e.target.checked)} /> Lowercase (a-z)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={nums} onChange={(e) => setNums(e.target.checked)} /> Numbers (0-9)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={syms} onChange={(e) => setSyms(e.target.checked)} /> Symbols (!@#$)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={noAmbiguous} onChange={(e) => setNoAmbiguous(e.target.checked)} /> Avoid O/0/l/1</label>
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setPassword(generateOne())} className={MonoButtonPrimary}>
          Generate New
        </button>
        <span className="text-xs text-neutral-500">Generated locally via Web Crypto · Never logged to history</span>
      </div>

      <ResultActionBar copyText={password} shareTitle="Generated Password" />
    </div>
  );
};

const Base64Tool: React.FC<ToolRuntimeProps & { mode: 'encode' | 'decode' }> = ({ mode }) => {
  const [input, setInput] = useState(mode === 'encode' ? 'Vyc Versa Monochrome Toolbox' : 'VnljIFZlcnNhIE1vbm9jaHJvbWUgVG9vbGJveA==');
  const [urlSafe, setUrlSafe] = useState(false);

  const { output, error } = useMemo(() => {
    if (!input) return { output: '', error: '' };
    try {
      return { output: mode === 'encode' ? utf8ToBase64(input, urlSafe) : base64ToUtf8(input), error: '' };
    } catch {
      return { output: '', error: 'Invalid Base64 input string.' };
    }
  }, [input, mode, urlSafe]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      {mode === 'encode' && (
        <label className="inline-flex items-center gap-2 text-xs">
          <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} />
          URL-safe Base64 (RFC 4648)
        </label>
      )}
      <textarea rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder={mode === 'encode' ? 'Enter UTF-8 text...' : 'Paste Base64 string...'} className={`${MonoInputClass} font-mono`} />
      {error ? (
        <div className="text-xs text-neutral-500">{error}</div>
      ) : (
        <textarea rows={5} readOnly value={output} className={`${MonoInputClass} font-mono`} />
      )}
      <ResultActionBar copyText={output} shareTitle={mode === 'encode' ? 'Base64 Encoded' : 'Base64 Decoded'} onReset={() => setInput('')} />
    </div>
  );
};

const UrlCodecTool: React.FC<ToolRuntimeProps> = () => {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('https://vycversa.app/search?q=weight converter&unit=kg#top');

  const { output, error } = useMemo(() => {
    try {
      return { output: mode === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input), error: '' };
    } catch {
      return { output: '', error: 'Malformed percent-encoding sequence.' };
    }
  }, [input, mode]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
        {(['encode', 'decode'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize ${mode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-600 dark:text-neutral-400'}`}
          >
            {m}
          </button>
        ))}
      </div>
      <textarea rows={4} value={input} onChange={(e) => setInput(e.target.value)} className={`${MonoInputClass} font-mono`} />
      {error ? <p className="text-xs text-neutral-500">{error}</p> : <textarea rows={4} readOnly value={output} className={`${MonoInputClass} font-mono`} />}
      <ResultActionBar copyText={output} shareTitle="URL Codec Result" onReset={() => setInput('')} />
    </div>
  );
};

// Pure React safe inline Markdown renderer (no innerHTML / dangerouslySetInnerHTML)
function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      parts.push(<strong key={key++} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`')) {
      parts.push(<code key={key++} className="px-1.5 py-0.5 rounded bg-black/8 dark:bg-white/12 font-mono text-xs">{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const m = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (m) {
        parts.push(
          <a key={key++} href={m[2]} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {m[1]}
          </a>
        );
      }
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

const MarkdownPreviewerTool: React.FC<ToolRuntimeProps> = () => {
  const [md, setMd] = useState(
    `# Vyc Versa Notes\n\nWrite **bold**, *italic*, and \`inline code\` safely.\n\n## Features\n- 130 offline-first tools\n- Pure monochrome design\n- Safe live preview\n\n> Simplicity is the ultimate precision.\n\n\`\`\`\nconst ready = true;\n\`\`\``
  );

  const blocks = useMemo(() => {
    const lines = md.split(/\r?\n/);
    const rendered: React.ReactNode[] = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (line.startsWith('```')) {
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        rendered.push(
          <pre key={i} className="p-3.5 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-x-auto">
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
      } else if (line.startsWith('### ')) {
        rendered.push(<h3 key={i} className="text-base font-semibold mt-3">{renderInlineMarkdown(line.slice(4))}</h3>);
      } else if (line.startsWith('## ')) {
        rendered.push(<h2 key={i} className="text-lg font-bold mt-4">{renderInlineMarkdown(line.slice(3))}</h2>);
      } else if (line.startsWith('# ')) {
        rendered.push(<h1 key={i} className="text-2xl font-bold mt-2">{renderInlineMarkdown(line.slice(2))}</h1>);
      } else if (line.startsWith('> ')) {
        rendered.push(
          <blockquote key={i} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 text-sm italic text-neutral-600 dark:text-neutral-300">
            {renderInlineMarkdown(line.slice(2))}
          </blockquote>
        );
      } else if (/^[-*] /.test(line)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*] /.test(lines[i])) {
          items.push(lines[i].slice(2));
          i++;
        }
        rendered.push(
          <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1 text-sm">
            {items.map((item, idx) => <li key={idx}>{renderInlineMarkdown(item)}</li>)}
          </ul>
        );
        continue;
      } else if (line.trim() === '---') {
        rendered.push(<hr key={i} className="border-black/10 dark:border-white/10 my-3" />);
      } else if (line.trim()) {
        rendered.push(<p key={i} className="text-sm leading-relaxed">{renderInlineMarkdown(line)}</p>);
      }
      i++;
    }
    return rendered;
  }, [md]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className={MonoSurface}>
        <div className="text-xs text-neutral-500 mb-2">Markdown Source</div>
        <textarea rows={12} value={md} onChange={(e) => setMd(e.target.value)} className={`${MonoInputClass} font-mono text-xs min-h-[280px]`} />
      </div>
      <div className={`${MonoSurface} space-y-2.5 overflow-auto min-h-[280px]`}>
        <div className="text-xs text-neutral-500 mb-2">Rendered Preview</div>
        {blocks}
      </div>
      <div className="lg:col-span-2">
        <ResultActionBar copyText={md} shareTitle="Markdown Document" onReset={() => setMd('')} />
      </div>
    </div>
  );
};

export const TextToolsView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'word-counter': return <WordOrCharCounter {...props} mode="word" />;
    case 'character-counter': return <WordOrCharCounter {...props} mode="char" />;
    case 'case-converter': return <CaseConverter {...props} />;
    case 'text-formatter': return <TextFormatterTool {...props} />;
    case 'remove-duplicate-lines': return <RemoveDuplicatesTool {...props} />;
    case 'text-sorter': return <TextSorterTool {...props} />;
    case 'find-and-replace': return <FindReplaceTool {...props} />;
    case 'password-generator': return <PasswordGeneratorTool {...props} />;
    case 'base64-encoder': return <Base64Tool {...props} mode="encode" />;
    case 'base64-decoder': return <Base64Tool {...props} mode="decode" />;
    case 'url-encoder-decoder': return <UrlCodecTool {...props} />;
    case 'markdown-previewer': return <MarkdownPreviewerTool {...props} />;
    case 'clipboard-manager': return <ClipboardManagerPanel onLogHistory={props.onLogHistory} />;
    default: return null;
  }
};
