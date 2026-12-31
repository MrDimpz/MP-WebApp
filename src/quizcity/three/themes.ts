import * as THREE from 'three';
import { CityThemeId } from '../types/game';

export interface CityThemeConfig {
  id: CityThemeId;
  label: string;
  shortLabel: string;
  swatchHex: string;
  accentSwatchHex: string;
  pageBgHex: string;
  isDark: boolean;

  // Scene & Atmosphere
  skyHex: number;
  fogHex: number;
  fogDensity: number;

  // 3-Point Lighting Rig
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  rimHex: number;
  rimIntensity: number;
  exposure: number;

  // Island & Roads
  boardBaseHex: string;
  boardGridLineRgba: string;
  boardMajorGridRgba: string;
  plinthUpperHex: number;
  plinthLowerHex: number;
  roadSurfaceHex: number;
  roadCurbHex: number;
  roadMarkingHex: number;
  roadAccentEmissiveHex: number;
  roadAccentIntensity: number;

  // Excavation Pit & Missing Piece Outline
  pitEarthUpperHex: number;
  pitEarthDeepHex: number;
  outlineHex: number;
  holoHex: number;

  // Architectural Material Overrides
  wallPrimaryHex: number;
  wallSecondaryHex: number;
  trimHex: number;
  glassHex: number;
  glassEmissiveHex: number;
  glassEmissiveIntensity: number;
  steelHex: number;
  steelMetalness: number;
  steelRoughness: number;
  wallRoughness: number;
  foliageHexes: [number, number, number];
  tentFabricHex: number;
  beaconHex: number;
  dustMoteHex: number;

  // Procedural shader flavor (injected via onBeforeCompile)
  shaderMode: 0 | 1 | 2 | 3; // 0: Blueprint, 1: Cyberpunk pulse, 2: Stone relief, 3: Space hex-sheen
  shaderTintHex: number;
}

