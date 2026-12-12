import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ArrowLeft, ChevronRight, Download, FileText, Folder, FolderOpen, Trash2, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { DocumentCenterPanel } from '../modules/documents/DocumentCenterPanel';
import { FileManagerPanel } from '../modules/files/FileManagerPanel';
import { useSubBackHandler } from '../services/navigationStack';
import { notify, notifyConversionCompleted, runWithForegroundProgress } from '../services/notifications';
import { downloadBlob } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const MAGIC_SIGNATURES: Array<{ hex: string; type: string; ext: string }> = [
  { hex: '25504446', type: 'PDF Document', ext: '.pdf' },
  { hex: '89504E470D0A1A0A', type: 'PNG Image', ext: '.png' },
  { hex: 'FFD8FF', type: 'JPEG Image', ext: '.jpg' },
  { hex: '47494638', type: 'GIF Image', ext: '.gif' },
  { hex: '52494646', type: 'RIFF Container (WebP / WAV / AVI)', ext: '.webp / .wav' },
  { hex: '504B0304', type: 'ZIP Archive (or DOCX / XLSX / APK)', ext: '.zip / .apk' },
  { hex: '1F8B', type: 'GZIP Compressed Archive', ext: '.gz' },
  { hex: '377ABCAF271C', type: '7-Zip Archive', ext: '.7z' },
  { hex: '526172211A07', type: 'RAR Archive', ext: '.rar' },
  { hex: '0061736D', type: 'WebAssembly Binary', ext: '.wasm' },
  { hex: '53514C6974652066', type: 'SQLite Database', ext: '.sqlite' },
  { hex: '494433', type: 'MP3 Audio (ID3)', ext: '.mp3' },
  { hex: '664C6143', type: 'FLAC Audio', ext: '.flac' },
  { hex: '7F454C46', type: 'ELF Executable', ext: '.elf' },
];

type BrowserNode =
  | { kind: 'folder'; path: string; title: string; archiveZip?: JSZip }
  | {
      kind: 'file';
      path: string;
      name: string;
      size: number;
      type: string;
      modified: number;
      sha256?: string;
      file?: File;
      zipEntry?: JSZip.JSZipObject;
      archiveZip?: JSZip;
    };

