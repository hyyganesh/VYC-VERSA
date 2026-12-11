import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { Download, FileText, FlipHorizontal, FlipVertical, FolderArchive, RotateCw, Trash2, Upload } from 'lucide-react';
import { NumericInput } from '../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify, notifyConversionCompleted, registerResultBlob, runWithForegroundProgress } from '../services/notifications';
import { downloadBlob } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';
import { isValidNumericInput, parseNumericInput } from '../utils/numericInput';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): string {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

function parseJpegExifStrings(buffer: ArrayBuffer): Record<string, string> {
  const view = new DataView(buffer);
  const meta: Record<string, string> = {};
  if (view.byteLength < 12 || view.getUint16(0) !== 0xffd8) return meta;
  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffe1) {
      const len = view.getUint16(offset);
      const slice = new Uint8Array(buffer, offset + 2, Math.min(len - 2, view.byteLength - offset - 2));
      const ascii = Array.from(slice)
        .map((c) => (c >= 32 && c <= 126 ? String.fromCharCode(c) : '\0'))
        .join('');
      const dateMatch = ascii.match(/\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}/);
      if (dateMatch) meta['EXIF Timestamp'] = dateMatch[0];
      const tokens = ascii.split('\0').filter((s) => s.length >= 4 && /[A-Za-z]/.test(s) && !/^Exif$/i.test(s));
      if (tokens[0]) meta['Device / Software'] = tokens.slice(0, 3).join(' · ');
      break;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else {
      offset += view.getUint16(offset);
    }
  }
  return meta;
}

