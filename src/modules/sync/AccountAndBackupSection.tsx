import React, { useEffect, useState } from 'react';
import { Cloud, Database, Download, LogOut, RefreshCw, Shield, Smartphone, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { dbClient } from '../../database/dbClient';
import { liveActivity, LiveActivityCapabilities } from '../../platform/liveActivity';
import { downloadText } from '../../services/storage';
import { OptionalAccountSession, syncEngine } from './syncEngine';

export const AccountAndBackupSection: React.FC = () => {
  const [session, setSession] = useState<OptionalAccountSession | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [pendingSync, setPendingSync] = useState(0);
  const [status, setStatus] = useState('');
  const [caps, setCaps] = useState<LiveActivityCapabilities | null>(null);

  const dbStatus = dbClient.getStatus();

  const refreshState = async () => {
    const [sess, count, liveCaps] = await Promise.all([
      syncEngine.getSession(),
      syncEngine.getPendingQueueCount(),
      liveActivity.getCapabilities(),
    ]);
    setSession(sess);
    setPendingSync(count);
    setCaps(liveCaps);
  };

  useEffect(() => {
    void refreshState();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await syncEngine.registerOrSignIn({ mode: authMode, email, password, username });
    if (!res.ok) {
      setStatus(res.error || 'Authentication failed.');
      return;
    }
    setSession(res.session || null);
    setPassword('');
    setStatus(`Signed in as ${res.session?.email}`);
  };

  const handleBackupExport = async () => {
    const json = await syncEngine.exportSqliteSnapshotJson();
    downloadText(json, `vyc-versa-sqlite-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    setStatus('Exported full SQLite database backup JSON.');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = await syncEngine.restoreSqliteSnapshotJson(text);
      setStatus(`Restored ${res.restoredRows} record(s) into local SQLite database.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to restore backup file.');
    }
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Database className="w-4 h-4" />
            <span>SQLite Backup, Origin Island 2.0 &amp; Optional Sync</span>
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Storage: {dbStatus.initialized ? `${dbStatus.driverKind} · Schema v${dbStatus.schemaVersion}` : 'Fallback mode'} · Queue: {pendingSync} pending
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleBackupExport()} className={MonoButtonSecondary}>
            <Download className="w-3.5 h-3.5" /> SQLite Backup
          </button>
          <label className={`${MonoButtonSecondary} cursor-pointer`}>
            <Upload className="w-3.5 h-3.5" /> Restore
            <input type="file" accept=".json,application/json" onChange={handleBackupRestore} className="hidden" />
          </label>
          <button
            type="button"
            onClick={async () => {
              await liveActivity.refreshWidgets();
              setStatus('Refreshed home-screen widgets.');
            }}
            className={MonoButtonSecondary}
          >
            <Smartphone className="w-3.5 h-3.5" /> Refresh Widgets
          </button>
        </div>
      </div>

      {caps && (
        <div className="p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs text-neutral-500 space-y-1">
          <div className="font-semibold text-black dark:text-white flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" /> Origin Island 2.0 &amp; Live Activity ({caps.platform})
          </div>
          <div>{caps.note}</div>
        </div>
      )}

      <div className="p-3 rounded-xl border border-black/10 dark:border-white/10 text-xs text-neutral-500 space-y-1.5">
        <div className="font-semibold text-black dark:text-white flex items-center gap-1.5">
          <Smartphone className="w-3.5 h-3.5" /> Home-Screen Widgets (4 Available on Android)
        </div>
        <div>
          Includes <strong>Vyc Timer</strong>, <strong>Today &amp; Quick Actions</strong>,{' '}
          <strong>Notes &amp; Schedule</strong>, and <strong>Quick Tools</strong>. Long-press your home screen &rarr;{' '}
          <strong>Widgets</strong> &rarr; <strong>Vyc Versa</strong> to pin them, then tap{' '}
          <strong>Refresh Widgets</strong> above anytime.
        </div>
      </div>

      <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3">
        {session ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold flex items-center gap-1.5">
                <Cloud className="w-4 h-4" /> {session.email}
              </div>
              <div className="text-xs text-neutral-500">
                Optional cloud sync active · Timestamp conflict protection enabled
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await syncEngine.syncNow();
                  setStatus(
                    res.ok
                      ? `Synced: ${res.pushed} pushed, ${res.pulled} pulled, ${res.conflicts.length} resolved.`
                      : res.error || 'Sync failed.'
                  );
                  await refreshState();
                }}
                className={MonoButtonPrimary}
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sync Now
              </button>
              <button
                type="button"
                onClick={async () => {
                  await syncEngine.signOut();
                  setSession(null);
                  setStatus('Signed out. Local-first offline workspace preserved.');
                }}
                className={MonoButtonSecondary}
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAuth} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">
                Optional Account (Not required for offline tools)
              </span>
              <div className="inline-flex p-0.5 rounded-lg bg-neutral-200/70 dark:bg-neutral-900 text-[11px]">
                {(['signin', 'register'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAuthMode(m)}
                    className={`px-2 py-0.5 rounded-md capitalize ${
                      authMode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
                    }`}
                  >
                    {m === 'signin' ? 'Sign In' : 'Register'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {authMode === 'register' && (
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className={MonoInputClass}
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (6+ chars)"
                  className={MonoInputClass}
                />
                <button type="submit" className={MonoButtonPrimary}>
                  {authMode === 'signin' ? 'Sign In' : 'Join'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {status && <p className="text-xs font-mono text-neutral-500">{status}</p>}
    </div>
  );
};