export const FileArchiveToolsView: React.FC<ToolRuntimeProps> = ({ tool, onLogHistory, isOnline }) => {
  if (tool.id === 'document-center') {
    return <DocumentCenterPanel onLogHistory={onLogHistory} />;
  }
  if (tool.id === 'phone-file-manager') {
    return <FileManagerPanel onLogHistory={onLogHistory} />;
  }
  const [files, setFiles] = useState<File[]>([]);
  const [search, setSearch] = useState('');
  const [browserStack, setBrowserStack] = useState<BrowserNode[]>([{ kind: 'folder', path: '', title: 'File List' }]);
  const [zipEntries, setZipEntries] = useState<Array<{ name: string; dir: boolean; size: number; file: JSZip.JSZipObject }>>([]);
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; type: string; modified: string; sha256: string } | null>(null);
  const [duplicates, setDuplicates] = useState<Array<{ hash: string; files: File[] }>>([]);
  const [docPreview, setDocPreview] = useState<{
    kind: 'text' | 'image' | 'csv' | 'pdf' | 'binary';
    content: string;
    rows?: string[][];
    pdfPages?: number;
    pdfPreviewImage?: string;
  } | null>(null);
  const [magicResult, setMagicResult] = useState<{ hex: string; detected: string; ext: string; declared: string } | null>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const imgUrl = docPreview?.kind === 'image' ? docPreview.content : null;
    return () => {
      if (imgUrl && imgUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imgUrl);
      }
    };
  }, [docPreview]);

  const multiSelect = ['file-browser', 'zip-creator', 'file-size-analyzer', 'duplicate-file-finder'].includes(tool.id);

  useSubBackHandler(
    'file-browser-stack',
    tool.id === 'file-browser' && browserStack.length > 1,
    () => {
      if (browserStack.length <= 1) return false;
      setBrowserStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
      return true;
    }
  );

  useSubBackHandler(
    'file-doc-preview-back',
    Boolean(docPreview),
    () => {
      if (!docPreview) return false;
      setDocPreview(null);
      return true;
    }
  );

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setStatus('');

    if (multiSelect) {
      const next = tool.id === 'zip-creator' ? [...files, ...picked] : picked;
      setFiles(next);
      if (tool.id === 'file-browser') {
        setBrowserStack([{ kind: 'folder', path: '', title: 'File List' }]);
      }
      if (tool.id === 'duplicate-file-finder') {
        setStatus('Computing SHA-256 content hashes...');
        const map = new Map<string, File[]>();
        for (const f of next) {
          const hash = await sha256Hex(await f.arrayBuffer());
          map.set(hash, [...(map.get(hash) || []), f]);
        }
        const dupes = [...map.entries()].filter(([, arr]) => arr.length > 1).map(([hash, arr]) => ({ hash, files: arr }));
        setDuplicates(dupes);
        setStatus(`Scanned ${next.length} file(s): found ${dupes.length} duplicate group(s).`);
        onLogHistory(`Duplicate scan: ${dupes.length} duplicate groups in ${next.length} files`);
        notify({
          type: 'success',
          title: 'Scan Finished',
          message: `Found ${dupes.length} duplicate group(s) across ${next.length} file(s).`,
        });
      }
      return;
    }

    const single = picked[0];
    setFiles([single]);

    if (tool.id === 'zip-extractor') {
      try {
        const zip = await JSZip.loadAsync(await single.arrayBuffer());
        const entries: Array<{ name: string; dir: boolean; size: number; file: JSZip.JSZipObject }> = [];
        zip.forEach((relPath, obj) => {
          const internal = obj as unknown as { _data?: { uncompressedSize?: number } };
          entries.push({ name: relPath, dir: obj.dir, size: internal._data?.uncompressedSize || 0, file: obj });
        });
        const fileCount = entries.filter((x) => !x.dir).length;
        setZipEntries(entries);
        setStatus(`Archive opened: ${fileCount} file(s).`);
        onLogHistory(`Opened ZIP archive ${single.name}`);
        notify({
          type: 'success',
          title: 'ZIP Extracted',
          message: `${single.name} ready with ${fileCount} file(s).`,
        });
      } catch {
        setStatus('Invalid or corrupted ZIP archive.');
        notify({
          type: 'error',
          title: 'Extraction Failed',
          message: `"${single.name}" is not a valid or readable ZIP archive.`,
        });
      }
    } else if (tool.id === 'file-information') {
      const hash = await sha256Hex(await single.arrayBuffer());
      setFileInfo({
        name: single.name,
        size: single.size,
        type: single.type || 'application/octet-stream',
        modified: new Date(single.lastModified).toLocaleString(),
        sha256: hash,
      });
      onLogHistory(`Inspected ${single.name} (${fmtSize(single.size)})`);
    } else if (tool.id === 'document-viewer') {
      if (single.type.startsWith('image/')) {
        setDocPreview({ kind: 'image', content: URL.createObjectURL(single) });
      } else if (single.type === 'application/pdf' || single.name.toLowerCase().endsWith('.pdf')) {
        try {
          const bytes = new Uint8Array(await single.arrayBuffer());
          const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
          const totalPages = pdf.numPages;
          const firstPage = await pdf.getPage(1);
          const viewport = firstPage.getViewport({ scale: 1.25 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          let previewImage: string | undefined;
          if (ctx) {
            await firstPage.render({ canvas, canvasContext: ctx, viewport }).promise;
            previewImage = canvas.toDataURL('image/png');
          }
          const extracted: string[] = [];
          const maxTextPages = Math.min(totalPages, 5);
          for (let p = 1; p <= maxTextPages; p++) {
            const page = p === 1 ? firstPage : await pdf.getPage(p);
            const txtContent = await page.getTextContent();
            const line = txtContent.items
              .map((item) => ('str' in item ? item.str : ''))
              .join(' ')
              .trim();
            if (line) extracted.push(`[Page ${p}]\n${line}`);
          }
          setDocPreview({
            kind: 'pdf',
            content:
              extracted.join('\n\n').slice(0, 40000) ||
              'No embedded selectable text found (rendered page 1 preview above).',
            pdfPages: totalPages,
            pdfPreviewImage: previewImage,
          });
          setStatus(`Loaded ${single.name} · ${totalPages} page(s)`);
        } catch {
          setDocPreview({
            kind: 'binary',
            content: `Unable to preview PDF (${single.name}). Try PDF Metadata Viewer or PDF to Images.`,
          });
        }
      } else if (single.name.toLowerCase().endsWith('.csv')) {
        const txt = await single.text();
        const rows = txt.split(/\r?\n/).filter(Boolean).slice(0, 100).map((r) => r.split(','));
        setDocPreview({ kind: 'csv', content: txt, rows });
      } else if (single.type.startsWith('text/') || /\.(json|md|js|ts|css|html|xml|yml|yaml|log|txt)$/i.test(single.name)) {
        const txt = await single.text();
        setDocPreview({ kind: 'text', content: txt.slice(0, 40000) });
      } else {
        setDocPreview({ kind: 'binary', content: `Binary document (${single.type || 'unknown'}, ${fmtSize(single.size)}). Use File Extension Detector for signature analysis.` });
      }
      onLogHistory(`Viewed ${single.name}`);
    } else if (tool.id === 'file-extension-detector') {
      const slice = new Uint8Array(await single.slice(0, 16).arrayBuffer());
      const hex = Array.from(slice).map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
      const match = MAGIC_SIGNATURES.find((sig) => hex.startsWith(sig.hex));
      const declaredExt = single.name.includes('.') ? '.' + single.name.split('.').pop()?.toLowerCase() : '(none)';
      const isText = slice.every((b) => b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126));
      setMagicResult({
        hex: hex.match(/.{1,2}/g)?.join(' ') || '',
        detected: match ? match.type : isText ? 'Plain Text / UTF-8 Source' : 'Unknown Binary Format',
        ext: match ? match.ext : isText ? '.txt / .json / .csv' : 'Unknown',
        declared: declaredExt,
      });
      onLogHistory(`Detected file signature for ${single.name}`);
    }
  };

  const buildZip = async () => {
    if (!files.length) return;
    setStatus('Compressing ZIP archive...');
    try {
      await runWithForegroundProgress('Creating ZIP Archive', `Compressing ${files.length} file(s)...`, async () => {
        const zip = new JSZip();
        for (const f of files) {
          zip.file(f.name, await f.arrayBuffer());
        }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-archive.zip', source: tool.name });
        downloadBlob(blob, 'vyc-archive.zip');
        setStatus(`Created vyc-archive.zip (${fmtSize(blob.size)}) from ${files.length} file(s).`);
        onLogHistory(`Created ZIP (${files.length} files · ${fmtSize(blob.size)})`);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create ZIP archive.';
      setStatus(msg);
      notify({
        type: 'error',
        title: 'ZIP Creation Failed',
        message: msg,
        source: tool.name,
        channel: 'conversions',
        toolId: tool.id,
        systemAlso: true,
      });
    }
  };

  const sortedBySize = useMemo(() => [...files].sort((a, b) => b.size - a.size), [files]);
  const totalBytes = useMemo(() => files.reduce((a, f) => a + f.size, 0), [files]);

  const currentBrowserFrame = browserStack[browserStack.length - 1] ?? { kind: 'folder', path: '', title: 'File List' };

  const activeArchiveZip = useMemo(() => {
    for (let i = browserStack.length - 1; i >= 0; i--) {
      const node = browserStack[i];
      if (node.archiveZip) return node.archiveZip;
    }
    return undefined;
  }, [browserStack]);

  const browserItems = useMemo(() => {
    if (currentBrowserFrame.kind !== 'folder') {
      return { folders: [] as Array<{ name: string; path: string; count: number }>, entries: [] as BrowserNode[] };
    }
    const prefix = currentBrowserFrame.path ? `${currentBrowserFrame.path.replace(/\/+$/, '')}/` : '';
    const folderCounts = new Map<string, number>();
    const entries: BrowserNode[] = [];
    const q = search.trim().toLowerCase();

    if (activeArchiveZip) {
      activeArchiveZip.forEach((relPath, zipObj) => {
        const clean = relPath.replace(/^\/+|\/+$/g, '');
        if (!clean || (prefix && !clean.startsWith(prefix))) return;
        const remainder = clean.slice(prefix.length);
        if (!remainder) return;
        const slashIdx = remainder.indexOf('/');
        if (slashIdx >= 0 || zipObj.dir) {
          const folderName = slashIdx >= 0 ? remainder.slice(0, slashIdx) : remainder;
          if (!q || folderName.toLowerCase().includes(q)) {
            folderCounts.set(folderName, (folderCounts.get(folderName) || 0) + (zipObj.dir ? 0 : 1));
          }
        } else if (!q || remainder.toLowerCase().includes(q)) {
          const internal = zipObj as unknown as { _data?: { uncompressedSize?: number } };
          entries.push({
            kind: 'file',
            path: clean,
            name: remainder,
            size: internal._data?.uncompressedSize || 0,
            type: 'Archive Entry',
            modified: zipObj.date?.getTime() || Date.now(),
            zipEntry: zipObj,
            archiveZip: activeArchiveZip,
          });
        }
      });
    } else {
      for (const f of files) {
        const rel = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).replace(/^\/+/, '');
        if (prefix && !rel.startsWith(prefix)) continue;
        const remainder = rel.slice(prefix.length);
        if (!remainder) continue;
        const slashIdx = remainder.indexOf('/');
        if (slashIdx >= 0) {
          const folderName = remainder.slice(0, slashIdx);
          if (!q || folderName.toLowerCase().includes(q)) {
            folderCounts.set(folderName, (folderCounts.get(folderName) || 0) + 1);
          }
        } else if (!q || remainder.toLowerCase().includes(q)) {
          entries.push({
            kind: 'file',
            path: rel,
            name: remainder,
            size: f.size,
            type: f.type || 'Unknown MIME',
            modified: f.lastModified,
            file: f,
          });
        }
      }
    }

    const folders = [...folderCounts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, path: `${prefix}${name}`, count }));

    return { folders, entries };
  }, [activeArchiveZip, currentBrowserFrame, files, search]);

  const openFileDetails = async (node: Extract<BrowserNode, { kind: 'file' }>) => {
    let sha256: string | undefined;
    let archiveZip = node.archiveZip;
    try {
      if (node.file) {
        const buf = await node.file.arrayBuffer();
        sha256 = await sha256Hex(buf);
        if (node.name.toLowerCase().endsWith('.zip')) {
          archiveZip = await JSZip.loadAsync(buf);
        }
      } else if (node.zipEntry) {
        const buf = await node.zipEntry.async('arraybuffer');
        sha256 = await sha256Hex(buf);
      }
    } catch {
      // Ignore hash/archive errors for preview
    }
    setBrowserStack((prev) => [...prev, { ...node, sha256, archiveZip }]);
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className={tool.id === 'file-browser' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
        <label className="flex flex-col items-center justify-center p-7 rounded-2xl border border-dashed border-black/25 dark:border-white/25 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
          <Upload className="w-6 h-6 mb-2 text-neutral-500" />
          <span className="text-sm font-medium text-center">
            {tool.id === 'zip-extractor'
              ? 'Select a .zip archive to extract'
              : multiSelect
                ? 'Select multiple files from your device'
                : 'Select a file to inspect'}
          </span>
          <span className="text-xs text-neutral-500 mt-1 text-center">100% local processing · Files never leave your device</span>
          <input
            type="file"
            multiple={multiSelect}
            accept={tool.id === 'zip-extractor' ? '.zip,application/zip' : undefined}
            onChange={handleSelect}
            className="hidden"
          />
        </label>

        {tool.id === 'file-browser' && (
          <label className="flex flex-col items-center justify-center p-7 rounded-2xl border border-dashed border-black/25 dark:border-white/25 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
            <FolderOpen className="w-6 h-6 mb-2 text-neutral-500" />
            <span className="text-sm font-medium text-center">Select a folder with subfolders</span>
            <span className="text-xs text-neutral-500 mt-1 text-center">Browse folders, subfolders & file details</span>
            <input
              type="file"
              multiple
              {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
              onChange={handleSelect}
              className="hidden"
            />
          </label>
        )}
      </div>

      {status && <p className="text-xs font-mono text-neutral-500">{status}</p>}

      {tool.id === 'file-browser' && files.length > 0 && (
        <div className="space-y-3">
          {/* Hierarchical Breadcrumb / Nested Back Bar */}
          {browserStack.length > 1 && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
              <button
                type="button"
                onClick={() => setBrowserStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
                className="vyc-bounce inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl border border-black/12 dark:border-white/14 text-xs font-semibold text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/8"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <div className="text-xs font-mono text-neutral-500 truncate">
                {browserStack.map((n) => (n.kind === 'folder' ? n.title : n.name)).join(' / ')}
              </div>
            </div>
          )}

          {currentBrowserFrame.kind === 'file' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-black/12 dark:border-white/14 bg-black/[0.02] dark:bg-white/[0.03] divide-y divide-black/10 dark:divide-white/10 text-sm">
                <div className="pb-3 flex items-center gap-3">
                  <span className="vyc-spatial-tile w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{currentBrowserFrame.name}</div>
                    <div className="text-xs font-mono text-neutral-500 truncate">{currentBrowserFrame.path}</div>
                  </div>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-neutral-500">Size</span>
                  <span className="font-mono">{fmtSize(currentBrowserFrame.size)} ({currentBrowserFrame.size.toLocaleString()} bytes)</span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-neutral-500">Type</span>
                  <span className="font-mono truncate">{currentBrowserFrame.type}</span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-neutral-500">Modified</span>
                  <span className="font-mono text-xs sm:text-sm">{new Date(currentBrowserFrame.modified).toLocaleString()}</span>
                </div>
                {currentBrowserFrame.sha256 && (
                  <div className="pt-2.5 flex flex-col gap-1">
                    <span className="text-neutral-500">SHA-256</span>
                    <span className="font-mono text-xs break-all">{currentBrowserFrame.sha256}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    if (currentBrowserFrame.file) {
                      downloadBlob(currentBrowserFrame.file, currentBrowserFrame.name);
                    } else if (currentBrowserFrame.zipEntry) {
                      const blob = await currentBrowserFrame.zipEntry.async('blob');
                      downloadBlob(blob, currentBrowserFrame.name);
                    }
                  }}
                  className={MonoButtonPrimary}
                >
                  <Download className="w-4 h-4" /> Save File
                </button>

                {currentBrowserFrame.archiveZip && (
                  <button
                    type="button"
                    onClick={() =>
                      setBrowserStack((prev) => [
                        ...prev,
                        {
                          kind: 'folder',
                          path: '',
                          title: `${currentBrowserFrame.name} Contents`,
                          archiveZip: currentBrowserFrame.archiveZip,
                        },
                      ])
                    }
                    className={MonoButtonSecondary}
                  >
                    <FolderOpen className="w-4 h-4" /> Open Subfolder Contents
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter current folder..."
                className={MonoInputClass}
              />
              <div className="divide-y divide-black/10 dark:divide-white/10">
                {browserItems.folders.map((folder) => (
                  <button
                    key={folder.path}
                    type="button"
                    onClick={() =>
                      setBrowserStack((prev) => [
                        ...prev,
                        {
                          kind: 'folder',
                          path: folder.path,
                          title: folder.name,
                          archiveZip: activeArchiveZip,
                        },
                      ])
                    }
                    className="w-full py-3 flex items-center justify-between gap-3 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5 px-1 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder className="w-4 h-4 shrink-0 text-black dark:text-white" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{folder.name}</div>
                        <div className="text-xs font-mono text-neutral-500">
                          Subfolder · {folder.count} item{folder.count === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </button>
                ))}

                {browserItems.entries.map((item, idx) => {
                  if (item.kind !== 'file') return null;
                  return (
                    <div key={`${item.path}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => void openFileDetails(item)}
                        className="flex-1 flex items-center gap-2.5 min-w-0 text-left hover:opacity-80"
                      >
                        <FileText className="w-4 h-4 shrink-0 text-neutral-500" />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{item.name}</div>
                          <div className="text-xs font-mono text-neutral-500">
                            {fmtSize(item.size)} · {item.type}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void openFileDetails(item)}
                        className={MonoButtonSecondary}
                      >
                        Details
                      </button>
                    </div>
                  );
                })}

                {browserItems.folders.length === 0 && browserItems.entries.length === 0 && (
                  <p className="py-6 text-center text-xs text-neutral-500">No files or subfolders matched.</p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tool.id === 'zip-creator' && files.length > 0 && (
        <div className="space-y-3">
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="py-2 flex items-center justify-between text-xs font-mono">
                <span className="truncate">{f.name} ({fmtSize(f.size)})</span>
                <button type="button" onClick={() => setFiles((arr) => arr.filter((_, i) => i !== idx))} className="p-1"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
          <button type="button" onClick={buildZip} className={MonoButtonPrimary}>
            <Download className="w-4 h-4" /> Create & Download .zip ({files.length} files)
          </button>
        </div>
      )}

      {tool.id === 'zip-extractor' && zipEntries.length > 0 && (
        <div className="divide-y divide-black/10 dark:divide-white/10 max-h-80 overflow-y-auto">
          {zipEntries.filter((e) => !e.dir).map((entry) => (
            <div key={entry.name} className="py-2.5 flex items-center justify-between gap-3 text-xs font-mono">
              <div className="truncate">
                <div className="truncate text-black dark:text-white">{entry.name}</div>
                <div className="text-neutral-500">{fmtSize(entry.size)}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const blob = await entry.file.async('blob');
                    downloadBlob(blob, entry.name.split('/').pop() || entry.name);
                  } catch {
                    notify({
                      type: 'error',
                      title: 'Extract Failed',
                      message: `Could not extract "${entry.name}".`,
                    });
                  }
                }}
                className={MonoButtonSecondary}
              >
                Extract
              </button>
            </div>
          ))}
        </div>
      )}

      {tool.id === 'file-information' && fileInfo && (
        <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
          {[
            ['Name', fileInfo.name],
            ['Exact Size', `${fmtSize(fileInfo.size)} (${fileInfo.size.toLocaleString()} bytes)`],
            ['MIME Type', fileInfo.type],
            ['Last Modified', fileInfo.modified],
            ['SHA-256 Digest', fileInfo.sha256],
          ].map(([k, v]) => (
            <div key={k} className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <span className="text-neutral-500">{k}</span>
              <span className="font-mono text-xs sm:text-sm break-all">{v}</span>
            </div>
          ))}
        </div>
      )}

      {tool.id === 'file-size-analyzer' && sortedBySize.length > 0 && (
        <div className="space-y-3">
          <div className="text-xs font-mono text-neutral-500">Total across {sortedBySize.length} file(s): {fmtSize(totalBytes)}</div>
          {sortedBySize.map((f, idx) => {
            const pct = totalBytes > 0 ? (f.size / totalBytes) * 100 : 0;
            return (
              <div key={`${f.name}-${idx}`} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="truncate pr-3">{f.name}</span>
                  <span className="shrink-0">{fmtSize(f.size)} ({pct.toFixed(1)}%)</span>
                </div>
                <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                  <div className="h-full bg-black dark:bg-white" style={{ width: `${Math.max(1, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tool.id === 'duplicate-file-finder' && files.length > 0 && (
        <div className="space-y-3">
          {duplicates.length === 0 ? (
            <p className="text-sm text-neutral-500">All selected files have unique SHA-256 content hashes.</p>
          ) : (
            duplicates.map((group) => (
              <div key={group.hash} className="p-4 rounded-xl border border-black/15 dark:border-white/15 space-y-1.5">
                <div className="text-xs font-mono text-neutral-500 truncate">SHA-256: {group.hash}</div>
                {group.files.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="text-sm font-mono">{f.name} · {fmtSize(f.size)}</div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {tool.id === 'document-viewer' && docPreview && (
        <div>
          {docPreview.kind === 'image' && <img src={docPreview.content} alt="Document preview" className="max-h-96 rounded-xl mx-auto" />}
          {docPreview.kind === 'text' && (
            <pre className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto max-h-96 whitespace-pre-wrap">
              {docPreview.content}
            </pre>
          )}
          {docPreview.kind === 'csv' && docPreview.rows && (
            <div className="overflow-x-auto max-h-96 border border-black/10 dark:border-white/10 rounded-xl">
              <table className="w-full text-xs font-mono">
                <tbody>
                  {docPreview.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-black/8 dark:border-white/8">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className={`px-3 py-1.5 ${rIdx === 0 ? 'font-bold bg-black/5 dark:bg-white/5' : ''}`}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {docPreview.kind === 'pdf' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-neutral-500">
                PDF Document · {docPreview.pdfPages ?? 1} page(s)
              </div>
              {docPreview.pdfPreviewImage && (
                <img
                  src={docPreview.pdfPreviewImage}
                  alt="PDF page 1 preview"
                  className="max-h-96 rounded-xl mx-auto border border-black/10 dark:border-white/10"
                />
              )}
              <pre className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto max-h-64 whitespace-pre-wrap">
                {docPreview.content}
              </pre>
            </div>
          )}
          {docPreview.kind === 'binary' && <p className="text-sm text-neutral-500">{docPreview.content}</p>}
        </div>
      )}

      {tool.id === 'file-extension-detector' && magicResult && (
        <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
          <div className="py-2.5 flex justify-between"><span className="text-neutral-500">Detected Format</span><span className="font-semibold">{magicResult.detected}</span></div>
          <div className="py-2.5 flex justify-between"><span className="text-neutral-500">Expected Extension</span><span className="font-mono">{magicResult.ext}</span></div>
          <div className="py-2.5 flex justify-between"><span className="text-neutral-500">Declared Extension</span><span className="font-mono">{magicResult.declared}</span></div>
          <div className="py-2.5 flex flex-col gap-1"><span className="text-neutral-500">Header Magic Bytes (Hex)</span><span className="font-mono text-xs">{magicResult.hex}</span></div>
        </div>
      )}

      <ResultActionBar
        copyText={fileInfo ? fileInfo.sha256 : magicResult ? `${magicResult.detected} (${magicResult.hex})` : undefined}
        shareTitle={tool.name}
        onReset={() => {
          setFiles([]);
          setBrowserStack([{ kind: 'folder', path: '', title: 'File List' }]);
          setZipEntries([]);
          setFileInfo(null);
          setDuplicates([]);
          setDocPreview(null);
          setMagicResult(null);
          setStatus('');
        }}
      />
    </div>
  );
};
