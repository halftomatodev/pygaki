// [이미지 편집] ⑥ 영상 자르기 (데스크톱 앱만). 영상 하나 → 구간 자르기(Trim), 크롭(Crop), 크기 조절 → webm.
// 아래 시간 막대에서 시작점·끝점을 끌거나 I/O 키로 정하고, 크롭을 켜면 영상 위 네모를 끌어 고친다(비율 칩).
// 내보내기는 mediabunny(MPL-2.0, 이 컴퓨터 안에서만 돎)의 Conversion: '빠르게'는 되는 구간을 원본 그대로 복사하고,
// 크롭·크기 조절·'정확하게'는 VP9(안 되면 VP8·AV1)로 다시 굽는다. 소리는 켜고 끌 수 있다.
// [저장…]은 저장 창: 처음 자리는 game/movies, 다른 폴더를 고르면 밖으로 내보내기
import { useEffect, useRef, useState } from 'react';
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Output,
  QUALITY_HIGH,
  QUALITY_LOW,
  QUALITY_MEDIUM,
  QUALITY_VERY_HIGH,
  WebMOutputFormat,
  getFirstEncodableVideoCodec,
} from 'mediabunny';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';

interface Info {
  file: File;
  url: string;
  dur: number;
  vw: number;
  vh: number;
  fps: number;
  hasAudio: boolean;
  label: string;
}
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
type Rs = { mode: 'pct'; pct: number } | { mode: 'height'; h: number } | { mode: 'custom'; w: number; h: number };

const MIN = 16;
const MINLEN = 0.05;
const MAXDIM = 8192;
const QUALITY = { VERY_HIGH: QUALITY_VERY_HIGH, HIGH: QUALITY_HIGH, MEDIUM: QUALITY_MEDIUM, LOW: QUALITY_LOW };
const RATIOS: [string, string][] = [
  ['free', '자유'],
  ['orig', '원본'],
  ['16:9', '16:9'],
  ['9:16', '9:16'],
  ['1:1', '1:1'],
  ['4:3', '4:3'],
  ['4:5', '4:5'],
];
const SIZES: [string, string][] = [
  ['100', '원본'],
  ['50', '50%'],
  ['75', '75%'],
  ['150', '150%'],
  ['200', '200%'],
  ['h1080', '1080p'],
  ['h720', '720p'],
  ['h480', '480p'],
];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const even = (v: number) => Math.round(v / 2) * 2;
function fmt(t: number) {
  if (!isFinite(t)) t = 0;
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}
function parseT(str: string) {
  str = String(str).trim().replace(',', '.');
  if (!str) return NaN;
  const parts = str.split(':').map(Number);
  if (parts.some(isNaN)) return NaN;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}
function fmtBytes(n: number) {
  if (n < 1024) return n + ' B';
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1048576).toFixed(2) + ' MB';
}

