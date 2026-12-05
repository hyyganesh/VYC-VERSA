import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import jsQR from 'jsqr';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, Download, Upload, X } from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { downloadBlob, downloadText } from '../services/storage';
import { ToolRuntimeProps } from '../types/tool';

function escapeWifi(s: string) {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

const QrGeneratorTool: React.FC<ToolRuntimeProps & { variant: 'generic' | 'wifi' | 'contact' | 'url' | 'text' }> = ({
  variant,
  tool,
  onLogHistory,
}) => {
  const [text, setText] = useState(
    variant === 'url' ? 'https://vycversa.app' : variant === 'text' ? 'Hello from Vyc Versa' : 'https://vycversa.app'
  );
  const [ssid, setSsid] = useState('Studio_WiFi');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiSec, setWifiSec] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);

  const [cName, setCName] = useState('Alex Morgan');
  const [cPhone, setCPhone] = useState('+1 555 019 2834');
  const [cEmail, setCEmail] = useState('alex@studio.example');
  const [cOrg, setCOrg] = useState('Vyc Studio');
  const [cUrl, setCUrl] = useState('https://vycversa.app');

  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [size, setSize] = useState(320);
  const [pngUrl, setPngUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [error, setError] = useState('');

  const payload = (() => {
    if (variant === 'wifi') {
      if (!ssid.trim()) return '';
      return `WIFI:T:${wifiSec};S:${escapeWifi(ssid)};P:${wifiSec === 'nopass' ? '' : escapeWifi(wifiPass)};H:${wifiHidden ? 'true' : 'false'};;`;
    }
    if (variant === 'contact') {
      if (!cName.trim() && !cPhone.trim() && !cEmail.trim()) return '';
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${cName}`,
        cOrg ? `ORG:${cOrg}` : '',
        cPhone ? `TEL:${cPhone}` : '',
        cEmail ? `EMAIL:${cEmail}` : '',
        cUrl ? `URL:${cUrl}` : '',
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\n');
    }
    return text.trim();
  })();

  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setPngUrl('');
      setSvgMarkup('');
      setError('Enter content to generate a QR code.');
      return;
    }
    setError('');
    Promise.all([
      QRCode.toDataURL(payload, { width: size, margin: 2, errorCorrectionLevel: ecc, color: { dark: '#000000', light: '#FFFFFF' } }),
      QRCode.toString(payload, { type: 'svg', width: size, margin: 2, errorCorrectionLevel: ecc }),
    ])
      .then(([dataUrl, svg]) => {
        if (!cancelled) {
          setPngUrl(dataUrl);
          setSvgMarkup(svg);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to generate QR code.');
      });
    return () => {
      cancelled = true;
    };
  }, [payload, size, ecc]);

  const downloadPng = () => {
    if (!pngUrl) return;
    fetch(pngUrl)
      .then((r) => r.blob())
      .then((blob) => {
        downloadBlob(blob, `${tool.id}.png`);
        if (!tool.sensitive) onLogHistory(`Generated ${tool.name}`);
      })
      .catch(() => {
        notify({
          type: 'error',
          title: 'Download Failed',
          message: 'Could not export QR code PNG.',
        });
      });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
      <div className={`lg:col-span-3 ${MonoSurface} space-y-4`}>
        {variant === 'wifi' && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Network Name (SSID)</label>
              <input type="text" value={ssid} onChange={(e) => setSsid(e.target.value)} className={MonoInputClass} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Security</label>
                <select value={wifiSec} onChange={(e) => setWifiSec(e.target.value as 'WPA' | 'WEP' | 'nopass')} className={MonoInputClass}>
                  <option value="WPA">WPA / WPA2 / WPA3</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No password)</option>
                </select>
              </div>
              {wifiSec !== 'nopass' && (
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Password</label>
                  <input type="password" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Wi-Fi password" className={MonoInputClass} />
                </div>
              )}
            </div>
            <label className="inline-flex items-center gap-2 text-xs">
              <input type="checkbox" checked={wifiHidden} onChange={(e) => setWifiHidden(e.target.checked)} />
              Hidden network
            </label>
          </div>
        )}

        {variant === 'contact' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Full Name" className={MonoInputClass} />
            <input type="text" value={cOrg} onChange={(e) => setCOrg(e.target.value)} placeholder="Company / Role" className={MonoInputClass} />
            <input type="tel" value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Phone Number" className={MonoInputClass} />
            <input type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="Email Address" className={MonoInputClass} />
            <input type="url" value={cUrl} onChange={(e) => setCUrl(e.target.value)} placeholder="Website URL" className={`${MonoInputClass} sm:col-span-2`} />
          </div>
        )}

        {(variant === 'generic' || variant === 'url' || variant === 'text') && (
          <div>
            <label className="block text-xs text-neutral-500 mb-1.5">
              {variant === 'url' ? 'Website URL' : variant === 'text' ? 'Plain Text Content' : 'Content to Encode'}
            </label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={variant === 'url' ? 'https://example.com' : 'Enter text, link, or payload...'}
              className={`${MonoInputClass} font-mono`}
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-neutral-500 mb-1">Error Correction</label>
            <select value={ecc} onChange={(e) => setEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')} className={MonoInputClass}>
              <option value="L">Low (7%)</option>
              <option value="M">Medium (15%)</option>
              <option value="Q">Quartile (25%)</option>
              <option value="H">High (30%)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-neutral-500 mb-1">Export Size ({size}px)</label>
            <input type="range" min={200} max={800} step={40} value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full mt-2 accent-black dark:accent-white" />
          </div>
        </div>

        <ResultActionBar
          copyText={variant === 'wifi' ? `SSID: ${ssid}` : payload}
          shareTitle={tool.name}
          extra={
            <>
              <button type="button" onClick={downloadPng} disabled={!pngUrl} className={MonoButtonPrimary}>
                <Download className="w-4 h-4" /> PNG
              </button>
              <button type="button" onClick={() => svgMarkup && downloadText(svgMarkup, `${tool.id}.svg`, 'image/svg+xml')} disabled={!svgMarkup} className={MonoButtonSecondary}>
                SVG
              </button>
            </>
          }
        />
      </div>

      <div className={`lg:col-span-2 ${MonoSurface} flex flex-col items-center justify-center min-h-[280px]`}>
        {error ? (
          <p className="text-xs text-neutral-500 text-center">{error}</p>
        ) : pngUrl ? (
          <div className="p-4 rounded-2xl bg-white border border-black/10">
            <img src={pngUrl} alt={`${tool.name} output`} className="w-56 h-56 object-contain" />
          </div>
        ) : null}
        <p className="mt-3 text-xs text-neutral-500">High-contrast monochrome QR ready for scanning</p>
      </div>
    </div>
  );
};

const BarcodeGeneratorTool: React.FC<ToolRuntimeProps> = ({ onLogHistory }) => {
  const [value, setValue] = useState('VYC-2026-0130');
  const [format, setFormat] = useState('CODE128');
  const [showText, setShowText] = useState(true);
  const [error, setError] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    if (!value.trim()) {
      setError('Enter a barcode value.');
      return;
    }
    try {
      JsBarcode(svgRef.current, value.trim(), {
        format,
        displayValue: showText,
        lineColor: '#000000',
        background: '#FFFFFF',
        width: 2,
        height: 86,
        margin: 12,
      });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : `Invalid input for ${format} format.`);
    }
  }, [value, format, showText]);

  const exportSvg = () => {
    if (!svgRef.current || error) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    downloadText(xml, `barcode-${format.toLowerCase()}.svg`, 'image/svg+xml');
    onLogHistory(`Barcode (${format}): ${value}`);
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs text-neutral-500 mb-1">Barcode Value</label>
          <input type="text" value={value} onChange={(e) => setValue(e.target.value)} className={`${MonoInputClass} font-mono`} />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Symbology</label>
          <select
            value={format}
            onChange={(e) => {
              const f = e.target.value;
              setFormat(f);
              if (f === 'EAN13') setValue('5901234123457');
              else if (f === 'UPC') setValue('036000291452');
              else if (f === 'ITF14') setValue('10012345000017');
              else if (f === 'MSI' || f === 'pharmacode') setValue('123456');
              else setValue('VYC-2026-0130');
            }}
            className={MonoInputClass}
          >
            <option value="CODE128">CODE 128</option>
            <option value="EAN13">EAN-13 (13 digits)</option>
            <option value="UPC">UPC-A (12 digits)</option>
            <option value="CODE39">CODE 39</option>
            <option value="ITF14">ITF-14 (14 digits)</option>
            <option value="MSI">MSI</option>
            <option value="pharmacode">Pharmacode</option>
          </select>
        </div>
      </div>

      <label className="inline-flex items-center gap-2 text-xs">
        <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} />
        Display human-readable digits
      </label>

      <div className="p-6 rounded-2xl bg-white border border-black/10 flex flex-col items-center justify-center min-h-[160px] overflow-x-auto">
        {error ? <p className="text-xs text-neutral-600">{error}</p> : <svg ref={svgRef} className="max-w-full" />}
      </div>

      <ResultActionBar
        copyText={value}
        shareTitle="Barcode Value"
        extra={
          <button type="button" onClick={exportSvg} disabled={Boolean(error)} className={MonoButtonPrimary}>
            <Download className="w-4 h-4" /> Export SVG
          </button>
        }
      />
    </div>
  );
};

const LiveCodeScanner: React.FC<ToolRuntimeProps & { mode: 'qr' | 'barcode' }> = ({ mode, onLogHistory }) => {
  const [scanning, setScanning] = useState(false);
  const [decoded, setDecoded] = useState('');
  const [status, setStatus] = useState('Start camera or upload an image containing a code.');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef(0);
  const zxingControlsRef = useRef<{ stop: () => void } | null>(null);

  const stopCamera = () => {
    sessionRef.current += 1;
    setScanning(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (zxingControlsRef.current) {
      zxingControlsRef.current.stop();
      zxingControlsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    stopCamera();
    const mySession = sessionRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg = 'Live camera scanning is unavailable on this device/context. Upload an image instead.';
      setStatus(msg);
      notify({ type: 'error', title: 'Camera Unavailable', message: msg });
      return;
    }
    setStatus('Requesting camera access...');
    try {
      if (mode === 'qr') {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (sessionRef.current !== mySession) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setScanning(true);
        setStatus('Point camera steadily at a QR code...');
        timerRef.current = window.setTimeout(() => {
          if (sessionRef.current !== mySession || !videoRef.current) return;
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          let lastScanAt = 0;
          const scanFrame = (ts: number) => {
            if (sessionRef.current !== mySession || !videoRef.current || !streamRef.current) return;
            if (ts - lastScanAt >= 120 && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && ctx) {
              lastScanAt = ts;
              const vw = videoRef.current.videoWidth;
              const vh = videoRef.current.videoHeight;
              const scale = Math.min(1, 640 / Math.max(vw, vh));
              canvas.width = Math.max(1, Math.round(vw * scale));
              canvas.height = Math.max(1, Math.round(vh * scale));
              ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code?.data) {
                setDecoded(code.data);
                setStatus('QR code decoded successfully.');
                onLogHistory(`Scanned QR: ${code.data.slice(0, 60)}`);
                notify({ type: 'success', title: 'QR Code Decoded', message: code.data.slice(0, 80) });
                stopCamera();
                return;
              }
            }
            rafRef.current = requestAnimationFrame(scanFrame);
          };
          rafRef.current = requestAnimationFrame(scanFrame);
        }, 120);
      } else {
        setScanning(true);
        setStatus('Point camera at a barcode...');
        const reader = new BrowserMultiFormatReader();
        timerRef.current = window.setTimeout(async () => {
          if (sessionRef.current !== mySession || !videoRef.current) return;
          try {
            const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (res) => {
              if (sessionRef.current !== mySession) return;
              if (res) {
                const text = res.getText();
                setDecoded(text);
                setStatus(`Decoded (${res.getBarcodeFormat()}).`);
                onLogHistory(`Scanned Barcode: ${text.slice(0, 60)}`);
                notify({ type: 'success', title: 'Barcode Decoded', message: text.slice(0, 80) });
                stopCamera();
              }
            });
            if (sessionRef.current !== mySession) {
              controls.stop();
              return;
            }
            zxingControlsRef.current = controls;
          } catch (e) {
            const msg = e instanceof Error ? e.message : 'Camera barcode scanning unavailable.';
            setStatus(msg);
            notify({ type: 'error', title: 'Scan Failed', message: msg });
            stopCamera();
          }
        }, 120);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied. Upload an image instead.';
      setStatus(msg);
      notify({ type: 'error', title: 'Camera Unavailable', message: msg });
      stopCamera();
    }
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus('Analyzing image...');
    const url = URL.createObjectURL(file);
    try {
      if (mode === 'qr') {
        const img = new Image();
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = rej;
          img.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imgData.data, imgData.width, imgData.height);
        if (!result) throw new Error('No QR code detected in this image.');
        setDecoded(result.data);
        setStatus('QR code decoded from image.');
        onLogHistory(`Decoded QR from photo: ${result.data.slice(0, 60)}`);
        notify({ type: 'success', title: 'QR Code Decoded', message: result.data.slice(0, 80) });
      } else {
        const reader = new BrowserMultiFormatReader();
        const result = await reader.decodeFromImageUrl(url);
        const text = result.getText();
        setDecoded(text);
        setStatus('Barcode decoded from image.');
        onLogHistory(`Decoded Barcode from photo: ${text.slice(0, 60)}`);
        notify({ type: 'success', title: 'Barcode Decoded', message: text.slice(0, 80) });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not decode code from image.';
      setStatus(msg);
      notify({ type: 'error', title: 'Decode Failed', message: msg });
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap gap-3">
        {!scanning ? (
          <button type="button" onClick={startCamera} className={MonoButtonPrimary}>
            <Camera className="w-4 h-4" /> Start Camera Scan
          </button>
        ) : (
          <button type="button" onClick={stopCamera} className={MonoButtonSecondary}>
            <X className="w-4 h-4" /> Stop Camera
          </button>
        )}
        <label className={`${MonoButtonSecondary} cursor-pointer`}>
          <Upload className="w-4 h-4" /> Scan From Image
          <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
        </label>
      </div>

      <p className="text-xs text-neutral-500">{status}</p>

      {scanning && (
        <div className="relative overflow-hidden rounded-2xl bg-black border border-white/15 max-w-md mx-auto">
          <video ref={videoRef} playsInline muted className="w-full aspect-square object-cover" />
          <div className="pointer-events-none absolute inset-10 border-2 border-white/80 rounded-2xl" />
        </div>
      )}

      {decoded && (
        <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black space-y-2">
          <div className="text-xs opacity-70">Decoded Payload</div>
          <div className="font-mono text-sm break-all">{decoded}</div>
          {/^https?:\/\//i.test(decoded) && (
            <a href={decoded} target="_blank" rel="noopener noreferrer" className="inline-block text-xs underline underline-offset-4">
              Open Link
            </a>
          )}
        </div>
      )}

      <ResultActionBar copyText={decoded} shareTitle="Scanned Code" onReset={() => { setDecoded(''); setStatus('Ready to scan.'); }} />
    </div>
  );
};

export const QrBarcodeToolView: React.FC<ToolRuntimeProps> = (props) => {
  switch (props.tool.id) {
    case 'qr-code-generator': return <QrGeneratorTool {...props} variant="generic" />;
    case 'wifi-qr-generator': return <QrGeneratorTool {...props} variant="wifi" />;
    case 'contact-qr-generator': return <QrGeneratorTool {...props} variant="contact" />;
    case 'url-qr-generator': return <QrGeneratorTool {...props} variant="url" />;
    case 'text-qr-generator': return <QrGeneratorTool {...props} variant="text" />;
    case 'barcode-generator': return <BarcodeGeneratorTool {...props} />;
    case 'qr-scanner': return <LiveCodeScanner {...props} mode="qr" />;
    case 'barcode-scanner': return <LiveCodeScanner {...props} mode="barcode" />;
    default: return null;
  }
};
