import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Download, FileText, Trash2, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { downloadBlob } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';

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

export const FileArchiveToolsView: React.FC<ToolRuntimeProps> = ({ tool, onLogHistory }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [search, setSearch] = useState('');
  const [zipEntries, setZipEntries] = useState<Array<{ name: string; dir: boolean; size: number; file: JSZip.JSZipObject }>>([]);
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; type: string; modified: string; sha256: string } | null>(null);
  const [duplicates, setDuplicates] = useState<Array<{ hash: string; files: File[] }>>([]);
  const [docPreview, setDocPreview] = useState<{ kind: 'text' | 'image' | 'csv' | 'binary'; content: string; rows?: string[][] } | null>(null);
  const [magicResult, setMagicResult] = useState<{ hex: string; detected: string; ext: string; declared: string } | null>(null);
  const [status, setStatus] = useState('');

  const multiSelect = ['file-browser', 'zip-creator', 'file-size-analyzer', 'duplicate-file-finder'].includes(tool.id);

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setStatus('');

    if (multiSelect) {
      const next = tool.id === 'zip-creator' ? [...files, ...picked] : picked;
      setFiles(next);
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
      const zip = new JSZip();
      for (const f of files) {
        zip.file(f.name, await f.arrayBuffer());
      }
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      downloadBlob(blob, 'vyc-archive.zip');
      setStatus(`Created vyc-archive.zip (${fmtSize(blob.size)}) from ${files.length} file(s).`);
      onLogHistory(`Created ZIP (${files.length} files · ${fmtSize(blob.size)})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create ZIP archive.';
      setStatus(msg);
      notify({
        type: 'error',
        title: 'ZIP Creation Failed',
        message: msg,
      });
    }
  };

  const sortedBySize = useMemo(() => [...files].sort((a, b) => b.size - a.size), [files]);
  const totalBytes = useMemo(() => files.reduce((a, f) => a + f.size, 0), [files]);
  const filteredBrowser = useMemo(
    () => files.filter((f) => f.name.toLowerCase().includes(search.toLowerCase())),
    [files, search]
  );

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <label className="flex flex-col items-center justify-center p-7 rounded-2xl border border-dashed border-black/25 dark:border-white/25 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
        <Upload className="w-6 h-6 mb-2 text-neutral-500" />
        <span className="text-sm font-medium">
          {tool.id === 'zip-extractor'
            ? 'Select a .zip archive to extract'
            : multiSelect
              ? 'Select multiple files from your device'
              : 'Select a file to inspect'}
        </span>
        <span className="text-xs text-neutral-500 mt-1">100% local processing · Files never leave your device</span>
        <input
          type="file"
          multiple={multiSelect}
          accept={tool.id === 'zip-extractor' ? '.zip,application/zip' : undefined}
          onChange={handleSelect}
          className="hidden"
        />
      </label>

      {status && <p className="text-xs font-mono text-neutral-500">{status}</p>}

      {tool.id === 'file-browser' && files.length > 0 && (
        <div className="space-y-3">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter loaded files..." className={MonoInputClass} />
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {filteredBrowser.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 shrink-0 text-neutral-500" />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{f.name}</div>
                    <div className="text-xs font-mono text-neutral-500">{fmtSize(f.size)} · {f.type || 'Unknown MIME'}</div>
                  </div>
                </div>
                <button type="button" onClick={() => downloadBlob(f, f.name)} className={MonoButtonSecondary}>
                  <Download className="w-3.5 h-3.5" /> Save
                </button>
              </div>
            ))}
          </div>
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
