import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass } from '../../components/ToolShell';
import { useSubBackHandler } from '../../services/navigationStack';
import { APP_VERSION, PRIVACY_POLICY_URL, PUBLIC_BACKEND_BASE_URL, SUPPORT_EMAIL } from '../../services/appInfo';
import { notify } from '../../services/notifications';
import { downloadText } from '../../services/storage';
import { OptionalAccountSession, syncEngine } from '../sync/syncEngine';

interface AuthModalScreenProps {
  open: boolean;
  onClose: () => void;
  onSessionChanged?: (session: OptionalAccountSession | null) => void;
}

export const AuthModalScreen: React.FC<AuthModalScreenProps> = ({ open, onClose, onSessionChanged }) => {
  const [session, setSession] = useState<OptionalAccountSession | null>(null);
  const [mode, setMode] = useState<'signin' | 'register' | 'recover'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useSubBackHandler('auth-modal-screen', open, () => {
    if (!open) return false;
    onClose();
    return true;
  });

  useEffect(() => {
    if (!open) return;
    setStatusMsg(null);
    setConfirmDelete(false);
    void syncEngine.getSession().then((s) => setSession(s));
  }, [open]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (mode === 'recover') {
      if (!email.includes('@')) {
        setStatusMsg('Enter a valid email address.');
        return;
      }
      setBusy(true);
      try {
        const res = await fetch(`${PUBLIC_BACKEND_BASE_URL}/api/v1/auth/recover`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
        setStatusMsg(data.message || data.error || `Contact ${SUPPORT_EMAIL} for recovery assistance.`);
      } catch {
        setStatusMsg(`Offline or server unreachable. Email ${SUPPORT_EMAIL} for manual account recovery.`);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const res = await syncEngine.registerOrSignIn({
        mode: mode === 'register' ? 'register' : 'signin',
        email,
        password,
        username,
      });
      if (!res.ok) {
        setStatusMsg(res.error || 'Authentication failed.');
        return;
      }
      setSession(res.session || null);
      onSessionChanged?.(res.session || null);
      setPassword('');
      notify({ type: 'success', title: 'Signed In', message: `Signed in as ${res.session?.email}` });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await syncEngine.signOut();
    setSession(null);
    onSessionChanged?.(null);
    setStatusMsg('Signed out. Local offline mode stays active.');
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      await syncEngine.deleteAccount();
      setSession(null);
      onSessionChanged?.(null);
      setConfirmDelete(false);
      setStatusMsg('Cloud account removed. Your local offline files and settings remain safe.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    try {
      const res = await syncEngine.syncNow();
      setStatusMsg(res.ok ? `Synced: pushed ${res.pushed}, pulled ${res.pulled}.` : res.error || 'Sync skipped.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackupExport = async () => {
    const json = await syncEngine.exportSqliteSnapshotJson();
    downloadText(json, `vyc-versa-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    setStatusMsg('Downloaded local SQLite JSON backup.');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = await syncEngine.restoreSqliteSnapshotJson(text);
      setStatusMsg(`Restored ${res.restoredRows} record(s) from backup.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Vyc Versa Account"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            className="vyc-lg-surface vyc-glass-card w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-6 space-y-5 text-[var(--vyc-ink)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.22em] font-semibold opacity-65">
                  Vyc Versa {APP_VERSION}
                </div>
                <h2 className="text-xl font-bold mt-0.5">
                  {session ? 'Account & Cloud Sync' : 'Welcome to Vyc Versa'}
                </h2>
                <p className="text-xs opacity-70 mt-0.5">
                  One App. Every Possibility. Optional cloud sync — full offline access always included.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account modal"
                className="vyc-lg-pill w-8 h-8 flex items-center justify-center transition-transform active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {session ? (
              <div className="space-y-4">
                <div className="rounded-2xl p-4 bg-white/5 border border-white/10 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>{session.username}</span>
                  </div>
                  <div className="text-xs opacity-70">{session.email}</div>
                  <div className="text-[11px] opacity-55">
                    Signed in {new Date(session.signedInAt).toLocaleString()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => void handleSyncNow()} className={MonoButtonPrimary}>
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Sync Now
                  </button>
                  <button type="button" onClick={() => void handleBackupExport()} className={MonoButtonSecondary}>
                    <Download className="w-3.5 h-3.5" />
                    Backup JSON
                  </button>
                </div>

                <label className={`${MonoButtonSecondary} w-full cursor-pointer`}>
                  <Upload className="w-3.5 h-3.5" />
                  Restore Backup JSON
                  <input type="file" accept=".json,application/json" className="hidden" onChange={handleBackupRestore} />
                </label>

                <div className="flex gap-2 pt-2 border-t border-white/10">
                  <button type="button" onClick={() => void handleSignOut()} className={`${MonoButtonSecondary} flex-1`}>
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete((v) => !v)}
                    className="px-3.5 py-2.5 rounded-xl border border-rose-500/35 text-rose-400 text-xs font-semibold hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                    Delete Account
                  </button>
                </div>

                {confirmDelete && (
                  <div className="rounded-2xl p-3.5 border border-rose-500/40 bg-rose-500/10 space-y-2">
                    <div className="text-xs text-rose-300">
                      This deletes your optional cloud sync account on the server while keeping local offline files untouched.
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDeleteAccount()}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                      >
                        Confirm Deletion
                      </button>
                      <button type="button" className={MonoButtonSecondary} onClick={() => setConfirmDelete(false)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/5 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setMode('signin')}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 ${
                      mode === 'signin' ? 'bg-[var(--vyc-accent)] text-white' : 'opacity-75'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" /> Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 ${
                      mode === 'register' ? 'bg-[var(--vyc-accent)] text-white' : 'opacity-75'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('recover')}
                    className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 ${
                      mode === 'recover' ? 'bg-[var(--vyc-accent)] text-white' : 'opacity-75'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" /> Recover
                  </button>
                </div>

                {mode === 'register' && (
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Display name"
                    className={MonoInputClass}
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className={MonoInputClass}
                />
                {mode !== 'recover' && (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (6+ characters)"
                    className={MonoInputClass}
                  />
                )}

                <button type="submit" disabled={busy} className={`${MonoButtonPrimary} w-full`}>
                  <Cloud className="w-4 h-4" />
                  {mode === 'signin'
                    ? 'Sign In'
                    : mode === 'register'
                      ? 'Create Account'
                      : 'Request Recovery Info'}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className={`${MonoButtonSecondary} w-full`}
                >
                  Continue as Guest (Offline Mode)
                </button>
              </form>
            )}

            {statusMsg && (
              <div className="rounded-xl p-3 text-xs bg-white/5 border border-white/10">
                {statusMsg}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] opacity-65 pt-2 border-t border-white/10">
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:opacity-100 underline"
              >
                <Shield className="w-3 h-3" /> Privacy Policy <ExternalLink className="w-3 h-3" />
              </a>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:opacity-100 underline">
                {SUPPORT_EMAIL}
              </a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