export const ImageToolsView: React.FC<ToolRuntimeProps> = ({ tool, onLogHistory }) => {
  const [file, setFile] = useState<File | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchPdfMode, setBatchPdfMode] = useState<'separate' | 'merged'>('separate');
  const [separatePdfs, setSeparatePdfs] = useState<Array<{ id: string; name: string; size: number; blob: Blob }>>([]);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgUrl, setImgUrl] = useState('');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState('');
  const [status, setStatus] = useState('');

  // Tool-specific controls
  const [quality, setQuality] = useState(0.75);
  const [targetFormat, setTargetFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>(
    tool.id === 'image-compressor' ? 'image/jpeg' : 'image/webp'
  );
  const [width, setWidth] = useState('800');
  const [height, setHeight] = useState('600');
  const [lockRatio, setLockRatio] = useState(true);

  const [cropX, setCropX] = useState(10);
  const [cropY, setCropY] = useState(10);
  const [cropW, setCropW] = useState(80);
  const [cropH, setCropH] = useState(80);

  const [angle, setAngle] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  const [watermarkText, setWatermarkText] = useState('VYC VERSA');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.45);
  const [watermarkTiled, setWatermarkTiled] = useState(false);

  const [pickedColor, setPickedColor] = useState<{ hex: string; rgb: string; hsl: string } | null>(null);
  const [exifInfo, setExifInfo] = useState<Record<string, string>>({});

  const [bgTarget, setBgTarget] = useState<[number, number, number]>([255, 255, 255]);
  const [bgTolerance, setBgTolerance] = useState(42);

  const pickerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const loadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;

    if (tool.id === 'image-to-pdf') {
      setBatchFiles((prev) => [...prev, ...picked]);
      setSeparatePdfs([]);
      setStatus('');
      e.target.value = '';
    }

    const f = picked[0];
    const url = URL.createObjectURL(f);
    setFile(f);
    setImgUrl(url);
    setOutputBlob(null);
    setOutputUrl('');
    setStatus('');

    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setWidth(String(img.naturalWidth));
      setHeight(String(img.naturalHeight));
    };
    img.onerror = () => {
      setStatus('Unable to decode this image file.');
      notify({
        type: 'error',
        title: 'Image Load Failed',
        message: `Could not read "${f.name}" as a supported image.`,
      });
    };
    img.src = url;

    if (tool.id === 'image-metadata-viewer') {
      const buf = await f.arrayBuffer();
      setExifInfo(parseJpegExifStrings(buf));
    }
  };

  // Draw onto interactive picker / bg-remover canvas
  useEffect(() => {
    if (!imgEl || !pickerCanvasRef.current) return;
    if (tool.id !== 'photo-color-picker' && tool.id !== 'background-remover') return;
    const canvas = pickerCanvasRef.current;
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(imgEl.naturalWidth, imgEl.naturalHeight));
    canvas.width = Math.max(1, Math.round(imgEl.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(imgEl.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);

    if (tool.id === 'background-remover') {
      const topLeft = ctx.getImageData(0, 0, 1, 1).data;
      setBgTarget([topLeft[0], topLeft[1], topLeft[2]]);
    }
  }, [imgEl, tool.id]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = pickerCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = ctx.getImageData(x, y, 1, 1).data;
    const hex = rgbToHex(p[0], p[1], p[2]);
    const rgb = `rgb(${p[0]}, ${p[1]}, ${p[2]})`;
    const hsl = rgbToHsl(p[0], p[1], p[2]);
    if (tool.id === 'photo-color-picker') {
      setPickedColor({ hex, rgb, hsl });
      onLogHistory(`Sampled photo color ${hex}`);
    } else if (tool.id === 'background-remover') {
      setBgTarget([p[0], p[1], p[2]]);
      setStatus(`Sampled background key color ${hex}`);
    }
  };

  const setResultFromCanvas = (canvas: HTMLCanvasElement, mime: string, q?: number, summaryText?: string) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setStatus('Image encoding failed. Try another output format.');
          notify({
            type: 'error',
            title: 'Conversion Failed',
            message: `${tool.name} could not encode the image.`,
          });
          return;
        }
        const nextUrl = URL.createObjectURL(blob);
        setOutputBlob(blob);
        setOutputUrl(nextUrl);
        onLogHistory(`${tool.name}: ${formatBytes(blob.size)}`);
        const outExt = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
        const outFileName = `vyc-${tool.id}.${outExt}`;
        const resultBlobKey = registerResultBlob(blob, outFileName);
        notifyConversionCompleted({
          toolId: tool.id,
          fileName: outFileName,
          summary: summaryText ? `${summaryText} · ${formatBytes(blob.size)}` : formatBytes(blob.size),
          source: tool.name,
          previewUrl: nextUrl,
          previewKind: 'image',
          resultBlobKey,
        });
      },
      mime,
      q
    );
  };

  const convertPhotoFileToPdf = async (photo: File): Promise<Blob> => {
    const img = new Image();
    const url = URL.createObjectURL(photo);
    try {
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error(`Unable to decode "${photo.name}".`));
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
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.92);
      const pdfDoc = await PDFDocument.create();
      const embedded = await pdfDoc.embedJpg(jpegUrl);
      const page = pdfDoc.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      const pdfBytes = await pdfDoc.save();
      return new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const runProcess = async () => {
    if (tool.id === 'image-to-pdf') {
      const targets = batchFiles.length > 0 ? batchFiles : file ? [file] : [];
      if (!targets.length) return;
      setStatus('Converting photos to PDF on device...');
      try {
        await runWithForegroundProgress('Converting Photos to PDF', `Processing ${targets.length} image(s)...`, async () => {
        if (batchPdfMode === 'separate') {
          const outputs: Array<{ id: string; name: string; size: number; blob: Blob }> = [];
          const used = new Map<string, number>();
          for (let i = 0; i < targets.length; i++) {
            setStatus(`Converting photo ${i + 1} of ${targets.length} into separate PDF...`);
            const blob = await convertPhotoFileToPdf(targets[i]);
            const base = targets[i].name.replace(/\.[^.]+$/, '') || `photo-${i + 1}`;
            const count = (used.get(base) || 0) + 1;
            used.set(base, count);
            const name = count === 1 ? `${base}.pdf` : `${base}-${count}.pdf`;
            outputs.push({ id: `${name}-${i}`, name, size: blob.size, blob });
          }
          setSeparatePdfs(outputs);
          const total = outputs.reduce((acc, o) => acc + o.size, 0);
          setStatus(`Created ${outputs.length} separate PDF file(s) (${formatBytes(total)} total) without merging.`);
          onLogHistory(`Converted ${outputs.length} photo(s) into ${outputs.length} separate PDFs`);
          notifyConversionCompleted({
            toolId: tool.id,
            fileName: outputs.length === 1 ? outputs[0].name : `${outputs.length} PDF files`,
            source: tool.name,
          });
        } else {
          const pdfDoc = await PDFDocument.create();
          for (let i = 0; i < targets.length; i++) {
            setStatus(`Merging photo ${i + 1} of ${targets.length}...`);
            const img = new Image();
            const url = URL.createObjectURL(targets[i]);
            try {
              await new Promise((res, rej) => {
                img.onload = res;
                img.onerror = () => rej(new Error(`Unable to decode "${targets[i].name}".`));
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
              const embedded = await pdfDoc.embedJpg(canvas.toDataURL('image/jpeg', 0.92));
              const page = pdfDoc.addPage([embedded.width, embedded.height]);
              page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
            } finally {
              URL.revokeObjectURL(url);
            }
          }
          const pdfBytes = await pdfDoc.save();
          const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
          const outName = targets.length === 1 ? `${targets[0].name.replace(/\.[^.]+$/, '')}.pdf` : 'vyc-photos-merged.pdf';
          notifyConversionCompleted({
            toolId: tool.id,
            fileName: outName,
            source: tool.name,
          });
          downloadBlob(blob, outName);
          setStatus(`Merged PDF created (${formatBytes(blob.size)}) and downloaded.`);
          onLogHistory(`Merged ${targets.length} photo(s) into 1 PDF`);
        }
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'PDF conversion failed.';
        setStatus(msg);
        notify({
          type: 'error',
          title: 'Conversion Failed',
          message: msg,
          source: tool.name,
          channel: 'conversions',
          toolId: tool.id,
          systemAlso: true,
        });
      }
      return;
    }

    if (!imgEl || !file) return;
    setStatus('Processing on device...');

    try {

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      if (tool.id === 'image-compressor' || tool.id === 'image-format-converter') {
        canvas.width = imgEl.naturalWidth;
        canvas.height = imgEl.naturalHeight;
        if (targetFormat === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(imgEl, 0, 0);
        const fmtLabel = targetFormat.replace('image/', '').toUpperCase();
        setResultFromCanvas(canvas, targetFormat, quality, `Converted to ${fmtLabel}`);
        setStatus('Image encoded.');
      } else if (tool.id === 'image-resizer') {
        const targetW = parseNumericInput(width, 0, { integer: true });
        const targetH = parseNumericInput(height, 0, { integer: true });
        if (!isValidNumericInput(width) || !isValidNumericInput(height) || targetW < 1 || targetH < 1) {
          const msg = 'Enter valid width and height (at least 1 px).';
          setStatus(msg);
          notify({
            type: 'error',
            title: 'Invalid Dimensions',
            message: msg,
            source: tool.name,
            channel: 'conversions',
            toolId: tool.id,
          });
          return;
        }
        canvas.width = targetW;
        canvas.height = targetH;
        ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
        setResultFromCanvas(canvas, 'image/png', undefined, `Resized to ${canvas.width} × ${canvas.height}px`);
        setStatus(`Resized to ${canvas.width} × ${canvas.height}px.`);
      } else if (tool.id === 'image-cropper') {
        const sx = Math.round((cropX / 100) * imgEl.naturalWidth);
        const sy = Math.round((cropY / 100) * imgEl.naturalHeight);
        const sw = Math.max(1, Math.round((cropW / 100) * imgEl.naturalWidth));
        const sh = Math.max(1, Math.round((cropH / 100) * imgEl.naturalHeight));
        canvas.width = sw;
        canvas.height = sh;
        ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, sw, sh);
        setResultFromCanvas(canvas, 'image/png', undefined, `Cropped to ${sw} × ${sh}px`);
        setStatus(`Cropped region: ${sw} × ${sh}px.`);
      } else if (tool.id === 'image-rotation-tool') {
        const rad = (angle * Math.PI) / 180;
        const cos = Math.abs(Math.cos(rad));
        const sin = Math.abs(Math.sin(rad));
        canvas.width = Math.max(1, Math.round(imgEl.naturalWidth * cos + imgEl.naturalHeight * sin));
        canvas.height = Math.max(1, Math.round(imgEl.naturalWidth * sin + imgEl.naturalHeight * cos));
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);
        setResultFromCanvas(canvas, 'image/png', undefined, `Rotated ${angle}°`);
        setStatus(`Rotated ${angle}°.`);
      } else if (tool.id === 'image-watermark-tool') {
        canvas.width = imgEl.naturalWidth;
        canvas.height = imgEl.naturalHeight;
        ctx.drawImage(imgEl, 0, 0);
        const fontSize = Math.max(20, Math.round(canvas.width * 0.055));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = `rgba(255,255,255,${watermarkOpacity})`;
        ctx.strokeStyle = `rgba(0,0,0,${watermarkOpacity * 0.85})`;
        ctx.lineWidth = Math.max(1, fontSize / 20);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (watermarkTiled) {
          ctx.save();
          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate(-Math.PI / 6);
          const stepX = fontSize * 7;
          const stepY = fontSize * 3.5;
          for (let y = -canvas.height; y <= canvas.height; y += stepY) {
            for (let x = -canvas.width; x <= canvas.width; x += stepX) {
              ctx.strokeText(watermarkText, x, y);
              ctx.fillText(watermarkText, x, y);
            }
          }
          ctx.restore();
        } else {
          ctx.strokeText(watermarkText, canvas.width / 2, canvas.height - fontSize * 1.4);
          ctx.fillText(watermarkText, canvas.width / 2, canvas.height - fontSize * 1.4);
        }
        setResultFromCanvas(canvas, 'image/png', undefined, 'Watermark applied');
        setStatus('Watermark applied.');
      } else if (tool.id === 'background-remover') {
        canvas.width = imgEl.naturalWidth;
        canvas.height = imgEl.naturalHeight;
        ctx.drawImage(imgEl, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        const [tr, tg, tb] = bgTarget;
        const tol = bgTolerance * 1.8;
        const feather = tol + 24;
        const tolSq = tol * tol;
        const featherSq = feather * feather;
        const featherSpan = feather - tol;
        for (let i = 0; i < data.length; i += 4) {
          const dr = data[i] - tr;
          const dg = data[i + 1] - tg;
          const db = data[i + 2] - tb;
          const distSq = dr * dr + dg * dg + db * db;
          if (distSq <= tolSq) {
            data[i + 3] = 0;
          } else if (distSq < featherSq) {
            const dist = Math.sqrt(distSq);
            data[i + 3] = Math.round(((dist - tol) / featherSpan) * data[i + 3]);
          }
        }
        ctx.putImageData(imgData, 0, 0);
        setResultFromCanvas(canvas, 'image/png', undefined, 'Background removed as PNG');
        setStatus('Background removed locally as transparent PNG.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image processing failed.';
      setStatus(msg);
      notify({
        type: 'error',
        title: 'Conversion Failed',
        message: msg,
        source: tool.name,
        channel: 'conversions',
        toolId: tool.id,
        systemAlso: true,
      });
    }
  };

  const ext = outputBlob?.type === 'image/jpeg' ? 'jpg' : outputBlob?.type === 'image/webp' ? 'webp' : 'png';

  const downloadAllSeparatePdfs = () => {
    if (!separatePdfs.length) return;
    separatePdfs.forEach((item, index) => {
      setTimeout(() => {
        downloadBlob(item.blob, item.name);
      }, index * 240);
    });
  };

  const downloadSeparatePdfsZip = async () => {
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
        message: 'Could not bundle the separate PDF files into a ZIP.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className={`${MonoSurface} space-y-4`}>
        {tool.id === 'image-to-pdf' && (
          <div className="space-y-2">
            <div className="inline-flex flex-wrap p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-black/10 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setBatchPdfMode('separate');
                  setSeparatePdfs([]);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  batchPdfMode === 'separate' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
                }`}
              >
                Separate PDFs (1 per photo)
              </button>
              <button
                type="button"
                onClick={() => {
                  setBatchPdfMode('merged');
                  setSeparatePdfs([]);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  batchPdfMode === 'merged' ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
                }`}
              >
                Merge into 1 PDF
              </button>
            </div>
            <p className="text-xs text-neutral-500">
              {batchPdfMode === 'separate'
                ? 'Select multiple photos to convert every single photo into its own separate PDF file.'
                : 'Select multiple photos to combine them into a single multi-page PDF.'}
            </p>
          </div>
        )}

        <label className="flex flex-col items-center justify-center p-7 rounded-2xl border border-dashed border-black/25 dark:border-white/25 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
          <Upload className="w-6 h-6 mb-2 text-neutral-500" />
          <span className="text-sm font-medium text-center">
            {tool.id === 'image-to-pdf'
              ? batchFiles.length > 0
                ? `${batchFiles.length} photo${batchFiles.length === 1 ? '' : 's'} selected · Tap to add more`
                : 'Select one or multiple photos from your device'
              : file
                ? file.name
                : 'Select an image from your device'}
          </span>
          <span className="text-xs text-neutral-500 mt-1">
            {tool.id !== 'image-to-pdf' && file && imgEl
              ? `${imgEl.naturalWidth} × ${imgEl.naturalHeight}px · ${formatBytes(file.size)}`
              : 'PNG, JPEG, WebP · Processed 100% locally'}
          </span>
          <input
            type="file"
            accept="image/*"
            multiple={tool.id === 'image-to-pdf'}
            onChange={loadImageFile}
            className="hidden"
          />
        </label>

        {tool.id === 'image-to-pdf' && batchFiles.length > 0 && (
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {batchFiles.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="py-2 flex items-center justify-between gap-2 text-xs font-mono">
                <span className="truncate">{idx + 1}. {f.name} ({formatBytes(f.size)})</span>
                <button
                  type="button"
                  onClick={() => setBatchFiles((arr) => arr.filter((_, i) => i !== idx))}
                  aria-label="Remove photo"
                  className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {((tool.id === 'image-to-pdf' && batchFiles.length > 0) || (imgEl && file)) && (
          <div className="space-y-4 pt-2">
            {(tool.id === 'image-compressor' || tool.id === 'image-format-converter') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Output Format</label>
                  <select value={targetFormat} onChange={(e) => setTargetFormat(e.target.value as 'image/jpeg' | 'image/png' | 'image/webp')} className={MonoInputClass}>
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/webp">WebP</option>
                    <option value="image/png">PNG (Lossless)</option>
                  </select>
                </div>
                {targetFormat !== 'image/png' && (
                  <div>
                    <label className="block text-xs text-neutral-500 mb-1">Quality ({Math.round(quality * 100)}%)</label>
                    <input type="range" min={0.1} max={1} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full mt-2 accent-black dark:accent-white" />
                  </div>
                )}
              </div>
            )}

            {tool.id === 'image-resizer' && imgEl && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-neutral-500 mb-1">Width (px)</label>
                    <NumericInput
                      allowDecimal={false}
                      allowNegative={false}
                      value={width}
                      placeholder="Width"
                      onValueChange={(next) => {
                        setWidth(next);
                        if (lockRatio && isValidNumericInput(next)) {
                          const w = Math.trunc(Number(next));
                          if (w >= 1) {
                            setHeight(String(Math.max(1, Math.round((w / imgEl.naturalWidth) * imgEl.naturalHeight))));
                          }
                        }
                      }}
                      className={`${MonoInputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-neutral-500 mb-1">Height (px)</label>
                    <NumericInput
                      allowDecimal={false}
                      allowNegative={false}
                      value={height}
                      placeholder="Height"
                      onValueChange={(next) => {
                        setHeight(next);
                        if (lockRatio && isValidNumericInput(next)) {
                          const h = Math.trunc(Number(next));
                          if (h >= 1) {
                            setWidth(String(Math.max(1, Math.round((h / imgEl.naturalHeight) * imgEl.naturalWidth))));
                          }
                        }
                      }}
                      className={`${MonoInputClass} font-mono`}
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} />
                  Lock aspect ratio
                </label>
              </div>
            )}

            {tool.id === 'image-cropper' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Center 1:1', x: 15, y: 15, w: 70, h: 70 },
                    { label: 'Wide 16:9', x: 5, y: 20, w: 90, h: 60 },
                    { label: 'Full Frame', x: 0, y: 0, w: 100, h: 100 },
                  ].map((p) => (
                    <button key={p.label} type="button" onClick={() => { setCropX(p.x); setCropY(p.y); setCropW(p.w); setCropH(p.h); }} className={MonoButtonSecondary}>
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div><label>X ({cropX}%)</label><input type="range" min={0} max={90} value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="w-full accent-black dark:accent-white" /></div>
                  <div><label>Y ({cropY}%)</label><input type="range" min={0} max={90} value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="w-full accent-black dark:accent-white" /></div>
                  <div><label>Width ({cropW}%)</label><input type="range" min={10} max={100 - cropX} value={cropW} onChange={(e) => setCropW(Number(e.target.value))} className="w-full accent-black dark:accent-white" /></div>
                  <div><label>Height ({cropH}%)</label><input type="range" min={10} max={100 - cropY} value={cropH} onChange={(e) => setCropH(Number(e.target.value))} className="w-full accent-black dark:accent-white" /></div>
                </div>
              </div>
            )}

            {tool.id === 'image-rotation-tool' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => setAngle((a) => (a + 90) % 360)} className={MonoButtonSecondary}><RotateCw className="w-4 h-4" /> +90° ({angle}°)</button>
                <button type="button" onClick={() => setFlipH((f) => !f)} className={MonoButtonSecondary}><FlipHorizontal className="w-4 h-4" /> Flip H {flipH ? 'On' : ''}</button>
                <button type="button" onClick={() => setFlipV((f) => !f)} className={MonoButtonSecondary}><FlipVertical className="w-4 h-4" /> Flip V {flipV ? 'On' : ''}</button>
              </div>
            )}

            {tool.id === 'image-watermark-tool' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Watermark Text</label>
                  <input type="text" value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} className={MonoInputClass} />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Opacity ({Math.round(watermarkOpacity * 100)}%)</label>
                  <input type="range" min={0.1} max={1} step={0.05} value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
                </div>
                <label className="inline-flex items-center gap-2 text-xs min-h-[44px]">
                  <input type="checkbox" checked={watermarkTiled} onChange={(e) => setWatermarkTiled(e.target.checked)} />
                  Diagonal tile pattern
                </label>
              </div>
            )}

            {(tool.id === 'photo-color-picker' || tool.id === 'background-remover') && (
              <div className="space-y-3">
                <p className="text-xs text-neutral-500">
                  {tool.id === 'photo-color-picker'
                    ? 'Tap anywhere on the photo below to sample exact pixel color values.'
                    : 'Tap the background area in the photo to target its color, adjust tolerance, then remove.'}
                </p>
                <canvas
                  ref={pickerCanvasRef}
                  onClick={handleCanvasClick}
                  className="vyc-visual-surface max-w-full rounded-xl border border-black/15 dark:border-white/15 cursor-crosshair mx-auto"
                />
                {tool.id === 'background-remover' && (
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="w-5 h-5 rounded border border-black/20 dark:border-white/20" style={{ backgroundColor: `rgb(${bgTarget.join(',')})` }} />
                      Target: {rgbToHex(bgTarget[0], bgTarget[1], bgTarget[2])}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <label className="block text-xs text-neutral-500">Tolerance ({bgTolerance})</label>
                      <input type="range" min={5} max={120} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-full accent-black dark:accent-white" />
                    </div>
                  </div>
                )}
                {tool.id === 'photo-color-picker' && pickedColor && (
                  <div className="p-4 rounded-xl border border-black/12 dark:border-white/14 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl border border-black/15 shrink-0" style={{ backgroundColor: pickedColor.hex }} />
                    <div className="font-mono text-xs sm:text-sm space-y-0.5">
                      <div className="font-bold">{pickedColor.hex}</div>
                      <div className="text-neutral-500">{pickedColor.rgb} · {pickedColor.hsl}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tool.id === 'image-metadata-viewer' && file && imgEl && (
              <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
                {[
                  ['File Name', file.name],
                  ['MIME Type', file.type || 'Unknown'],
                  ['File Size', `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`],
                  ['Dimensions', `${imgEl.naturalWidth} × ${imgEl.naturalHeight} px`],
                  ['Megapixels', `${((imgEl.naturalWidth * imgEl.naturalHeight) / 1e6).toFixed(2)} MP`],
                  ['Aspect Ratio', `${(imgEl.naturalWidth / imgEl.naturalHeight).toFixed(3)}:1`],
                  ['Last Modified', new Date(file.lastModified).toLocaleString()],
                  ...Object.entries(exifInfo),
                ].map(([k, v]) => (
                  <div key={k} className="py-2.5 flex justify-between gap-4">
                    <span className="text-neutral-500">{k}</span>
                    <span className="font-mono text-right">{v}</span>
                  </div>
                ))}
              </div>
            )}

            {tool.id !== 'photo-color-picker' && tool.id !== 'image-metadata-viewer' && (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={runProcess} className={MonoButtonPrimary}>
                  {tool.id === 'image-to-pdf'
                    ? batchPdfMode === 'separate'
                      ? `Convert ${batchFiles.length || 1} Photo${(batchFiles.length || 1) === 1 ? '' : 's'} to Separate PDFs`
                      : `Merge ${batchFiles.length || 1} Photo${(batchFiles.length || 1) === 1 ? '' : 's'} into 1 PDF`
                    : 'Process Image'}
                </button>
                {outputBlob && (
                  <button
                    type="button"
                    onClick={() => downloadBlob(outputBlob, `vyc-${tool.id}.${ext}`)}
                    className={MonoButtonSecondary}
                  >
                    <Download className="w-4 h-4" /> Download ({formatBytes(outputBlob.size)})
                  </button>
                )}
              </div>
            )}

            {status && <p className="text-xs text-neutral-500">{status}</p>}

            {tool.id === 'image-to-pdf' && separatePdfs.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-neutral-500">
                    {separatePdfs.length} Separate PDF Output{separatePdfs.length === 1 ? '' : 's'} (Unmerged)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={downloadAllSeparatePdfs} className={MonoButtonPrimary}>
                      <Download className="w-4 h-4" /> Download All Separately
                    </button>
                    {separatePdfs.length > 1 && (
                      <button type="button" onClick={downloadSeparatePdfsZip} className={MonoButtonSecondary}>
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
                          <div className="text-[11px] font-mono text-neutral-500">{formatBytes(item.size)} · 1 page</div>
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

            {outputUrl && outputBlob && file && (
              <div className="space-y-2 pt-2">
                <div className="text-xs font-mono text-neutral-500">
                  Result: {formatBytes(outputBlob.size)} (Original: {formatBytes(file.size)})
                </div>
                <div className="p-4 rounded-xl border border-black/10 dark:border-white/10 bg-[repeating-conic-gradient(#80808022_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] flex justify-center">
                  <img src={outputUrl} alt="Processed result" className="vyc-visual-surface max-h-72 object-contain rounded-lg" />
                </div>
              </div>
            )}

            <ResultActionBar
              copyText={pickedColor ? `${pickedColor.hex} | ${pickedColor.rgb} | ${pickedColor.hsl}` : undefined}
              shareTitle={tool.name}
              onReset={() => {
                setFile(null);
                setBatchFiles([]);
                setSeparatePdfs([]);
                setImgEl(null);
                setOutputBlob(null);
                setOutputUrl('');
                setPickedColor(null);
                setStatus('');
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
