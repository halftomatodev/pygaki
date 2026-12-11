// [이미지 편집] ③ pixel 제작기 (데스크톱 앱만). 사진을 160×144(80×72, 40×36) 픽셀로 줄이고
// 휴대용 게임기 카메라처럼 4색(게임보이) 또는 15비트 색(게임보이 컬러)으로 디더링한다.
// 팔레트(정해진 것 + 직접 입력 + 내 팔레트 저장·지우기 + 무작위 색), 디더링 3가지, 맞춤 3가지, 밝기·대비·윤곽 강조, 격자선.
// [저장…]은 저장 창: 처음 자리는 game/images, 다른 폴더를 고르면 밖으로 내보내기. 원본 크기와 확대(가로 800) 둘
// 여러 장을 넣으면 장면 줄(이름 차례, 끌기·◀▶로 순서)이 생기고 같은 설정으로 바꿔 webm으로 굽는다(encodeWebm.ts, 확대는 각지게)
// [투명 바탕]을 켜면 그림의 투명한 곳과 맞춤 여백을 투명하게 둔다(픽셀답게 보임/안 보임 둘로만). PNG는 그대로 투명,
// webm은 영상 압축이 투명도를 못 담아서 렌파이 투명 영상 꼴(왼쪽 색 + 오른쪽 투명도, mask_ 이름, side_mask)로 굽는다
import { useEffect, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { encodeWebm } from './encodeWebm';
import { MaskMovie } from '../maskVideo/MaskMovie';

type Pal = [string, string, string, string];
const DMG: Record<string, Pal> = {
  '클래식 그린': ['#9bbc0f', '#8bac0f', '#306230', '#0f380f'],
  '밝은 그린': ['#e0f8d0', '#88c070', '#346856', '#081820'],
  '포켓 그레이': ['#c4cfa1', '#8b956d', '#4d533c', '#1f1f1f'],
  흑백: ['#ffffff', '#aaaaaa', '#555555', '#000000'],
};
const GBC: Record<string, Pal | null> = {
  '주황·갈색': ['#ffffff', '#ffad63', '#843100', '#000000'],
  '분홍·적갈색': ['#ffffff', '#ff8484', '#943a3a', '#000000'],
  '베이지·황토': ['#ffe6c5', '#ce9c84', '#846b29', '#5a3108'],
  '청록·파랑': ['#ffffff', '#65a49b', '#0000ff', '#000000'],
  '연보라·남보라': ['#ffffff', '#8b8cde', '#52528c', '#000000'],
  회색: ['#ffffff', '#a5a5a5', '#525252', '#000000'],
  '연노랑·분홍·연보라': ['#ffffa5', '#ff9494', '#9494ff', '#000000'],
  '노랑·빨강': ['#ffffff', '#ffff00', '#ff0000', '#000000'],
  '노랑·갈색': ['#ffffff', '#ffff00', '#7b4a00', '#000000'],
  '연두·주황': ['#ffffff', '#52ff00', '#ff4200', '#000000'],
  '연두·파랑': ['#ffffff', '#7bff31', '#0063c5', '#000000'],
  '검정·청록·노랑·흰색': ['#000000', '#008484', '#ffde00', '#ffffff'],
  '풀컬러 (15비트)': null,
};
const CUSTOM = '사용자 지정';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const PAL_KEY = 'pygaki-pixel-palettes';
const SLOT_LABEL = ['가장 밝은 색', '밝은 중간색', '어두운 중간색', '가장 어두운 색'];

interface Saved {
  name: string;
  cols: Pal;
}
function loadSaved(): Saved[] {
  try {
    const v = JSON.parse(localStorage.getItem(PAL_KEY) || '[]');
    return Array.isArray(v) ? v.filter((p) => p && typeof p.name === 'string' && Array.isArray(p.cols) && p.cols.length === 4 && p.cols.every((c: any) => /^#[0-9a-f]{6}$/i.test(c))) : [];
  } catch {
    return [];
  }
}
function storeSaved(v: Saved[]) {
  try {
    localStorage.setItem(PAL_KEY, JSON.stringify(v));
  } catch {
    // 기억 못 해도 이번에는 씀
  }
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hsl(h: number, s: number, l: number) {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const normHex = (t: string) => {
  t = t.trim().toLowerCase();
  if (t[0] !== '#') t = '#' + t;
  if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [1, 2, 3].map((i) => t[i] + t[i]).join('');
  return /^#[0-9a-f]{6}$/.test(t) ? t : null;
};

// 처음에 보이는 견본 그림
function demo() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 288;
  const x = c.getContext('2d')!;
  let g = x.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#fdf0c0');
  g.addColorStop(0.6, '#7aa7d6');
  g.addColorStop(1, '#2a4a3a');
  x.fillStyle = g;
  x.fillRect(0, 0, 320, 288);
  const r = x.createRadialGradient(220, 90, 5, 220, 90, 70);
  r.addColorStop(0, '#fff');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 320, 288);
  x.fillStyle = '#c0392b';
  x.beginPath();
  x.arc(110, 180, 60, 0, 7);
  x.fill();
  x.fillStyle = '#1d2b24';
  x.fillRect(0, 230, 320, 58);
  x.fillStyle = '#f4d03f';
  x.fillRect(190, 150, 70, 80);
  return c;
}

function sharpen(a: Float32Array, amt: number, W: number, H: number) {
  if (!amt) return a;
  const o = new Float32Array(a.length);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        c = a[i];
      const n = (a[y > 0 ? i - W : i] + a[y < H - 1 ? i + W : i] + a[x > 0 ? i - 1 : i] + a[x < W - 1 ? i + 1 : i]) / 4;
      o[i] = c + amt * (c - n);
    }
  return o;
}
// v: 0..levels 범위의 실수 → 정수 단계
function quant(v: Float32Array, levels: number, algo: string, W: number, H: number) {
  const out = new Uint8Array(v.length);
  if (algo === 'fs') {
    const e = Float32Array.from(v);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x,
          old = e[i],
          nw = clamp(Math.round(old), 0, levels),
          er = old - nw;
        out[i] = nw;
        if (x < W - 1) e[i + 1] += (er * 7) / 16;
        if (y < H - 1) {
          if (x > 0) e[i + W - 1] += (er * 3) / 16;
          e[i + W] += (er * 5) / 16;
          if (x < W - 1) e[i + W + 1] += er / 16;
        }
      }
  } else
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        out[i] = algo === 'bayer' ? clamp(Math.floor(v[i] + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16), 0, levels) : clamp(Math.round(v[i]), 0, levels);
      }
  return out;
}

