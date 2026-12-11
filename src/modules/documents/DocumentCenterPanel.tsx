import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  ScanLine,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../../components/ToolShell';
import { notify } from '../../services/notifications';
import { downloadBlob, downloadText } from '../../services/storage';
import {
  applyDocumentScanFilter,
  DocumentCategory,
  DocumentRecord,
  documentRepo,
  runOfflineImageOcr,
  validateDocumentFile,
} from './documentRepo';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

const CATEGORIES: Array<{ id: DocumentCategory | 'all' | 'favorites'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'work', label: 'Work' },
  { id: 'study', label: 'Study' },
  { id: 'receipts', label: 'Receipts' },
  { id: 'scans', label: 'Scans' },
  { id: 'general', label: 'General' },
];

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export const DocumentCenterPanel: React.FC<{ onLogHistory: (s: string) => void }> = ({ onLogHistory }) => {
  const [tab, setTab] = useState<'library' | 'reader' | 'scanner'>('library');
  const [filterCat, setFilterCat] = useState<DocumentCategory | 'all' | 'favorites'>('all');
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('general');
  const [status, setStatus] = useState('');

  // Multi-page PDF Reader state
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfName, setPdfName] = useState('');
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const [pdfPageText, setPdfPageText] = useState('');
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Document Scanner & OCR state
  const [scanMode, setScanMode] = useState<'bw' | 'enhanced'>('bw');
  const [scanLoaded, setScanLoaded] = useState(false);
  const [ocrText, setOcrText] = useState('');
  const [ocrEngineMsg, setOcrEngineMsg] = useState('');
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanImgRef = useRef<HTMLImageElement | null>(null);

  const refreshLibrary = async () => {
    setDocs(await documentRepo.listDocuments(filterCat));
  };

  useEffect(() => {
    void refreshLibrary();
  }, [filterCat]);

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validationErr = validateDocumentFile(file);
    if (validationErr) {
      setStatus(validationErr);
      notify({ type: 'error', title: 'File Validation Failed', message: validationErr });
      return;
    }

    let extractedText = '';
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
        const pageChunks: string[] = [];
        const maxPages = Math.min(doc.numPages, 8);
        for (let i = 1; i <= maxPages; i++) {
          const p = await doc.getPage(i);
          const tc = await p.getTextContent();
          pageChunks.push(tc.items.map((it) => ('str' in it ? it.str : '')).join(' '));
        }
        extractedText = pageChunks.join('\n');
        await openPdfProxy(doc, file.name);
        setTab('reader');
      } catch {
        setStatus(`Saved metadata for "${file.name}", but PDF preview failed.`);
      }
    } else if (file.type.startsWith('text/') || /\.(txt|md|csv|json|xml|html)$/i.test(file.name)) {
      extractedText = (await file.text()).slice(0, 60000);
    }

    await documentRepo.saveDocumentRecord({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      extractedText: extractedText || null,
      category: uploadCategory,
    });
    setStatus(`Indexed "${file.name}" (${fmtBytes(file.size)}) locally.`);
    onLogHistory(`Indexed document "${file.name}"`);
    await refreshLibrary();
  };

  const openPdfProxy = async (proxy: pdfjsLib.PDFDocumentProxy, name: string) => {
    setPdfDoc(proxy);
    setPdfName(name);
    setPdfTotalPages(proxy.numPages);
    setPdfPage(1);
    await renderPdfPage(proxy, 1);
  };

  const renderPdfPage = async (proxy: pdfjsLib.PDFDocumentProxy, pageNum: number) => {
    const page = await proxy.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.35 });
    const canvas = pdfCanvasRef.current;
    if (canvas) {
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      }
    }
    const tc = await page.getTextContent();
    setPdfPageText(tc.items.map((it) => ('str' in it ? it.str : '')).join(' ').trim());
  };

  useEffect(() => {
    if (pdfDoc && tab === 'reader') {
      void renderPdfPage(pdfDoc, pdfPage);
    }
  }, [pdfDoc, pdfPage, tab]);

  const handleLoadScanImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validationErr = validateDocumentFile(file);
    if (validationErr) {
      setStatus(validationErr);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      scanImgRef.current = img;
      renderScanCanvas(img, scanMode);
      setScanLoaded(true);
      setOcrText('');
      setOcrEngineMsg('');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus('Unable to load image for document scanner.');
    };
    img.src = url;
  };

  const renderScanCanvas = (img: HTMLImageElement, mode: 'bw' | 'enhanced') => {
    const canvas = scanCanvasRef.current;
    if (!canvas) return;
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    applyDocumentScanFilter(canvas, mode);
  };

  useEffect(() => {
    if (scanLoaded && scanImgRef.current) {
      renderScanCanvas(scanImgRef.current, scanMode);
    }
  }, [scanMode, scanLoaded]);

  const handleRunOcr = async () => {
    if (!scanCanvasRef.current) return;
    const res = await runOfflineImageOcr(scanCanvasRef.current);
    setOcrEngineMsg(res.engine);
    if (res.supported && res.text) {
      setOcrText(res.text);
      onLogHistory('Extracted text via offline OCR');
    } else if (res.supported) {
      setOcrText('');
      setStatus('No readable text detected in scan.');
    } else {
      setOcrText('');
      setStatus(res.engine);
    }
  };

  const exportScanAsPdf = async () => {
    const canvas = scanCanvasRef.current;
    if (!canvas) return;
    const pngBytes = await new Promise<ArrayBuffer>((resolve) => {
      canvas.toBlob(async (b) => resolve(b ? await b.arrayBuffer() : new ArrayBuffer(0)), 'image/png');
    });
    if (!pngBytes.byteLength) return;
    const pdf = await PDFDocument.create();
    const embedded = await pdf.embedPng(pngBytes);
    const page = pdf.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    const bytes = await pdf.save();
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    downloadBlob(blob, `vyc-scan-${Date.now()}.pdf`);
    await documentRepo.saveDocumentRecord({
      name: `Scan_${new Date().toISOString().slice(0, 10)}.pdf`,
      mimeType: 'application/pdf',
      sizeBytes: blob.size,
      extractedText: ocrText || null,
      category: 'scans',
    });
    onLogHistory('Saved scanned PDF document');
    await refreshLibrary();
  };

  const totalSize = useMemo(() => docs.reduce((s, d) => s + d.sizeBytes, 0), [docs]);

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
        {(
          [
            ['library', 'Library'],
            ['reader', 'PDF Reader'],
            ['scanner', 'Scanner & OCR'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg font-medium ${
              tab === id ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {status && <p className="text-xs font-mono text-neutral-500">{status}</p>}

      {tab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
              className={`${MonoInputClass} sm:w-40`}
            >
              <option value="general">General</option>
              <option value="work">Work</option>
              <option value="study">Study</option>
              <option value="receipts">Receipts</option>
              <option value="scans">Scans</option>
            </select>
            <label className={`${MonoButtonPrimary} cursor-pointer flex-1 justify-center`}>
              <Upload className="w-4 h-4" /> Import Document (PDF, TXT, CSV, Image)
              <input type="file" onChange={handleUploadDocument} className="hidden" />
            </label>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto vyc-no-scrollbar">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterCat(c.id)}
                className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap border ${
                  filterCat === c.id
                    ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                    : 'border-black/14 dark:border-white/14 text-neutral-500'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono text-neutral-500">
            {docs.length} indexed document(s) · {fmtBytes(totalSize)}
          </div>

          {docs.length === 0 ? (
            <div className="py-8 text-center space-y-2 text-sm text-neutral-500">
              <FolderOpen className="w-7 h-7 mx-auto opacity-50" />
              <p>No documents indexed in this category yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-black/10 dark:divide-white/10">
              {docs.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate flex items-center gap-2">
                      <FileText className="w-4 h-4 shrink-0 text-neutral-500" />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <div className="text-xs font-mono text-neutral-500 mt-0.5">
                      {doc.category} · {fmtBytes(doc.sizeBytes)}
                      {doc.extractedText ? ' · Indexed text' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => setDocs(await documentRepo.toggleFavorite(doc.id))}
                      aria-label="Favorite document"
                      className="p-2 text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      <Star className="w-4 h-4" fill={doc.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => setDocs(await documentRepo.deleteDocument(doc.id))}
                      aria-label="Delete document"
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
      )}

      {tab === 'reader' && (
        <div className="space-y-4">
          <label className={`${MonoButtonSecondary} cursor-pointer w-full justify-center`}>
            <Upload className="w-4 h-4" /> Open PDF in Multi-Page Reader
            <input type="file" accept=".pdf,application/pdf" onChange={handleUploadDocument} className="hidden" />
          </label>

          {pdfDoc ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="truncate pr-2">{pdfName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pdfPage <= 1}
                    onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                    className={MonoButtonSecondary}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span>
                    Page {pdfPage} / {pdfTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pdfPage >= pdfTotalPages}
                    onClick={() => setPdfPage((p) => Math.min(pdfTotalPages, p + 1))}
                    className={MonoButtonSecondary}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <canvas
                ref={pdfCanvasRef}
                className="max-w-full rounded-xl mx-auto border border-black/10 dark:border-white/10"
              />
              {pdfPageText && (
                <ResultActionBar
                  copyText={pdfPageText}
                  shareTitle={`${pdfName} Page ${pdfPage}`}
                  extra={
                    <button
                      type="button"
                      onClick={() => downloadText(pdfPageText, `${pdfName}-p${pdfPage}.txt`)}
                      className={MonoButtonSecondary}
                    >
                      Save Text
                    </button>
                  }
                />
              )}
            </div>
          ) : (
            <p className="text-center py-6 text-sm text-neutral-500">
              Select any local PDF to read pages and extract selectable text offline.
            </p>
          )}
        </div>
      )}

      {tab === 'scanner' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <label className={`${MonoButtonPrimary} cursor-pointer`}>
              <Camera className="w-4 h-4" /> Capture / Select Page Photo
              <input type="file" accept="image/*" capture="environment" onChange={handleLoadScanImage} className="hidden" />
            </label>
            <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
              {(
                [
                  ['bw', 'B&W Document'],
                  ['enhanced', 'Color Boost'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScanMode(m)}
                  className={`px-2.5 py-1 rounded-lg ${scanMode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <canvas
            ref={scanCanvasRef}
            className={`max-w-full max-h-96 mx-auto rounded-xl border border-black/10 dark:border-white/10 ${
              scanLoaded ? '' : 'hidden'
            }`}
          />

          {scanLoaded && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void exportScanAsPdf()} className={MonoButtonPrimary}>
                <Download className="w-4 h-4" /> Export Scan PDF
              </button>
              <button type="button" onClick={() => void handleRunOcr()} className={MonoButtonSecondary}>
                <ScanLine className="w-4 h-4" /> Extract OCR Text
              </button>
            </div>
          )}

          {ocrEngineMsg && <p className="text-xs font-mono text-neutral-500">{ocrEngineMsg}</p>}
          {ocrText && (
            <div className="space-y-2">
              <textarea readOnly rows={5} value={ocrText} className={MonoInputClass} />
              <ResultActionBar copyText={ocrText} shareTitle="Extracted Scan Text" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
