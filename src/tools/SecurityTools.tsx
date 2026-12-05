import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Plus, Trash2, Unlock, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { computeHashes } from './DeveloperTools';
import { ToolRuntimeProps } from '../types/tool';

const DICE_WORDS = [
  'amber', 'anchor', 'atlas', 'birch', 'carbon', 'cedar', 'cipher', 'cobalt',
  'comet', 'crater', 'delta', 'ember', 'falcon', 'flint', 'frost', 'glacier',
  'granite', 'harbor', 'horizon', 'ivory', 'jasper', 'kestrel', 'lantern', 'linen',
  'lunar', 'marble', 'matrix', 'meadow', 'monolith', 'nebula', 'nickel', 'obsidian',
  'onyx', 'orbit', 'osprey', 'pebble', 'prism', 'quartz', 'raven', 'ridge',
  'river', 'sable', 'shadow', 'signal', 'silver', 'slate', 'solar', 'spruce',
  'summit', 'timber', 'titanium', 'tundra', 'vector', 'velvet', 'vertex', 'zenith',
];

function randIndex(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

const PasswordStrengthTool: React.FC<ToolRuntimeProps> = () => {
  const [pwd, setPwd] = useState('');

  const analysis = useMemo(() => {
    if (!pwd) return null;
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasNum = /[0-9]/.test(pwd);
    const hasSym = /[^a-zA-Z0-9]/.test(pwd);
    let pool = 0;
    if (hasLower) pool += 26;
    if (hasUpper) pool += 26;
    if (hasNum) pool += 10;
    if (hasSym) pool += 33;
    const entropy = pool > 0 ? pwd.length * Math.log2(pool) : 0;
    const guesses = Math.pow(2, entropy);
    const seconds = guesses / 1e10; // 10B offline GPU guesses/sec
    const crackTime =
      seconds < 1
        ? 'Instant'
        : seconds < 60
          ? `${Math.round(seconds)} seconds`
          : seconds < 3600
            ? `${Math.round(seconds / 60)} minutes`
            : seconds < 86400
              ? `${Math.round(seconds / 3600)} hours`
              : seconds < 31536000
                ? `${Math.round(seconds / 86400)} days`
                : seconds < 31536000 * 1000
                  ? `${Math.round(seconds / 31536000)} years`
                  : 'Centuries+';

    const rating = entropy < 36 ? 'Weak' : entropy < 56 ? 'Fair' : entropy < 78 ? 'Strong' : 'Very Strong';
    const pct = Math.min(100, Math.round((entropy / 96) * 100));
    const tips: string[] = [];
    if (pwd.length < 14) tips.push('Increase length to at least 14 characters.');
    if (!hasUpper || !hasLower) tips.push('Mix uppercase and lowercase letters.');
    if (!hasNum) tips.push('Add unpredictable digits.');
    if (!hasSym) tips.push('Include symbols or switch to a 5-word passphrase.');
    if (/(.)\1{2,}/.test(pwd)) tips.push('Avoid repeated characters.');

    return { entropy, crackTime, rating, pct, tips };
  }, [pwd]);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <input
        type="password"
        value={pwd}
        onChange={(e) => setPwd(e.target.value)}
        placeholder="Type a password to analyze locally..."
        className={`${MonoInputClass} font-mono`}
      />
      <p className="text-xs text-neutral-500">Analyzed 100% locally in memory · Never transmitted or saved to history.</p>

      {analysis && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm font-medium">
              <span>{analysis.rating}</span>
              <span className="font-mono tabular-nums">{analysis.entropy.toFixed(1)} bits</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div className="h-full bg-black dark:bg-white transition-all" style={{ width: `${analysis.pct}%` }} />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-black/10 dark:border-white/10 flex justify-between text-sm">
            <span className="text-neutral-500">Offline Crack Estimate (10B/s)</span>
            <span className="font-mono font-semibold">{analysis.crackTime}</span>
          </div>

          {analysis.tips.length > 0 && (
            <ul className="list-disc pl-5 text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
              {analysis.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

const SecurePassphraseTool: React.FC<ToolRuntimeProps> = () => {
  const [mode, setMode] = useState<'passphrase' | 'random'>('passphrase');
  const [wordCount, setWordCount] = useState(5);
  const [sep, setSep] = useState('-');
  const [charLen, setCharLen] = useState(24);

  const makeValue = (m: 'passphrase' | 'random' = mode) => {
    if (m === 'passphrase') {
      const words = Array.from({ length: wordCount }, () => {
        const w = DICE_WORDS[randIndex(DICE_WORDS.length)];
        return w[0].toUpperCase() + w.slice(1);
      });
      return `${words.join(sep)}${sep}${10 + randIndex(90)}`;
    }
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-+=';
    return Array.from({ length: charLen }, () => chars[randIndex(chars.length)]).join('');
  };

  const [value, setValue] = useState(() => makeValue('passphrase'));

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
        {(['passphrase', 'random'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m);
              setValue(makeValue(m));
            }}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize ${mode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
          >
            {m === 'passphrase' ? 'Passphrase' : 'High-Entropy Chars'}
          </button>
        ))}
      </div>

      <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono text-lg break-all">
        {value}
      </div>

      {mode === 'passphrase' ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-neutral-500 mb-1">Words ({wordCount})</label>
            <input type="range" min={3} max={8} value={wordCount} onChange={(e) => setWordCount(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 mb-1">Separator</label>
            <input type="text" maxLength={2} value={sep} onChange={(e) => setSep(e.target.value)} className={`${MonoInputClass} font-mono`} />
          </div>
        </div>
      ) : (
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Length ({charLen} characters)</label>
          <input type="range" min={12} max={64} value={charLen} onChange={(e) => setCharLen(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
        </div>
      )}

      <button type="button" onClick={() => setValue(makeValue())} className={MonoButtonPrimary}>
        Regenerate
      </button>

      <ResultActionBar copyText={value} shareTitle="Secure Secret" />
    </div>
  );
};

const RandomTokenTool: React.FC<ToolRuntimeProps> = () => {
  const [bytesLen, setBytesLen] = useState(32);
  const [encoding, setEncoding] = useState<'hex' | 'base64url' | 'prefixed'>('base64url');

  const createToken = (len = bytesLen, enc = encoding) => {
    const bytes = crypto.getRandomValues(new Uint8Array(len));
    if (enc === 'hex') return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    const b64u = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return enc === 'prefixed' ? `vyc_${b64u}` : b64u;
  };

  const [token, setToken] = useState(() => createToken());

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Entropy ({bytesLen * 8} bits / {bytesLen} bytes)</label>
          <select value={bytesLen} onChange={(e) => { const n = Number(e.target.value); setBytesLen(n); setToken(createToken(n, encoding)); }} className={MonoInputClass}>
            <option value={16}>128-bit (16 bytes)</option>
            <option value={24}>192-bit (24 bytes)</option>
            <option value={32}>256-bit (32 bytes)</option>
            <option value={48}>384-bit (48 bytes)</option>
            <option value={64}>512-bit (64 bytes)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Format</label>
          <select value={encoding} onChange={(e) => { const v = e.target.value as 'hex' | 'base64url' | 'prefixed'; setEncoding(v); setToken(createToken(bytesLen, v)); }} className={MonoInputClass}>
            <option value="base64url">Base64URL</option>
            <option value="hex">Hexadecimal</option>
            <option value="prefixed">API Key Prefix (vyc_...)</option>
          </select>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black font-mono text-sm break-all">
        {token}
      </div>

      <button type="button" onClick={() => setToken(createToken())} className={MonoButtonPrimary}>
        Generate CSPRNG Token
      </button>

      <ResultActionBar copyText={token} shareTitle="Cryptographic Token" />
    </div>
  );
};

const HashVerifierTool: React.FC<ToolRuntimeProps> = () => {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [expected, setExpected] = useState('');

  useEffect(() => {
    if (!fileName) {
      computeHashes(new TextEncoder().encode(text)).then(setHashes);
    }
  }, [text, fileName]);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    const res = await computeHashes(await f.arrayBuffer());
    setHashes(res);
  };

  const normalizedExpected = expected.trim().toLowerCase();
  const matchedAlgo = normalizedExpected
    ? Object.entries(hashes).find(([, val]) => val.toLowerCase() === normalizedExpected)?.[0]
    : undefined;

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap items-center gap-3">
        <label className={`${MonoButtonSecondary} cursor-pointer`}>
          <Upload className="w-4 h-4" /> Hash a Local File
          <input type="file" onChange={onFile} className="hidden" />
        </label>
        {fileName && (
          <span className="text-xs font-mono text-neutral-500">
            File: {fileName}{' '}
            <button type="button" onClick={() => setFileName('')} className="underline ml-2">Clear file</button>
          </span>
        )}
      </div>

      {!fileName && (
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Or enter text to verify digest..." className={`${MonoInputClass} font-mono`} />
      )}

      <div>
        <label className="block text-xs text-neutral-500 mb-1">Compare Against Expected Checksum (optional)</label>
        <input type="text" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Paste expected MD5, SHA-1, SHA-256, or SHA-512..." className={`${MonoInputClass} font-mono text-xs`} />
        {normalizedExpected && (
          <div className="mt-2 text-xs font-mono font-semibold">
            {matchedAlgo ? `Verified Match (${matchedAlgo})` : 'Mismatch — expected hash does not match computed digests.'}
          </div>
        )}
      </div>

      <div className="divide-y divide-black/10 dark:divide-white/10">
        {Object.entries(hashes).map(([k, v]) => (
          <div key={k} className="py-2.5">
            <div className="text-xs font-mono text-neutral-500">{k}</div>
            <div className="font-mono text-xs break-all mt-0.5">{v}</div>
          </div>
        ))}
      </div>

      <ResultActionBar copyText={hashes['SHA-256'] || ''} shareTitle="SHA-256 Checksum" />
    </div>
  );
};

interface VaultEntry {
  id: string;
  label: string;
  secret: string;
  updatedAt: number;
}

const VAULT_STORAGE_KEY = 'vyc_versa_privacy_vault';

async function deriveVaultKey(passphrase: string, salt: Uint8Array) {
  const keyMaterial = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

const LocalPrivacyVaultTool: React.FC<ToolRuntimeProps> = () => {
  const [hasVault, setHasVault] = useState(() => Boolean(localStorage.getItem(VAULT_STORAGE_KEY)));
  const [passphrase, setPassphrase] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [label, setLabel] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');

  const saveEncrypted = async (nextEntries: VaultEntry[], master: string) => {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveVaultKey(master, salt);
    const plain = new TextEncoder().encode(JSON.stringify(nextEntries));
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    const toB64 = (u: Uint8Array) => btoa(Array.from(u, (b) => String.fromCharCode(b)).join(''));
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify({ s: toB64(salt), i: toB64(iv), c: toB64(cipher) }));
    setHasVault(true);
  };

  const unlockOrCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (passphrase.length < 6) {
      setError('Use a master passphrase of at least 6 characters.');
      return;
    }

    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) {
      await saveEncrypted([], passphrase);
      setEntries([]);
      setUnlocked(true);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as { s: string; i: string; c: string };
      const fromB64 = (str: string) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
      const key = await deriveVaultKey(passphrase, fromB64(parsed.s));
      const dec = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(parsed.i) }, key, fromB64(parsed.c));
      const loaded = JSON.parse(new TextDecoder().decode(dec)) as VaultEntry[];
      setEntries(loaded);
      setUnlocked(true);
    } catch {
      setError('Incorrect master passphrase.');
    }
  };

  const addSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !secret.trim()) return;
    const next = [{ id: String(Date.now()), label: label.trim(), secret: secret.trim(), updatedAt: Date.now() }, ...entries];
    await saveEncrypted(next, passphrase);
    setEntries(next);
    setLabel('');
    setSecret('');
  };

  const removeSecret = async (id: string) => {
    const next = entries.filter((x) => x.id !== id);
    await saveEncrypted(next, passphrase);
    setEntries(next);
  };

  const lockVault = () => {
    setUnlocked(false);
    setEntries([]);
    setPassphrase('');
  };

  const resetVault = () => {
    localStorage.removeItem(VAULT_STORAGE_KEY);
    setHasVault(false);
    lockVault();
  };

  if (!unlocked) {
    return (
      <div className={`${MonoSurface} max-w-md mx-auto space-y-4`}>
        <div className="flex items-center gap-2.5 text-base font-semibold">
          <Lock className="w-5 h-5" />
          <span>{hasVault ? 'Unlock Local Privacy Vault' : 'Initialize Encrypted Vault'}</span>
        </div>
        <p className="text-xs text-neutral-500">
          Secrets are encrypted locally using PBKDF2-SHA256 + AES-256-GCM before touching storage. Passphrases cannot be recovered if forgotten.
        </p>
        <form onSubmit={unlockOrCreate} className="space-y-3">
          <input
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder={hasVault ? 'Enter master passphrase' : 'Create master passphrase (min 6 chars)'}
            className={MonoInputClass}
          />
          {error && <p className="text-xs font-mono text-neutral-500">{error}</p>}
          <div className="flex items-center gap-2">
            <button type="submit" className={`${MonoButtonPrimary} flex-1`}>
              <Unlock className="w-4 h-4" /> {hasVault ? 'Unlock Vault' : 'Create Vault'}
            </button>
            {hasVault && (
              <button type="button" onClick={resetVault} className={MonoButtonSecondary}>
                Wipe
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">Vault Unlocked · {entries.length} encrypted record(s)</div>
        <button type="button" onClick={lockVault} className={MonoButtonSecondary}>
          <Lock className="w-3.5 h-3.5" /> Lock Now
        </button>
      </div>

      <form onSubmit={addSecret} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (e.g. Recovery Key)" className={MonoInputClass} />
        <input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Secret value" className={MonoInputClass} />
        <button type="submit" className={MonoButtonPrimary}><Plus className="w-4 h-4" /> Save Encrypted</button>
      </form>

      {entries.length === 0 ? (
        <p className="text-center py-6 text-sm text-neutral-500">Your encrypted vault is empty.</p>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {entries.map((item) => (
            <div key={item.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">{item.label}</div>
                <div className="font-mono text-xs text-neutral-500 break-all">{item.secret}</div>
              </div>
              <button type="button" onClick={() => removeSecret(item.id)} aria-label="Delete secret" className="p-2 text-neutral-500 hover:text-black dark:hover:text-white">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SecurityToolsView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'password-strength-checker': return <PasswordStrengthTool {...props} />;
    case 'secure-password-generator': return <SecurePassphraseTool {...props} />;
    case 'random-token-generator': return <RandomTokenTool {...props} />;
    case 'hash-calculator': return <HashVerifierTool {...props} />;
    case 'local-privacy-vault': return <LocalPrivacyVaultTool {...props} />;
    default: return null;
  }
};
