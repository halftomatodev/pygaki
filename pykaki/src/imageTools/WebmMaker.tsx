// [이미지 편집] ② webm 제작기 (데스크톱 앱만). 그림 여러 장 → 움직이는 webm.
// 그림을 끌어 놓거나 골라서 더하고, 아래 줄에서 끌기·◀▶로 순서를 바꾸고, 장마다 몇 프레임 보일지 정한다.
// 8/12/24fps, 재생 방식(무한 루프 / 시간 정하기 / n번 틀고 끝), sidemask(왼쪽 색 + 오른쪽 투명도) 켜고 끄기.
// 굽기는 encodeWebm.ts (WebCodecs VideoEncoder VP9, 안 되면 VP8 + maskVideo/webm.ts, 밖의 라이브러리나 통신 없음).
// [화면 크기]: [그림에 맞춤](기본, 가장 큰 그림 크기·모두 가운데) / [크기 정하기](정한 크기 화면 안에서 장마다 위치·크기·회전,
// 미리보기 손잡이와 오른쪽 숫자 칸, 바탕색). 장마다 자리는 따로이고 장이 바뀌면 뚝 바뀜(키프레임 없음).
// [저장…]은 저장 창: 처음 자리는 game/movies, 다른 폴더를 고르면 밖으로 내보내기. game 안이면 원고 한 줄을 보여 줌
import { useEffect, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder, useGameFolder } from '../gameFolder';
import { useStore } from '../store';
import { encodeWebm } from './encodeWebm';
import { MaskMovie } from '../maskVideo/MaskMovie';

// [크기 정하기]일 때 장마다의 자리: x, y는 화면 가운데에서 그림 가운데까지(px), sx·sy 배율, a 각도(도, 시계 방향)
interface Tf {
  x: number;
  y: number;
  sx: number;
  sy: number;
  a: number;
}
const TF0: Tf = { x: 0, y: 0, sx: 1, sy: 1, a: 0 };
interface Item {
  id: number;
  img: HTMLImageElement;
  url: string;
  hold: number; // 이 그림을 몇 프레임 동안 보일지
  name: string;
  tf: Tf;
}
type Stage = 'fit' | 'set';
type Grab = { kind: 'move' | 'rot' | 'l' | 'r' | 't' | 'b'; x0: number; y0: number; t0: Tf };
type Mode = 'loop' | 'once';
type LoopKind = 'inf' | 'time';

const MAX_FRAMES = 20000;
const MAX_SIDE = 4096;
let seq = 0;

