import React, { useEffect, useMemo, useState } from 'react';
import { Clipboard, Pin, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { notify } from '../../services/notifications';
import { copyToClipboard } from '../../services/storage';
import { ClipboardItemRecord, clipboardRepo } from './clipboardRepo';

export const ClipboardManagerPanel: React.FC<{ onLogHistory: (s: string) => void }> = ({ onLogHistory }) => {
  const [items, setItems] = useState<ClipboardItemRecord[]>([]);
  const [textDraft, setTextDraft] = useState('');
  const [labelDraft, setLabelDraft] = useState('');
  const [isSnippet, setIsSnippet] = useState(true);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const refresh = async () => {
    setItems(await clipboardRepo.listItems());
  };

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.content.toLowerCase().includes(q) ||
        (i.label || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    await clipboardRepo.saveItem({
      content: textDraft.trim(),
      label: labelDraft.trim() || null,
      isSnippet,
    });
    onLogHistory(isSnippet ? 'Saved text snippet' : 'Saved clipboard entry');
    setTextDraft('');
    setLabelDraft('');
    await refresh();
  };

  const handleCaptureClipboard = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        notify({ type: 'info', title: 'Clipboard Empty', message: 'No text found in system clipboard.' });
        return;
      }
      await clipboardRepo.saveItem({ content: clipText.trim(), isSnippet: false });
      onLogHistory('Captured clipboard text on demand');
      await refresh();
    } catch {
      notify({
        type: 'info',
        title: 'Clipboard Permission Needed',
        message: 'Paste manually below if the browser/OS restricts background clipboard reads.',
      });
    }
  };

  const handleCopy = async (item: ClipboardItemRecord) => {
    const ok = await copyToClipboard(item.content);
    if (ok) {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    }
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>Privacy-first: clipboard is never read silently in the background.</span>
      </div>

      <form onSubmit={handleSaveManual} className="space-y-2.5">
        <textarea
          rows={3}
          value={textDraft}
          onChange={(e) => setTextDraft(e.target.value)}
          placeholder="Paste or type a reusable snippet..."
          className={MonoInputClass}
        />
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={labelDraft}
            onChange={(e) => setLabelDraft(e.target.value)}
            placeholder="Label (optional, e.g. Email Signature)"
            className={`${MonoInputClass} flex-1`}
          />
          <label className="flex items-center gap-2 text-xs px-3 py-2 rounded-xl border border-black/12 dark:border-white/14">
            <input type="checkbox" checked={isSnippet} onChange={(e) => setIsSnippet(e.target.checked)} />
            <span>Saved Snippet</span>
          </label>
          <button type="submit" className={MonoButtonPrimary}>
            <Plus className="w-4 h-4" /> Save
          </button>
          <button type="button" onClick={() => void handleCaptureClipboard()} className={MonoButtonSecondary}>
            <Clipboard className="w-4 h-4" /> Paste Clipboard
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved snippets & clipboard history..."
            className={`${MonoInputClass} pl-8 text-xs`}
          />
        </div>
        <button
          type="button"
          onClick={async () => setItems(await clipboardRepo.clearNonSnippets())}
          className={MonoButtonSecondary}
        >
          Clear History
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No clipboard items or snippets saved yet.</p>
      ) : (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {filtered.map((item) => (
            <div key={item.id} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  {item.label && <span className="font-semibold">{item.label}</span>}
                  <span className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10 text-[10px]">
                    {item.isSnippet ? 'Snippet' : 'Clipboard'}
                  </span>
                </div>
                <pre className="text-xs font-mono whitespace-pre-wrap break-words text-neutral-700 dark:text-neutral-300">
                  {item.content.slice(0, 400)}
                </pre>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy(item)}
                  className={MonoButtonSecondary}
                >
                  {copiedId === item.id ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={async () => setItems(await clipboardRepo.togglePin(item.id))}
                  aria-label="Pin item"
                  className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <Pin className="w-4 h-4" fill={item.pinned ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={async () => setItems(await clipboardRepo.deleteItem(item.id))}
                  aria-label="Delete clipboard item"
                  className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