type Src = CanvasImageSource & { width: number; height: number };
interface Look {
  W: number;
  H: number;
  fit: string;
  bri: number;
  con: number;
  shp: number;
  dith: string;
  cols: Pal | null;
  alpha: boolean; // 투명 바탕: 그림의 투명도를 살림 (반을 넘으면 보임, 아니면 투명)
}
// 그림 하나를 W×H 픽셀 그림으로 바꿔 캔버스 o에 그린다 (미리보기와 webm 굽기가 같이 씀)
function convert(o: HTMLCanvasElement, source: Src, p: Look) {
  const { W, H, fit, bri, con, shp, dith, cols, alpha } = p;
  if (o.width !== W || o.height !== H) (o.width = W), (o.height = H);
  const octx = o.getContext('2d', { willReadFrequently: true })!;
  const sw = source.width,
    sh = source.height;
  const sc = (fit === 'cover' ? Math.max : Math.min)(W / sw, H / sh),
    dw = sw * sc,
    dh = sh * sc;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  if (alpha) octx.clearRect(0, 0, W, H);
  else {
    octx.fillStyle = fit === 'white' ? '#fff' : '#000';
    octx.fillRect(0, 0, W, H);
  }
  octx.drawImage(source, (W - dw) / 2, (H - dh) / 2, dw, dh);
  const img = octx.getImageData(0, 0, W, H),
    d = img.data,
    N = W * H;
  // 투명 바탕: 투명도는 보임(255)/안 보임(0) 둘로. 색은 아래에서 그대로 줄임
  const A = new Uint8Array(N).fill(255);
  if (alpha) for (let i = 0; i < N; i++) A[i] = d[i * 4 + 3] >= 128 ? 255 : 0;
  const b = bri * 2.55,
    f = (259 * (con + 255)) / (255 * (259 - con)),
    amt = shp / 10;
  const adj = (a: Float32Array) => {
    const r = new Float32Array(N);
    for (let i = 0; i < N; i++) r[i] = clamp(f * (a[i] + b - 128) + 128, 0, 255);
    return sharpen(r, amt, W, H);
  };
  if (cols) {
    const g = new Float32Array(N);
    for (let i = 0; i < N; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    const a = adj(g),
      v = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = (clamp(a[i], 0, 255) / 255) * 3;
    const q = quant(v, 3, dith, W, H),
      rgb = cols.map(hexRgb);
    for (let i = 0; i < N; i++) {
      const c = rgb[3 - q[i]];
      d[i * 4] = c[0];
      d[i * 4 + 1] = c[1];
      d[i * 4 + 2] = c[2];
      d[i * 4 + 3] = A[i];
    }
  } else {
    const ch = [0, 1, 2].map((kk) => {
      const a = new Float32Array(N);
      for (let i = 0; i < N; i++) a[i] = d[i * 4 + kk];
      const bb = adj(a),
        v = new Float32Array(N);
      for (let i = 0; i < N; i++) v[i] = (clamp(bb[i], 0, 255) / 255) * 31;
      return quant(v, 31, dith, W, H);
    });
    for (let i = 0; i < N; i++) {
      for (let kk = 0; kk < 3; kk++) {
        const l = ch[kk][i];
        d[i * 4 + kk] = (l << 3) | (l >> 2);
      }
      d[i * 4 + 3] = A[i];
    }
  }
  octx.putImageData(img, 0, 0);
}

// 여러 장일 때: 한 장 = 한 장면
interface Frame {
  id: number;
  img: HTMLImageElement;
  url: string;
  name: string;
}
let seq = 0;
const MAX_FRAMES = 20000;
const byName = (a: File, b: File) => a.name.localeCompare(b.name, undefined, { numeric: true });
async function decodeAll(files: File[]): Promise<Frame[]> {
  const got: Frame[] = [];
  for (const f of [...files].filter((x) => x.type.startsWith('image/')).sort(byName)) {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      continue;
    }
    got.push({ id: seq++, img, url, name: f.name });
  }
  return got;
}
const safeName = (n: string) => n.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_');

