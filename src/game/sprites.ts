// Procedural sprite factory — everything is drawn once into offscreen canvases
// and blitted each frame for a steady 60fps.

export interface Sprite {
  c: HTMLCanvasElement;
  w: number;
  h: number;
}

const SS = 2; // supersample factor for crisp sprites on retina
const cache = new Map<string, Sprite>();

function make(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): Sprite {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * SS);
  c.height = Math.ceil(h * SS);
  const g = c.getContext("2d")!;
  g.scale(SS, SS);
  draw(g);
  return { c, w, h };
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function mulberry(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------ cars ------------------------------ */

export type CarKind = "sedan" | "niva" | "truck";
export type WheelStyle = "standard" | "sport" | "premium";
export type SpoilerStyle = "normal" | "racing" | "gt";
export const CAR_DIMS: Record<CarKind, { w: number; l: number }> = {
  sedan: { w: 42, l: 86 },
  niva: { w: 44, l: 76 },
  truck: { w: 46, l: 118 },
};

export function carSprite(kind: CarKind | "player", color: string, wheelStyle: WheelStyle = "standard", spoilerStyle: SpoilerStyle = "normal"): Sprite {
  const key = `car:${kind}:${color}:${wheelStyle}:${spoilerStyle}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const dims = kind === "player" ? { w: 44, l: 88 } : CAR_DIMS[kind as CarKind];
  const W = dims.w;
  const L = dims.l;
  const pad = 14;
  const spr = make(W + pad * 2, L + pad * 2, (g) => {
    const x = pad;
    const y = pad;
    const w = W;
    const h = L;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const l = h;
    if (kind === "truck") {
      drawTruck(g, x, y, w, h, color);
      return;
    }
    // shadow
    g.save();
    g.translate(cx, cy);
    g.fillStyle = "rgba(0,0,0,0.28)";
    g.beginPath();
    g.ellipse(0, 5, w * 0.62, l * 0.48, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    if (kind === "player") {
      // Premium sports car body with metallic paint
      const bodyPaint = g.createLinearGradient(x, y, x + w, y);
      bodyPaint.addColorStop(0, shade(color, -42));
      bodyPaint.addColorStop(0.22, shade(color, 18));
      bodyPaint.addColorStop(0.5, shade(color, 55));
      bodyPaint.addColorStop(0.78, shade(color, 12));
      bodyPaint.addColorStop(1, shade(color, -48));
      g.fillStyle = bodyPaint;
      g.beginPath();
      g.moveTo(cx, y);
      g.lineTo(cx + w * 0.34, y + l * 0.12);
      g.lineTo(cx + w * 0.48, y + l * 0.32);
      g.lineTo(cx + w * 0.48, y + l * 0.78);
      g.lineTo(cx + w * 0.30, y + l * 0.96);
      g.lineTo(cx - w * 0.30, y + l * 0.96);
      g.lineTo(cx - w * 0.48, y + l * 0.78);
      g.lineTo(cx - w * 0.48, y + l * 0.32);
      g.lineTo(cx - w * 0.34, y + l * 0.12);
      g.closePath();
      g.fill();

      // Sporty roof and glass
      g.fillStyle = "#101820";
      g.beginPath();
      g.moveTo(cx - w * 0.29, y + l * 0.30);
      g.lineTo(cx - w * 0.20, y + l * 0.17);
      g.lineTo(cx + w * 0.20, y + l * 0.17);
      g.lineTo(cx + w * 0.29, y + l * 0.30);
      g.lineTo(cx + w * 0.25, y + l * 0.59);
      g.lineTo(cx - w * 0.25, y + l * 0.59);
      g.closePath();
      g.fill();

      // Front windshield
      g.fillStyle = "#7dd3fc";
      g.beginPath();
      g.moveTo(cx - w * 0.27, y + l * 0.30);
      g.lineTo(cx - w * 0.19, y + l * 0.20);
      g.lineTo(cx + w * 0.19, y + l * 0.20);
      g.lineTo(cx + w * 0.27, y + l * 0.30);
      g.closePath();
      g.fill();

      // Rear glass
      g.fillStyle = "#263746";
      g.fillRect(cx - w * 0.23, y + l * 0.48, w * 0.46, l * 0.09);

      // Racing center stripe
      g.fillStyle = "#ffffff";
      g.fillRect(cx - w * 0.035, y + l * 0.04, w * 0.07, l * 0.90);

      // Front bumper
      g.fillStyle = "#111827";
      g.fillRect(cx - w * 0.34, y + l * 0.88, w * 0.68, l * 0.07);

      // Premium alloy wheels
      const drawWheel = (wx: number, wy: number) => {
        rr(g, wx, wy, w * 0.14, l * 0.23, 3);
        g.fillStyle = "#05070b";
        g.fill();
        g.strokeStyle = "#64748b";
        g.lineWidth = 1;
        g.stroke();

        const centerX = wx + w * 0.07;
        const centerY = wy + l * 0.115;
        const radius = w * 0.045;

        g.fillStyle = wheelStyle === "sport" ? "#202938" :
          wheelStyle === "premium" ? "#d6a83e" : "#94a3b8";
        g.beginPath();
        g.arc(centerX, centerY, radius, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = wheelStyle === "sport" ? "#60a5fa" :
          wheelStyle === "premium" ? "#fff0b0" : "#e2e8f0";
        g.lineWidth = 0.8;

        const spokes = wheelStyle === "standard" ? 5 :
          wheelStyle === "sport" ? 6 : 8;

        for (let i = 0; i < spokes; i++) {
          const a = (Math.PI * 2 * i) / spokes;
          g.beginPath();
          g.moveTo(centerX, centerY);
          g.lineTo(centerX + Math.cos(a) * radius * 0.85,
                   centerY + Math.sin(a) * radius * 0.85);
          g.stroke();
        }

        g.fillStyle = "#111827";
        g.beginPath();
        g.arc(centerX, centerY, 1.5, 0, Math.PI * 2);
        g.fill();
      };

      drawWheel(cx - w * 0.53, y + l * 0.25);
      drawWheel(cx + w * 0.39, y + l * 0.25);
      drawWheel(cx - w * 0.53, y + l * 0.68);
      drawWheel(cx + w * 0.39, y + l * 0.68);

      // Custom rear spoiler
      if (spoilerStyle !== "normal") {
        g.save();
        g.fillStyle = "#111827";
        g.strokeStyle = spoilerStyle === "gt" ? "#fbbf24" : "#94a3b8";
        g.lineWidth = 2;

        const wingY = y + l * 0.15;
        const wingW = spoilerStyle === "gt" ? w * 0.76 : w * 0.62;

        g.fillRect(cx - wingW * 0.38, wingY + 3, 3, 8);
        g.fillRect(cx + wingW * 0.34, wingY + 3, 3, 8);

        if (spoilerStyle === "gt") {
          g.fillRect(cx - wingW * 0.5, wingY, wingW, 5);
          g.strokeRect(cx - wingW * 0.5, wingY, wingW, 5);
          g.fillRect(cx - wingW * 0.5, wingY - 3, 4, 9);
          g.fillRect(cx + wingW * 0.46, wingY - 3, 4, 9);
        } else {
          g.beginPath();
          g.moveTo(cx - wingW * 0.5, wingY + 2);
          g.lineTo(cx + wingW * 0.5, wingY + 2);
          g.lineTo(cx + wingW * 0.42, wingY + 7);
          g.lineTo(cx - wingW * 0.42, wingY + 7);
          g.closePath();
          g.fill();
          g.stroke();
        }
        g.restore();
      }
    } else {
      // Traffic car body
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(cx - w * 0.43, y + l * 0.08, w * 0.86, l * 0.84, w * 0.12);
      g.fill();
      g.fillStyle = "#17212b";
      g.fillRect(cx - w * 0.30, y + l * 0.24, w * 0.60, l * 0.23);
      g.fillStyle = "#263746";
      g.fillRect(cx - w * 0.30, y + l * 0.53, w * 0.60, l * 0.16);
      g.fillStyle = "#080808";
      g.fillRect(cx - w * 0.51, y + l * 0.22, w * 0.12, l * 0.22);
      g.fillRect(cx + w * 0.39, y + l * 0.22, w * 0.12, l * 0.22);
      g.fillRect(cx - w * 0.51, y + l * 0.66, w * 0.12, l * 0.22);
      g.fillRect(cx + w * 0.39, y + l * 0.66, w * 0.12, l * 0.22);
    }

      // premium LED headlights
    g.shadowColor = "#8eeaff";
    g.shadowBlur = 12;
    g.fillStyle = "#d9fbff";
    rr(g, x + 3, y - 1, 9, 5, 3);
    g.fill();
    rr(g, x + w - 12, y - 1, 9, 5, 3);
    g.fill();
    g.shadowBlur = 0;

    // front grille
    g.fillStyle = "#10151d";
    rr(g, x + 11, y + 5, w - 22, 5, 2);
    g.fill();

    // sporty hood reflection
    const shine = g.createLinearGradient(x, y, x + w, y);
    shine.addColorStop(0, "rgba(255,255,255,0)");
    shine.addColorStop(0.5, "rgba(255,255,255,0.32)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = shine;
    rr(g, x + 5, y + 10, w - 10, 20, 5);
    g.fill();

    // rear LED lights
    g.shadowColor = "#ff3030";
    g.shadowBlur = 10;
    g.fillStyle = "#ff3030";
    rr(g, x + 3, y + h - 4, 9, 5, 2);
    g.fill();
    rr(g, x + w - 12, y + h - 4, 9, 5, 2);
    g.fill();
    g.shadowBlur = 0;
  });
  cache.set(key, spr);
  return spr;
}

function drawTruck(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  // shadow
  g.fillStyle = "rgba(3,7,14,0.35)";
  rr(g, x - 2, y + 3, w + 4, h, 8);
  g.fill();
  // wheels
  g.fillStyle = "#0d1119";
  rr(g, x - 3, y + 10, 7, 15, 3);
  g.fill();
  rr(g, x + w - 4, y + 10, 7, 15, 3);
  g.fill();
  rr(g, x - 3, y + h - 34, 7, 15, 3);
  g.fill();
  rr(g, x + w - 4, y + h - 34, 7, 15, 3);
  g.fill();
  // cargo box
  rr(g, x + 1, y + 26, w - 2, h - 30, 5);
  g.fillStyle = "#aeb8c6";
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.lineWidth = 1.5;
  g.stroke();
  g.strokeStyle = "rgba(0,0,0,0.15)";
  g.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(x + 4, y + 26 + ((h - 32) / 5) * i);
    g.lineTo(x + w - 4, y + 26 + ((h - 32) / 5) * i);
    g.stroke();
  }
  // cab
  rr(g, x, y, w, 27, 7);
  g.fillStyle = color;
  g.fill();
  g.strokeStyle = "rgba(0,0,0,0.4)";
  g.stroke();
  rr(g, x + 5, y + 4, w - 10, 9, 3);
  g.fillStyle = "#131b29";
  g.fill();
  // lights
  g.fillStyle = "#ffe9a8";
  rr(g, x + 3, y - 1, 8, 4, 2);
  g.fill();
  rr(g, x + w - 11, y - 1, 8, 4, 2);
  g.fill();
  g.fillStyle = "#ff4d4d";
  rr(g, x + 3, y + h - 3, 8, 4, 2);
  g.fill();
  rr(g, x + w - 11, y + h - 3, 8, 4, 2);
  g.fill();
}

/* ------------------------------ nature ------------------------------ */

export function treeSprite(kind: "pine" | "birch", seed: number): Sprite {
  const key = `tree:${kind}:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rnd = mulberry(seed * 7919 + 13);
  const spr = make(84, 84, (g) => {
    g.translate(42, 42);
    if (kind === "pine") {
      g.fillStyle = "rgba(3,7,14,0.3)";
      g.beginPath();
      g.arc(3, 4, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1c3a2e";
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#265040";
      g.beginPath();
      g.arc(2, -4, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#2f6b52";
      g.beginPath();
      g.arc(-2, -8, 13, 0, Math.PI * 2);
      g.fill();
      // snow patches
      g.fillStyle = "rgba(232,240,250,0.85)";
      g.beginPath();
      g.arc(10, -14, 7, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(-14, -3, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(232,240,250,0.6)";
      g.beginPath();
      g.arc(3, 13, 5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(0,0,0,0.25)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.stroke();
    } else {
      // bare winter birch — spiky snow-dusted branches from above
      g.strokeStyle = "#4c3a28";
      g.lineCap = "round";
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + rnd() * 0.5;
        const len = 24 + rnd() * 9;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        g.stroke();
        g.strokeStyle = "rgba(235,242,252,0.8)";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(Math.cos(a) * len * 0.55, Math.sin(a) * len * 0.55);
        g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        g.stroke();
        g.strokeStyle = "#4c3a28";
      }
      g.fillStyle = "#dfe7f2";
      g.beginPath();
      g.arc(0, 0, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
  cache.set(key, spr);
  return spr;
}

/* ------------------------------ roadside ------------------------------ */

const SIGN_TEXTS = ["HIGHWAY 7", "EXIT 127", "POLICE"];

export function signSprite(variant: number): Sprite {
  const text = SIGN_TEXTS[variant % SIGN_TEXTS.length];
  const key = `sign:${variant}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(78, 58, (g) => {
    g.fillStyle = "rgba(3,7,14,0.3)";
    g.fillRect(36, 32, 5, 22);
    g.fillStyle = "#7a8494";
    g.fillRect(37, 28, 4, 28);
    rr(g, 6, 4, 66, 32, 5);
    g.fillStyle = "#2456a6";
    g.fill();
    g.strokeStyle = "#e8eefc";
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = "#f2f7ff";
    g.font = "bold 13px 'Russo One', Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, 39, 21);
  });
  cache.set(key, spr);
  return spr;
}

export function houseSprite(seed: number): Sprite {
  const key = `house:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(84, 84, (g) => {
    g.translate(42, 44);
    g.fillStyle = "rgba(3,7,14,0.3)";
    rr(g, -28, -20, 60, 54, 6);
    g.fill();
    // log walls
    rr(g, -30, -26, 60, 54, 5);
    g.fillStyle = "#6d4a30";
    g.fill();
    g.strokeStyle = "rgba(0,0,0,0.4)";
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = "rgba(0,0,0,0.22)";
    g.lineWidth = 1.5;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(-28, -26 + i * 10);
      g.lineTo(28, -26 + i * 10);
      g.stroke();
    }
    // snow on the roof edge
    g.fillStyle = "rgba(235,242,252,0.95)";
    rr(g, -32, -30, 64, 10, 5);
    g.fill();
    // warm window
    const glow = g.createRadialGradient(12, 6, 1, 12, 6, 12);
    glow.addColorStop(0, "rgba(255,196,110,0.95)");
    glow.addColorStop(1, "rgba(255,196,110,0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(12, 6, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffc46e";
    rr(g, 8, 1, 9, 9, 2);
    g.fill();
    g.strokeStyle = "#4a3222";
    g.lineWidth = 1.5;
    g.stroke();
    g.beginPath();
    g.moveTo(12.5, 1);
    g.lineTo(12.5, 10);
    g.moveTo(8, 5.5);
    g.lineTo(17, 5.5);
    g.stroke();
    void seed;
  });
  cache.set(key, spr);
  return spr;
}

export function haySprite(seed: number): Sprite {
  const key = `hay:${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(64, 64, (g) => {
    g.translate(32, 34);
    g.fillStyle = "rgba(3,7,14,0.28)";
    g.beginPath();
    g.arc(2, 4, 25, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#c9a86a";
    g.beginPath();
    g.arc(0, 0, 24, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(120,90,40,0.55)";
    g.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      g.beginPath();
      g.arc(0, 0, 24 - i * 6, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = "rgba(235,242,252,0.9)";
    g.beginPath();
    g.arc(-4, -8, 12, Math.PI, Math.PI * 2);
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

export function snowmanSprite(): Sprite {
  const key = "snowman";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(56, 64, (g) => {
    g.translate(28, 32);
    g.fillStyle = "rgba(3,7,14,0.28)";
    g.beginPath();
    g.arc(2, 6, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#eef4fb";
    g.strokeStyle = "rgba(20,30,50,0.35)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 10, 15, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, -8, 10, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // arms
    g.strokeStyle = "#5a4632";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-9, -2);
    g.lineTo(-20, -12);
    g.moveTo(9, -2);
    g.lineTo(20, -14);
    g.stroke();
    // face
    g.fillStyle = "#1a2233";
    g.beginPath();
    g.arc(-3.5, -10, 1.4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(3.5, -10, 1.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ff8c42";
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(8, -5);
    g.lineTo(0, -4);
    g.closePath();
    g.fill();
    // scarf
    g.strokeStyle = "#d63b2f";
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(0, -1, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    // bucket hat
    g.fillStyle = "#3a4a63";
    rr(g, -7, -22, 14, 6, 2);
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

export function lampSprite(): Sprite {
  const key = "lamp";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(56, 72, (g) => {
    g.fillStyle = "rgba(3,7,14,0.3)";
    g.fillRect(26, 34, 5, 32);
    g.fillStyle = "#5b6675";
    g.fillRect(27, 32, 4, 36);
    g.fillRect(14, 32, 14, 4);
    // baked warm glow
    const glow = g.createRadialGradient(15, 35, 1, 15, 35, 16);
    glow.addColorStop(0, "rgba(255,205,120,0.9)");
    glow.addColorStop(1, "rgba(255,205,120,0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(15, 35, 16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffd166";
    g.beginPath();
    g.arc(15, 35, 4, 0, Math.PI * 2);
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

/* ------------------------------ pickups ------------------------------ */

export function coinSprite(): Sprite {
  const key = "coin";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(30, 30, (g) => {
    const grad = g.createRadialGradient(12, 12, 2, 15, 15, 13);
    grad.addColorStop(0, "#f8e28a");
    grad.addColorStop(0.7, "#e8b93c");
    grad.addColorStop(1, "#b8891f");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(15, 15, 12, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#8a6516";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#c98f1f";
    star(g, 15, 15, 6.5);
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

export function samovarSprite(): Sprite {
  const key = "samovar";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(40, 44, (g) => {
    g.translate(20, 24);
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, 17);
    glow.addColorStop(0, "#ffe9a8");
    glow.addColorStop(0.65, "#d9a441");
    glow.addColorStop(1, "#9c7220");
    // body
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 2, 13, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#7a5a16";
    g.lineWidth = 2;
    g.stroke();
    // lid + handle + spout
    g.fillStyle = "#f2d27a";
    rr(g, -5, -14, 10, 6, 3);
    g.fill();
    g.strokeStyle = "#7a5a16";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(-13, 0);
    g.lineTo(-18, -6);
    g.stroke();
    g.beginPath();
    g.arc(14, -2, 5, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    // shine
    g.fillStyle = "rgba(255,255,255,0.55)";
    g.beginPath();
    g.arc(-4, -2, 3, 0, Math.PI * 2);
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

export function medkitSprite(): Sprite {
  const key = "medkit";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(36, 36, (g) => {
    g.translate(18, 18);
    rr(g, -13, -10, 26, 21, 5);
    g.fillStyle = "#f2f5fa";
    g.fill();
    g.strokeStyle = "#9aa7ba";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#e0483e";
    g.fillRect(-2.5, -7, 5, 14);
    g.fillRect(-7, -2.5, 14, 5);
  });
  cache.set(key, spr);
  return spr;
}

/* ------------------------------ fx ------------------------------ */

export function glowSprite(rgb: string, size = 64): Sprite {
  const key = `glow:${rgb}:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(size, size, (g) => {
    const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${rgb},0.85)`);
    grad.addColorStop(0.4, `rgba(${rgb},0.35)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
  cache.set(key, spr);
  return spr;
}

export function coneSprite(): Sprite {
  const key = "cone";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(90, 210, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 210);
    grad.addColorStop(0, "rgba(255,236,190,0)");
    grad.addColorStop(1, "rgba(255,236,190,0.5)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(45, 6);
    g.lineTo(10, 206);
    g.lineTo(80, 206);
    g.closePath();
    g.fill();
  });
  cache.set(key, spr);
  return spr;
}

export function vignetteSprite(w: number, h: number): Sprite {
  const key = `vig:${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(w, h, (g) => {
    const grad = g.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.78);
    grad.addColorStop(0, "rgba(4,8,15,0)");
    grad.addColorStop(1, "rgba(4,8,15,0.55)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  cache.set(key, spr);
  return spr;
}

export function bgGradientSprite(w: number, h: number): Sprite {
  const key = `bg:${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(w, h, (g) => {
    const lin = g.createLinearGradient(0, 0, 0, h);
    lin.addColorStop(0, "#222f4c");
    lin.addColorStop(0.5, "#283757");
    lin.addColorStop(1, "#2e3f63");
    g.fillStyle = lin;
    g.fillRect(0, 0, w, h);
    const rad = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, Math.max(w, h) * 0.7);
    rad.addColorStop(0, "rgba(120,145,195,0.16)");
    rad.addColorStop(1, "rgba(120,145,195,0)");
    g.fillStyle = rad;
    g.fillRect(0, 0, w, h);
  });
  cache.set(key, spr);
  return spr;
}

export function noiseTile(): Sprite {
  const key = "noise";
  const hit = cache.get(key);
  if (hit) return hit;
  const spr = make(256, 256, (g) => {
    const rnd = mulberry(42);
    for (let i = 0; i < 150; i++) {
      g.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.06})`;
      const r = 0.6 + rnd() * 1.8;
      g.beginPath();
      g.arc(rnd() * 256, rnd() * 256, r, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(5,10,20,${0.04 + rnd() * 0.05})`;
      const r = 0.6 + rnd() * 2.2;
      g.beginPath();
      g.arc(rnd() * 256, rnd() * 256, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  cache.set(key, spr);
  return spr;
}
