import { Shuffle } from 'lucide-react';
import { COLOR_THEMES, DESIGN_STYLES } from '../data/presets';
import type {
  ActivePopup,
  AnimationPreset,
  ColorThemeId,
  ConcreteDesignStyleId,
  DesignStyleId,
  OverlaySettings,
  SpawnZone,
} from '../types/overlay';
import { OverlayPopupItem } from './OverlayPopupItem';

interface StylesPanelProps {
  settings: OverlaySettings;
  onChange: (patch: Partial<OverlaySettings>) => void;
  onPreviewStyle: (style: DesignStyleId) => void;
}

const ANIMATION_OPTIONS: Array<{ id: AnimationPreset; label: string }> = [
  { id: 'slam', label: 'Slam' },
  { id: 'spring', label: 'Spring' },
  { id: 'float', label: 'Float' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'peel', label: 'Peel' },
];

const ZONE_OPTIONS: Array<{ id: SpawnZone; label: string }> = [
  { id: 'center-stage', label: 'Center Screen' },
  { id: 'tiktok-safe', label: 'TikTok Safe Band' },
  { id: 'top-banner', label: 'Upper Third' },
  { id: 'bottom-third', label: 'Lower Third' },
  { id: 'safe-random', label: 'Random Full Frame' },
];

export function StylesPanel({
  settings,
  onChange,
  onPreviewStyle,
}: StylesPanelProps) {
  const buildMiniPopup = (styleId: ConcreteDesignStyleId, sampleWord: string): ActivePopup => ({
    id: `preview-${styleId}`,
    ruleId: 'preview',
    text: sampleWord,
    username: 'viewer',
    userColor: '#ffffff',
    messageExcerpt: '',
    style: styleId,
    colorTheme: settings.colorTheme,
    animation: settings.animation,
    isCombo: false,
    emphasis: 1,
    xPercent: 50,
    yPercent: 50,
    tiltDeg: 0,
    createdAt: 0,
    expiresAt: 9999999999999,
  });

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#23262E]">
        <h2 className="text-sm font-semibold text-zinc-100">Design Styles & Motion</h2>
        <p className="text-xs text-zinc-400 mt-0.5">
          Pick a visual aesthetic (or Random Style), color palette, and kinetic entrance.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-5 space-y-6">
        <section>
          <div className="flex items-baseline justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-zinc-200">Typography & Artwork Style</h3>
            <span className="text-[11px] text-zinc-500">Click to preview live</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {DESIGN_STYLES.map((style) => {
              const active = settings.style === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => {
                    onChange({ style: style.id, animation: style.defaultAnimation });
                    onPreviewStyle(style.id);
                  }}
                  className={`text-left rounded-md overflow-hidden border transition-colors cursor-pointer ${
                    style.id === 'random' ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'border-[#FE2C55] bg-[#191B22]'
                      : 'border-[#252933] bg-[#13151B] hover:border-[#3A404F]'
                  }`}
                >
                  {style.id === 'random' ? (
                    <div className="h-16 w-full stage-alpha-grid relative overflow-hidden flex items-center justify-center gap-3 px-4">
                      <Shuffle className="w-5 h-5 text-[#FE2C55] shrink-0" />
                      <div className="flex items-baseline gap-2.5 text-sm select-none">
                        <span className="font-overlay-bold uppercase text-white tracking-wide">
                          BOLD
                        </span>
                        <span className="text-zinc-500">/</span>
                        <span className="font-overlay-graffiti uppercase text-[#FE2C55]">
                          GRAFFITI
                        </span>
                        <span className="text-zinc-500">/</span>
                        <span className="font-overlay-comic uppercase text-[#FFC700] tracking-wider">
                          COMIC
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-20 w-full stage-alpha-grid relative overflow-hidden flex items-center justify-center">
                      <div className="scale-[0.46] origin-center pointer-events-none">
                        <OverlayPopupItem
                          popup={buildMiniPopup(style.id, style.sampleWord)}
                          settings={{
                            ...settings,
                            showUsername: false,
                            showComboBadge: false,
                            showExcerpt: false,
                          }}
                          compactPreview
                        />
                      </div>
                    </div>
                  )}
                  <div className="px-3 py-2 border-t border-[#22252F]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100 truncate">
                        {style.name}
                      </span>
                      {active && (
                        <span className="text-[11px] font-medium text-[#FE2C55] shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A]">
          <h3 className="text-xs font-semibold text-zinc-200 mb-2.5">Color Palette</h3>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(COLOR_THEMES) as ColorThemeId[]).map((themeId) => {
              const theme = COLOR_THEMES[themeId];
              const active = settings.colorTheme === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => onChange({ colorTheme: themeId })}
                  className={`px-2.5 py-2 rounded-md border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#FF4D2D] bg-[#1B1E26] text-white'
                      : 'border-[#252933] bg-[#13151B] text-zinc-300 hover:border-[#3A404F]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-sm shrink-0 border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${theme.primary} 55%, ${theme.secondary} 55%)`,
                    }}
                  />
                  <span className="text-xs font-medium truncate">{theme.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A]">
          <h3 className="text-xs font-semibold text-zinc-200 mb-2.5">Entrance Animation</h3>
          <div className="grid grid-cols-5 gap-1 p-1 bg-[#14161D] border border-[#252933] rounded-md">
            {ANIMATION_OPTIONS.map((anim) => (
              <button
                key={anim.id}
                type="button"
                onClick={() => onChange({ animation: anim.id })}
                className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  settings.animation === anim.id
                    ? 'bg-[#262B38] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {anim.label}
              </button>
            ))}
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A]">
          <h3 className="text-xs font-semibold text-zinc-200 mb-2.5">Screen Spawn Zone</h3>
          <div className="grid grid-cols-2 gap-2">
            {ZONE_OPTIONS.map((zone) => (
              <button
                key={zone.id}
                type="button"
                onClick={() => onChange({ spawnZone: zone.id })}
                className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap cursor-pointer ${
                  settings.spawnZone === zone.id
                    ? 'border-[#FF4D2D] bg-[#1B1E26] text-white'
                    : 'border-[#252933] bg-[#13151B] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {zone.label}
              </button>
            ))}
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-4">
          <h3 className="text-xs font-semibold text-zinc-200">Timing & Scale</h3>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">On-Screen Duration</span>
              <span className="font-mono tabular-nums text-zinc-200">
                {settings.durationSec.toFixed(1)}s
              </span>
            </div>
            <input
              type="range"
              min={1.4}
              max={8}
              step={0.2}
              value={settings.durationSec}
              onChange={(e) => onChange({ durationSec: Number(e.target.value) })}
              className="w-full accent-[#FF4D2D]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Global Scale</span>
              <span className="font-mono tabular-nums text-zinc-200">
                {Math.round(settings.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.45}
              step={0.05}
              value={settings.scale}
              onChange={(e) => onChange({ scale: Number(e.target.value) })}
              className="w-full accent-[#FF4D2D]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">Max Pop-ups</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {settings.maxOnScreen}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={settings.maxOnScreen}
                onChange={(e) => onChange({ maxOnScreen: Number(e.target.value) })}
                className="w-full accent-[#FF4D2D]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">Tilt Variance</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  ±{settings.rotationVariance}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={1}
                value={settings.rotationVariance}
                onChange={(e) => onChange({ rotationVariance: Number(e.target.value) })}
                className="w-full accent-[#FF4D2D]"
              />
            </div>
          </div>
        </section>

        <section className="pt-4 border-t border-[#1F222A] space-y-2.5">
          <h3 className="text-xs font-semibold text-zinc-200">Display Details</h3>
          {(
            [
              {
                key: 'showUsername' as const,
                label: 'Show chatter username',
                desc: 'Attribute the pop-up to the viewer who triggered it',
              },
              {
                key: 'showComboBadge' as const,
                label: 'Show combo multiplier callout',
                desc: 'Highlight multi-word matches and crowd surge counts',
              },
              {
                key: 'showExcerpt' as const,
                label: 'Show original chat excerpt',
                desc: 'Display a compact line of the triggering message',
              },
              {
                key: 'soundEnabled' as const,
                label: 'Play subtle trigger sound',
                desc: 'Synthesized soft pop tone on keyword or combo match',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-3 py-1.5 cursor-pointer"
            >
              <div>
                <div className="text-xs font-medium text-zinc-200">{item.label}</div>
                <div className="text-[11px] text-zinc-500">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(e) => onChange({ [item.key]: e.target.checked })}
                className="mt-0.5 accent-[#FF4D2D] w-4 h-4 rounded shrink-0"
              />
            </label>
          ))}
        </section>
      </div>
    </div>
  );
}