export function PixelMaker() {
  const [mode, setMode] = useState<'dmg' | 'gbc'>('dmg');
  const [pal, setPal] = useState('클래식 그린');
  const [custom, setCustom] = useState<Pal>(['#e0f8d0', '#88c070', '#346856', '#081820']);
  const [saved, setSaved] = useState<Saved[]>(loadSaved);
  const [hexText, setHexText] = useState<string[] | null>(null); // 고치는 중인 헥스 칸 글 (틀린 값도 남김)
  const [pname, setPname] = useState('');
  const [dith, setDith] = useState('bayer');
  const [fit, setFit] = useState('cover');
  const [res, setRes] = useState(160);
  const [bri, setBri] = useState(0);
  const [con, setCon] = useState(20);
  const [shp, setShp] = useState(10);
  const [grid, setGrid] = useState(false);
  const [alpha, setAlpha] = useState(false);
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [demoSrc] = useState<Src>(demo);
  const [frames, setFrames] = useState<Frame[]>([]);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState(8);
  const [hold, setHold] = useState(1);
  const [rep, setRep] = useState<'inf' | 'once'>('inf');
  const [times, setTimes] = useState(1);
  const [scale, setScale] = useState(0); // 0이면 가로 800
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState({ done: 0, count: 1 });
  const [movie, setMovie] = useState<{ bytes: Uint8Array; url: string; loop: boolean; w: number; h: number; mask: boolean } | null>(null);
  const [movieSaved, setMovieSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const [srcName, setSrcName] = useState('pixel');
  const [over, setOver] = useState(-1);
  const dragI = useRef(-1);
  const addIn = useRef<HTMLInputElement>(null);
  const framesRef = useRef(frames);
  framesRef.current = frames;
  useEffect(() => () => framesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);
  useEffect(() => () => void (movie && URL.revokeObjectURL(movie.url)), [movie]);
  const multi = frames.length >= 2;
  const source: Src = frames.length ? frames[Math.min(cur, frames.length - 1)].img : demoSrc;
  const [boxW, setBoxW] = useState(600);
  const view = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const off = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const fileIn = useRef<HTMLInputElement>(null);

  const W = res,
    H = (res * 9) / 10;
  const set = mode === 'dmg' ? DMG : GBC;
  const savedIdx = pal.startsWith('u:') ? Number(pal.slice(2)) : -1;
  const cols: Pal | null = pal === CUSTOM ? custom : savedIdx >= 0 ? saved[savedIdx]?.cols ?? custom : (set as Record<string, Pal | null>)[pal] ?? null;
  const k = 800 / W;

  useEffect(() => storeSaved(saved), [saved]);
  // 모드를 바꾸면 그 모드의 첫 팔레트로
  const changeMode = (m: 'dmg' | 'gbc') => {
    setMode(m);
    setPal(Object.keys(m === 'dmg' ? DMG : GBC)[0]);
    setHexText(null);
  };

  // 화면 너비를 따라 확대 배율
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const look: Look = { W, H, fit, bri, con, shp, dith, cols, alpha };
  // 변환
  useEffect(() => {
    const o = off.current;
    convert(o, source, look);
    // 화면에 크게
    const cv = view.current;
    if (!cv) return;
    const s = clamp(Math.floor((boxW - 20) / W), 1, 24);
    cv.width = W * s;
    cv.height = H * s;
    const vctx = cv.getContext('2d')!;
    vctx.imageSmoothingEnabled = false;
    vctx.drawImage(o, 0, 0, W * s, H * s);
    if (grid && s >= 3) {
      vctx.fillStyle = 'rgba(0,0,0,.28)';
      for (let x = 1; x < W; x++) vctx.fillRect(x * s, 0, 1, H * s);
      for (let y = 1; y < H; y++) vctx.fillRect(0, y * s, W * s, 1);
    }
  }, [source, W, H, fit, bri, con, shp, dith, cols?.join(','), grid, boxW, alpha]);

  // 색을 바꾸면: 내 팔레트를 고른 중이면 그것을 고치고, 아니면 "직접 입력"으로
  const useCustom = (c: Pal, tmp = false) => {
    if (!tmp && savedIdx >= 0 && saved[savedIdx]) setSaved((o) => o.map((p, i) => (i === savedIdx ? { ...p, cols: c } : p)));
    else {
      setCustom(c);
      setPal(CUSTOM);
    }
  };
  const shown = cols ?? custom;
  const setColor = (i: number, v: string) => {
    const c = [...shown] as Pal;
    c[i] = v;
    useCustom(c);
  };
  const typeHex = (i: number, t: string) => {
    const txt = hexText ?? [...shown];
    const n = [...txt];
    n[i] = t;
    setHexText(n);
    const h = normHex(t);
    if (h) setColor(i, h);
  };
  const savePal = () => {
    const nm = (pname.trim() || '내 팔레트 ' + (saved.length + 1)).slice(0, 20);
    setSaved((o) => [...o, { name: nm, cols: [...shown] as Pal }]);
    setPal('u:' + saved.length);
    setPname('');
    setHexText(null);
  };
  const delPal = () => {
    if (savedIdx < 0) return;
    setSaved((o) => o.filter((_, i) => i !== savedIdx));
    setPal(Object.keys(set)[0]);
    setHexText(null);
  };
  const random = () => {
    const h = Math.random() * 360,
      s = 40 + Math.random() * 50,
      d = (Math.random() < 0.5 ? 1 : -1) * (20 + Math.random() * 60);
    const c = [
      [h, s * 0.6, 92],
      [h + d * 0.4, s, 66],
      [h + d, s, 36],
      [h + d * 1.2, s * 0.9, 10],
    ].map((a) => hsl(((a[0] % 360) + 360) % 360, a[1], a[2])) as Pal;
    setHexText(null);
    useCustom(c, true);
  };

  // 고른 그림으로 바꿈 (여러 장이면 이름 차례로 장면이 됨)
  const load = async (files: File[]) => {
    const got = await decodeAll(files);
    if (!got.length) return setMsg(files.length > 1 ? '그림으로 열 수 있는 파일이 없어요.' : '이 파일은 그림으로 열 수 없어요.');
    setPlaying(false);
    framesRef.current.forEach((f) => URL.revokeObjectURL(f.url));
    setFrames(got);
    setCur(0);
    setMovie(null);
    setMovieSaved(null);
    const nm = safeName(got[0].name);
    setSrcName((got.length > 1 ? nm.replace(/[-_ ]?\d+$/, '') : nm) || 'pixel');
    setMsg(got.length > 1 ? `${got.length}장을 이름 차례로 넣었어요. 아래에서 webm으로 만들 수 있어요.` : '');
  };
  // 장면 줄 끝에 더함
  const addMore = async (files: File[]) => {
    const got = await decodeAll(files);
    if (!got.length) return setMsg('그림으로 열 수 있는 파일이 없어요.');
    setMsg('');
    setFrames((o) => [...o, ...got]);
  };
  const mv = (a: number, b: number) => {
    if (a < 0 || b < 0 || a >= frames.length || b >= frames.length || a === b) return;
    const n = [...frames];
    const [x] = n.splice(a, 1);
    n.splice(b, 0, x);
    setFrames(n);
    setCur(b);
  };
  const remove = (i: number) => {
    URL.revokeObjectURL(frames[i].url);
    const n = frames.filter((_, kk) => kk !== i);
    setFrames(n);
    setCur((c) => Math.max(0, Math.min(c, n.length - 1)));
    if (n.length < 2) setPlaying(false);
  };

  // 재생: 장면마다 hold 프레임씩
  useEffect(() => {
    if (!playing || frames.length < 2) return;
    let f = 0;
    const t = setInterval(() => setCur(Math.floor(f++ / hold) % frames.length), 1000 / fps);
    return () => clearInterval(t);
  }, [playing, fps, hold, frames.length]);

  const mScale = scale || k;
  const cycleN = frames.length * hold;
  const total = rep === 'inf' ? cycleN : cycleN * Math.max(1, times);
  // 투명 바탕이면 렌파이 투명 영상 이름 (mask_로 시작하면 pygaki 플러그인·대본 편집기가 투명 영상으로 틂)
  const movieName = `${movie?.mask ? 'mask_' : ''}${srcName || 'pixel'}.webm`;

  const makeMovie = async () => {
    if (!multi) return;
    if (total > MAX_FRAMES) return setMsg(`프레임이 너무 많아요 (최대 ${MAX_FRAMES}).`);
    setPlaying(false);
    setBusy(true);
    setMovieSaved(null);
    setProg({ done: 0, count: total });
    setMsg('굽는 중…');
    const list = frames,
      p = look,
      OW = W * mScale,
      OH = H * mScale;
    try {
      const small = document.createElement('canvas');
      const mk = document.createElement('canvas');
      const out = document.createElement('canvas');
      const mask = p.alpha;
      // 투명 바탕: 왼쪽 OW는 색(투명한 곳은 검정), 오른쪽 OW는 투명도(흰색 = 보임)
      out.width = mask ? OW * 2 : OW;
      out.height = OH;
      const ox = out.getContext('2d')!;
      let last = -1;
      const frame = (f: number) => {
        const idx = Math.floor(f / hold) % list.length;
        if (idx !== last) {
          convert(small, list[idx].img, p);
          ox.imageSmoothingEnabled = false;
          if (mask) {
            ox.fillStyle = '#000';
            ox.fillRect(0, 0, OW * 2, OH);
            ox.drawImage(small, 0, 0, OW, OH);
            mk.width = W;
            mk.height = H;
            const mx = mk.getContext('2d')!;
            mx.globalCompositeOperation = 'source-over';
            mx.clearRect(0, 0, W, H);
            mx.drawImage(small, 0, 0);
            mx.globalCompositeOperation = 'source-in';
            mx.fillStyle = '#fff';
            mx.fillRect(0, 0, W, H);
            ox.drawImage(mk, OW, 0, OW, OH);
          } else ox.drawImage(small, 0, 0, OW, OH);
          last = idx;
        }
        return out;
      };
      // 디더링 점무늬가 뭉개지지 않게 비트를 넉넉히
      const { bytes, codec } = await encodeWebm({ w: out.width, h: OH, fps, total, frame, bitsPerPixel: 1, onProg: (done) => setProg({ done, count: total }) });
      setMovie({ bytes, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/webm' })), loop: rep === 'inf', w: OW, h: OH, mask });
      const maskNote = mask ? `, 투명 영상 ${OW * 2}×${OH}` : '';
      setMsg(`완료: ${total}프레임, ${(bytes.length / 1024).toFixed(0)}KB (${codec}, ${OW}×${OH}${maskNote}). [WebM 저장…]으로 저장해요.`);
    } catch (e: any) {
      setMsg('만들지 못했어요: ' + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const saveMovie = async () => {
    if (!movie || !desktop?.saveFile) return;
    try {
      const r = await desktop.saveFile('movies', movieName, 'webm', movie.bytes);
      if (!r) return setMsg('저장을 취소했어요.');
      setMovieSaved(r);
      if (r.rel) await scanFolder().catch(() => {});
      setMsg(r.rel ? `game/${r.rel}에 저장했어요.` : `${r.path}에 내보냈어요.`);
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };
  const mtag = (movieSaved?.rel ?? movieName).replace(/^.*\//, '').replace(/\.webm$/i, '').replace(/[^A-Za-z0-9_]+/g, '_').toLowerCase() || 'pixel';
  const rpy = movieSaved?.rel ? `image ${mtag.replace(/^mask_/, '') || 'pixel'} = Movie(play="${movieSaved.rel}"${movie?.mask ? ', side_mask=True' : ''}, loop=${movie?.loop ? 'True' : 'False'})` : '';

  const save = async (scale: number) => {
    if (!desktop?.saveFile) return;
    const c = document.createElement('canvas');
    c.width = W * scale;
    c.height = H * scale;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(off.current, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return setMsg('저장하지 못했어요.');
    try {
      const r = await desktop.saveFile('images', `${srcName}-${W * scale}x${H * scale}.png`, 'png', new Uint8Array(await blob.arrayBuffer()));
      if (!r) return setMsg('저장을 취소했어요.');
      if (r.rel) await scanFolder().catch(() => {});
      setMsg(r.rel ? `game/${r.rel}에 저장했어요.` : `${r.path}에 내보냈어요.`);
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const hexes = hexText ?? shown;

  return (
    <div className="itl-pane px" onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true))} onDragLeave={(e) => e.currentTarget === e.target && setDrop(false)} onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      setDrop(false);
      if (!busy) void load([...e.dataTransfer.files]);
    }}>
      <div className="mask-head">
        <h3>pixel 제작기</h3>
      </div>
      <p className="mask-lead">사진을 160×144 픽셀로 줄이고 게임보이 카메라처럼 디더링해요. 여러 장을 넣으면 같은 설정으로 바꿔 움직이는 webm으로 만들 수 있어요. 모든 처리는 이 앱 안에서만 해요.</p>

      <div className="wm-body px-body">
        <div className="wm-main">
          <div className="px-screen" ref={wrap}>
            <canvas ref={view} className={alpha ? 'checker' : undefined} width={160} height={144} aria-label="변환 결과" />
          </div>
          {multi && (
            <>
              <div className="wm-bar">
                <button disabled={busy} onClick={() => (setPlaying(false), setCur((c) => Math.max(0, c - 1)))} title="앞 장면">◀</button>
                <button className="primary solid" disabled={busy} onClick={() => setPlaying((p) => !p)}>{playing ? '■ 정지' : '▶ 재생'}</button>
                <button disabled={busy} onClick={() => (setPlaying(false), setCur((c) => Math.min(frames.length - 1, c + 1)))} title="다음 장면">▶</button>
                <span className="mask-dim">{`${Math.min(cur, frames.length - 1) + 1} / ${frames.length}장`}</span>
              </div>
              <div className="wm-strip">
                {frames.map((it, i) => (
                  <div
                    key={it.id}
                    className={'wm-th' + (i === cur ? ' sel' : '') + (over === i ? ' ov' : '')}
                    draggable
                    onClick={() => (setPlaying(false), setCur(i))}
                    onDragStart={(e) => ((dragI.current = i), e.dataTransfer.setData('text/plain', String(i)))}
                    onDragOver={(e) => (e.preventDefault(), e.stopPropagation(), setOver(i))}
                    onDragLeave={() => setOver(-1)}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setOver(-1);
                      if (busy) return;
                      if (e.dataTransfer.files.length) return void addMore([...e.dataTransfer.files]);
                      mv(dragI.current, i);
                    }}
                    title={it.name}
                  >
                    <img src={it.url} alt="" draggable={false} />
                    <div className="wm-n">{i + 1}</div>
                    <div className="wm-r">
                      <button disabled={busy} onClick={(e) => (e.stopPropagation(), mv(i, i - 1))} title="앞으로">◀</button>
                      <button disabled={busy} onClick={(e) => (e.stopPropagation(), mv(i, i + 1))} title="뒤로">▶</button>
                      <button disabled={busy} onClick={(e) => (e.stopPropagation(), remove(i))} title="빼기">✕</button>
                    </div>
                  </div>
                ))}
                <button className="wm-th px-add" disabled={busy} onClick={() => addIn.current?.click()} title="장면을 끝에 더해요">＋ 더하기</button>
              </div>
            </>
          )}
          <button className={'wm-drop' + (drop ? ' on' : '')} disabled={busy} onClick={() => fileIn.current?.click()}>사진을 여기에 놓거나 눌러서 고르기 (여러 장이면 webm으로)</button>
          <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => (void load([...(e.target.files ?? [])]), (e.target.value = ''))} />
          <input ref={addIn} type="file" accept="image/*" multiple hidden onChange={(e) => (void addMore([...(e.target.files ?? [])]), (e.target.value = ''))} />
        </div>

        <div className="mask-side">
          <div className="mask-field">
            <label>모드</label>
            <div className="seg" role="radiogroup">
              <button role="radio" aria-checked={mode === 'dmg'} className={mode === 'dmg' ? 'on' : ''} onClick={() => changeMode('dmg')}>게임보이</button>
              <button role="radio" aria-checked={mode === 'gbc'} className={mode === 'gbc' ? 'on' : ''} onClick={() => changeMode('gbc')}>게임보이 컬러</button>
            </div>
          </div>
          <div className="mask-field">
            <label>팔레트</label>
            <select value={pal} onChange={(e) => (setPal(e.target.value), setHexText(null))}>
              {Object.keys(set).map((kk) => <option key={kk} value={kk}>{kk}</option>)}
              {saved.map((p, i) => <option key={'u' + i} value={'u:' + i}>{'★ ' + p.name}</option>)}
              <option value={CUSTOM}>직접 입력 (저장 안 됨)</option>
            </select>
            {cols && (
              <div className="px-editor">
                <span className="mask-dim">헥스 코드를 넣어요. 위에서 아래로 밝은 색 → 어두운 색이에요.</span>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="px-hx">
                    <input type="color" value={shown[i]} aria-label={SLOT_LABEL[i]} onChange={(e) => (setHexText(null), setColor(i, e.target.value))} />
                    <input type="text" className={normHex(hexes[i]) ? '' : 'bad'} maxLength={7} spellCheck={false} autoComplete="off" aria-label={SLOT_LABEL[i] + ' 헥스 코드'} value={hexes[i]} onChange={(e) => typeHex(i, e.target.value)} onBlur={() => setHexText(null)} />
                  </div>
                ))}
                <input type="text" value={pname} maxLength={20} placeholder="저장할 이름 (비우면 저절로)" aria-label="팔레트 이름" onChange={(e) => setPname(e.target.value)} />
                <div className="mask-row">
                  <button className="grow" onClick={savePal}>지금 색 저장</button>
                  {savedIdx >= 0 && <button onClick={delPal}>삭제</button>}
                </div>
                <button onClick={random}>무작위 색</button>
              </div>
            )}
          </div>
          <div className="mask-field">
            <label>디더링</label>
            <select value={dith} onChange={(e) => setDith(e.target.value)}>
              <option value="bayer">베이어 4×4 (카메라 느낌)</option>
              <option value="fs">플로이드-스타인버그</option>
              <option value="none">없음 (단계만 나눔)</option>
            </select>
          </div>
          <div className="mask-field">
            <label>사진 맞춤</label>
            <select value={fit} onChange={(e) => setFit(e.target.value)}>
              <option value="cover">화면에 꽉 채우기 (가운데 자름)</option>
              <option value="black">전체 보이게 줄이기 (검은 여백)</option>
              <option value="white">전체 보이게 줄이기 (흰 여백)</option>
            </select>
          </div>
          <div className="mask-field">
            <label>해상도</label>
            <select value={res} onChange={(e) => setRes(Number(e.target.value))}>
              <option value={160}>160×144</option>
              <option value={80}>80×72</option>
              <option value={40}>40×36</option>
            </select>
          </div>
          <div className="mask-field">
            <label>밝기</label>
            <div className="mask-row"><input type="range" min={-100} max={100} value={bri} onChange={(e) => setBri(Number(e.target.value))} /><span className="mask-num">{bri}</span></div>
          </div>
          <div className="mask-field">
            <label>대비</label>
            <div className="mask-row"><input type="range" min={-100} max={100} value={con} onChange={(e) => setCon(Number(e.target.value))} /><span className="mask-num">{con}</span></div>
          </div>
          <div className="mask-field">
            <label>윤곽 강조</label>
            <div className="mask-row"><input type="range" min={0} max={30} value={shp} onChange={(e) => setShp(Number(e.target.value))} /><span className="mask-num">{(shp / 10).toFixed(1)}</span></div>
          </div>
          <label className="mask-check"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> 픽셀 격자선 보기</label>
          <label className="mask-check" title="PNG는 투명하게 저장하고, WebM은 렌파이 투명 영상(mask_ 이름)으로 구워요. 반쯤 투명한 곳은 보임/안 보임 둘로 나눠요">
            <input type="checkbox" checked={alpha} onChange={(e) => (setAlpha(e.target.checked), setMovie(null), setMovieSaved(null))} /> 투명 바탕 (그림의 투명한 곳과 여백을 투명하게)
          </label>
          {multi && (
            <div className="mask-field px-movie">
              <label>webm (여러 장)</label>
              <div className="seg" role="radiogroup" aria-label="프레임 레이트">
                {[6, 8, 12, 24].map((v) => (
                  <button key={v} role="radio" aria-checked={fps === v} className={fps === v ? 'on' : ''} disabled={busy} onClick={() => setFps(v)}>{v}fps</button>
                ))}
              </div>
              <div className="mask-row">
                <span>한 장에</span>
                <input type="number" className="sf-num" min={1} max={240} value={hold} disabled={busy} aria-label="한 장에 몇 프레임" onChange={(e) => setHold(clamp(Math.round(Number(e.target.value)) || 1, 1, 240))} />
                <span>프레임</span>
              </div>
              <div className="mask-row">
                <select value={rep} disabled={busy} aria-label="재생 방식" onChange={(e) => setRep(e.target.value as 'inf' | 'once')}>
                  <option value="inf">무한 루프</option>
                  <option value="once">n회 실행 후 종료</option>
                </select>
                {rep === 'once' && (
                  <>
                    <input type="number" className="sf-num" min={1} value={times} disabled={busy} aria-label="몇 번" onChange={(e) => setTimes(Math.max(1, Math.round(Number(e.target.value)) || 1))} />회
                  </>
                )}
              </div>
              <select value={scale} disabled={busy} aria-label="영상 크기" onChange={(e) => setScale(Number(e.target.value))}>
                <option value={0}>{`${k}배 확대 (${W * k}×${H * k})`}</option>
                {[1, 2, 4].filter((v) => v !== k).map((v) => <option key={v} value={v}>{`${v}배 (${W * v}×${H * v})`}</option>)}
              </select>
              <span className="mask-dim">{`${cycleN}프레임 · 1사이클 ${(cycleN / fps).toFixed(2)}초` + (rep === 'once' ? ` · 총 ${((cycleN * Math.max(1, times)) / fps).toFixed(2)}초` : '')}</span>
              <div className="mask-row mask-name">
                <input value={srcName} spellCheck={false} aria-label="webm 파일 이름" onChange={(e) => setSrcName(e.target.value.replace(/[\\/:*?"<>|]/g, '_'))} />
                <span>.webm</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {msg && <div className={'mask-alert' + (/못|없|너무/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      {movie && (
        <div className="mask-done">
          <div className="mask-done-view">
            {movie.mask ? (
              <MaskMovie key={movie.url} src={movie.url} className="checker" maxW={240} style={{ imageRendering: 'pixelated' }} />
            ) : (
              <video key={movie.url} src={movie.url} loop muted autoPlay playsInline style={{ maxWidth: 240, imageRendering: 'pixelated' }} />
            )}
          </div>
          <div>
            <b>{movieSaved ? (movieSaved.rel ? '저장했어요' : '내보냈어요') : 'webm을 만들었어요 (아직 저장 안 함)'}</b>
            {movieSaved && <code>{movieSaved.rel ? `game/${movieSaved.rel}` : movieSaved.path}</code>}
            {rpy && <pre className="wm-rpy">{rpy}</pre>}
            {movieSaved && !movieSaved.rel && <small>game 폴더 밖이라 원고 줄은 없어요. 게임에 쓰려면 game/movies에 저장해요.</small>}
          </div>
        </div>
      )}

      <div className="mask-foot">
        {busy ? (
          <>
            <div className="mask-prog" role="progressbar" aria-valuemin={0} aria-valuemax={prog.count} aria-valuenow={prog.done}>
              <div style={{ width: `${(prog.done / Math.max(1, prog.count)) * 100}%` }} />
            </div>
            <span className="mask-num">{`${prog.done} / ${prog.count}`}</span>
          </>
        ) : (
          <>
            <span className="mask-dim">{multi ? 'PNG는 지금 고른 장면만 저장해요. webm은 game/movies에서 저장 창이 열려요.' : '저장 창은 game/images에서 열려요. 다른 폴더를 고르면 밖으로 내보내요.'}</span>
            <span className="sp" />
            <button className={multi ? '' : 'primary solid'} onClick={() => void save(1)}>{`${W}×${H} PNG 저장…`}</button>
            <button onClick={() => void save(k)}>{`${k}배 확대 PNG 저장… (${W * k}×${H * k})`}</button>
            {multi && <button className="primary solid" onClick={() => void makeMovie()}>{movie ? 'WebM 다시 만들기' : 'WebM 만들기'}</button>}
            {multi && <button className="primary solid" disabled={!movie} onClick={() => void saveMovie()} title="저장 창이 game/movies에서 열려요. 다른 폴더를 고르면 밖으로 내보내요">WebM 저장…</button>}
          </>
        )}
      </div>
    </div>
  );
}
