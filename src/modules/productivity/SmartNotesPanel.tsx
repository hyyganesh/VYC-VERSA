import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FolderPlus, Mic, Pin, Plus, Search, Star, Trash2, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../../components/ToolShell';
import { downloadText } from '../../services/storage';
import { FolderRecord, productivityRepo, SmartNoteRecord } from './productivityRepo';

export const SmartNotesPanel: React.FC<{ onLogHistory: (s: string) => void }> = ({ onLogHistory }) => {
  const [notes, setNotes] = useState<SmartNoteRecord[]>([]);
  const [folders, setFolders] = useState<FolderRecord[]>([]);
  const [activeId, setActiveId] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [search, setSearch] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [folderDraft, setFolderDraft] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    void (async () => {
      const [loadedNotes, loadedFolders] = await Promise.all([
        productivityRepo.listNotes(),
        productivityRepo.listFolders('note'),
      ]);
      if (loadedNotes.length === 0) {
        const starter = await productivityRepo.upsertNote({
          id: 'welcome',
          title: 'Quick Note',
          content: 'Notes are saved locally in SQLite with folders, tags, and pinning.',
        });
        setNotes([starter]);
        setActiveId(starter.id);
      } else {
        setNotes(loadedNotes);
        setActiveId(loadedNotes[0]?.id || '');
      }
      setFolders(loadedFolders);
    })();
  }, []);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (selectedFolderId !== 'all' && n.folderId !== selectedFolderId) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, selectedFolderId, search]);

  const active = notes.find((n) => n.id === activeId) || filteredNotes[0] || null;

  const refreshNotes = async () => {
    setNotes(await productivityRepo.listNotes());
  };

  const patchActive = async (patch: Partial<SmartNoteRecord>) => {
    if (!active) return;
    await productivityRepo.upsertNote({ id: active.id, ...patch });
    await refreshNotes();
  };

  const createNote = async () => {
    const created = await productivityRepo.upsertNote({
      title: 'Untitled Note',
      content: '',
      folderId: selectedFolderId === 'all' ? null : selectedFolderId,
    });
    await refreshNotes();
    setActiveId(created.id);
    onLogHistory('Created a new Smart Note');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const created = await productivityRepo.upsertNote({
      title: file.name.replace(/\.(txt|md|json)$/i, ''),
      content: text.slice(0, 50000),
      folderId: selectedFolderId === 'all' ? null : selectedFolderId,
    });
    await refreshNotes();
    setActiveId(created.id);
    onLogHistory(`Imported note "${file.name}"`);
  };

  const toggleVoiceNote = () => {
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec || !active) return;
    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = Array.from(ev.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      if (transcript) {
        void patchActive({ content: `${active.content}${active.content ? '\n' : ''}${transcript}` });
      }
    };
    rec.onerror = () => setIsDictating(false);
    rec.onend = () => setIsDictating(false);
    recognitionRef.current = rec;
    setIsDictating(true);
    rec.start();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className={`${MonoSurface} space-y-3`}>
        <div className="flex gap-2">
          <button type="button" onClick={() => void createNote()} className={`${MonoButtonPrimary} flex-1`}>
            <Plus className="w-4 h-4" /> New Note
          </button>
          <label className={`${MonoButtonSecondary} cursor-pointer`} title="Import .txt or .md">
            <Upload className="w-4 h-4" />
            <input type="file" accept=".txt,.md,.markdown" onChange={handleImportFile} className="hidden" />
          </label>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or #tags..."
            className={`${MonoInputClass} pl-8 text-xs`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto vyc-no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedFolderId('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap border ${
              selectedFolderId === 'all'
                ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                : 'border-black/15 dark:border-white/15 text-neutral-500'
            }`}
          >
            All ({notes.length})
          </button>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedFolderId(f.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap border ${
                selectedFolderId === f.id
                  ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                  : 'border-black/15 dark:border-white/15 text-neutral-500'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={folderDraft}
            onChange={(e) => setFolderDraft(e.target.value)}
            placeholder="New folder..."
            className={`${MonoInputClass} text-xs py-1.5`}
          />
          <button
            type="button"
            onClick={async () => {
              if (!folderDraft.trim()) return;
              const f = await productivityRepo.createFolder('note', folderDraft.trim());
              setFolders(await productivityRepo.listFolders('note'));
              setSelectedFolderId(f.id);
              setFolderDraft('');
            }}
            aria-label="Create folder"
            className={MonoButtonSecondary}
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-black/10 dark:divide-white/10 max-h-72 overflow-y-auto">
          {filteredNotes.map((n) => (
            <div
              key={n.id}
              className={`py-2.5 flex items-center justify-between gap-2 ${
                active?.id === n.id ? 'font-semibold text-black dark:text-white' : 'text-neutral-500'
              }`}
            >
              <button type="button" onClick={() => setActiveId(n.id)} className="text-left truncate flex-1 text-sm flex items-center gap-1.5">
                {n.isPinned && <Pin className="w-3 h-3 shrink-0" />}
                {n.isFavorite && <Star className="w-3 h-3 shrink-0" fill="currentColor" />}
                <span className="truncate">{n.title || 'Untitled'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const next = await productivityRepo.deleteNote(n.id);
                  setNotes(next);
                  if (activeId === n.id) setActiveId(next[0]?.id || '');
                }}
                aria-label="Delete note"
                className="p-1 hover:text-black dark:hover:text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className={`md:col-span-2 ${MonoSurface} space-y-3`}>
        {active ? (
          <>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={active.title}
                onChange={(e) => void patchActive({ title: e.target.value })}
                placeholder="Note title"
                className={`${MonoInputClass} font-semibold flex-1`}
              />
              <button
                type="button"
                onClick={() => void patchActive({ isPinned: !active.isPinned })}
                aria-label="Pin note"
                className={`${MonoButtonSecondary} ${active.isPinned ? 'border-black dark:border-white' : ''}`}
              >
                <Pin className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void patchActive({ isFavorite: !active.isFavorite })}
                aria-label="Favorite note"
                className={MonoButtonSecondary}
              >
                <Star className="w-4 h-4" fill={active.isFavorite ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                onClick={toggleVoiceNote}
                aria-label="Voice dictation"
                className={`${MonoButtonSecondary} ${isDictating ? 'bg-black text-white dark:bg-white dark:text-black' : ''}`}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                ['H1', '# '],
                ['Bold', '**bold**'],
                ['List', '\n- '],
                ['Checklist', '\n- [ ] '],
              ].map(([label, snippet]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => void patchActive({ content: `${active.content}${snippet}` })}
                  className="px-2 py-1 rounded-lg border border-black/12 dark:border-white/14 text-neutral-600 dark:text-neutral-300 hover:border-black/35 dark:hover:border-white/35"
                >
                  {label}
                </button>
              ))}
              {active.tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => void patchActive({ tags: active.tags.filter((x) => x !== t) })}
                  className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10 text-[11px]"
                >
                  #{t} ×
                </button>
              ))}
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && tagDraft.trim()) {
                    e.preventDefault();
                    const clean = tagDraft.trim().replace(/^#/, '');
                    if (!active.tags.includes(clean)) {
                      void patchActive({ tags: [...active.tags, clean] });
                    }
                    setTagDraft('');
                  }
                }}
                placeholder="+ tag & Enter"
                className="px-2 py-0.5 rounded-lg border border-black/12 dark:border-white/14 bg-transparent text-[11px] w-24"
              />
            </div>

            <textarea
              rows={10}
              value={active.content}
              onChange={(e) => void patchActive({ content: e.target.value })}
              placeholder="Write your note..."
              className={`${MonoInputClass} min-h-[220px]`}
            />

            <ResultActionBar
              copyText={`${active.title}\n\n${active.content}`}
              shareTitle={active.title}
              extra={
                <div className="flex gap-2">
                  <button type="button" onClick={() => downloadText(active.content, `${active.title || 'note'}.md`)} className={MonoButtonSecondary}>
                    Export .md
                  </button>
                  <button type="button" onClick={() => downloadText(active.content, `${active.title || 'note'}.txt`)} className={MonoButtonSecondary}>
                    Export .txt
                  </button>
                </div>
              }
            />
          </>
        ) : (
          <p className="text-sm text-neutral-500">Create a note to get started.</p>
        )}
      </div>
    </div>
  );
};
