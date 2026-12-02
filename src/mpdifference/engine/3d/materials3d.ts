import * as THREE from 'three';
import type { PuzzleTheme, ThemePalette } from '../../types/game';

/**
 * Resource tracker for a single rendered 3D scene so every Geometry,
 * Material, and Texture is cleanly disposed after rendering.
 */
export class Scene3DResources {
  geometries: THREE.BufferGeometry[] = [];
  materials: THREE.Material[] = [];
  textures: THREE.Texture[] = [];

  private materialCache = new Map<string, THREE.Material>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = maxAnisotropy;
  }

  trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  trackTex<T extends THREE.Texture>(tex: T): T {
    this.textures.push(tex);
    return tex;
  }

  /** Soft sculpted matte-satin cartoon clay material */
  clay(color: string | number, roughness = 0.62, metalness = 0.04): THREE.MeshStandardMaterial {
    const key = `clay-${color}-${roughness}-${metalness}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Glossy toy / vinyl / lacquered cartoon plastic material with clearcoat */
  glossy(color: string | number, roughness = 0.24, clearcoat = 0.65): THREE.MeshPhysicalMaterial {
    const key = `glossy-${color}-${roughness}-${clearcoat}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshPhysicalMaterial;
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness: 0.05,
      clearcoat,
      clearcoatRoughness: 0.15,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Brushed brass / gold / steel / chrome cartoon metal */
  metal(color: string | number, roughness = 0.24, metalness = 0.84): THREE.MeshStandardMaterial {
    const key = `metal-${color}-${roughness}-${metalness}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Glowing warm/cool cartoon bulb, star, window, or lantern glass */
  emissive(
    color: string | number,
    emissiveColor?: string | number,
    intensity = 0.75
  ): THREE.MeshStandardMaterial {
    const em = emissiveColor ?? color;
    const key = `emissive-${color}-${em}-${intensity}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: em,
      emissiveIntensity: intensity,
      roughness: 0.25,
      metalness: 0.05,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Translucent glass / water / light beam material */
  glass(color: string | number, opacity = 0.55): THREE.MeshPhysicalMaterial {
    const key = `glass-${color}-${opacity}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshPhysicalMaterial;
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 1.0,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /**
   * High-contrast procedural cartoon pattern material (stripes, polka dots,
   * checkerboard, zigzag) on a lightweight 128×128 texture disposed after render.
   * Automatically enforces color contrast so pattern_swap is ALWAYS obvious!
   */
  patterned(
    baseColor: string,
    patternColor: string,
    style: 'hstripes' | 'vstripes' | 'dots' | 'checker' | 'zigzag',
    repeatX = 2,
    repeatY = 2,
    glossy = true
  ): THREE.MeshStandardMaterial {
    const key = `pat-${baseColor}-${patternColor}-${style}-${repeatX}-${repeatY}-${glossy}`;
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshStandardMaterial;

    const cBase = new THREE.Color(baseColor);
    const cPat = new THREE.Color(patternColor);
    const dist = Math.hypot(cBase.r - cPat.r, cBase.g - cPat.g, cBase.b - cPat.b);
    let finalPatColor = patternColor;
    if (dist < 0.5) {
      const lum = cBase.r * 0.299 + cBase.g * 0.587 + cBase.b * 0.114;
      finalPatColor = lum > 0.52 ? '#1E1B2E' : '#FFFFFF';
    }

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = finalPatColor;

    if (style === 'hstripes') {
      ctx.fillRect(0, 0, 128, 34);
      ctx.fillRect(0, 64, 128, 34);
    } else if (style === 'vstripes') {
      ctx.fillRect(0, 0, 34, 128);
      ctx.fillRect(64, 0, 34, 128);
    } else if (style === 'checker') {
      const sz = 32;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if ((x + y) % 2 === 0) ctx.fillRect(x * sz, y * sz, sz, sz);
        }
      }
    } else if (style === 'dots') {
      const pts = [
        [32, 32],
        [96, 32],
        [0, 96],
        [64, 96],
        [128, 96],
      ];
      pts.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (style === 'zigzag') {
      ctx.strokeStyle = finalPatColor;
      ctx.lineWidth = 22;
      ctx.lineJoin = 'miter';
      [32, 96].forEach((cy) => {
        ctx.beginPath();
        ctx.moveTo(-16, cy + 18);
        ctx.lineTo(16, cy - 18);
        ctx.lineTo(48, cy + 18);
        ctx.lineTo(80, cy - 18);
        ctx.lineTo(112, cy + 18);
        ctx.lineTo(144, cy - 18);
        ctx.stroke();
      });
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.maxAnisotropy;
    this.trackTex(tex);

    const mat = glossy
      ? new THREE.MeshPhysicalMaterial({
          map: tex,
          roughness: 0.24,
          metalness: 0.05,
          clearcoat: 0.62,
          clearcoatRoughness: 0.16,
        })
      : new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.56,
          metalness: 0.04,
        });

    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Soft radial contact shadow material to ground every 3D prop */
  contactShadowMat(): THREE.MeshBasicMaterial {
    const key = 'contact-shadow-mat';
    const existing = this.materialCache.get(key);
    if (existing) return existing as THREE.MeshBasicMaterial;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(18, 10, 32, 0.42)');
    grad.addColorStop(0.55, 'rgba(18, 10, 32, 0.18)');
    grad.addColorStop(1, 'rgba(18, 10, 32, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.trackTex(tex);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.materialCache.set(key, mat);
    return this.trackMat(mat);
  }

  /** Procedural vibrant, multi-layered cartoon sky backdrop texture */
  createSkyTexture(theme: PuzzleTheme, palette: ThemePalette): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(0.58, palette.skyBottom);
    grad.addColorStop(1, palette.highlight);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    const isNight = theme === 'observatory' || theme === 'jazzrooftop';

    if (theme === 'clockshop') {
      // Rich Victorian workshop wallpaper with warm damask vertical stripes & golden crown border
      ctx.fillStyle = 'rgba(120, 53, 15, 0.16)';
      for (let x = 0; x < 1024; x += 36) {
        ctx.fillRect(x, 0, 14, 512);
      }
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.14)';
      ctx.lineWidth = 2;
      for (let y = 24; y < 480; y += 64) {
        for (let x = 18; x < 1024; x += 72) {
          ctx.beginPath();
          ctx.moveTo(x, y - 14);
          ctx.lineTo(x + 12, y);
          ctx.lineTo(x, y + 14);
          ctx.lineTo(x - 12, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
      const lampGlow = ctx.createRadialGradient(512, 260, 20, 512, 260, 420);
      lampGlow.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
      lampGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lampGlow;
      ctx.fillRect(0, 0, 1024, 512);
    } else if (isNight) {
      // Cosmic nebula ribbons & glowing Milky Way band
      const neb1 = ctx.createRadialGradient(280, 140, 10, 280, 140, 280);
      neb1.addColorStop(0, theme === 'observatory' ? 'rgba(139, 92, 246, 0.35)' : 'rgba(236, 72, 153, 0.24)');
      neb1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, 1024, 512);

      const neb2 = ctx.createRadialGradient(740, 180, 15, 740, 180, 310);
      neb2.addColorStop(0, theme === 'observatory' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(99, 102, 241, 0.28)');
      neb2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, 1024, 512);

      // Soft city/horizon glow along bottom
      const horiz = ctx.createLinearGradient(0, 310, 0, 512);
      horiz.addColorStop(0, 'rgba(251, 146, 60, 0)');
      horiz.addColorStop(1, theme === 'jazzrooftop' ? 'rgba(251, 146, 60, 0.32)' : 'rgba(99, 102, 241, 0.25)');
      ctx.fillStyle = horiz;
      ctx.fillRect(0, 310, 1024, 202);

      // Constellation lines
      const constellations: [number, number][][] = [
        [[110, 95], [165, 72], [218, 104], [268, 80]],
        [[620, 88], [678, 62], [735, 98], [712, 148], [645, 136]],
      ];
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      constellations.forEach((pts) => {
        ctx.beginPath();
        pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Rich starfield + 4-point sparkles
      for (let i = 0; i < 65; i++) {
        const sx = (i * 173 + 41) % 1000 + 12;
        const sy = (i * 89 + 23) % 280 + 18;
        const r = 1.4 + (i % 4) * 0.7;
        ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : i % 5 === 0 ? '#BAE6FD' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const sparkles = [
        [75, 55, 6], [248, 46, 6.5], [460, 58, 7], [680, 48, 6], [855, 62, 6.5],
        [342, 118, 5], [572, 126, 5], [945, 112, 5.5], [165, 72, 5], [735, 98, 5.5],
      ];
      sparkles.forEach(([x, y, r], i) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.9);
        ctx.lineTo(r * 0.42, -r * 0.42);
        ctx.lineTo(r * 1.9, 0);
        ctx.lineTo(r * 0.42, r * 0.42);
        ctx.lineTo(0, r * 1.9);
        ctx.lineTo(-r * 0.42, r * 0.42);
        ctx.lineTo(-r * 1.9, 0);
        ctx.lineTo(-r * 0.42, -r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Shooting star streak
      const shootGrad = ctx.createLinearGradient(390, 95, 510, 145);
      shootGrad.addColorStop(0, 'rgba(255,255,255,0)');
      shootGrad.addColorStop(1, 'rgba(254,240,138,0.85)');
      ctx.strokeStyle = shootGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(390, 95);
      ctx.lineTo(510, 145);
      ctx.stroke();
    } else {
      // Sunlit / golden-hour skies with soft radial sunbeams & layered puffy cartoon cloud banks!
      const sunX = theme === 'mesa' ? 512 : theme === 'piratecove' ? 760 : 280;
      const sunY = theme === 'mesa' ? 280 : 145;

      // Soft sunbeams
      ctx.save();
      ctx.translate(sunX, sunY);
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = theme === 'mesa' ? 'rgba(254, 240, 138, 0.12)' : 'rgba(255, 255, 255, 0.09)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-22, -520);
        ctx.lineTo(22, -520);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Warm radial solar glow
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 340);
      sunGlow.addColorStop(0, theme === 'mesa' ? 'rgba(254, 249, 195, 0.65)' : 'rgba(255, 255, 255, 0.48)');
      sunGlow.addColorStop(0.5, theme === 'mesa' ? 'rgba(251, 146, 60, 0.25)' : 'rgba(255, 255, 255, 0.14)');
      sunGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, 1024, 512);

      // Upper stylized wispy clouds
      ctx.fillStyle = theme === 'mesa' ? 'rgba(254, 215, 170, 0.38)' : 'rgba(255, 255, 255, 0.32)';
      for (let i = 0; i < 7; i++) {
        const cx = 70 + i * 150;
        const cy = 108 + (i % 3) * 34;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.arc(cx + 30, cy - 10, 28, 0, Math.PI * 2);
        ctx.arc(cx - 28, cy + 4, 24, 0, Math.PI * 2);
        ctx.arc(cx + 55, cy + 6, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lower lush billowing horizon cumulus bank
      ctx.fillStyle = theme === 'mesa' ? 'rgba(253, 186, 116, 0.36)' : 'rgba(255, 255, 255, 0.28)';
      for (let i = 0; i < 11; i++) {
        const cx = 30 + i * 98;
        const cy = 295 + (i % 2) * 20;
        ctx.beginPath();
        ctx.arc(cx, cy, 56 + (i % 3) * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    return this.trackTex(tex);
  }

  /** Procedural 3D ground texture tailored with crisp miniature craft detail */
  createGroundTexture(theme: PuzzleTheme, palette: ThemePalette): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, 0, 512, 512);

    if (theme === 'conservatory') {
      // Ornate Victorian diamond-accented conservatory stone tiles
      const sz = 64;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? palette.ground : palette.groundAccent;
          ctx.fillRect(x * sz, y * sz, sz, sz);
          ctx.strokeStyle = 'rgba(30, 17, 42, 0.16)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x * sz, y * sz, sz, sz);
          // Corner diamond rosette
          ctx.fillStyle = 'rgba(212, 164, 55, 0.35)';
          ctx.beginPath();
          ctx.moveTo(x * sz, y * sz - 6);
          ctx.lineTo(x * sz + 6, y * sz);
          ctx.lineTo(x * sz, y * sz + 6);
          ctx.lineTo(x * sz - 6, y * sz);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (theme === 'lighthouse' || theme === 'piratecove') {
      ctx.fillStyle = theme === 'lighthouse' ? '#0284C7' : '#FDE68A';
      ctx.fillRect(0, 0, 512, 512);
      if (theme === 'lighthouse') {
        // Layered shimmering cartoon ocean waves + sparkle flecks
        for (let row = 0; row < 12; row++) {
          const wy = 20 + row * 44;
          ctx.strokeStyle = row % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(186,230,253,0.34)';
          ctx.lineWidth = row % 2 === 0 ? 5 : 3;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 24) {
            const y = wy + Math.sin((x / 512) * Math.PI * 8 + row) * 7;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        // Warm golden beach sand with wind-swept dunes, seashells & pebbles
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.2)';
        ctx.lineWidth = 6;
        for (let row = 0; row < 9; row++) {
          const wy = 28 + row * 56;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 32) {
            const y = wy + Math.sin((x / 512) * Math.PI * 4 + row) * 9;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let i = 0; i < 45; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.48)' : 'rgba(180,83,9,0.22)';
          ctx.beginPath();
          ctx.arc((i * 113) % 512, (i * 71) % 512, 2.5 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (theme === 'cafe') {
      // Handcrafted European fan-staggered cobblestones with sunlit highlights
      ctx.fillStyle = '#D6C29F';
      ctx.fillRect(0, 0, 512, 512);
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 8; c++) {
          const ox = (r % 2) * 32;
          const bx = c * 64 + ox - 12;
          const by = r * 52 + 6;
          ctx.fillStyle = (r + c) % 3 === 0 ? '#F5E8CD' : (r + c) % 2 === 0 ? '#E2CCA8' : '#D4BA90';
          ctx.beginPath();
          ctx.roundRect(bx, by, 54, 40, 12);
          ctx.fill();
          ctx.strokeStyle = 'rgba(45, 25, 58, 0.22)';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(bx + 8, by + 5, 22, 5);
        }
      }
    } else if (theme === 'clockshop' || theme === 'carnival') {
      // Warm timber planks with grain lines & nailheads
      const plankH = 42;
      for (let r = 0; r < 13; r++) {
        ctx.fillStyle = r % 2 === 0 ? palette.ground : palette.groundAccent;
        ctx.fillRect(0, r * plankH, 512, plankH);
        ctx.strokeStyle = 'rgba(30, 17, 24, 0.24)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, r * plankH);
        ctx.lineTo(512, r * plankH);
        ctx.stroke();
        const splitX = ((r * 137) % 360) + 70;
        ctx.beginPath();
        ctx.moveTo(splitX, r * plankH);
        ctx.lineTo(splitX, (r + 1) * plankH);
        ctx.stroke();
        // Nailheads on either side of plank seam
        ctx.fillStyle = 'rgba(30, 17, 24, 0.35)';
        ctx.beginPath();
        ctx.arc(splitX - 8, r * plankH + 12, 2.5, 0, Math.PI * 2);
        ctx.arc(splitX - 8, r * plankH + 30, 2.5, 0, Math.PI * 2);
        ctx.arc(splitX + 8, r * plankH + 12, 2.5, 0, Math.PI * 2);
        ctx.arc(splitX + 8, r * plankH + 30, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'observatory') {
      // Polished mahogany rotunda with celestial radial compass lines & golden stars
      ctx.fillStyle = palette.ground;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.24)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const r = 36 + i * 32;
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(256, 256);
        ctx.lineTo(256 + Math.cos(a) * 256, 256 + Math.sin(a) * 256);
        ctx.stroke();
      }
    } else if (theme === 'chalet') {
      // Soft powdery cartoon snow with blue snowdrifts & sparkling frost specks
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 123) % 512, (i * 89) % 512, 85, 24, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc((i * 97) % 512, (i * 61) % 512, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'mesa') {
      // Warm terracotta desert sand with wind ripples & sun-baked sandstone pebbles
      ctx.fillStyle = palette.ground;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(194, 65, 12, 0.22)';
      ctx.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        const y = 28 + i * 56;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(256, y + 20, 512, y);
        ctx.stroke();
      }
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(154, 52, 18, 0.25)' : 'rgba(254, 240, 138, 0.28)';
        ctx.beginPath();
        ctx.ellipse((i * 131) % 512, (i * 79) % 512, 5, 3, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'jazzrooftop') {
      // Urban rooftop slate tiles with crisp mortar lines & subtle terrace sheen
      ctx.fillStyle = palette.ground;
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(x * 64, y * 64, 64, 64);
        }
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= 512; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(512, i);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.5, 2.5);
    tex.anisotropy = this.maxAnisotropy;
    return this.trackTex(tex);
  }

  dispose() {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.geometries = [];
    this.materials = [];
    this.textures = [];
    this.materialCache.clear();
  }
}

/** Convenience helper to add a mesh with shadow casting/receiving configured */
export function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}
