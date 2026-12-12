// [이미지 편집] ⑤ 패턴 메이커의 계산 (화면은 PatternMaker.tsx).
// 그림 1~4장으로 이어지는 반복 단위(타일)를 만들고, 0~1 루프 위치 t마다 움직임(회전·흔들기·부유)을 넣어 그린다.
// 반복 단위 가장자리를 넘는 그림은 반대편에도 그려서 타일을 이어 붙여도 끊김이 없다.

export type Src = HTMLImageElement | HTMLCanvasElement;
export type Layout = 'grid' | 'brick' | 'halfdrop' | 'checker' | 'mirror' | 'pinwheel' | 'scatter';
export type Order = 'row' | 'col' | 'diag' | 'random';
export type SpinDir = 'cw' | 'ccw' | 'alt' | 'random';

export interface Opt {
  layout: Layout;
  order: Order;
  size: number;
  gap: number;
  density: number;
  rot: number;
  rotJ: number;
  scaleJ: number; // 0~0.8
  seed: number;
  bg: string;
  transparent: boolean;
  trim: boolean;
  outW: number;
  outH: number;
  spin: number; // 루프 한 번에 몇 바퀴 (정수)
  spinDir: SpinDir;
  wobble: number;
  float: number;
  cycles: number; // 루프 한 번에 흔들기·부유 몇 번 (정수)
  loop: number; // 초
  desync: boolean;
}

export const DEFAULT_OPT: Opt = {
  layout: 'grid',
  order: 'diag',
  size: 160,
  gap: 40,
  density: 1,
  rot: 0,
  rotJ: 0,
  scaleJ: 0,
  seed: 1234,
  bg: '#f7f1e6',
  transparent: false,
  trim: true,
  outW: 2048,
  outH: 2048,
  spin: 1,
  spinDir: 'alt',
  wobble: 0,
  float: 10,
  cycles: 1,
  loop: 6,
  desync: true,
};

interface Item {
  img: Src;
  x: number;
  y: number;
  rot: number;
  fx: boolean;
  fy: boolean;
  parity: number;
  scale: number;
  ph1: number;
  ph2: number;
  ph3: number;
  coin: boolean;
}
export interface Unit {
  W: number;
  H: number;
  size: number;
  items: Item[];
}

const TAU = Math.PI * 2;
const mulberry32 = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
export const dimsOf = (img: Src): [number, number] => (img instanceof HTMLImageElement ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height]);

export const isMoving = (o: Opt) => o.spin > 0 || o.wobble > 0 || o.float > 0;

/** 움직임이 처음으로 돌아오는 가장 짧은 주기 = 루프 길이 / 이 값 */
export function loopDivisor(o: Opt) {
  const parts: number[] = [];
  if (o.spin > 0) parts.push(o.spin);
  if (o.wobble > 0 || o.float > 0) parts.push(o.cycles);
  if (!parts.length) return 1;
  return parts.reduce((a, b) => gcd(a, b));
}