export function TrimPane() {
  const [info, setInfo] = useState<Info | null>(null);
  const [inT, setInT] = useState(0);
  const [outT, setOutT] = useState(0);
  const [paused, setPaused] = useState(true);
  const [loop, setLoop] = useState(true);
  const [cropOn, setCropOn] = useState(false);
  const [ratioKey, setRatioKey] = useState('free');
  const [crop, setCrop] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
  const [scale, setScale] = useState(1);
  const [rs, setRs] = useState<Rs>({ mode: 'pct', pct: 100 });
  const [sizeKey, setSizeKey] = useState<string | null>('100');
  const [lock, setLock] = useState(true);
  const [mode, setMode] = useState<'precise' | 'fast'>('precise');
  const [quality, setQuality] = useState<keyof typeof QUALITY>('HIGH');
  const [keepAudio, setKeepAudio] = useState(true);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(0);
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; url: string; name: string } | null>(null);
  const [saved, setSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const timeline = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const ph = useRef<HTMLDivElement>(null);
  const tCur = useRef<HTMLElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const conv = useRef<Conversion | null>(null);
  const playSel = useRef(false);
  // 이벤트 처리기에서 늘 새 값을 보도록
  const st = useRef({ info, inT, outT, loop, busy });
  st.current = { info, inT, outT, loop, busy };

  const ratio = !info || ratioKey === 'free' ? null : ratioKey === 'orig' ? info.vw / info.vh : ratioKey.split(':').map(Number).reduce((a, b) => a / b);

  useEffect(() => () => void (st.current.info && URL.revokeObjectURL(st.current.info.url)), []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  // ── 파일 ──
  const loadFile = async (file: File) => {
    if (st.current.busy) return;
    setMsg('파일을 읽는 중…');
    let got: Omit<Info, 'file' | 'url' | 'label'> & { vcodec: string | null; acodec: string | null };
    try {
      const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
      const vt = await input.getPrimaryVideoTrack();
      if (!vt) throw new Error('영상이 없는 파일이에요.');
      const at = await input.getPrimaryAudioTrack();
      const dur = await input.computeDuration();
      let fps = 30;
      try {
        const s = await vt.computePacketStats(120);
        if (s.averagePacketRate > 1) fps = s.averagePacketRate;
      } catch {
        // 못 재면 30
      }
      got = { vw: vt.displayWidth, vh: vt.displayHeight, dur, hasAudio: !!at, fps, vcodec: vt.codec, acodec: at ? at.codec : null };
      input.dispose?.();
    } catch (e: any) {
      return setMsg('파일을 읽지 못했어요: ' + (e?.message ?? e));
    }
    if (st.current.info) URL.revokeObjectURL(st.current.info.url);
    const label = `${file.name} · ${got.vw}×${got.vh} · ${fmt(got.dur)} · ${got.vcodec || '?'}${got.acodec ? ' + ' + got.acodec : ''} · ${fmtBytes(file.size)}`;
    setInfo({ file, url: URL.createObjectURL(file), dur: got.dur, vw: got.vw, vh: got.vh, fps: got.fps, hasAudio: got.hasAudio, label });
    setInT(0);
    setOutT(got.dur);
    setCrop({ x: 0, y: 0, w: got.vw, h: got.vh });
    setRatioKey('free');
    setRs({ mode: 'pct', pct: 100 });
    setSizeKey('100');
    setLock(true);
    setKeepAudio(got.hasAudio);
    setResult(null);
    setSaved(null);
    setProg(0);
    setMsg(/^mask_/i.test(file.name) ? 'sidemask 영상(이름이 mask_로 시작)이에요. 구간 자르기만 쓰고 크롭·크기 조절은 하지 마세요 (왼쪽 색과 오른쪽 투명도가 어긋나요).' : '');
  };

  // ── 화면 크기 맞추기 ──
  useEffect(() => {
    const el = wrap.current;
    if (!el || !info) return;
    const fit = () => {
      const W = el.clientWidth - 24,
        H = Math.max(200, window.innerHeight * 0.5);
      setScale(Math.min(W / info.vw, H / info.vh));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [info]);

  // ── 재생 ──
  const pct = (t: number) => (info?.dur ? (t / info.dur) * 100 : 0) + '%';
  const showPh = (t: number) => {
    if (ph.current) ph.current.style.left = pct(t);
    if (tCur.current) tCur.current.textContent = fmt(t);
  };
  const seek = (t: number) => {
    const v = video.current,
      i = st.current.info;
    if (!v || !i) return;
    t = clamp(t, 0, i.dur);
    try {
      v.currentTime = t;
    } catch {
      // 아직 못 옮기면 그대로
    }
    showPh(t);
  };
  useEffect(() => {
    if (!info) return;
    let raf = 0;
    const tick = () => {
      const v = video.current;
      if (v) {
        const { inT: a, outT: b, loop: lp } = st.current;
        const t = v.currentTime;
        if (!v.paused && t >= b && t >= a) {
          if (lp || playSel.current) seek(a);
          else v.pause(), seek(b);
        }
        showPh(v.currentTime);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [info]);
  const togglePlay = () => {
    const v = video.current,
      { info: i, inT: a, outT: b } = st.current;
    if (!v || !i) return;
    if (v.paused) {
      if (v.currentTime >= b - 0.01 || v.currentTime < a - 0.01) seek(a);
      void v.play();
    } else v.pause();
  };
  const playRange = () => {
    if (!video.current || !st.current.info) return;
    seek(st.current.inT);
    playSel.current = true;
    void video.current.play();
  };
  const step = (d: number) => {
    const v = video.current;
    if (!v) return;
    v.pause();
    seek(v.currentTime + d);
  };
  const setIn = (t: number) => setInT(clamp(t, 0, st.current.outT - MINLEN));
  const setOut = (t: number) => setOutT(clamp(t, st.current.inT + MINLEN, st.current.info?.dur ?? 0));

  // 키: Space 재생, ←→ 프레임(Shift면 1초), I/O 시작·끝점, P 구간 재생 (이 탭이 열려 있을 때만)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const i = st.current.info;
      const el = e.target as HTMLElement;
      if (!i || el.closest?.('input,select,textarea,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const fr = 1 / i.fps;
      if (k === ' ') e.preventDefault(), togglePlay();
      else if (k === 'arrowleft') e.preventDefault(), step(e.shiftKey ? -1 : -fr);
      else if (k === 'arrowright') e.preventDefault(), step(e.shiftKey ? 1 : fr);
      else if (k === 'i') setIn(video.current?.currentTime ?? 0);
      else if (k === 'o') setOut(video.current?.currentTime ?? 0);
      else if (k === 'p') playRange();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // 시간 막대: 손잡이는 시작·끝점, 나머지는 재생 위치
  const timeAt = (x: number) => {
    const r = timeline.current!.getBoundingClientRect();
    return clamp((x - r.left) / r.width, 0, 1) * (st.current.info?.dur ?? 0);
  };
  const onTimeline = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = video.current;
    if (!st.current.info || !v) return;
    e.preventDefault();
    const el = e.currentTarget;
    const tgt = (e.target as HTMLElement).dataset.h ?? 'ph';
    el.setPointerCapture(e.pointerId);
    const was = !v.paused;
    v.pause();
    const move = (ev: PointerEvent | React.PointerEvent) => {
      const t = timeAt(ev.clientX);
      if (tgt === 'in') {
        const n = clamp(t, 0, st.current.outT - MINLEN);
        setInT(n);
        seek(n);
      } else if (tgt === 'out') {
        const n = clamp(t, st.current.inT + MINLEN, st.current.info!.dur);
        setOutT(n);
        seek(n);
      } else seek(t);
    };
    move(e);
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (was && tgt === 'ph') void v.play();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  // 시간 막대 작은 그림
  useEffect(() => {
    const box = thumbs.current,
      tl = timeline.current;
    if (!info || !box || !tl) return;
    let dead = false;
    let timer = 0;
    const make = async () => {
      box.innerHTML = '';
      const H = tl.clientHeight,
        W = tl.clientWidth;
      if (!W || !H) return;
      const tw = Math.max(20, (H * info.vw) / info.vh),
        n = Math.max(1, Math.ceil(W / tw));
      const v = document.createElement('video');
      v.muted = true;
      v.preload = 'auto';
      v.src = info.url;
      try {
        await new Promise((res, rej) => ((v.onloadeddata = res), (v.onerror = rej), setTimeout(rej, 8000)));
      } catch {
        return;
      }
      for (let i = 0; i < n && !dead; i++) {
        const c = document.createElement('canvas');
        c.width = Math.round((tw * devicePixelRatio) / 2);
        c.height = Math.round((H * devicePixelRatio) / 2);
        c.style.width = tw + 'px';
        box.appendChild(c);
        const t = Math.min(info.dur - 0.05, ((i + 0.5) / n) * info.dur);
        await new Promise((res) => ((v.onseeked = res), setTimeout(res, 1500), (v.currentTime = Math.max(0, t))));
        if (!dead) c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
      }
      v.removeAttribute('src');
      v.load();
    };
    void make();
    let lastW = tl.clientWidth;
    const ro = new ResizeObserver(() => {
      if (tl.clientWidth === lastW) return;
      lastW = tl.clientWidth;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        dead = true;
        setTimeout(() => ((dead = false), void make()), 50);
      }, 300);
    });
    ro.observe(tl);
    return () => {
      dead = true;
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [info]);

  // ── 크롭 ──
  const vw = info?.vw ?? 0,
    vh = info?.vh ?? 0;
  const finalCrop = () => {
    // yuv420 인코더라 짝수로
    let w = Math.max(MIN, even(crop.w)),
      h = Math.max(MIN, even(crop.h));
    w = Math.min(w, vw - (vw % 2));
    h = Math.min(h, vh - (vh % 2));
    let left = clamp(even(crop.x), 0, vw - w),
      top = clamp(even(crop.y), 0, vh - h);
    if (left % 2) left--;
    if (top % 2) top--;
    return { left: Math.max(0, left), top: Math.max(0, top), width: w, height: h };
  };
  const maxRectForRatio = (r: number, cx = vw / 2, cy = vh / 2): Rect => {
    let w = vw,
      h = w / r;
    if (h > vh) (h = vh), (w = h * r);
    return { x: clamp(cx - w / 2, 0, vw - w), y: clamp(cy - h / 2, 0, vh - h), w, h };
  };
  // 기준점(ax, ay)을 두고 화면 안에 들어올 때까지 줄임
  const fitInside = (rect: Rect, ax: number, ay: number): Rect => {
    let L = rect.x,
      T = rect.y,
      R = rect.x + rect.w,
      B = rect.y + rect.h,
      k = 1;
    if (L < 0 && ax > L) k = Math.min(k, ax / (ax - L));
    if (R > vw && R > ax) k = Math.min(k, (vw - ax) / (R - ax));
    if (T < 0 && ay > T) k = Math.min(k, ay / (ay - T));
    if (B > vh && B > ay) k = Math.min(k, (vh - ay) / (B - ay));
    L = ax + (L - ax) * k;
    R = ax + (R - ax) * k;
    T = ay + (T - ay) * k;
    B = ay + (B - ay) * k;
    return { x: L, y: T, w: R - L, h: B - T };
  };
  const resizeRect = (d: string, s: Rect, dx: number, dy: number, r: number | null): Rect => {
    let L = s.x,
      T = s.y,
      R = s.x + s.w,
      B = s.y + s.h;
    if (d.includes('w')) L = clamp(L + dx, 0, R - MIN);
    if (d.includes('e')) R = clamp(R + dx, L + MIN, vw);
    if (d.includes('n')) T = clamp(T + dy, 0, B - MIN);
    if (d.includes('s')) B = clamp(B + dy, T + MIN, vh);
    if (!r) return { x: L, y: T, w: R - L, h: B - T };
    let w = R - L,
      h = B - T,
      ax: number,
      ay: number;
    const cx = s.x + s.w / 2,
      cy = s.y + s.h / 2;
    if (d === 'n' || d === 's') (w = h * r), (L = cx - w / 2), (R = cx + w / 2), (ax = cx), (ay = d === 'n' ? B : T);
    else if (d === 'e' || d === 'w') (h = w / r), (T = cy - h / 2), (B = cy + h / 2), (ay = cy), (ax = d === 'w' ? R : L);
    else {
      if (w / h > r) h = w / r;
      else w = h * r;
      if (d.includes('w')) L = R - w;
      else R = L + w;
      if (d.includes('n')) T = B - h;
      else B = T + h;
      ax = d.includes('w') ? R : L;
      ay = d.includes('n') ? B : T;
    }
    const out = fitInside({ x: L, y: T, w: R - L, h: B - T }, ax, ay);
    return out.w < MIN || out.h < MIN ? s : out;
  };
  const chooseRatio = (key: string) => {
    if (!info) return;
    setRatioKey(key);
    if (key === 'free') return;
    const r = key === 'orig' ? vw / vh : key.split(':').map(Number).reduce((a, b) => a / b);
    setCrop((c) => maxRectForRatio(r, c.x + c.w / 2, c.y + c.h / 2));
  };
  const onCropDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cropOn) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    const d = (e.target as HTMLElement).dataset.d || 'move';
    const start = { ...crop },
      sx = e.clientX,
      sy = e.clientY;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / scale,
        dy = (ev.clientY - sy) / scale;
      if (d === 'move') setCrop({ ...start, x: clamp(start.x + dx, 0, vw - start.w), y: clamp(start.y + dy, 0, vh - start.h) });
      else setCrop(resizeRect(d, start, dx, dy, ratio));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  // 크롭 네모 밖 영상 위를 끌면 새 네모, 그냥 누르면 재생·멈춤
  const onStageDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== video.current) return;
    if (!cropOn) return togglePlay();
    e.preventDefault();
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const ox = clamp((e.clientX - r.left) / scale, 0, vw),
      oy = clamp((e.clientY - r.top) / scale, 0, vh);
    el.setPointerCapture(e.pointerId);
    let moved = false;
    const move = (ev: PointerEvent) => {
      const px = clamp((ev.clientX - r.left) / scale, 0, vw),
        py = clamp((ev.clientY - r.top) / scale, 0, vh);
      let w = Math.abs(px - ox),
        h = Math.abs(py - oy);
      if (w < 4 && h < 4 && !moved) return;
      moved = true;
      if (ratio) {
        if (w / h > ratio) h = w / ratio;
        else w = h * ratio;
      }
      w = Math.max(MIN, w);
      h = Math.max(MIN, h);
      setCrop(fitInside({ x: px < ox ? ox - w : ox, y: py < oy ? oy - h : oy, w, h }, ox, oy));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      if (!moved) togglePlay();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  };
  const cropField = (key: 'x' | 'y' | 'w' | 'h', v: number) => {
    if (!isFinite(v)) return;
    const c = { ...crop };
    if (key === 'x') c.x = clamp(v, 0, vw - c.w);
    if (key === 'y') c.y = clamp(v, 0, vh - c.h);
    if (key === 'w') (c.w = clamp(v, MIN, vw - c.x)), ratio && (c.h = c.w / ratio);
    if (key === 'h') (c.h = clamp(v, MIN, vh - c.y)), ratio && (c.w = c.h * ratio);
    setCrop(fitInside(c, c.x, c.y));
  };

  // ── 크기 조절 ──
  const fc = finalCrop();
  const base = cropOn ? { w: fc.width, h: fc.height } : { w: vw, h: vh };
  const outSize = () => {
    let w: number, h: number;
    if (rs.mode === 'pct') (w = (base.w * rs.pct) / 100), (h = (base.h * rs.pct) / 100);
    else if (rs.mode === 'height') (h = rs.h), (w = (h * base.w) / base.h);
    else (w = rs.w), (h = rs.h);
    const k = Math.min(1, MAXDIM / w, MAXDIM / h);
    return { w: clamp(even(w * k), MIN, MAXDIM), h: clamp(even(h * k), MIN, MAXDIM) };
  };
  const os = info ? outSize() : { w: 0, h: 0 };
  const resized = !!info && (os.w !== base.w || os.h !== base.h);
  const chooseSize = (k: string) => {
    setRs(k[0] === 'h' ? { mode: 'height', h: +k.slice(1) } : { mode: 'pct', pct: +k });
    setLock(true);
    setSizeKey(k);
  };
  const sizeField = (id: 'w' | 'h' | 'p', v: number) => {
    if (!(v > 0)) return;
    if (id === 'p') {
      setRs({ mode: 'pct', pct: clamp(v, 1, 800) });
      setLock(true);
      setSizeKey(SIZES.some(([k]) => k === String(v)) ? String(v) : null);
      return;
    }
    if (lock) setRs({ mode: 'pct', pct: id === 'w' ? (v / base.w) * 100 : (v / base.h) * 100 });
    else setRs({ mode: 'custom', w: id === 'w' ? v : os.w, h: id === 'h' ? v : os.h });
    setSizeKey(null);
  };
  const toggleLock = (on: boolean) => {
    setLock(on);
    setRs(on ? { mode: 'pct', pct: (os.w / base.w) * 100 } : { mode: 'custom', w: os.w, h: os.h });
    setSizeKey(null);
  };

  // ── 내보내기 ──
  const needEnc = cropOn || resized;
  const modeHint =
    mode === 'fast' && needEnc
      ? '크롭이나 크기 조절은 다시 구워야 해서 ‘정확하게’로 처리돼요.'
      : mode === 'fast'
        ? '되는 구간은 원본 데이터를 그대로 복사해요. 화질이 거의 그대로고 빠르지만, 원본과 같은 코덱으로만 저장돼요 (자르는 자리가 키 프레임에 맞춰질 수 있어요).'
        : '정한 프레임에서 정확히 자르고 새로 구워요. 영상 길이에 따라 시간이 걸려요.';

  const doExport = async () => {
    if (!info || busy) return;
    video.current?.pause();
    setBusy(true);
    setResult(null);
    setSaved(null);
    setProg(0);
    const t0 = performance.now();
    try {
      const precise = mode === 'precise' || needEnc;
      const q = QUALITY[quality];
      const videoOpts: Record<string, unknown> = {};
      if (cropOn) videoOpts.crop = fc;
      if (resized) Object.assign(videoOpts, { width: os.w, height: os.h, fit: 'fill' });
      if (precise) {
        setMsg('인코더를 확인하는 중…');
        const codec = await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width: os.w, height: os.h, bitrate: q });
        if (!codec) throw new Error('이 앱에서는 WebM 영상(VP9/VP8/AV1)을 구울 수 없어요.');
        Object.assign(videoOpts, { codec, quality: q, forceTranscode: true });
      }
      const withAudio = info.hasAudio && keepAudio;
      const input = new Input({ source: new BlobSource(info.file), formats: ALL_FORMATS });
      const target = new BufferTarget();
      const output = new Output({ format: new WebMOutputFormat(), target });
      const c = await Conversion.init({
        input,
        output,
        trim: { start: inT <= 0.001 ? undefined : inT, end: outT >= info.dur - 0.001 ? undefined : outT },
        video: videoOpts as any,
        audio: withAudio ? {} : { discard: true },
        showWarnings: false,
      });
      if (!c.isValid) throw new Error('변환을 시작할 수 없어요 (' + c.discardedTracks.map((d) => `${d.track.type}: ${d.reason}`).join(', ') + ')');
      const lostAudio = withAudio && c.discardedTracks.some((d) => d.track.type === 'audio');
      conv.current = c;
      c.onProgress = (p) => {
        setProg(p);
        const el = (performance.now() - t0) / 1000;
        const eta = p > 0.02 ? el / p - el : NaN;
        setMsg(`내보내는 중… ${(p * 100).toFixed(0)}%` + (isFinite(eta) ? ` · 남은 시간 약 ${Math.ceil(eta)}초` : ''));
      };
      setMsg(precise ? `굽는 중… (${String(videoOpts.codec).toUpperCase()})` : '복사하는 중…');
      await c.execute();
      const bytes = new Uint8Array(target.buffer!);
      const blob = new Blob([bytes as BlobPart], { type: 'video/webm' });
      let summary = '';
      try {
        const chk = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
        const vt = await chk.getPrimaryVideoTrack();
        const d = await chk.computeDuration();
        if (vt) summary = `${vt.displayWidth}×${vt.displayHeight} · ${fmt(d)} · `;
      } catch {
        // 요약만 빠짐
      }
      setProg(1);
      const name = info.file.name.replace(/\.[^.]+$/, '').replace(/^mask_/i, (m) => (needEnc ? '' : m)) + '_edit.webm';
      setResult({ bytes, url: URL.createObjectURL(blob), name });
      setMsg(`완료: ${summary}${fmtBytes(bytes.length)} · ${((performance.now() - t0) / 1000).toFixed(1)}초 걸림` + (lostAudio ? ' · 소리는 이 앱에서 다룰 수 없어 빠졌어요' : '') + '. [저장…]으로 저장해요.');
    } catch (e: any) {
      setProg(0);
      if (e?.name === 'ConversionCanceledError' || /cancel/i.test(e?.message ?? '')) setMsg('내보내기를 멈췄어요.');
      else setMsg('내보내지 못했어요: ' + (e?.message ?? e));
    } finally {
      conv.current = null;
      setBusy(false);
    }
  };
  const stop = async () => {
    setMsg('멈추는 중…');
    try {
      await conv.current?.cancel();
    } catch {
      // 이미 끝남
    }
  };
  const save = async () => {
    if (!result) return;
    try {
      if (!desktop?.saveFile) {
        const a = document.createElement('a');
        a.href = result.url;
        a.download = result.name;
        a.click();
        return;
      }
      const r = await desktop.saveFile('movies', result.name, 'webm', result.bytes);
      if (!r) return;
      setSaved(r);
      if (r.rel) await scanFolder().catch(() => {});
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const tag = (saved?.rel ?? '').replace(/^.*\//, '').replace(/\.webm$/i, '').replace(/^mask_/i, '').replace(/[^A-Za-z0-9_]+/g, '_').toLowerCase() || 'clip';
  const isMask = /^mask_/i.test(saved?.rel?.replace(/^.*\//, '') ?? '');
  const rpy = saved?.rel ? `image ${tag} = Movie(play="${saved.rel}"${isMask ? ', side_mask=True' : ''})` : '';
  const k = scale;
  const dropProps = {
    onDragOver: (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true)),
    onDragLeave: (e: React.DragEvent) => e.currentTarget === e.target && setDrop(false),
    onDrop: (e: React.DragEvent) => {
      const f = e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault();
      setDrop(false);
      void loadFile(f);
    },
  };

  return (
    <div className="itl-pane wtc" {...dropProps}>
      <div className="mask-head">
        <h3>영상 자르기</h3>
        <span className="sp" />
        {info && <button onClick={() => fileIn.current?.click()} disabled={busy}>다른 영상 열기</button>}
      </div>
      <p className="mask-lead">영상의 앞뒤를 잘라 내고(구간), 화면 일부만 남기거나(크롭) 크기를 바꿔 webm으로 저장해요. 영상은 이 컴퓨터 밖으로 나가지 않아요.</p>
      <input ref={fileIn} type="file" accept="video/webm,video/*" hidden onChange={(e) => (e.target.files?.[0] && void loadFile(e.target.files[0]), (e.target.value = ''))} />

      {!info ? (
        <button className={'mask-empty' + (drop ? ' drag' : '')} onClick={() => fileIn.current?.click()}>
          <span className="mask-empty-icon">✂</span>
          <b>영상 파일을 끌어 놓거나 눌러서 고르기</b>
          <small>WebM이 가장 잘 돼요 (MP4·MOV도 열리면 webm으로 저장해요). {msg}</small>
        </button>
      ) : (
        <>
          <div className="mask-dim wtc-file" title={info.label}>{info.label}</div>
          <div className="wm-body">
            <div className="wm-main">
              <div ref={wrap} className={'wtc-wrap' + (drop ? ' drag' : '')}>
                <div className="wtc-stage checker" style={{ width: Math.floor(vw * k), height: Math.floor(vh * k) }} onPointerDown={onStageDown}>
                  <video ref={video} src={info.url} playsInline preload="auto" onPlay={() => setPaused(false)} onPause={(e) => {
                      // 영상 끝까지 가서 멈춘 것이면 구간 재생은 그대로 두고 onEnded에서 처음으로
                      if (!e.currentTarget.ended) playSel.current = false;
                      setPaused(true);
                    }}
                    onEnded={() => {
                      const { loop: lp, inT: a } = st.current;
                      if (lp || playSel.current) {
                        seek(a);
                        void video.current?.play();
                      } else playSel.current = false;
                    }}
                  />
                  {cropOn && (
                    <div className="wtc-crop" style={{ left: crop.x * k, top: crop.y * k, width: crop.w * k, height: crop.h * k }} onPointerDown={onCropDown}>
                      <div className="wtc-grid" />
                      <div className="wtc-size">{`${fc.width}×${fc.height}`}</div>
                      {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => <div key={d} className={'wtc-h ' + d} data-d={d} />)}
                    </div>
                  )}
                </div>
              </div>
              <div className="wm-bar">
                <button className="primary solid" onClick={togglePlay} title="재생/멈춤 (Space)">{paused ? '▶' : '❚❚'}</button>
                <button onClick={() => step(-1 / info.fps)} title="한 프레임 뒤로 (←, Shift면 1초)">⟨</button>
                <button onClick={() => step(1 / info.fps)} title="한 프레임 앞으로 (→, Shift면 1초)">⟩</button>
                <button onClick={() => setIn(video.current?.currentTime ?? 0)} title="지금 자리를 시작점으로 (I)">시작점 [I]</button>
                <button onClick={() => setOut(video.current?.currentTime ?? 0)} title="지금 자리를 끝점으로 (O)">끝점 [O]</button>
                <button onClick={playRange} title="고른 구간만 재생 (P)">구간 재생 [P]</button>
                <label className="mask-check" title="구간 끝에서 처음으로 돌아가기"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />반복</label>
                <span className="sp" />
                <span className="mask-num"><b ref={tCur}>0:00.00</b> / {fmt(info.dur)}</span>
              </div>
              <div ref={timeline} className="wtc-tl" onPointerDown={onTimeline}>
                <div ref={thumbs} className="wtc-thumbs" />
                <div className="wtc-shade" style={{ left: 0, width: pct(inT) }} />
                <div className="wtc-shade" style={{ left: pct(outT), right: 0 }} />
                <div className="wtc-sel" style={{ left: pct(inT), width: (info.dur ? ((outT - inT) / info.dur) * 100 : 0) + '%' }} />
                <div className="wtc-th in" data-h="in" style={{ left: pct(inT) }} title="시작점" />
                <div className="wtc-th out" data-h="out" style={{ left: pct(outT) }} title="끝점" />
                <div ref={ph} className="wtc-ph" />
              </div>
              <span className="mask-dim">Space 재생 · ←→ 프레임 이동 (Shift면 1초) · I/O 시작·끝점 · P 구간 재생 · 막대의 손잡이를 끌어도 돼요</span>
            </div>

            <div className="mask-side">
              <div className="mask-field">
                <label>구간 자르기</label>
                <div className="mask-row">
                  시작 <TimeBox value={inT} onCommit={(v) => (setIn(v), seek(clamp(v, 0, outT - MINLEN)))} />
                  끝 <TimeBox value={outT} onCommit={(v) => (setOut(v), seek(clamp(v, inT + MINLEN, info.dur)))} />
                </div>
                <span className="mask-dim">길이 <b>{fmt(outT - inT)}</b> · 예: 12.5, 1:02.3</span>
              </div>

              <div className="mask-field">
                <label className="mask-check wtc-head"><input type="checkbox" checked={cropOn} onChange={(e) => setCropOn(e.target.checked)} />크롭 (화면 일부만)</label>
                <div className={'wtc-sub' + (cropOn ? '' : ' dim')}>
                  <div className="ptm-chips">
                    {RATIOS.map(([key, l]) => (
                      <button key={key} className={ratioKey === key ? 'on' : ''} disabled={!cropOn} onClick={() => chooseRatio(key)}>{l}</button>
                    ))}
                  </div>
                  <div className="wtc-nums">
                    {(['x', 'y', 'w', 'h'] as const).map((key) => (
                      <label key={key}>
                        {{ x: 'X', y: 'Y', w: '너비', h: '높이' }[key]}
                        <NumBox disabled={!cropOn} value={{ x: fc.left, y: fc.top, w: fc.width, h: fc.height }[key]} onCommit={(v) => cropField(key, v)} />
                      </label>
                    ))}
                  </div>
                  <div className="mask-row">
                    <button disabled={!cropOn} onClick={() => setCrop((c) => ({ ...c, x: (vw - c.w) / 2, y: (vh - c.h) / 2 }))}>가운데로</button>
                    <button disabled={!cropOn} onClick={() => setCrop(ratio ? maxRectForRatio(ratio) : { x: 0, y: 0, w: vw, h: vh })}>전체로</button>
                  </div>
                  <span className="mask-dim">원본 {vw}×{vh} · 영상 위에서 네모를 끌어요</span>
                </div>
              </div>

              <div className="mask-field">
                <label>크기 조절</label>
                <div className="ptm-chips">
                  {SIZES.map(([key, l]) => (
                    <button key={key} className={sizeKey === key ? 'on' : ''} onClick={() => chooseSize(key)}>{l}</button>
                  ))}
                </div>
                <div className="wtc-nums">
                  <label>너비<NumBox value={os.w} onCommit={(v) => sizeField('w', v)} /></label>
                  <label>높이<NumBox value={os.h} onCommit={(v) => sizeField('h', v)} /></label>
                  <label>배율 %<NumBox value={base.w ? Math.round((os.w / base.w) * 100) : 100} onCommit={(v) => sizeField('p', v)} /></label>
                  <label className="mask-check"><input type="checkbox" checked={lock} onChange={(e) => toggleLock(e.target.checked)} />비율 고정</label>
                </div>
                <span className="mask-dim">출력 <b>{os.w}×{os.h}</b> {!resized ? '(원본 크기)' : os.w > base.w || os.h > base.h ? '· 키우면 픽셀 수만 늘고 자세함이 생기지는 않아요' : ''}</span>
              </div>

              <div className="mask-field">
                <label>내보내기</label>
                <div className="seg" role="radiogroup">
                  <button role="radio" aria-checked={mode === 'precise'} className={mode === 'precise' ? 'on' : ''} onClick={() => setMode('precise')}>정확하게</button>
                  <button role="radio" aria-checked={mode === 'fast'} className={mode === 'fast' ? 'on' : ''} onClick={() => setMode('fast')}>빠르게</button>
                </div>
                <span className="mask-dim">{modeHint}</span>
                <div className="mask-row">
                  화질
                  <select value={quality} disabled={mode === 'fast' && !needEnc} onChange={(e) => setQuality(e.target.value as keyof typeof QUALITY)}>
                    <option value="VERY_HIGH">아주 높음</option>
                    <option value="HIGH">높음</option>
                    <option value="MEDIUM">보통</option>
                    <option value="LOW">낮음</option>
                  </select>
                </div>
                <label className="mask-check"><input type="checkbox" checked={info.hasAudio && keepAudio} disabled={!info.hasAudio} onChange={(e) => setKeepAudio(e.target.checked)} />{info.hasAudio ? '소리 넣기' : '소리 없음'}</label>
              </div>
            </div>
          </div>
        </>
      )}

      {msg && info && <div className={'mask-alert' + (/못|없|sidemask/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      {result && (
        <div className="mask-done">
          <div className="mask-done-view checker">
            <video key={result.url} src={result.url} loop muted autoPlay playsInline style={{ maxWidth: 240, display: 'block' }} />
          </div>
          <div>
            <b>{saved ? (saved.rel ? '저장했어요' : '내보냈어요') : '만들었어요 (아직 저장 안 함)'}</b>
            {saved && <code>{saved.rel ? `game/${saved.rel}` : saved.path}</code>}
            {rpy && <pre className="wm-rpy">{rpy}</pre>}
            {saved && !saved.rel && <small>game 폴더 밖이라 원고 줄은 없어요. 게임에 쓰려면 game/movies에 저장해요.</small>}
          </div>
        </div>
      )}

      {info && (
        <div className="mask-foot">
          {busy ? (
            <>
              <div className="mask-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(prog * 100)}>
                <div style={{ width: `${prog * 100}%` }} />
              </div>
              <span className="mask-num">{`${Math.round(prog * 100)}%`}</span>
              <button onClick={() => void stop()}>멈추기</button>
            </>
          ) : (
            <>
              {saved && desktop && <button onClick={() => void (saved.rel ? desktop?.showFile?.('game/' + saved.rel) : desktop?.showSaved?.(saved.path))}>탐색기에서 보기</button>}
              <span className="sp" />
              <button className="primary solid" onClick={() => void doExport()}>{result ? '다시 내보내기' : 'WebM으로 내보내기'}</button>
              <button className="primary solid" disabled={!result} onClick={() => void save()} title="저장 창이 game/movies에서 열려요. 다른 폴더를 고르면 밖으로 내보내요">저장…</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// 시간 칸: 고치는 동안은 쓴 글 그대로, Enter·칸 떠나기로 반영, Esc는 되돌림
function TimeBox({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const skip = useRef(false);
  const done = (e: React.FocusEvent<HTMLInputElement>) => {
    const raw = e.currentTarget.value,
      sk = skip.current;
    skip.current = false;
    setText(null);
    if (sk || raw === fmt(value)) return;
    const v = parseT(raw);
    if (!isNaN(v)) onCommit(v);
  };
  return (
    <input
      className="sf-num wtc-time"
      inputMode="decimal"
      value={text ?? fmt(value)}
      onFocus={(e) => (setText(fmt(value)), e.currentTarget.select())}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => (e.key === 'Enter' ? e.currentTarget.blur() : e.key === 'Escape' && ((skip.current = true), e.currentTarget.blur()))}
    />
  );
}
// 숫자 칸: 같은 방식 (값이 다른 칸 때문에 바뀌어도 고치는 중엔 그대로)
function NumBox({ value, onCommit, disabled }: { value: number; onCommit: (v: number) => void; disabled?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const skip = useRef(false);
  const done = (e: React.FocusEvent<HTMLInputElement>) => {
    const raw = e.currentTarget.value,
      sk = skip.current;
    skip.current = false;
    setText(null);
    if (sk || raw === String(Math.round(value))) return;
    const v = Number(raw);
    if (raw.trim() && isFinite(v)) onCommit(v);
  };
  return (
    <input
      type="number"
      className="sf-num"
      disabled={disabled}
      value={text ?? String(Math.round(value))}
      onFocus={() => setText(String(Math.round(value)))}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => (e.key === 'Enter' ? e.currentTarget.blur() : e.key === 'Escape' && ((skip.current = true), e.currentTarget.blur()))}
    />
  );
}