export const CITY_THEMES: Record<CityThemeId, CityThemeConfig> = {
  'blueprint-cream': {
    id: 'blueprint-cream',
    label: 'Blueprint Cream',
    shortLabel: 'Blueprint',
    swatchHex: '#edf3fa',
    accentSwatchHex: '#3b82f6',
    pageBgHex: '#e6f0fc',
    isDark: false,

    skyHex: 0xe6f0fc,
    fogHex: 0xe6f0fc,
    fogDensity: 0.0115,

    hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0xd6c7b2,
    hemiIntensity: 0.9,
    sunHex: 0xfff5e4,
    sunIntensity: 1.55,
    rimHex: 0x93c5fd,
    rimIntensity: 0.55,
    exposure: 1.08,

    boardBaseHex: '#f1f5f9',
    boardGridLineRgba: 'rgba(59, 130, 246, 0.11)',
    boardMajorGridRgba: 'rgba(37, 99, 235, 0.2)',
    plinthUpperHex: 0xcbd5e1,
    plinthLowerHex: 0x94a3b8,
    roadSurfaceHex: 0x64748b,
    roadCurbHex: 0xe2e8f0,
    roadMarkingHex: 0xf8fafc,
    roadAccentEmissiveHex: 0x38bdf8,
    roadAccentIntensity: 0.18,

    pitEarthUpperHex: 0x9c7b5c,
    pitEarthDeepHex: 0x5c4632,
    outlineHex: 0x2563eb,
    holoHex: 0x38bdf8,

    wallPrimaryHex: 0xfefdf9,
    wallSecondaryHex: 0xeef2f6,
    trimHex: 0x334155,
    glassHex: 0xbae6fd,
    glassEmissiveHex: 0xfbbf24,
    glassEmissiveIntensity: 0.45,
    steelHex: 0x64748b,
    steelMetalness: 0.55,
    steelRoughness: 0.32,
    wallRoughness: 0.72,
    foliageHexes: [0x15803d, 0x16a34a, 0x22c55e],
    tentFabricHex: 0xfef3c7,
    beaconHex: 0xef4444,
    dustMoteHex: 0xffffff,

    shaderMode: 0,
    shaderTintHex: 0x60a5fa,
  },

  'cyberpunk-neon': {
    id: 'cyberpunk-neon',
    label: 'Cyberpunk Neon',
    shortLabel: 'Cyberpunk',
    swatchHex: '#0f172a',
    accentSwatchHex: '#06b6d4',
    pageBgHex: '#090d1a',
    isDark: true,

    skyHex: 0x090d1a,
    fogHex: 0x0d1226,
    fogDensity: 0.0155,

    hemiSkyHex: 0x312e81,
    hemiGroundHex: 0x0f172a,
    hemiIntensity: 0.95,
    sunHex: 0xc084fc,
    sunIntensity: 1.15,
    rimHex: 0x22d3ee,
    rimIntensity: 1.2,
    exposure: 1.18,

    boardBaseHex: '#111827',
    boardGridLineRgba: 'rgba(34, 211, 238, 0.16)',
    boardMajorGridRgba: 'rgba(232, 121, 249, 0.28)',
    plinthUpperHex: 0x1e1b4b,
    plinthLowerHex: 0x090d1a,
    roadSurfaceHex: 0x0f172a,
    roadCurbHex: 0x334155,
    roadMarkingHex: 0x22d3ee,
    roadAccentEmissiveHex: 0xe879f9,
    roadAccentIntensity: 1.25,

    pitEarthUpperHex: 0x1e293b,
    pitEarthDeepHex: 0x090d1a,
    outlineHex: 0x22d3ee,
    holoHex: 0xf472b6,

    wallPrimaryHex: 0x1e293b,
    wallSecondaryHex: 0x0f172a,
    trimHex: 0x06b6d4,
    glassHex: 0x0e7490,
    glassEmissiveHex: 0x22d3ee,
    glassEmissiveIntensity: 1.15,
    steelHex: 0x334155,
    steelMetalness: 0.84,
    steelRoughness: 0.22,
    wallRoughness: 0.44,
    foliageHexes: [0x0f766e, 0x06b6d4, 0xd946ef],
    tentFabricHex: 0x312e81,
    beaconHex: 0xf43f5e,
    dustMoteHex: 0x38bdf8,

    shaderMode: 1,
    shaderTintHex: 0x22d3ee,
  },

  'medieval-stone': {
    id: 'medieval-stone',
    label: 'Medieval Stone',
    shortLabel: 'Medieval',
    swatchHex: '#d6c7b2',
    accentSwatchHex: '#b45309',
    pageBgHex: '#e7dfd3',
    isDark: false,

    skyHex: 0xe6dccd,
    fogHex: 0xe6dccd,
    fogDensity: 0.0125,

    hemiSkyHex: 0xfef3c7,
    hemiGroundHex: 0x78716c,
    hemiIntensity: 0.85,
    sunHex: 0xffd9a0,
    sunIntensity: 1.65,
    rimHex: 0xf59e0b,
    rimIntensity: 0.55,
    exposure: 1.04,

    boardBaseHex: '#cfc3b0',
    boardGridLineRgba: 'rgba(87, 83, 78, 0.14)',
    boardMajorGridRgba: 'rgba(68, 64, 60, 0.25)',
    plinthUpperHex: 0x78716c,
    plinthLowerHex: 0x57534e,
    roadSurfaceHex: 0x78716c,
    roadCurbHex: 0xa8a29e,
    roadMarkingHex: 0xd6d3d1,
    roadAccentEmissiveHex: 0xf59e0b,
    roadAccentIntensity: 0.45,

    pitEarthUpperHex: 0x7c5333,
    pitEarthDeepHex: 0x452c1a,
    outlineHex: 0xb45309,
    holoHex: 0xf59e0b,

    wallPrimaryHex: 0xe7e0d3,
    wallSecondaryHex: 0xcbc2b3,
    trimHex: 0x573b26,
    glassHex: 0xfde68a,
    glassEmissiveHex: 0xf59e0b,
    glassEmissiveIntensity: 0.85,
    steelHex: 0x57534e,
    steelMetalness: 0.32,
    steelRoughness: 0.65,
    wallRoughness: 0.88,
    foliageHexes: [0x365314, 0x4d7c0f, 0x65a30d],
    tentFabricHex: 0xf5ebd6,
    beaconHex: 0xf97316,
    dustMoteHex: 0xfef3c7,

    shaderMode: 2,
    shaderTintHex: 0x78716c,
  },

  'space-colony': {
    id: 'space-colony',
    label: 'Space Colony',
    shortLabel: 'Space',
    swatchHex: '#1e293b',
    accentSwatchHex: '#38bdf8',
    pageBgHex: '#0b1220',
    isDark: true,

    skyHex: 0x0b1220,
    fogHex: 0x0f1a2e,
    fogDensity: 0.0135,

    hemiSkyHex: 0x38bdf8,
    hemiGroundHex: 0x1e293b,
    hemiIntensity: 0.85,
    sunHex: 0xe0f2fe,
    sunIntensity: 1.5,
    rimHex: 0x38bdf8,
    rimIntensity: 0.95,
    exposure: 1.12,

    boardBaseHex: '#253142',
    boardGridLineRgba: 'rgba(148, 163, 184, 0.16)',
    boardMajorGridRgba: 'rgba(56, 189, 248, 0.28)',
    plinthUpperHex: 0x334155,
    plinthLowerHex: 0x1e293b,
    roadSurfaceHex: 0x1e293b,
    roadCurbHex: 0x64748b,
    roadMarkingHex: 0x7dd3fc,
    roadAccentEmissiveHex: 0x38bdf8,
    roadAccentIntensity: 0.9,

    pitEarthUpperHex: 0x3b485b,
    pitEarthDeepHex: 0x172030,
    outlineHex: 0x38bdf8,
    holoHex: 0x7dd3fc,

    wallPrimaryHex: 0xe2e8f0,
    wallSecondaryHex: 0x94a3b8,
    trimHex: 0x0284c7,
    glassHex: 0x7dd3fc,
    glassEmissiveHex: 0x38bdf8,
    glassEmissiveIntensity: 0.95,
    steelHex: 0xcbd5e1,
    steelMetalness: 0.82,
    steelRoughness: 0.24,
    wallRoughness: 0.38,
    foliageHexes: [0x0d9488, 0x14b8a6, 0x2dd4bf],
    tentFabricHex: 0xe2e8f0,
    beaconHex: 0x38bdf8,
    dustMoteHex: 0xbae6fd,

    shaderMode: 3,
    shaderTintHex: 0x38bdf8,
  },
};