/** 투명한 가장자리를 잘라 낸 그림 (잘라 낼 게 없으면 그대로) */
export function trimImage(img: Src): Src {
  const [w, h] = dimsOf(img);
  if (!w || !h) return img;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  let d: Uint8ClampedArray;
  try {
    d = x.getImageData(0, 0, w, h).data;
  } catch {
    return img;
  }
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let i = 0; i < w; i++) {
      if (d[row + i * 4 + 3] > 8) {
        if (i < minX) minX = i;
        if (i > maxX) maxX = i;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return img;
  const tw = maxX - minX + 1,
    th = maxY - minY + 1;
  if (tw === w && th === h) return img;
  const o = document.createElement('canvas');
  o.width = tw;
  o.height = th;
  o.getContext('2d')!.drawImage(c, minX, minY, tw, th, 0, 0, tw, th);
  return o;
}

/** 견본 도형 (세모·네모·가위표·동그라미) */
export function makeSample(kind: 'triangle' | 'square' | 'cross' | 'circle', color: string): HTMLCanvasElement {
  const S = 256,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  x.fillStyle = color;
  x.strokeStyle = color;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.beginPath();
  if (kind === 'triangle') {
    x.moveTo(S / 2, 22);
    x.lineTo(S - 18, S - 34);
    x.lineTo(18, S - 34);
    x.closePath();
    x.fill();
  } else if (kind === 'square') {
    if (x.roundRect) x.roundRect(34, 34, S - 68, S - 68, 18);
    else x.rect(34, 34, S - 68, S - 68);
    x.fill();
  } else if (kind === 'cross') {
    x.lineWidth = 46;
    x.moveTo(50, 50);
    x.lineTo(S - 50, S - 50);
    x.moveTo(S - 50, 50);
    x.lineTo(50, S - 50);
    x.stroke();
  } else {
    x.lineWidth = 40;
    x.arc(S / 2, S / 2, S / 2 - 40, 0, TAU);
    x.stroke();
  }
  return c;
}

/** 반복 단위의 배치 계산. 그림이 없으면 null */
export function buildUnit(imgs: Src[], o: Opt): Unit | null {
  const n = imgs.length;
  if (!n) return null;
  const rng = mulberry32(o.seed);
  const cell = o.size + o.gap;
  let k = lcm(n, 2);
  if (o.order === 'random' || o.layout === 'scatter') k = Math.max(k, 4);
  const W = k * cell,
    H = k * cell;
  const items: Item[] = [];
  const pick = (i: number, j: number, c: number) => {
    if (o.order === 'random') return Math.floor(rng() * n);
    if (o.layout === 'scatter') return c % n;
    if (o.order === 'row') return i % n;
    if (o.order === 'col') return j % n;
    return (i + j) % n;
  };
  const add = (img: Src, x: number, y: number, rot: number, fx: boolean, fy: boolean, parity: number) => {
    // 뽑는 순서를 늘 같게 해서 움직임 설정이 배치를 흔들지 않게
    const r = rot + o.rot + (rng() * 2 - 1) * o.rotJ;
    const scale = Math.max(0.05, 1 + (rng() * 2 - 1) * o.scaleJ);
    items.push({ img, x, y, rot: r, fx, fy, parity, scale, ph1: rng(), ph2: rng(), ph3: rng(), coin: rng() < 0.5 });
  };

  if (o.layout === 'scatter') {
    const count = Math.max(1, Math.round(k * k * o.density));
    const pts: { x: number; y: number }[] = [];
    const tdist = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      let dx = Math.abs(a.x - b.x),
        dy = Math.abs(a.y - b.y);
      dx = Math.min(dx, W - dx);
      dy = Math.min(dy, H - dy);
      return dx * dx + dy * dy;
    };
    for (let c = 0; c < count; c++) {
      let best = { x: 0, y: 0 },
        bestD = -1;
      for (let t = 0; t < 12; t++) {
        const p = { x: rng() * W, y: rng() * H };
        let d = pts.length ? Infinity : 0;
        for (const q of pts) d = Math.min(d, tdist(p, q));
        if (d > bestD) (bestD = d), (best = p);
      }
      pts.push(best);
      add(imgs[pick(0, 0, c)], best.x, best.y, 0, false, false, c % 2);
    }
  } else {
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        if (o.layout === 'checker' && (i + j) % 2) continue;
        let x = i * cell + cell / 2,
          y = j * cell + cell / 2;
        let rot = 0,
          fx = false,
          fy = false;
        if (o.layout === 'brick') x += ((j % 2) * cell) / 2;
        if (o.layout === 'halfdrop') y += ((i % 2) * cell) / 2;
        if (o.layout === 'mirror') (fx = i % 2 === 1), (fy = j % 2 === 1);
        if (o.layout === 'pinwheel') rot = [[0, 90], [270, 180]][j % 2][i % 2];
        const parity = o.layout === 'checker' ? j % 2 : (i + j) % 2;
        add(imgs[pick(i, j, items.length)], x, y, rot, fx, fy, parity);
      }
    }
  }
  return { W, H, size: o.size, items };
}

