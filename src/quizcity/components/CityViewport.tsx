import React, { useEffect, useRef } from 'react';
import {
  BroadcastMode,
  CameraPose,
  CityThemeId,
  GamePhase,
  PieceDropCommand,
  PlayerPlot,
  ProjectedLabel,
} from '../types/game';
import { QuizCityEngine } from '../three/cityScene';
import { getBuildingTierName } from '../three/puzzleGeometry';
import { soundEngine } from '../audio/soundEngine';

interface CityViewportProps {
  gridSize: 4 | 5;
  themeId: CityThemeId;
  phase: GamePhase;
  plots: PlayerPlot[];
  broadcastMode: BroadcastMode;
  showBlueprintGrid: boolean;
  inspectMode?: boolean;
  resetCameraSignal?: number;
  externalCameraPose?: CameraPose | null;
  onCameraPoseChange?: (pose: CameraPose | null) => void;
  dropQueue: PieceDropCommand[];
  resetSignal: number;
  onDropsConsumed: () => void;
  onSelectPlot?: (plotIndex: number) => void;
}

export const CityViewport: React.FC<CityViewportProps> = ({
  gridSize,
  themeId,
  phase,
  plots,
  broadcastMode,
  showBlueprintGrid,
  inspectMode = false,
  resetCameraSignal = 0,
  externalCameraPose = null,
  onCameraPoseChange,
  dropQueue,
  resetSignal,
  onDropsConsumed,
  onSelectPlot,
}) => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<QuizCityEngine | null>(null);
  const labelNodeRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const onDropsConsumedRef = useRef(onDropsConsumed);
  onDropsConsumedRef.current = onDropsConsumed;
  const onCameraPoseChangeRef = useRef(onCameraPoseChange);
  onCameraPoseChangeRef.current = onCameraPoseChange;

  // Mount WebGL engine once inside isolated ref container
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const engine = new QuizCityEngine(container, gridSize, themeId, {
      onPieceLanded: (level, isGolden) => {
        soundEngine.playPieceSnap(level, isGolden);
      },
      onCameraPoseChange: (pose) => {
        onCameraPoseChangeRef.current?.(pose);
      },
      onProjectedLabels: (labels: ProjectedLabel[]) => {
        for (let i = 0; i < labels.length; i++) {
          const item = labels[i];
          const el = labelNodeRefs.current.get(item.plotIndex);
          if (!el) continue;
          if (!item.visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${item.scale.toFixed(3)})`;
          }
        }
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally mount WebGL once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync grid size changes
  useEffect(() => {
    engineRef.current?.rebuildGrid(gridSize);
  }, [gridSize]);

  // Sync 3D visual theme changes live
  useEffect(() => {
    engineRef.current?.setTheme(themeId);
  }, [themeId]);

  // Sync game phase for Smart Auto-Director camera
  useEffect(() => {
    engineRef.current?.setGamePhase(phase);
  }, [phase]);

  // Sync board inspection mode (holds manual camera control & emits live camera pose)
  useEffect(() => {
    engineRef.current?.setInspectMode(inspectMode);
  }, [inspectMode]);

  // Handle host "Reset View" action during board inspection
  useEffect(() => {
    if (resetCameraSignal > 0) {
      engineRef.current?.resetCameraView();
    }
  }, [resetCameraSignal]);

  // Mirror host camera manipulation on LIVE Overlay
  useEffect(() => {
    engineRef.current?.setExternalCameraPose(externalCameraPose);
  }, [externalCameraPose]);

  // Sync blueprint grid visibility
  useEffect(() => {
    engineRef.current?.setBlueprintGridVisible(showBlueprintGrid);
  }, [showBlueprintGrid]);

  // Sync broadcast mode (including Chroma transparency)
  useEffect(() => {
    engineRef.current?.setBroadcastMode(broadcastMode);
  }, [broadcastMode]);

  // Sync active plot metadata for height-accurate nameplate projection
  useEffect(() => {
    engineRef.current?.syncPlots(plots);
  }, [plots]);

  // Handle city reset
  useEffect(() => {
    if (resetSignal > 0) {
      engineRef.current?.resetCity(gridSize);
    }
  }, [resetSignal, gridSize]);

  // Process newly queued piece drop commands
  useEffect(() => {
    if (dropQueue.length > 0 && engineRef.current) {
      engineRef.current.triggerPieceDrops(dropQueue);
      onDropsConsumedRef.current();
    }
  }, [dropQueue]);

  const handleLabelClick = (plotIndex: number) => {
    engineRef.current?.focusOnPlot(plotIndex);
    onSelectPlot?.(plotIndex);
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Dedicated isolated WebGL canvas host */}
      <div
        ref={canvasHostRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Missing Piece Quiz City diorama"
      />

      {/* Projected crisp HTML billboard nameplates above active player plots */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {plots.map((plot) => (
          <button
            key={plot.plotIndex}
            ref={(el) => {
              if (el) labelNodeRefs.current.set(plot.plotIndex, el);
              else labelNodeRefs.current.delete(plot.plotIndex);
            }}
            type="button"
            onClick={() => handleLabelClick(plot.plotIndex)}
            style={{ opacity: 0, willChange: 'transform, opacity' }}
            className="absolute top-0 left-0 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/95 border border-slate-200/90 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.2)] text-slate-800 hover:bg-white transition-colors cursor-pointer"
            title={`${plot.username} · Tier ${Math.min(plot.pieces, 20)} ${getBuildingTierName(plot.pieces)} (click to focus)`}
          >
            <span
              className="w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold text-white shrink-0"
              style={{ backgroundColor: plot.colorHex }}
            >
              {plot.avatarInitial}
            </span>
            <span className="text-[11px] font-semibold tracking-tight max-w-[82px] truncate leading-none">
              {plot.username}
            </span>
            <span className="text-[11px] font-mono font-bold tabular-nums text-slate-700 leading-none pl-0.5">
              🧩 {plot.pieces}
            </span>
            {plot.goldenPieces > 0 && (
              <span
                className="text-[10px] font-mono font-bold text-amber-600 leading-none"
                title={`${plot.goldenPieces} Fastest Golden Bonus`}
              >
                ★
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