export const THEME_ORDER: CityThemeId[] = [
  'blueprint-cream',
  'cyberpunk-neon',
  'medieval-stone',
  'space-colony',
];

/**
 * Generates a rich theme-tailored procedural ground board texture.
 */
export function createThemedBoardTexture(
  theme: CityThemeConfig,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = theme.boardBaseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (theme.id === 'medieval-stone') {
    // Organic cobblestone / flagstone blocks
    const rows = 16;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -18;
      while (x < 512) {
        const w = 28 + Math.floor(((r * 13 + x * 7) % 5) * 6);
        const shade = 190 + ((r * 23 + x * 11) % 28) - 14;
        ctx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 24})`;
        ctx.fillRect(x + 1, r * rowH + 1, w - 2, rowH - 2);
        ctx.strokeStyle = 'rgba(68, 64, 60, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, r * rowH + 1, w - 2, rowH - 2);
        x += w;
      }
    }
  } else if (theme.id === 'space-colony') {
    // Brushed titanium deck panels + hex rivets
    const step = 64;
    ctx.strokeStyle = theme.boardGridLineRgba;
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(x + 5, y + 5, 3, 3);
        ctx.fillRect(x + step - 8, y + step - 8, 3, 3);
      }
    }
    ctx.strokeStyle = theme.boardMajorGridRgba;
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  } else {
    // Blueprint Cream or Cyberpunk Neon tactile micro-speckle + architectural grid
    for (let i = 0; i < 3600; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const alpha = Math.random() * (theme.isDark ? 0.08 : 0.05);
      ctx.fillStyle = theme.isDark
        ? `rgba(148, 163, 184, ${alpha})`
        : `rgba(100, 116, 139, ${alpha})`;
      ctx.fillRect(x, y, 2, 2);
    }

    ctx.strokeStyle = theme.boardGridLineRgba;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(512, i + 0.5);
      ctx.stroke();
    }

    ctx.strokeStyle = theme.boardMajorGridRgba;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(512, i + 0.5);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a realistic high-rise / skyscraper architectural window facade texture
 * (color + emissive window lights) tailored to the active visual theme.
 */
export function createFacadeTextures(
  theme: CityThemeConfig,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 256;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = 256;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d')!;

  // Base structural facade background
  cCtx.fillStyle = `#${theme.wallSecondaryHex.toString(16).padStart(6, '0')}`;
  cCtx.fillRect(0, 0, 256, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 16;
  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal floor spandrel band
    cCtx.fillStyle = theme.isDark
      ? 'rgba(15, 23, 42, 0.7)'
      : 'rgba(51, 65, 85, 0.22)';
    cCtx.fillRect(0, r * cellH, 256, 5);

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 5;
      const wy = r * cellH + 8;
      const ww = cellW - 10;
      const wh = cellH - 12;

      const hash = ((r * 37 + c * 17) % 11) / 11;
      const isLit = hash > 0.28;

      if (theme.id === 'cyberpunk-neon') {
        cCtx.fillStyle = isLit
          ? hash > 0.75
            ? '#f0abfc'
            : '#67e8f9'
          : '#0f172a';
        cCtx.fillRect(wx, wy, ww, wh);
        if (isLit) {
          eCtx.fillStyle = hash > 0.75 ? '#e879f9' : '#22d3ee';
          eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        }
      } else if (theme.id === 'medieval-stone') {
        // Arched stone cathedral/tower windows
        cCtx.fillStyle = isLit ? '#fde68a' : '#44403c';
        cCtx.beginPath();
        cCtx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
        cCtx.lineTo(wx + ww, wy + wh);
        cCtx.lineTo(wx, wy + wh);
        cCtx.closePath();
        cCtx.fill();
        if (isLit) {
          eCtx.fillStyle = '#f59e0b';
          eCtx.fillRect(wx + 2, wy + 3, ww - 4, wh - 5);
        }
      } else if (theme.id === 'space-colony') {
        // Rounded habitat viewport slots
        cCtx.fillStyle = isLit ? '#bae6fd' : '#1e293b';
        cCtx.fillRect(wx, wy + 2, ww, wh - 4);
        if (isLit) {
          eCtx.fillStyle = hash > 0.82 ? '#34d399' : '#38bdf8';
          eCtx.fillRect(wx + 1, wy + 3, ww - 2, wh - 6);
        }
      } else {
        // Blueprint Cream — realistic sunlit architectural glass + warm lit offices
        cCtx.fillStyle = isLit ? '#fef3c7' : '#93c5fd';
        cCtx.fillRect(wx, wy, ww, wh);
        // Subtle window mullion
        cCtx.fillStyle = 'rgba(30, 41, 59, 0.25)';
        cCtx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        if (isLit) {
          eCtx.fillStyle = '#f59e0b';
          eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

/**
 * Shared procedural GLSL shader extension injected into PBR MeshStandardMaterial via onBeforeCompile.
 * Adds live world-space architectural shading per theme:
 * - Blueprint Cream: subtle drafting paper micro-contour lines
 * - Cyberpunk Neon: animated scanning neon circuit pulse across world XZ
 * - Medieval Stone: subtle weathered stone height-gradient relief
 * - Space Colony: crisp metallic grid scanline sheen
 */
export interface ThemeShaderUniforms {
  uTime: { value: number };
  uMode: { value: number };
  uAccentColor: { value: THREE.Color };
}

export function applyThemeProceduralShader(
  material: THREE.MeshStandardMaterial,
  uniforms: ThemeShaderUniforms,
  cacheKeySuffix: string,
) {
  material.customProgramCacheKey = () => `quizcity-theme-${cacheKeySuffix}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMode = uniforms.uMode;
    shader.uniforms.uAccentColor = uniforms.uAccentColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosQC;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPosQC = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uMode;
         uniform vec3 uAccentColor;
         varying vec3 vWorldPosQC;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         // Mode 1: Cyberpunk Neon subtle animated world-space circuit pulse
         if (uMode > 0.5 && uMode < 1.5) {
           float wave = sin(vWorldPosQC.x * 0.65 + vWorldPosQC.z * 0.65 - uTime * 2.2) * 0.5 + 0.5;
           float gridX = smoothstep(0.95, 1.0, abs(cos(vWorldPosQC.x * 3.14159)));
           float gridZ = smoothstep(0.95, 1.0, abs(cos(vWorldPosQC.z * 3.14159)));
           float line = max(gridX, gridZ);
           totalEmissiveRadiance += uAccentColor * (line * (0.14 + 0.16 * wave));
         }
         // Mode 2: Medieval Stone subtle moss/soot grounding tint near base
         else if (uMode > 1.5 && uMode < 2.5) {
           float groundFactor = 1.0 - smoothstep(0.0, 1.2, vWorldPosQC.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.85, 0.80), groundFactor * 0.25);
         }
         // Mode 3: Space Colony subtle cryo-tech rim shimmer
         else if (uMode > 2.5) {
           float scan = smoothstep(0.92, 1.0, sin(vWorldPosQC.y * 4.5 - uTime * 1.4));
           totalEmissiveRadiance += uAccentColor * scan * 0.09;
         }`,
      );
  };
  material.needsUpdate = true;
}