// 모든 그림이 들어가는 크기 (짝수로)
function dims(items: Item[]): [number, number] {
  let W = 0,
    H = 0;
  for (const i of items) (W = Math.max(W, i.img.naturalWidth)), (H = Math.max(H, i.img.naturalHeight));
  return [W + (W % 2), H + (H % 2)];
}
const even = (n: number) => Math.max(2, Math.round((Number(n) || 0) / 2) * 2);
const r2 = (n: number) => Math.round(n * 100) / 100;
// 한 장 그리기. 맞춤이면 가운데에 원래 크기(예전 그대로), 정하기면 바탕색 → 자리·배율·회전. m은 미리보기 둘레 여백
function put(ctx: CanvasRenderingContext2D, it: Item, W: number, H: number, set: boolean, bg: string | null, m = 0) {
  const img = it.img;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.translate(m, m);
  if (!set) ctx.drawImage(img, Math.round((W - img.naturalWidth) / 2), Math.round((H - img.naturalHeight) / 2));
  else {
    if (bg) (ctx.fillStyle = bg), ctx.fillRect(0, 0, W, H);
    const t = it.tf;
    ctx.translate(W / 2 + t.x, H / 2 + t.y);
    ctx.rotate((t.a * Math.PI) / 180);
    ctx.scale(t.sx, t.sy);
    // 정수 배율·직각이면 각진 그림이 흐려지지 않게
    ctx.imageSmoothingEnabled = !(t.a % 90 === 0 && Number.isInteger(t.sx) && Number.isInteger(t.sy));
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.imageSmoothingEnabled = true;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// 한 바퀴의 프레임 → 그림 번호
const cycle = (items: Item[]) => items.flatMap((it, i) => Array<number>(it.hold).fill(i));

export function WebmMaker() {
  const look = useGameFolder((s) => s.look);
  const gameName = useGameFolder((s) => s.name);
  const [items, setItems] = useState<Item[]>([]);
  const [stage, setStage] = useState<Stage>('fit');
  const [sw, setSw] = useState(1280);
  const [sh, setSh] = useState(720);
  const [bgOn, setBgOn] = useState(false);
  const [bgColor, setBgColor] = useState('#000000');
  const [lock, setLock] = useState(true);
  const [k, setK] = useState(1); // 미리보기 화면 px / 캔버스 px
  const sized = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const grab = useRef<Grab | null>(null);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState(12);
  const [mode, setMode] = useState<Mode>('loop');
  const [loopKind, setLoopKind] = useState<LoopKind>('inf');
  const [secs, setSecs] = useState(5);
  const [times, setTimes] = useState(1);
  const [side, setSide] = useState(true);
  const [name, setName] = useState('anim');
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState({ done: 0, count: 1 });
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [over, setOver] = useState(-1);
  const [result, setResult] = useState<{ bytes: Uint8Array; url: string; side: boolean; loop: boolean; w: number; h: number } | null>(null);
  const [saved, setSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const pv = useRef<HTMLCanvasElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const dragI = useRef(-1);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const set = stage === 'set';
  const [FW, FH] = items.length ? dims(items) : [0, 0];
  const [W, H] = set ? [even(sw), even(sh)] : [FW, FH];
  const bg = set && bgOn ? bgColor : null;
  const m = set ? Math.round(Math.max(W, H) * 0.2) : 0; // 화면 밖도 흐리게 보이는 여백

  // 미리보기 그리기
  const show = (i: number) => {
    const c = pv.current;
    if (!c) return;
    const CW = W + 2 * m,
      CH = H + 2 * m;
    if (!items.length && !set) {
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      return;
    }
    if (c.width !== CW || c.height !== CH) (c.width = CW), (c.height = CH);
    const ctx = c.getContext('2d')!;
    if (!items.length) {
      ctx.clearRect(0, 0, CW, CH);
      if (bg) (ctx.fillStyle = bg), ctx.fillRect(m, m, W, H);
    } else put(ctx, items[Math.max(0, Math.min(items.length - 1, i))], W, H, set, bg, m);
    if (m) {
      ctx.fillStyle = 'rgba(110,110,110,0.6)';
      ctx.fillRect(0, 0, CW, m);
      ctx.fillRect(0, m + H, CW, m);
      ctx.fillRect(0, m, m, H);
      ctx.fillRect(m + W, m, m, H);
    }
  };
  useEffect(() => show(cur), [items, cur, W, H, m, set, bg]);

  // 손잡이 크기를 화면 px로 맞추려고 미리보기 배율을 잼
  useEffect(() => {
    const c = pv.current;
    if (!c) return;
    const ro = new ResizeObserver(() => setK(c.clientWidth / Math.max(1, c.width)));
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const c = pv.current;
    if (c) setK(c.clientWidth / Math.max(1, c.width));
  }, [W, H, m]);

  // 재생: fps마다 한 바퀴를 돎
  useEffect(() => {
    if (!playing) return;
    const s = cycle(items);
    if (!s.length) return setPlaying(false);
    let k = 0;
    const t = setInterval(() => setCur(s[k++ % s.length]), 1000 / fps);
    return () => clearInterval(t);
  }, [playing, fps, items]);
  const stop = () => setPlaying(false);

  const add = async (files: File[]) => {
    const got: Item[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
      } catch {
        URL.revokeObjectURL(url);
        continue;
      }
      got.push({ id: seq++, img, url, hold: 1, name: f.name, tf: { ...TF0 } });
    }
    if (!got.length) return setMsg('그림 파일을 골라 주세요 (PNG, JPEG, WebP, GIF 첫 장).');
    setMsg('');
    setItems((o) => [...o, ...got]);
  };
  const mv = (a: number, b: number) => {
    if (a < 0 || b < 0 || a >= items.length || b >= items.length || a === b) return;
    const n = [...items];
    const [x] = n.splice(a, 1);
    n.splice(b, 0, x);
    setItems(n);
    setCur(b);
  };
  const remove = (i: number) => {
    URL.revokeObjectURL(items[i].url);
    const n = items.filter((_, k) => k !== i);
    setItems(n);
    setCur((c) => Math.max(0, Math.min(c, n.length - 1)));
  };
  const setHold = (i: number, v: number) => setItems((o) => o.map((it, k) => (k === i ? { ...it, hold: Math.max(1, Math.round(v) || 1) } : it)));
  const setTf = (i: number, f: (t: Tf, it: Item) => Tf) => setItems((o) => o.map((it, n) => (n === i ? { ...it, tf: f(it.tf, it) } : it)));
  const sel = items.length ? Math.max(0, Math.min(items.length - 1, cur)) : -1;
  const edit = (f: (t: Tf, it: Item) => Tf) => sel >= 0 && setTf(sel, f);

  const toStage = (v: Stage) => {
    if (v === 'set' && !sized.current) {
      sized.current = true;
      if (FW && FH) setSw(FW), setSh(FH);
    }
    stop();
    setStage(v);
  };

  // 손잡이 끌기 (캔버스 좌표로 셈)
  const pt = (e: { clientX: number; clientY: number }) => {
    const s = svg.current!;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM()!.inverse());
    return [p.x, p.y];
  };
  const down = (kind: Grab['kind']) => (e: React.PointerEvent) => {
    if (sel < 0 || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    stop();
    stageBox.current?.focus();
    svg.current!.setPointerCapture(e.pointerId);
    const [x0, y0] = pt(e);
    grab.current = { kind, x0, y0, t0: { ...items[sel].tf } };
  };
  const moveTo = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g || sel < 0) return;
    const [px, py] = pt(e);
    let dx = px - g.x0,
      dy = py - g.y0;
    const t0 = g.t0;
    const it = items[sel];
    const iw = it.img.naturalWidth,
      ih = it.img.naturalHeight;
    const rad = (t0.a * Math.PI) / 180,
      cos = Math.cos(rad),
      sin = Math.sin(rad);
    let t: Tf;
    if (g.kind === 'move') {
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      t = { ...t0, x: Math.round(t0.x + dx), y: Math.round(t0.y + dy) };
    } else if (g.kind === 'rot') {
      let a = (Math.atan2(py - (H / 2 + t0.y), px - (W / 2 + t0.x)) * 180) / Math.PI + 90;
      a = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a * 10) / 10;
      if (a > 180) a -= 360;
      t = { ...t0, a };
    } else {
      // 변 끌기: 그 방향 크기만, 반대쪽 변은 제자리. Ctrl 비율 유지, Shift 5%씩
      const hor = g.kind === 'l' || g.kind === 'r';
      const sg = g.kind === 'r' || g.kind === 'b' ? 1 : -1;
      const ax = hor ? [cos, sin] : [-sin, cos];
      const d = (dx * ax[0] + dy * ax[1]) * sg;
      const s0 = hor ? t0.sx : t0.sy;
      const len0 = (hor ? iw : ih) * s0;
      let ns = Math.max(0.01, (len0 + d) / (hor ? iw : ih));
      if (e.shiftKey) ns = Math.max(0.05, Math.round(ns / 0.05) * 0.05);
      ns = Math.round(ns * 1000) / 1000;
      const f = ns / s0;
      const grow = (len0 * f - len0) / 2;
      t = { ...t0, x: Math.round(t0.x + ax[0] * grow * sg), y: Math.round(t0.y + ax[1] * grow * sg) };
      if (hor) (t.sx = ns), e.ctrlKey && (t.sy = Math.round(t0.sy * f * 1000) / 1000);
      else (t.sy = ns), e.ctrlKey && (t.sx = Math.round(t0.sx * f * 1000) / 1000);
    }
    setTf(sel, () => t);
  };
  const up = () => (grab.current = null);

  // 키: 방향키 1px(Shift 10px), Q/E 회전(Shift 15도), 휠 크기(비율 유지)
  const onKey = (e: React.KeyboardEvent) => {
    if (!set || sel < 0) return;
    const n = e.shiftKey ? 10 : 1;
    const mv: Record<string, [number, number]> = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] };
    const key = e.key.toLowerCase();
    if (mv[e.key]) edit((t) => ({ ...t, x: t.x + mv[e.key][0], y: t.y + mv[e.key][1] }));
    else if (key === 'q' || key === 'e') {
      const d = (key === 'q' ? -1 : 1) * (e.shiftKey ? 15 : 1);
      edit((t) => {
        let a = Math.round((t.a + d) * 10) / 10;
        if (a > 180) a -= 360;
        if (a <= -180) a += 360;
        return { ...t, a };
      });
    } else return;
    e.preventDefault();
    stop();
  };
  useEffect(() => {
    const el = stageBox.current;
    if (!el || !set) return;
    const wheel = (e: WheelEvent) => {
      if (sel < 0) return;
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.05 : 1 / 1.05;
      setTf(sel, (t) => ({ ...t, sx: Math.round(t.sx * f * 1000) / 1000, sy: Math.round(t.sy * f * 1000) / 1000 }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [set, sel]);

  // 숫자 칸 단추
  const fitTo = (cover: boolean) =>
    edit((t, it) => {
      const a = Math.min(W / it.img.naturalWidth, H / it.img.naturalHeight),
        b = Math.max(W / it.img.naturalWidth, H / it.img.naturalHeight);
      const s = Math.round((cover ? b : a) * 1000) / 1000;
      return { ...t, x: 0, y: 0, sx: s, sy: s };
    });
  const allSame = () => sel >= 0 && setItems((o) => o.map((it) => ({ ...it, tf: { ...o[sel].tf } })));
  const setPct = (hor: boolean, v: number) =>
    edit((t) => {
      const ns = Math.max(0.01, (Number(v) || 1) / 100);
      const f = ns / (hor ? t.sx : t.sy);
      return hor ? { ...t, sx: ns, sy: lock ? Math.round(t.sy * f * 1000) / 1000 : t.sy } : { ...t, sy: ns, sx: lock ? Math.round(t.sx * f * 1000) / 1000 : t.sx };
    });
  const presets: [string, number, number][] = [
    ...(gameName && look.width && look.height ? [[`게임 화면 ${look.width}×${look.height}`, look.width, look.height] as [string, number, number]] : []),
    ['1920×1080', 1920, 1080],
    ['1280×720', 1280, 720],
    ['1080×1080', 1080, 1080],
    ['1080×1920', 1080, 1920],
    ...(FW && FH ? [[`그림에 맞춤 크기 ${FW}×${FH}`, FW, FH] as [string, number, number]] : []),
  ];

  // 길이 요약
  const cyc = cycle(items).length;
  let summary = '';
  if (cyc) {
    const c = cyc / fps;
    summary = `1사이클 ${cyc}프레임 (${c.toFixed(2)}초)`;
    if (mode === 'once') summary += ` · 총 ${(c * Math.max(1, times)).toFixed(2)}초`;
    else if (loopKind === 'time') summary += ` · 총 ${secs}초`;
  }
  const fileName = (side && !/^mask_/i.test(name) ? 'mask_' : '') + (name.trim() || 'anim') + '.webm';

  const make = async () => {
    if (!items.length) return setMsg('그림을 먼저 더해 주세요.');
    stop();
    const OW = side ? W * 2 : W;
    const seqs = cycle(items);
    let total: number;
    let loopForever = false;
    if (mode === 'once') total = seqs.length * Math.max(1, times);
    else if (loopKind === 'inf') (total = seqs.length), (loopForever = true);
    else total = Math.max(1, Math.round(secs * fps));
    if (total > MAX_FRAMES) return setMsg(`프레임이 너무 많아요 (최대 ${MAX_FRAMES}).`);
    if (W > MAX_SIDE || H > MAX_SIDE) return setMsg(`화면 크기가 너무 커요 (가로·세로 최대 ${MAX_SIDE}).`);
    setBusy(true);
    setSaved(null);
    setProg({ done: 0, count: total });
    setMsg('굽는 중…');
    try {
      const src = document.createElement('canvas');
      src.width = W;
      src.height = H;
      const sx = src.getContext('2d', { willReadFrequently: true })!;
      const out = document.createElement('canvas');
      out.width = OW;
      out.height = H;
      const ox = out.getContext('2d')!;
      let last = -1;
      const frame = (f: number) => {
        const idx = seqs[f % seqs.length];
        if (idx !== last) {
          put(sx, items[idx], W, H, set, bg);
          if (side) {
            const d = sx.getImageData(0, 0, W, H).data;
            const o = ox.createImageData(OW, H);
            const od = o.data;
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
            ox.putImageData(o, 0, 0);
          } else {
            ox.fillStyle = '#000';
            ox.fillRect(0, 0, W, H);
            ox.drawImage(src, 0, 0);
          }
          last = idx;
        }
        return out;
      };
      const { bytes, codec } = await encodeWebm({ w: OW, h: H, fps, total, frame, onProg: (done) => setProg({ done, count: total }) });
      setResult({ bytes, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/webm' })), side, loop: loopForever, w: W, h: H });
      setMsg(`완료: ${total}프레임, ${(bytes.length / 1024).toFixed(0)}KB (${codec}, ${OW}×${H}). [저장…]으로 저장해요.`);
    } catch (e: any) {
      setMsg('만들지 못했어요: ' + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result || !desktop?.saveFile) return;
    try {
      const r = await desktop.saveFile('movies', fileName, 'webm', result.bytes);
      if (!r) return;
      setSaved(r);
      if (r.rel) await scanFolder().catch(() => {});
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const tag = (saved?.rel ?? fileName).replace(/^.*\//, '').replace(/\.webm$/i, '').replace(/^mask_/i, '').replace(/[^A-Za-z0-9_]+/g, '_').toLowerCase() || 'anim';
  const rpy = saved?.rel
    ? `image ${tag} = Movie(play="${saved.rel}", side_mask=${result?.side ? 'True' : 'False'}, loop=${result?.loop ? 'True' : 'False'})` + (result?.loop ? '' : '\n# 정한 횟수·시간은 파일에 들어 있어요 — loop=False로 틀어요')
    : '';

  return (
    <div className="itl-pane wm" onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true))} onDragLeave={(e) => e.currentTarget === e.target && setDrop(false)} onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      setDrop(false);
      void add([...e.dataTransfer.files]);
    }}>
      <div className="mask-head">
        <h3>webm 제작기</h3>
      </div>
      <p className="mask-lead">그림 여러 장을 이어 붙여 움직이는 webm을 만들어요. 장마다 몇 프레임 보일지 정하고, sidemask를 켜면 렌파이에서 투명하게 나와요.</p>

      <div className="wm-body">
        <div className="wm-main">
          <div className={'wm-stage checker' + (set ? ' set' : '')} ref={stageBox} tabIndex={set ? 0 : undefined} onKeyDown={onKey}>
            <div className="wm-frame">
              <canvas ref={pv} width={320} height={240} />
              {set && (
                <svg
                  ref={svg}
                  viewBox={`${-m} ${-m} ${W + 2 * m} ${H + 2 * m}`}
                  preserveAspectRatio="none"
                  onPointerDown={down('move')}
                  onPointerMove={moveTo}
                  onPointerUp={up}
                  onPointerCancel={up}
                >
                  <rect x={0} y={0} width={W} height={H} className="wm-edge" />
                  {sel >= 0 && !playing && (() => {
                    const it = items[sel],
                      t = it.tf,
                      u = 1 / Math.max(0.01, k);
                    const hw = (it.img.naturalWidth * Math.abs(t.sx)) / 2,
                      hh = (it.img.naturalHeight * Math.abs(t.sy)) / 2,
                      q = 10 * u,
                      arm = 28 * u;
                    const sq = (x: number, y: number, kind: Grab['kind'], cur: string) => (
                      <rect key={kind} x={x - q / 2} y={y - q / 2} width={q} height={q} className="wm-h" style={{ cursor: cur }} onPointerDown={down(kind)} />
                    );
                    return (
                      <g transform={`translate(${W / 2 + t.x} ${H / 2 + t.y}) rotate(${t.a})`}>
                        <rect x={-hw} y={-hh} width={hw * 2} height={hh * 2} className="wm-box" />
                        <line x1={0} y1={-hh} x2={0} y2={-hh - arm} className="wm-arm" />
                        <circle cx={0} cy={-hh - arm} r={7 * u} className="wm-rot" onPointerDown={down('rot')} />
                        {sq(-hw, 0, 'l', 'ew-resize')}
                        {sq(hw, 0, 'r', 'ew-resize')}
                        {sq(0, -hh, 't', 'ns-resize')}
                        {sq(0, hh, 'b', 'ns-resize')}
                      </g>
                    );
                  })()}
                </svg>
              )}
            </div>
          </div>
          <div className="wm-bar">
            <button disabled={!items.length} onClick={() => (stop(), setCur((c) => Math.max(0, c - 1)))} title="앞 그림">◀</button>
            <button className="primary solid" disabled={!items.length || busy} onClick={() => setPlaying((p) => !p)}>{playing ? '■ 정지' : '▶ 재생'}</button>
            <button disabled={!items.length} onClick={() => (stop(), setCur((c) => Math.min(items.length - 1, c + 1)))} title="다음 그림">▶</button>
            <span className="mask-dim">{items.length ? `${cur + 1} / ${items.length} · ${W}×${H}px` : '그림을 더해 주세요'}</span>
          </div>
          {set && items.length > 0 && <span className="mask-dim wm-tip">끌기 이동 · 노란 점 크기(Ctrl 비율 유지) · 분홍 점 회전(Shift 15도씩) · 방향키·Q/E·휠</span>}
          <div className="wm-strip">
            {items.map((it, i) => (
              <div
                key={it.id}
                className={'wm-th' + (i === cur ? ' sel' : '') + (over === i ? ' ov' : '')}
                draggable
                onClick={() => (stop(), setCur(i))}
                onDragStart={(e) => ((dragI.current = i), e.dataTransfer.setData('text/plain', String(i)))}
                onDragOver={(e) => (e.preventDefault(), e.stopPropagation(), setOver(i))}
                onDragLeave={() => setOver(-1)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOver(-1);
                  if (e.dataTransfer.files.length) return void add([...e.dataTransfer.files]);
                  mv(dragI.current, i);
                }}
                title={it.name}
              >
                <img src={it.url} alt="" draggable={false} />
                <div className="wm-n">{i + 1}</div>
                <div className="wm-r">
                  <button onClick={(e) => (e.stopPropagation(), mv(i, i - 1))} title="앞으로">◀</button>
                  <input type="number" min={1} value={it.hold} title="유지 프레임 수" onClick={(e) => e.stopPropagation()} onChange={(e) => setHold(i, Number(e.target.value))} />
                  <button onClick={(e) => (e.stopPropagation(), mv(i, i + 1))} title="뒤로">▶</button>
                  <button onClick={(e) => (e.stopPropagation(), remove(i))} title="빼기">✕</button>
                </div>
              </div>
            ))}
          </div>
          <button className={'wm-drop' + (drop ? ' on' : '')} onClick={() => fileIn.current?.click()}>
            여기에 그림을 끌어 놓거나 눌러서 더하기
          </button>
          <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />
        </div>

        <div className="mask-side">
          <div className="mask-field">
            <label>화면 크기</label>
            <div className="seg" role="radiogroup">
              <button role="radio" aria-checked={!set} className={!set ? 'on' : ''} onClick={() => toStage('fit')}>그림에 맞춤</button>
              <button role="radio" aria-checked={set} className={set ? 'on' : ''} onClick={() => toStage('set')}>크기 정하기</button>
            </div>
            {!set ? (
              <span className="mask-dim">가장 큰 그림 크기로 만들고, 모든 그림을 가운데에 놓아요.</span>
            ) : (
              <>
                <div className="mask-row">
                  <input type="number" className="sf-num" min={2} max={MAX_SIDE} step={2} value={sw} onChange={(e) => setSw(Number(e.target.value))} onBlur={() => setSw(even(sw))} aria-label="가로" />
                  ×
                  <input type="number" className="sf-num" min={2} max={MAX_SIDE} step={2} value={sh} onChange={(e) => setSh(Number(e.target.value))} onBlur={() => setSh(even(sh))} aria-label="세로" />
                  px
                </div>
                <select
                  value=""
                  onChange={(e) => {
                    const p = presets[Number(e.target.value)];
                    if (p) setSw(p[1]), setSh(p[2]);
                  }}
                >
                  <option value="">크기 고르기…</option>
                  {presets.map((p, i) => (
                    <option key={p[0]} value={i}>{p[0]}</option>
                  ))}
                </select>
                <div className="mask-row">
                  <label className="mask-check"><input type="checkbox" checked={bgOn} onChange={(e) => setBgOn(e.target.checked)} />바탕색</label>
                  {bgOn && <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} aria-label="바탕색" />}
                </div>
                <span className="mask-dim">{bgOn ? '바탕을 이 색으로 채워요 (투명 없음).' : side ? '바탕은 투명해요.' : '바탕은 검은색이에요 (sidemask가 꺼짐).'} 화면 밖으로 나간 부분은 잘려요.</span>
              </>
            )}
          </div>
          {set && sel >= 0 && (
            <div className="mask-field">
              <label>{`고른 그림 (${sel + 1}번)`}</label>
              <div className="wm-grid">
                <span>X</span>
                <input type="number" value={items[sel].tf.x} onChange={(e) => edit((t) => ({ ...t, x: Math.round(Number(e.target.value) || 0) }))} />
                <span>Y</span>
                <input type="number" value={items[sel].tf.y} onChange={(e) => edit((t) => ({ ...t, y: Math.round(Number(e.target.value) || 0) }))} />
                <span>가로 %</span>
                <input type="number" min={1} value={r2(items[sel].tf.sx * 100)} onChange={(e) => setPct(true, Number(e.target.value))} />
                <span>세로 %</span>
                <input type="number" min={1} value={r2(items[sel].tf.sy * 100)} onChange={(e) => setPct(false, Number(e.target.value))} />
                <span>각도</span>
                <input type="number" step={1} value={items[sel].tf.a} onChange={(e) => edit((t) => ({ ...t, a: Number(e.target.value) || 0 }))} />
                <label className="mask-check wm-lock" title="가로 %나 세로 %를 바꾸면 다른 쪽도 같은 비율로"><input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} />비율 유지</label>
              </div>
              <div className="wm-btns">
                <button onClick={() => edit((t) => ({ ...t, x: 0, y: 0 }))}>가운데로</button>
                <button onClick={() => fitTo(false)} title="비율을 지키며 화면 안에 다 들어가게">화면에 맞춤</button>
                <button onClick={() => fitTo(true)} title="비율을 지키며 화면을 꽉 채우게 (넘치는 곳은 잘림)">화면 채우기</button>
                <button onClick={() => edit(() => ({ ...TF0 }))} title="가운데, 원래 크기, 회전 없음">원래대로</button>
                <button onClick={allSame} title="이 그림의 자리·크기·회전을 다른 장에도 똑같이">모든 장에 같게</button>
              </div>
            </div>
          )}
          <div className="mask-field">
            <label>프레임 레이트</label>
            <div className="seg" role="radiogroup">
              {[8, 12, 24].map((v) => (
                <button key={v} role="radio" aria-checked={fps === v} className={fps === v ? 'on' : ''} onClick={() => (stop(), setFps(v))}>{v}fps</button>
              ))}
            </div>
          </div>
          <div className="mask-field">
            <label>재생 방식</label>
            <label className="mask-check"><input type="radio" name="wm-mode" checked={mode === 'loop'} onChange={() => (stop(), setMode('loop'))} />루프</label>
            {mode === 'loop' && (
              <div className="mask-row wm-sub">
                <select value={loopKind} onChange={(e) => setLoopKind(e.target.value as LoopKind)}>
                  <option value="inf">무한 루프</option>
                  <option value="time">시간 설정</option>
                </select>
                {loopKind === 'time' && (
                  <>
                    <input type="number" className="sf-num" min={1} value={secs} onChange={(e) => setSecs(Math.max(1, Number(e.target.value) || 1))} />초
                  </>
                )}
              </div>
            )}
            <label className="mask-check"><input type="radio" name="wm-mode" checked={mode === 'once'} onChange={() => (stop(), setMode('once'))} />n회 실행 후 종료</label>
            {mode === 'once' && (
              <div className="mask-row wm-sub">
                <input type="number" className="sf-num" min={1} value={times} onChange={(e) => setTimes(Math.max(1, Math.round(Number(e.target.value)) || 1))} />회
              </div>
            )}
            {summary && <span className="mask-dim">{summary}</span>}
          </div>
          <div className="mask-field">
            <label>출력</label>
            <label className="mask-check" title="렌파이 Movie(side_mask=True)가 쓰는 꼴. 이름이 mask_로 시작하면 pygaki 플러그인이 저절로 투명하게 보여 줘요">
              <input type="checkbox" checked={side} onChange={(e) => setSide(e.target.checked)} />
              sidemask (왼쪽: 색, 오른쪽: 알파)
            </label>
            <span className="mask-dim">끄면 투명 없이 검은 바탕으로 만들어요.</span>
          </div>
          <div className="mask-field">
            <label>파일 이름</label>
            <div className="mask-row mask-name">
              {side && !/^mask_/i.test(name) && <span>mask_</span>}
              <input value={name} spellCheck={false} onChange={(e) => setName(e.target.value.replace(/[\\/:*?"<>|]/g, '_'))} />
              <span>.webm</span>
            </div>
          </div>
        </div>
      </div>

      {msg && <div className={'mask-alert' + (/못|없|너무/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      {result && (
        <div className="mask-done">
          <div className="mask-done-view checker">
            {result.side ? <MaskMovie key={result.url} src={result.url} maxW={240} /> : <video key={result.url} src={result.url} loop muted autoPlay playsInline style={{ maxWidth: 240 }} />}
          </div>
          <div>
            <b>{saved ? (saved.rel ? '저장했어요' : '내보냈어요') : '만들었어요 (아직 저장 안 함)'}</b>
            {saved && <code>{saved.rel ? `game/${saved.rel}` : saved.path}</code>}
            {rpy && <pre className="wm-rpy">{rpy}</pre>}
            {saved && !saved.rel && <small>game 폴더 밖이라 원고 줄은 없어요. 게임에 쓰려면 game/movies에 저장해요.</small>}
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
            {saved && <button onClick={() => void (saved.rel ? desktop?.showFile?.('game/' + saved.rel) : desktop?.showSaved?.(saved.path))}>탐색기에서 보기</button>}
            <span className="sp" />
            <button className="primary solid" disabled={!items.length} onClick={() => void make()}>{result ? '다시 만들기' : 'WebM 만들기'}</button>
            <button className="primary solid" disabled={!result} onClick={() => void save()} title="저장 창이 game/movies에서 열려요. 다른 폴더를 고르면 밖으로 내보내요">저장…</button>
          </>
        )}
      </div>
    </div>
  );
}
