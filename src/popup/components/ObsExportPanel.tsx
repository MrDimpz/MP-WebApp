import { useEffect, useState } from 'react';
import { Check, Copy, FileCode2, Maximize2, Smartphone } from 'lucide-react';
import { backendApi, buildObsOverlayUrl } from '../lib/sync';
import type { CanvasOrientation } from '../types/overlay';

interface ObsExportPanelProps {
  connectedOverlays: number;
  configPath: string;
  rulesCount: number;
  orientation: CanvasOrientation;
  onEnterTransparentOverlay: () => void;
}

const TRANSPARENT_CUSTOM_CSS = `body, html {
  background-color: rgba(0, 0, 0, 0) !important;
  margin: 0 auto;
  overflow: hidden;
}`;

export function ObsExportPanel({
  connectedOverlays,
  configPath,
  rulesCount,
  orientation,
  onEnterTransparentOverlay,
}: ObsExportPanelProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCss, setCopiedCss] = useState(false);
  const [showRawConfig, setShowRawConfig] = useState(false);
  const [rawConfig, setRawConfig] = useState('');

  const obsUrl = buildObsOverlayUrl();
  const dimensions =
    orientation === 'portrait' ? '1080 × 1920 (9:16 Vertical)' : '1920 × 1080 (16:9 Landscape)';

  useEffect(() => {
    if (!showRawConfig) return;
    backendApi
      .getRawConfig()
      .then((text) => setRawConfig(text))
      .catch(() => setRawConfig(`Unable to load ${configPath}`));
  }, [showRawConfig, rulesCount, configPath]);

  const copyText = async (value: string, which: 'url' | 'css') => {
    try {
      await navigator.clipboard.writeText(value);
      if (which === 'url') {
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      } else {
        setCopiedCss(true);
        window.setTimeout(() => setCopiedCss(false), 2000);
      }
    } catch {
      // User can select input directly
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#23262E]">
        <h2 className="text-sm font-semibold text-zinc-100">TikTok LIVE Studio Setup</h2>
        <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
          Live signal feed active · {connectedOverlays} connected overlay
          {connectedOverlays === 1 ? '' : 's'}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-5 space-y-6">
        <section className="space-y-2.5">
          <label className="block text-xs font-semibold text-zinc-200">
            Transparent Link / Browser Source URL
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={obsUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#14161D] border border-[#2A2E38] rounded-md text-zinc-200"
            />
            <button
              type="button"
              onClick={() => copyText(obsUrl, 'url')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#FE2C55] hover:bg-[#E52249] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? 'Copied' : 'Copy URL'}
            </button>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            In <span className="text-zinc-200">TikTok LIVE Studio</span>, click{' '}
            <span className="text-zinc-200">Add Source → Link</span> (or Browser Source in OBS),
            paste this URL, and place it on the top layer above your camera or game feed.
          </p>
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-3">
          <div>
            <h3 className="text-xs font-semibold text-zinc-200">
              Fullscreen Transparent Output Mode
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
              Switch this viewport into pure transparent overlay output with centered pop-ups and
              zero UI chrome. Press Esc anytime to return.
            </p>
          </div>
          <button
            type="button"
            onClick={onEnterTransparentOverlay}
            className="w-full py-2.5 px-4 text-xs font-semibold text-zinc-100 bg-[#1B1E26] hover:bg-[#252A36] border border-[#2E3443] rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Enter Pure Transparent Overlay Mode
          </button>
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
              <FileCode2 className="w-3.5 h-3.5 text-zinc-400" />
              Server Config File
            </div>
            <button
              type="button"
              onClick={() => setShowRawConfig((v) => !v)}
              className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
            >
              {showRawConfig ? 'Hide JSON' : 'Inspect JSON'}
            </button>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Keywords, combos, and styles are watched live on disk at{' '}
            <span className="font-mono text-zinc-200">{configPath}</span>.
          </p>
          {showRawConfig && (
            <pre className="p-3 text-[11px] font-mono text-zinc-300 bg-[#111318] border border-[#23262E] rounded-md overflow-x-auto max-h-56 studio-scroll leading-relaxed">
              {rawConfig || 'Loading...'}
            </pre>
          )}
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-3">
          <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-zinc-400" />
            Recommended TikTok LIVE Studio Settings
          </h3>
          <div className="divide-y divide-[#1E2129] border border-[#23262E] rounded-md bg-[#111318]">
            {[
              { label: 'Canvas Resolution', value: dimensions },
              { label: 'Source Type', value: 'Link / Browser Source' },
              { label: 'Frame Rate', value: '60 FPS' },
              { label: 'Signal Feed', value: 'Socket.IO (/popup)' },
            ].map((row) => (
              <div
                key={row.label}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-zinc-400">{row.label}</span>
                <span className="font-mono text-zinc-200 tabular-nums text-right">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-200">Custom Transparency CSS</h3>
            <button
              type="button"
              onClick={() => copyText(TRANSPARENT_CUSTOM_CSS, 'css')}
              className="text-xs font-medium text-zinc-400 hover:text-zinc-100 flex items-center gap-1 transition-colors cursor-pointer"
            >
              {copiedCss ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              {copiedCss ? 'Copied' : 'Copy CSS'}
            </button>
          </div>
          <pre className="p-3 text-[11px] font-mono text-zinc-300 bg-[#111318] border border-[#23262E] rounded-md overflow-x-auto leading-relaxed">
            {TRANSPARENT_CUSTOM_CSS}
          </pre>
        </section>
      </div>
    </div>
  );
}
