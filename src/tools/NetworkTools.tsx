import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { MonoButtonPrimary, MonoInputClass, MonoSurface, ResultActionBar } from '../components/ToolShell';
import { notify } from '../services/notifications';
import { ToolRuntimeProps } from '../types/tool';

export const NetworkToolsView: React.FC<ToolRuntimeProps> = ({ tool, isOnline, onLogHistory }) => {
  const [query, setQuery] = useState(
    tool.id === 'http-header-checker' ? 'https://example.com' : 'cloudflare.com'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  // Speed test state
  const [speedResult, setSpeedResult] = useState<{ latencyMs: number; downloadMbps: number; uploadMbps: number } | null>(null);

  const runLookup = async () => {
    if (!isOnline && tool.id !== 'network-information') {
      setError('You are currently offline. Connect to the internet to run live network checks.');
      return;
    }
    setLoading(true);
    setError('');
    setData(null);

    try {
      if (tool.id === 'public-ip-checker') {
        const res = await fetch('/api/net/ip');
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'IP check failed');
        setData(json);
        onLogHistory(`Checked Public IP: ${json.ip}`);
      } else if (tool.id === 'dns-lookup') {
        const res = await fetch(`/api/net/dns?domain=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'DNS query failed');
        setData(json);
        onLogHistory(`DNS Lookup: ${json.domain}`);
      } else if (tool.id === 'domain-lookup') {
        const res = await fetch(`/api/net/domain?domain=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Domain lookup failed');
        setData(json);
        onLogHistory(`Domain RDAP: ${json.domain}`);
      } else if (tool.id === 'ping-test') {
        const res = await fetch(`/api/net/ping?host=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Ping failed');
        setData(json);
        onLogHistory(`Ping ${json.host}: avg ${json.avg} ms`);
      } else if (tool.id === 'http-header-checker') {
        const res = await fetch(`/api/net/headers?url=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Header check failed');
        setData(json);
        onLogHistory(`HTTP ${json.status} · ${query.trim()}`);
      } else if (tool.id === 'ssl-certificate-checker') {
        const res = await fetch(`/api/net/ssl?domain=${encodeURIComponent(query.trim())}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'SSL check failed');
        setData(json);
        onLogHistory(`SSL ${json.host}: ${json.daysRemaining}d remaining`);
      } else if (tool.id === 'internet-speed-test') {
        const pingStart = performance.now();
        await fetch('/api/net/speed-download?bytes=65536', { cache: 'no-store' });
        const latencyMs = Math.round(performance.now() - pingStart);

        const dlBytes = 2 * 1024 * 1024;
        const dlStart = performance.now();
        const dlRes = await fetch(`/api/net/speed-download?bytes=${dlBytes}`, { cache: 'no-store' });
        const dlBuf = await dlRes.arrayBuffer();
        const dlSec = Math.max(0.001, (performance.now() - dlStart) / 1000);
        const downloadMbps = Math.round(((dlBuf.byteLength * 8) / dlSec / 1_000_000) * 100) / 100;

        const ulPayload = new Uint8Array(1024 * 1024);
        const ulStart = performance.now();
        await fetch('/api/net/speed-upload', { method: 'POST', body: ulPayload });
        const ulSec = Math.max(0.001, (performance.now() - ulStart) / 1000);
        const uploadMbps = Math.round(((ulPayload.byteLength * 8) / ulSec / 1_000_000) * 100) / 100;

        const result = { latencyMs, downloadMbps, uploadMbps };
        setSpeedResult(result);
        onLogHistory(`Speed Test: ${downloadMbps} Mbps ↓ / ${uploadMbps} Mbps ↑ (${latencyMs} ms)`);
        notify({
          type: 'success',
          title: 'Speed Test Finished',
          message: `${downloadMbps} Mbps down · ${uploadMbps} Mbps up · ${latencyMs} ms RTT`,
        });
      }
      if (tool.id !== 'internet-speed-test' && tool.id !== 'public-ip-checker') {
        notify({
          type: 'success',
          title: `${tool.name} Complete`,
          message: `Lookup finished for ${query.trim()}.`,
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Network request failed.';
      setError(msg);
      notify({
        type: 'error',
        title: `${tool.name} Failed`,
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    setError('');
    setSpeedResult(null);
    if (tool.id === 'public-ip-checker') {
      runLookup();
    }
  }, [tool.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tool.id === 'network-information') {
    const conn = (navigator as unknown as { connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } }).connection;
    const rows: Array<[string, string]> = [
      ['Connectivity Status', isOnline ? 'Online' : 'Offline'],
      ['Effective Network Type', conn?.effectiveType || 'Not exposed by browser'],
      ['Estimated Downlink', conn?.downlink ? `${conn.downlink} Mbps` : 'Not exposed'],
      ['Estimated RTT', conn?.rtt ? `${conn.rtt} ms` : 'Not exposed'],
      ['Data Saver Enabled', conn?.saveData !== undefined ? (conn.saveData ? 'Yes' : 'No') : 'Not exposed'],
      ['Browser Language', navigator.language],
      ['CPU Logical Cores', String(navigator.hardwareConcurrency || 'Unknown')],
      ['Viewport', `${window.innerWidth} × ${window.innerHeight}px (DPR ${window.devicePixelRatio})`],
    ];
    return (
      <div className={MonoSurface}>
        <div className="divide-y divide-black/10 dark:divide-white/10 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2.5 flex justify-between gap-4">
              <span className="text-neutral-500">{k}</span>
              <span className="font-mono text-right">{v}</span>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <ResultActionBar copyText={rows.map(([k, v]) => `${k}: ${v}`).join('\n')} shareTitle="Network Information" />
        </div>
      </div>
    );
  }

  const needsDomainInput = ['dns-lookup', 'domain-lookup', 'ping-test', 'http-header-checker', 'ssl-certificate-checker'].includes(tool.id);

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-col sm:flex-row gap-3">
        {needsDomainInput && (
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') runLookup();
            }}
            placeholder={tool.id === 'http-header-checker' ? 'https://example.com' : 'example.com'}
            className={`${MonoInputClass} font-mono`}
          />
        )}
        <button type="button" onClick={runLookup} disabled={loading || !isOnline} className={MonoButtonPrimary}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Testing...' : tool.id === 'internet-speed-test' ? 'Run Speed Test' : tool.id === 'public-ip-checker' ? 'Refresh IP' : 'Run Lookup'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-black/15 dark:border-white/15 bg-neutral-100 dark:bg-neutral-900 text-xs font-mono">
          {error}
        </div>
      )}

      {tool.id === 'internet-speed-test' && speedResult && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-5 rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <div className="text-xs opacity-70">Download</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.downloadMbps} <span className="text-sm font-normal">Mbps</span></div>
          </div>
          <div className="p-5 rounded-xl border border-black/12 dark:border-white/14">
            <div className="text-xs text-neutral-500">Upload</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.uploadMbps} <span className="text-sm font-normal">Mbps</span></div>
          </div>
          <div className="p-5 rounded-xl border border-black/12 dark:border-white/14">
            <div className="text-xs text-neutral-500">Latency (RTT)</div>
            <div className="mt-1 font-mono text-3xl font-bold tabular-nums">{speedResult.latencyMs} <span className="text-sm font-normal">ms</span></div>
          </div>
        </div>
      )}

      {data && (
        <div className="space-y-3">
          {tool.id === 'ping-test' && Array.isArray(data.samples) ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Average', `${data.avg} ms`],
                ['Minimum', `${data.min} ms`],
                ['Maximum', `${data.max} ms`],
                ['Jitter', `${data.jitter} ms`],
              ].map(([k, v]) => (
                <div key={k} className="p-3.5 rounded-xl border border-black/10 dark:border-white/10">
                  <div className="text-xs text-neutral-500">{k}</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">{v}</div>
                </div>
              ))}
            </div>
          ) : null}

          <pre className="p-4 rounded-xl bg-black text-white dark:bg-neutral-950 border border-white/10 font-mono text-xs overflow-auto max-h-96 whitespace-pre-wrap">
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}

      <ResultActionBar
        copyText={speedResult ? `Download: ${speedResult.downloadMbps} Mbps | Upload: ${speedResult.uploadMbps} Mbps | Latency: ${speedResult.latencyMs} ms` : data ? JSON.stringify(data, null, 2) : ''}
        shareTitle={tool.name}
        onReset={() => {
          setData(null);
          setSpeedResult(null);
          setError('');
        }}
      />
    </div>
  );
};
