import React, { useState } from 'react';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ArrowDown, ArrowUp, Download, FileText, FolderArchive, Lock, Trash2, Unlock, Upload } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify, notifyConversionCompleted, runWithForegroundProgress } from '../services/notifications';
import { downloadBlob, saveBlobVerified } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

function parsePageRanges(spec: string, maxPages: number): number[] {
  const result: number[] = [];
  for (const part of spec.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    const start = Math.max(1, Math.min(maxPages, Number(m[1])));
    const end = m[2] ? Math.max(1, Math.min(maxPages, Number(m[2]))) : start;
    const step = start <= end ? 1 : -1;
    for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
      result.push(p - 1);
    }
  }
  return result;
}

async function deriveKey(password: string, salt: Uint8Array) {
  const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function convertSingleImageToPdfBlob(imgFile: File): Promise<Blob> {
  const img = new Image();
  const url = URL.createObjectURL(imgFile);
  try {
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error(`Unable to decode "${imgFile.name}" as an image.`));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);

    const doc = await PDFDocument.create();
    const embedded = await doc.embedJpg(jpegDataUrl);
    const page = doc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    const out = await doc.save();
    return new Blob([out as BlobPart], { type: 'application/pdf' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const PdfToolsView: React.FC<ToolRuntimeProps> = ({ tool, onLogHistory }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [rangeSpec, setRangeSpec] = useState('1-2');
  const [rotDeg, setRotDeg] = useState(90);
  const [watermark, setWatermark] = useState('CONFIDENTIAL');
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', keywords: '', creator: '' });
  const [renderedImages, setRenderedImages] = useState<Array<{ page: number; url: string }>>([]);
  const [imagePdfMode, setImagePdfMode] = useState<'separate' | 'merged'>('separate');
  const [separatePdfs, setSeparatePdfs] = useState<Array<{ id: string; name: string; size: number; blob: Blob }>>([]);
  const [password, setPassword] = useState('');
  const [lockMode, setLockMode] = useState<'lock' | 'unlock'>('lock');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const isMulti = tool.id === 'pdf-merger' || tool.id === 'images-to-pdf';

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setStatus('');
    setRenderedImages([]);
    setSeparatePdfs([]);

    if (isMulti) {
      setFiles((prev) => [...prev, ...picked]);
      e.target.value = '';
      return;
    }

    const single = picked[0];
    setFiles([single]);

    if (tool.id !== 'pdf-password-protection' || lockMode === 'lock') {
      try {
        const bytes = await single.arrayBuffer();
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const count = doc.getPageCount();
        setPageCount(count);
        setPageOrder(Array.from({ length: count }, (_, i) => i));
        setRangeSpec(count > 1 ? `1-${Math.min(2, count)}` : '1');
        setMeta({
          title: doc.getTitle() || '',
          author: doc.getAuthor() || '',
          subject: doc.getSubject() || '',
          keywords: doc.getKeywords() || '',
          creator: doc.getCreator() || '',
        });
        setStatus(`Loaded ${single.name} · ${count} page(s) · ${fmtBytes(single.size)}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to parse PDF file.';
        setStatus(msg);
        notify({
          type: 'error',
          title: 'PDF Load Failed',
          message: msg,
          source: tool.name,
          channel: 'conversions',
          toolId: tool.id,
          systemAlso: true,
        });
      }
    } else {
      setStatus(`Loaded encrypted container ${single.name} (${fmtBytes(single.size)})`);
    }
  };

  const execute = async () => {
    if (!files.length) return;
    setBusy(true);
    setStatus('Processing PDF locally...');
    try {
      await runWithForegroundProgress(tool.name, 'Processing document in background...', async () => {
      if (tool.id === 'pdf-merger') {
        const merged = await PDFDocument.create();
        for (const f of files) {
          const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const out = await merged.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-merged.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-merged.pdf');
        setStatus(`Merged ${files.length} PDFs (${merged.getPageCount()} pages · ${fmtBytes(out.byteLength)}).`);
        onLogHistory(`Merged ${files.length} PDFs (${merged.getPageCount()} pages)`);
      } else if (tool.id === 'pdf-splitter') {
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const indices = parsePageRanges(rangeSpec, src.getPageCount());
        if (!indices.length) throw new Error('Enter a valid page range (e.g. 1-3, 5).');
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, indices);
        copied.forEach((p) => outDoc.addPage(p));
        const out = await outDoc.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-split.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-split.pdf');
        setStatus(`Extracted ${indices.length} page(s) (${fmtBytes(out.byteLength)}).`);
        onLogHistory(`Split PDF pages ${rangeSpec}`);
      } else if (tool.id === 'pdf-compressor') {
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        src.setTitle('');
        src.setAuthor('');
        src.setSubject('');
        src.setKeywords([]);
        src.setProducer('Vyc Versa');
        const out = await src.save({ useObjectStreams: true, addDefaultPage: false });
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-compressed.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-compressed.pdf');
        const diff = files[0].size - out.byteLength;
        setStatus(`Optimized PDF: ${fmtBytes(files[0].size)} → ${fmtBytes(out.byteLength)} (${diff >= 0 ? `saved ${fmtBytes(diff)}` : 'already tightly packed'}).`);
        onLogHistory(`Optimized PDF (${fmtBytes(out.byteLength)})`);
      } else if (tool.id === 'pdf-to-images') {
        const loadingTask = pdfjsLib.getDocument({ data: await files[0].arrayBuffer() });
        const pdf = await loadingTask.promise;
        const maxRender = Math.min(pdf.numPages, 20);
        const imgs: Array<{ page: number; url: string }> = [];
        for (let p = 1; p <= maxRender; p++) {
          const page = await pdf.getPage(p);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d')!;
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          imgs.push({ page: p, url: canvas.toDataURL('image/png') });
        }
        setRenderedImages(imgs);
        setStatus(`Rendered ${imgs.length} of ${pdf.numPages} page(s) to PNG.`);
        onLogHistory(`Rendered ${imgs.length} PDF pages to PNG`);
        notifyConversionCompleted({
          toolId: tool.id,
          fileName: `${imgs.length} PNG page(s)`,
          source: tool.name,
        });
      } else if (tool.id === 'images-to-pdf') {
        if (imagePdfMode === 'separate') {
          const outputs: Array<{ id: string; name: string; size: number; blob: Blob }> = [];
          const usedNames = new Map<string, number>();

          for (let idx = 0; idx < files.length; idx++) {
            const imgFile = files[idx];
            setStatus(`Converting photo ${idx + 1} of ${files.length} into separate PDF...`);
            const blob = await convertSingleImageToPdfBlob(imgFile);
            const rawBase = imgFile.name.replace(/\.[^.]+$/, '') || `photo-${idx + 1}`;
            const count = (usedNames.get(rawBase) || 0) + 1;
            usedNames.set(rawBase, count);
            const pdfName = count === 1 ? `${rawBase}.pdf` : `${rawBase}-${count}.pdf`;
            outputs.push({ id: `${pdfName}-${idx}`, name: pdfName, size: blob.size, blob });
          }

          setSeparatePdfs(outputs);
          const totalBytes = outputs.reduce((sum, item) => sum + item.size, 0);
          setStatus(`Created ${outputs.length} separate PDF file(s) (${fmtBytes(totalBytes)} total). Download each individually or all separately below.`);
          onLogHistory(`Converted ${outputs.length} photos into ${outputs.length} separate PDFs`);
          notifyConversionCompleted({
            toolId: tool.id,
            fileName: outputs.length === 1 ? outputs[0].name : `${outputs.length} PDF files`,
            source: tool.name,
          });
        } else {
          const doc = await PDFDocument.create();
          for (let idx = 0; idx < files.length; idx++) {
            const imgFile = files[idx];
            setStatus(`Adding photo ${idx + 1} of ${files.length} to merged PDF...`);
            const img = new Image();
            const url = URL.createObjectURL(imgFile);
            try {
              await new Promise((res, rej) => {
                img.onload = res;
                img.onerror = () => rej(new Error(`Unable to decode "${imgFile.name}".`));
                img.src = url;
              });
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d')!;
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              const embedded = await doc.embedJpg(canvas.toDataURL('image/jpeg', 0.92));
              const page = doc.addPage([embedded.width, embedded.height]);
              page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
            } finally {
              URL.revokeObjectURL(url);
            }
          }
          const out = await doc.save();
          notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-images-merged.pdf', source: tool.name });
          downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-images-merged.pdf');
          setStatus(`Created 1 merged ${files.length}-page PDF (${fmtBytes(out.byteLength)}).`);
          onLogHistory(`Combined ${files.length} images into 1 PDF`);
        }
      } else if (tool.id === 'pdf-page-reorder') {
        if (!pageOrder.length) throw new Error('Keep at least one page.');
        const src = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, pageOrder);
        copied.forEach((p) => outDoc.addPage(p));
        const out = await outDoc.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-reordered.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-reordered.pdf');
        setStatus(`Exported reordered PDF (${pageOrder.length} pages).`);
        onLogHistory(`Reordered PDF (${pageOrder.length} pages)`);
      } else if (tool.id === 'pdf-rotation') {
        const doc = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        doc.getPages().forEach((p) => {
          const cur = p.getRotation().angle;
          p.setRotation(degrees((cur + rotDeg) % 360));
        });
        const out = await doc.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-rotated.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-rotated.pdf');
        setStatus(`Rotated all ${doc.getPageCount()} page(s) by ${rotDeg}°.`);
        onLogHistory(`Rotated PDF ${rotDeg}°`);
      } else if (tool.id === 'pdf-watermark') {
        const doc = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        doc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(watermark || 'VYC VERSA', {
            x: width * 0.16,
            y: height * 0.45,
            size: Math.min(width, height) * 0.085,
            font,
            color: rgb(0.35, 0.35, 0.35),
            opacity: 0.28,
            rotate: degrees(35),
          });
        });
        const out = await doc.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-watermarked.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-watermarked.pdf');
        setStatus(`Watermarked ${doc.getPageCount()} page(s).`);
        onLogHistory(`Watermarked PDF (${doc.getPageCount()} pages)`);
      } else if (tool.id === 'pdf-metadata-viewer') {
        const doc = await PDFDocument.load(await files[0].arrayBuffer(), { ignoreEncryption: true });
        doc.setTitle(meta.title);
        doc.setAuthor(meta.author);
        doc.setSubject(meta.subject);
        doc.setKeywords(meta.keywords.split(',').map((k) => k.trim()).filter(Boolean));
        doc.setCreator(meta.creator || 'Vyc Versa');
        const out = await doc.save();
        notifyConversionCompleted({ toolId: tool.id, fileName: 'vyc-metadata-updated.pdf', source: tool.name });
        downloadBlob(new Blob([out as BlobPart], { type: 'application/pdf' }), 'vyc-metadata-updated.pdf');
        setStatus('Updated PDF metadata and exported document.');
        onLogHistory(`Updated metadata for ${files[0].name}`);
      } else if (tool.id === 'pdf-password-protection') {
        if (password.length < 4) throw new Error('Enter a password of at least 4 characters.');
        if (lockMode === 'lock') {
          const plain = new Uint8Array(await files[0].arrayBuffer());
          const salt = crypto.getRandomValues(new Uint8Array(16));
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const key = await deriveKey(password, salt);
          const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
          const magic = new TextEncoder().encode('VYCPDF1!');
          const combined = new Uint8Array(magic.length + salt.length + iv.length + cipher.length);
          combined.set(magic, 0);
          combined.set(salt, magic.length);
          combined.set(iv, magic.length + salt.length);
          combined.set(cipher, magic.length + salt.length + iv.length);
          const lockedName = `${files[0].name}.vycpdf`;
          notifyConversionCompleted({ toolId: tool.id, fileName: lockedName, source: tool.name });
          downloadBlob(new Blob([combined], { type: 'application/octet-stream' }), lockedName);
          setStatus('Encrypted PDF locally with AES-256-GCM (.vycpdf). Use Unlock mode with the same password to restore.');
        } else {
          const raw = new Uint8Array(await files[0].arrayBuffer());
          const header = new TextDecoder().decode(raw.slice(0, 8));
          if (header !== 'VYCPDF1!') throw new Error('File is not a valid Vyc Versa encrypted .vycpdf container.');
          const salt = raw.slice(8, 24);
          const iv = raw.slice(24, 36);
          const cipher = raw.slice(36);
          const key = await deriveKey(password, salt);
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
          const unlockedName = files[0].name.replace(/\.vycpdf$/i, '') || 'unlocked.pdf';
          notifyConversionCompleted({ toolId: tool.id, fileName: unlockedName, source: tool.name });
          downloadBlob(new Blob([plain], { type: 'application/pdf' }), unlockedName);
          setStatus('Decrypted and restored original PDF.');
        }
      }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF operation failed.';
      setStatus(msg);
      notify({
        type: 'error',
        title: 'PDF Conversion Failed',
        message: msg,
        source: tool.name,
        channel: 'conversions',
        toolId: tool.id,
        systemAlso: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    return copy;
  };

  const downloadAllSeparately = () => {
    if (!separatePdfs.length) return;
    separatePdfs.forEach((item, index) => {
      setTimeout(() => {
        downloadBlob(item.blob, item.name);
      }, index * 240);
    });
  };

  const downloadSeparateAsZip = async () => {
    if (!separatePdfs.length) return;
    try {
      const zip = new JSZip();
      for (const item of separatePdfs) {
        zip.file(item.name, item.blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `vyc-separate-pdfs-${separatePdfs.length}.zip`);
    } catch {
      notify({
        type: 'error',
        title: 'ZIP Export Failed',
        message: 'Could not bundle the separate PDF files into a ZIP archive.',
      });
    }
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      {tool.id === 'images-to-pdf' && (
        <div className="space-y-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-black/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setImagePdfMode('separate');
                setSeparatePdfs([]);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                imagePdfMode === 'separate' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              Separate PDFs (1 per photo)
            </button>
            <button
              type="button"
              onClick={() => {
                setImagePdfMode('merged');
                setSeparatePdfs([]);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                imagePdfMode === 'merged' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              Merge into 1 PDF
            </button>
          </div>
          <p className="text-xs text-neutral-500">
            {imagePdfMode === 'separate'
              ? 'Each uploaded photo converts into its own standalone PDF file — zero merging.'
              : 'Combines all selected photos into one multi-page PDF document.'}
          </p>
        </div>
      )}

      {tool.id === 'pdf-password-protection' && (
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900">
          <button type="button" onClick={() => { setLockMode('lock'); setFiles([]); setStatus(''); }} className={`px-4 py-1.5 rounded-lg text-xs font-medium ${lockMode === 'lock' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}>
            <Lock className="w-3.5 h-3.5 inline mr-1" /> Lock PDF
          </button>
          <button type="button" onClick={() => { setLockMode('unlock'); setFiles([]); setStatus(''); }} className={`px-4 py-1.5 rounded-lg text-xs font-medium ${lockMode === 'unlock' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}>
            <Unlock className="w-3.5 h-3.5 inline mr-1" /> Unlock .vycpdf
          </button>
        </div>
      )}

      <label className="flex flex-col items-center justify-center p-7 rounded-2xl border border-dashed border-black/25 dark:border-white/25 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
        <Upload className="w-6 h-6 mb-2 text-neutral-500" />
        <span className="text-sm font-medium text-center">
          {tool.id === 'images-to-pdf'
            ? 'Select a batch of photos (PNG, JPEG, WebP)'
            : tool.id === 'pdf-password-protection' && lockMode === 'unlock'
              ? 'Select an encrypted .vycpdf file'
              : isMulti
                ? 'Select PDF files to merge'
                : 'Select a PDF document'}
        </span>
        <span className="text-xs text-neutral-500 mt-1">Processed entirely on your device</span>
        <input
          type="file"
          multiple={isMulti}
          accept={tool.id === 'images-to-pdf' ? 'image/*' : tool.id === 'pdf-password-protection' && lockMode === 'unlock' ? '.vycpdf' : 'application/pdf,.pdf'}
          onChange={handleFiles}
          className="hidden"
        />
      </label>

      {isMulti && files.length > 0 && (
        <div className="divide-y divide-black/10 dark:divide-white/10">
          {files.map((f, idx) => (
            <div key={`${f.name}-${idx}`} className="py-2.5 flex items-center justify-between gap-2 text-sm">
              <span className="truncate font-mono text-xs">{idx + 1}. {f.name} ({fmtBytes(f.size)})</span>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => setFiles((arr) => moveItem(arr, idx, -1))} className="p-1.5" aria-label="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setFiles((arr) => moveItem(arr, idx, 1))} className="p-1.5" aria-label="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setFiles((arr) => arr.filter((_, i) => i !== idx))} className="p-1.5" aria-label="Remove file"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tool.id === 'pdf-splitter' && pageCount > 0 && (
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Page Range (Total: {pageCount} pages, e.g. 1-3, 5)</label>
          <input type="text" value={rangeSpec} onChange={(e) => setRangeSpec(e.target.value)} className={`${MonoInputClass} font-mono`} />
        </div>
      )}

      {tool.id === 'pdf-page-reorder' && pageOrder.length > 0 && (
        <div className="divide-y divide-black/10 dark:divide-white/10 max-h-60 overflow-y-auto">
          {pageOrder.map((origIdx, pos) => (
            <div key={`${origIdx}-${pos}`} className="py-2 flex items-center justify-between text-xs font-mono">
              <span>Position {pos + 1} · Original Page {origIdx + 1}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPageOrder((a) => moveItem(a, pos, -1))} className="p-1"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setPageOrder((a) => moveItem(a, pos, 1))} className="p-1"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setPageOrder((a) => a.filter((_, i) => i !== pos))} className="p-1"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tool.id === 'pdf-rotation' && files.length > 0 && (
        <div className="flex gap-2">
          {[90, 180, 270].map((d) => (
            <button key={d} type="button" onClick={() => setRotDeg(d)} className={rotDeg === d ? MonoButtonPrimary : MonoButtonSecondary}>
              {d}°
            </button>
          ))}
        </div>
      )}

      {tool.id === 'pdf-watermark' && files.length > 0 && (
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Watermark Text</label>
          <input type="text" value={watermark} onChange={(e) => setWatermark(e.target.value)} className={MonoInputClass} />
        </div>
      )}

      {tool.id === 'pdf-metadata-viewer' && files.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="block text-xs text-neutral-500 mb-1">Title</label><input type="text" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} className={MonoInputClass} /></div>
          <div><label className="block text-xs text-neutral-500 mb-1">Author</label><input type="text" value={meta.author} onChange={(e) => setMeta({ ...meta, author: e.target.value })} className={MonoInputClass} /></div>
          <div><label className="block text-xs text-neutral-500 mb-1">Subject</label><input type="text" value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })} className={MonoInputClass} /></div>
          <div><label className="block text-xs text-neutral-500 mb-1">Keywords (comma separated)</label><input type="text" value={meta.keywords} onChange={(e) => setMeta({ ...meta, keywords: e.target.value })} className={MonoInputClass} /></div>
        </div>
      )}

      {tool.id === 'pdf-password-protection' && (
        <div>
          <label className="block text-xs text-neutral-500 mb-1">{lockMode === 'lock' ? 'Encryption Password' : 'Decryption Password'}</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter passphrase (min 4 chars)" className={MonoInputClass} />
        </div>
      )}

      {files.length > 0 && (
        <button type="button" onClick={execute} disabled={busy} className={MonoButtonPrimary}>
          {busy
            ? 'Converting...'
            : tool.id === 'pdf-to-images'
              ? 'Render Pages to PNG'
              : tool.id === 'images-to-pdf'
                ? imagePdfMode === 'separate'
                  ? `Convert ${files.length} Photo${files.length === 1 ? '' : 's'} to Separate PDFs`
                  : `Merge ${files.length} Photo${files.length === 1 ? '' : 's'} into 1 PDF`
                : tool.id === 'pdf-password-protection'
                  ? lockMode === 'lock'
                    ? 'Encrypt & Download'
                    : 'Decrypt & Download PDF'
                  : 'Process & Download PDF'}
        </button>
      )}

      {status && <p className="text-xs text-neutral-500 font-mono">{status}</p>}

      {/* Separate Individual PDF Outputs List */}
      {separatePdfs.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-mono text-neutral-500">
              {separatePdfs.length} Separate PDF Output{separatePdfs.length === 1 ? '' : 's'} (Unmerged)
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={downloadAllSeparately} className={MonoButtonPrimary}>
                <Download className="w-4 h-4" /> Download All Separately
              </button>
              {separatePdfs.length > 1 && (
                <button type="button" onClick={downloadSeparateAsZip} className={MonoButtonSecondary}>
                  <FolderArchive className="w-4 h-4" /> Save All as ZIP
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-black/10 dark:divide-white/10 rounded-xl border border-black/10 dark:border-white/10 overflow-hidden">
            {separatePdfs.map((item) => (
              <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-white/50 dark:bg-black/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 shrink-0 text-neutral-500" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium truncate">{item.name}</div>
                    <div className="text-[11px] font-mono text-neutral-500">{fmtBytes(item.size)} · 1 page</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadBlob(item.blob, item.name)}
                  className={MonoButtonSecondary}
                >
                  <Download className="w-3.5 h-3.5" /> PDF
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {renderedImages.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono text-neutral-500">
              {renderedImages.length} PNG page(s) ready
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const base = (files[0]?.name || 'document').replace(/\.pdf$/i, '');
                  let savedCount = 0;
                  let lastPath = '';
                  for (let i = 0; i < renderedImages.length; i++) {
                    const img = renderedImages[i];
                    setStatus(`Saving page ${i + 1} of ${renderedImages.length} to device...`);
                    const resp = await fetch(img.url);
                    const blob = await resp.blob();
                    const res = await saveBlobVerified(
                      blob,
                      `${base}-page-${img.page}.png`,
                      'pictures',
                      true
                    );
                    if (!res.ok) {
                      setStatus(`Failed saving page ${img.page}: ${res.error || 'Write error'}`);
                      notify({
                        type: 'error',
                        title: 'Image Save Failed',
                        message: res.error || `Could not save page ${img.page}.`,
                      });
                      return;
                    }
                    savedCount++;
                    lastPath = res.displayPath || `Pictures/VycVersa/${base}-page-${img.page}.png`;
                  }
                  setStatus(`Saved ${savedCount} PNG image(s) to ${lastPath.replace(/[^/]+$/, '')}`);
                  notify({
                    type: 'success',
                    title: 'Saved to Pictures',
                    message: `Saved ${savedCount} page image(s) to Pictures/VycVersa.`,
                    source: 'PDF to Images',
                    channel: 'downloads',
                    systemAlso: true,
                  });
                }}
                className={MonoButtonPrimary}
              >
                <Download className="w-3.5 h-3.5" /> Save All to Pictures
              </button>
              <button
                type="button"
                onClick={async () => {
                  const base = (files[0]?.name || 'document').replace(/\.pdf$/i, '');
                  const zip = new JSZip();
                  for (const img of renderedImages) {
                    const resp = await fetch(img.url);
                    zip.file(`${base}-page-${img.page}.png`, await resp.arrayBuffer());
                  }
                  const zipBlob = await zip.generateAsync({ type: 'blob' });
                  const res = await saveBlobVerified(zipBlob, `${base}-pages.zip`, 'downloads');
                  setStatus(res.ok ? `Saved ZIP to ${res.displayPath}` : res.error || 'ZIP save failed.');
                }}
                className={MonoButtonSecondary}
              >
                <FolderArchive className="w-3.5 h-3.5" /> Save ZIP
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {renderedImages.map((img) => (
              <div key={img.page} className="p-3 rounded-xl border border-black/10 dark:border-white/10 space-y-2">
                <img src={img.url} alt={`PDF Page ${img.page}`} className="w-full rounded-lg border border-black/10" />
                <div className="flex items-center justify-between text-xs font-mono">
                  <span>Page {img.page}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const base = (files[0]?.name || 'document').replace(/\.pdf$/i, '');
                      const resp = await fetch(img.url);
                      const blob = await resp.blob();
                      const res = await saveBlobVerified(blob, `${base}-page-${img.page}.png`, 'pictures');
                      if (res.ok) {
                        setStatus(`Saved page ${img.page} to ${res.displayPath}`);
                      } else {
                        setStatus(res.error || `Failed to save page ${img.page}`);
                        notify({
                          type: 'error',
                          title: 'Save Failed',
                          message: res.error || `Could not save page ${img.page}.`,
                        });
                      }
                    }}
                    className={MonoButtonSecondary}
                  >
                    <Download className="w-3.5 h-3.5" /> Save PNG
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ResultActionBar
        onReset={() => {
          setFiles([]);
          setPageCount(0);
          setPageOrder([]);
          setRenderedImages([]);
          setSeparatePdfs([]);
          setPassword('');
          setStatus('');
        }}
      />
    </div>
  );
};