/** 반복 단위 한 장을 tile 캔버스에 그림 (t: 0~1 루프 위치) */
export function drawUnit(tile: HTMLCanvasElement, u: Unit, o: Opt, t: number) {
  if (tile.width !== u.W || tile.height !== u.H) (tile.width = u.W), (tile.height = u.H);
  const x = tile.getContext('2d')!;
  x.clearRect(0, 0, u.W, u.H);
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  for (const it of u.items) {
    const [iw, ih] = dimsOf(it.img);
    if (!iw || !ih) continue;
    const fit = (u.size / Math.max(iw, ih)) * it.scale;
    const w = iw * fit,
      h = ih * fit;
    const ph1 = o.desync ? it.ph1 : 0,
      ph2 = o.desync ? it.ph2 : 0.25,
      ph3 = o.desync ? it.ph3 : 0;
    let dir = 1;
    if (o.spinDir === 'ccw') dir = -1;
    else if (o.spinDir === 'alt') dir = it.parity ? -1 : 1;
    else if (o.spinDir === 'random') dir = it.coin ? -1 : 1;
    const ang = it.rot + dir * o.spin * 360 * t + o.wobble * Math.sin(TAU * (o.cycles * t + ph3));
    const dx = o.float * 0.6 * Math.sin(TAU * (o.cycles * t + ph1));
    const dy = o.float * Math.sin(TAU * (o.cycles * t + ph2));
    const r = Math.hypot(w, h) / 2;
    for (const ox of [-u.W, 0, u.W])
      for (const oy of [-u.H, 0, u.H]) {
        const cx = it.x + dx + ox,
          cy = it.y + dy + oy;
        if (cx + r < 0 || cx - r > u.W || cy + r < 0 || cy - r > u.H) continue;
        x.save();
        x.translate(cx, cy);
        x.rotate((ang * Math.PI) / 180);
        x.scale(it.fx ? -1 : 1, it.fy ? -1 : 1);
        x.drawImage(it.img, -w / 2, -h / 2, w, h);
        x.restore();
      }
  }
}

/** 타일을 이어 붙여 W×H 무늬를 cw×ch 캔버스에 (줄여서) 채움 */
export function paint(canvas: HTMLCanvasElement, tile: HTMLCanvasElement, W: number, H: number, o: Opt, cw: number, ch: number) {
  cw = Math.max(1, Math.round(cw));
  ch = Math.max(1, Math.round(ch));
  if (canvas.width !== cw || canvas.height !== ch) (canvas.width = cw), (canvas.height = ch);
  const x = canvas.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, cw, ch);
  if (!o.transparent) (x.fillStyle = o.bg), x.fillRect(0, 0, cw, ch);
  x.setTransform(cw / W, 0, 0, ch / H, 0, 0);
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  const pat = x.createPattern(tile, 'repeat');
  if (pat) (x.fillStyle = pat), x.fillRect(0, 0, W, H);
  x.setTransform(1, 0, 0, 1, 0, 0);
}

/** 색 + 투명도를 렌파이 sidemask 꼴(왼쪽 색, 오른쪽 투명도 흑백)로 out에 옮김. out은 src의 가로 두 배 */
export function toSidemask(src: HTMLCanvasElement, out: HTMLCanvasElement) {
  const W = src.width,
    H = src.height,
    OW = W * 2;
  if (out.width !== OW || out.height !== H) (out.width = OW), (out.height = H);
  const d = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const ox = out.getContext('2d')!;
  const img = ox.createImageData(OW, H);
  const od = img.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4,
        q = (y * OW + x) * 4,
        r = q + W * 4;
      od[q] = d[p];
      od[q + 1] = d[p + 1];
      od[q + 2] = d[p + 2];
      od[q + 3] = 255;
      od[r] = od[r + 1] = od[r + 2] = d[p + 3];
      od[r + 3] = 255;
    }
  ox.putImageData(img, 0, 0);
}
