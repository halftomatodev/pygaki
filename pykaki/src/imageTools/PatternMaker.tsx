// [이미지 편집] ⑤ 패턴 메이커 (데스크톱 앱만). 그림 1~4장 → 이어지는 무늬 PNG, 움직이는 무늬 webm.
// 칸 넷에 그림을 넣고(누르기·끌어 놓기·붙여넣기), 칸을 누르거나 1~4 키로 켜고 끈다. 견본 도형이 처음에 들어 있다.
// 배치 7가지, 변형(회전·크기 무작위, 시드), 움직임(회전 바퀴·흔들기·부유, 정수라 루프 끝이 처음과 맞물림).
// 저장: 타일 PNG(반복 단위 한 장), 무늬 PNG(출력 크기), WebM(encodeWebm.ts로 프레임마다 구움. 투명 바탕이면 sidemask).
// 계산은 pattern.ts. 설정은 이 컴퓨터에 기억한다
import { useEffect, useMemo, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { encodeWebm } from './encodeWebm';
import { MaskMovie } from '../maskVideo/MaskMovie';
import { DEFAULT_OPT, buildUnit, drawUnit, isMoving, loopDivisor, makeSample, paint, toSidemask, trimImage, type Layout, type Opt, type Order, type Src, type SpinDir } from './pattern';

interface Slot {
  raw: Src;
  trimmed: Src;
  name: string;
  url: string; // 칸 미리보기 (견본은 data URL, 파일은 blob URL)
  on: boolean;
  sample?: boolean;
}
type Slots = (Slot | null)[];

const KEY = 'pygaki-pattern-opt';
const PREVIEW_MAX = 1000;
const MAX_FRAMES = 20000;
const LAYOUTS: [Layout, string][] = [
  ['grid', '격자'],
  ['brick', '벽돌'],
  ['halfdrop', '하프드롭'],
  ['checker', '체커'],
  ['mirror', '미러'],
  ['pinwheel', '바람개비'],
  ['scatter', '흩뿌리기'],
];
const PRESETS = ['1080x1080', '2048x2048', '3000x3000', '1920x1080', '1080x1920', '1280x720', '2480x3508'];

const loadOpt = (): Opt => {
  try {
    return { ...DEFAULT_OPT, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return DEFAULT_OPT;
  }
};
const samples = (): Slots =>
  (
    [
      ['triangle', '#e0533b', '세모'],
      ['square', '#2f6fd6', '네모'],
      ['cross', '#26221e', '가위표'],
      ['circle', '#e8a823', '동그라미'],
    ] as const
  ).map(([kind, color, name]) => {
    const c = makeSample(kind, color);
    return { raw: c, trimmed: trimImage(c), name: `견본: ${name}`, url: c.toDataURL('image/png'), on: true, sample: true };
  });
const fmtSec = (v: number) => Math.round(v * 100) / 100 + '초';
const clampInt = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(v) || lo));

// 이름표 + 밀대 + 값
function Rng(p: { label: string; min: number; max: number; step?: number; value: number; unit: string; onChange: (v: number) => void; dim?: boolean; title?: string }) {
  return (
    <label className={'ptm-rng' + (p.dim ? ' dim' : '')} title={p.title}>
      <span>{p.label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step ?? 1} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} />
      <output>{p.value + p.unit}</output>
    </label>
  );
}

async function loadFile(f: File): Promise<Slot | null> {
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
  return { raw: img, trimmed: trimImage(img), name: f.name, url, on: true };
}

export function PatternMaker() {
  const [slots, setSlots] = useState<Slots>(samples);
  const [o, setO] = useState<Opt>(loadOpt);
  const [playing, setPlaying] = useState(true);
  const [vidRes, setVidRes] = useState('1080');
  const [fps, setFps] = useState(30);
  const [recUnit, setRecUnit] = useState<'min' | 'full'>('min');
  const [repeats, setRepeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState({ done: 0, count: 1 });
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [result, setResult] = useState<{ bytes: Uint8Array; url: string; side: boolean; loop: boolean; name: string; info: string } | null>(null);
  const [saved, setSaved] = useState<{ path: string; rel: string | null; png: boolean } | null>(null);
  const pv = useRef<HTMLCanvasElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const target = useRef<number | null>(null);
  const tile = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const cancel = useRef(false);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  // 미리보기 시계: phase(0~1)를 anchor 시각에 맞춰 두고 흐른 시간만큼 더함
  const clock = useRef({ phase: 0, anchor: performance.now(), loop: o.loop, playing: true });
  const curT = () => {
    const c = clock.current;
    return c.playing ? (c.phase + (performance.now() - c.anchor) / 1000 / c.loop) % 1 : c.phase;
  };

  const set = <K extends keyof Opt>(k: K, v: Opt[K]) => setO((p) => ({ ...p, [k]: v }));
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch {
      // 기억 못 해도 됨
    }
  }, [o]);
  useEffect(() => () => slotsRef.current.forEach((s) => s && !s.sample && URL.revokeObjectURL(s.url)), []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  const loaded = slots.filter(Boolean).length;
  const onImgs = slots.filter((s): s is Slot => !!s && s.on).map((s) => (o.trim ? s.trimmed : s.raw));
  const count = onImgs.length;
  const moving = isMoving(o);
  // 배치는 그림·배치 설정이 바뀔 때만 다시 (움직임 설정은 그릴 때만 씀)
  const unit = useMemo(() => buildUnit(onImgs, o), [slots, o.trim, o.layout, o.order, o.size, o.gap, o.density, o.rot, o.rotJ, o.scaleJ, o.seed]);

  // 미리보기 그리기 (움직이면 계속)
  useEffect(() => {
    const c = pv.current;
    if (!c || !unit) return;
    const ck = clock.current;
    const t = curT();
    ck.phase = t;
    ck.anchor = performance.now();
    ck.loop = o.loop;
    const s = Math.min(1, PREVIEW_MAX / Math.max(o.outW, o.outH));
    let raf = 0;
    const draw = () => {
      drawUnit(tile.current, unit, o, moving ? curT() : 0);
      paint(c, tile.current, o.outW, o.outH, o, o.outW * s, o.outH * s);
      if (moving && playing && !busy) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [unit, o, playing, busy, moving]);

  const togglePlay = () => {
    const ck = clock.current;
    ck.phase = curT();
    ck.anchor = performance.now();
    ck.playing = !playing;
    setPlaying(!playing);
  };

  // ── 칸 ──
  const toggle = (i: number) => setSlots((p) => p.map((s, k) => (k === i && s ? { ...s, on: !s.on } : s)));
  const removeSlot = (i: number) =>
    setSlots((p) => {
      const s = p[i];
      if (s && !s.sample) URL.revokeObjectURL(s.url);
      return p.map((x, k) => (k === i ? null : x));
    });
  const addFiles = async (files: File[], start: number | null = null) => {
    files = files.filter((f) => f.type.startsWith('image/'));
    if (!files.length) return setMsg('그림 파일을 골라 주세요 (PNG, JPEG, WebP).');
    // 내 그림을 넣으면 견본은 모두 빠짐
    const n: Slots = slotsRef.current.map((s) => (s?.sample ? null : s));
    const order: number[] = [];
    if (start !== null) order.push(start);
    n.forEach((s, i) => !s && i !== start && order.push(i));
    const got = await Promise.all(files.slice(0, order.length).map(loadFile));
    got.forEach((sl, k) => {
      if (!sl) return;
      const old = n[order[k]];
      if (old && !old.sample) URL.revokeObjectURL(old.url);
      n[order[k]] = sl;
    });
    setSlots(n);
    const bad = got.filter((g) => !g).length;
    const extra = files.length - order.length;
    setMsg([extra > 0 ? `최대 4장까지라 ${extra}장은 건너뛰었어요.` : '', bad ? `${bad}장은 그림을 읽지 못했어요.` : ''].filter(Boolean).join(' '));
  };
  const putSamples = () =>
    setSlots((p) => {
      p.forEach((s) => s && !s.sample && URL.revokeObjectURL(s.url));
      return samples();
    });

  // 1~4 키로 켜고 끄기, 붙여넣기로 더하기 (이 탭이 열려 있을 때만)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      const tag = el.tagName?.toLowerCase();
      if ((tag === 'input' && !['checkbox', 'radio', 'range'].includes((el as HTMLInputElement).type)) || tag === 'select' || tag === 'textarea' || el.isContentEditable) return;
      const n = '1234'.indexOf(e.key);
      if (n >= 0 && slotsRef.current[n]) e.preventDefault(), toggle(n);
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) e.preventDefault(), void addFiles(files);
    };
    window.addEventListener('keydown', key);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('paste', paste);
    };
  }, []);

  // ── 녹화 길이 ──
  const g = recUnit === 'min' ? loopDivisor(o) : 1;
  const unitSec = o.loop / g;
  const unitFrames = Math.max(1, Math.round(unitSec * fps));
  const total = unitFrames * repeats;
  const recInfo = !moving
    ? '움직임이 없어 영상으로 만들 게 없어요.'
    : `영상 길이 ${fmtSec(total / fps)} (${total}프레임)` +
      (g > 1 ? ` · 가장 짧은 루프 ${fmtSec(unitSec)} = ${fmtSec(o.loop)} ÷ ${g}` : recUnit === 'min' ? ' · 이미 가장 짧은 루프예요' : '') +
      (repeats > 1 ? ` × ${repeats}회` : '');

  // ── 저장 ──
  const say = (r: { path: string; rel: string | null }) => useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
  const saveBytes = async (dir: string, name: string, kind: 'png' | 'webm', bytes: Uint8Array) => {
    if (!desktop?.saveFile) {
      // 개발 서버(브라우저)에서는 내려받기로
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: kind === 'png' ? 'image/png' : 'video/webm' }));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return null;
    }
    const r = await desktop.saveFile(dir, name, kind, bytes);
    if (r) {
      if (r.rel) await scanFolder().catch(() => {});
      say(r);
    }
    return r;
  };
  const savePng = async (kind: 'tile' | 'pattern') => {
    if (!unit) return;
    try {
      const tc = document.createElement('canvas');
      drawUnit(tc, unit, o, moving ? curT() : 0);
      const c = document.createElement('canvas');
      const [W, H] = kind === 'tile' ? [unit.W, unit.H] : [o.outW, o.outH];
      paint(c, tc, W, H, o, W, H);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (!blob) return setMsg('PNG를 만들지 못했어요. 출력 크기를 줄여 보세요.');
      const r = await saveBytes('images', `${kind}_${o.layout}_${W}x${H}.png`, 'png', new Uint8Array(await blob.arrayBuffer()));
      if (r) setSaved({ ...r, png: true });
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const makeWebm = async () => {
    if (!unit || !moving) return;
    if (total > MAX_FRAMES) return setMsg(`프레임이 너무 많아요 (최대 ${MAX_FRAMES}). fps나 루프 길이를 줄여 주세요.`);
    let s = vidRes === 'full' ? 1 : Math.min(1, Number(vidRes) / Math.max(o.outW, o.outH));
    let vw = Math.round(o.outW * s),
      vh = Math.round(o.outH * s);
    vw -= vw % 2; // 인코더가 짝수 크기를 바람
    vh -= vh % 2;
    const side = o.transparent;
    cancel.current = false;
    setBusy(true);
    setSaved(null);
    setProg({ done: 0, count: total });
    setMsg('굽는 중…');
    try {
      const tc = document.createElement('canvas');
      const fc = document.createElement('canvas');
      const out = document.createElement('canvas');
      const frame = (i: number) => {
        if (cancel.current) throw new Error('cancel');
        drawUnit(tc, unit, o, (i % unitFrames) / unitFrames / g);
        paint(fc, tc, o.outW, o.outH, o, vw, vh);
        if (!side) return fc;
        toSidemask(fc, out);
        return out;
      };
      const { bytes, codec } = await encodeWebm({ w: side ? vw * 2 : vw, h: vh, fps, total, frame, onProg: (done) => setProg({ done, count: total }) });
      const name = `${side ? 'mask_' : ''}pattern_${o.layout}_${vw}x${vh}.webm`;
      setResult({ bytes, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/webm' })), side, loop: repeats === 1, name, info: `${vw}×${vh}` });
      setMsg(`완료: ${total}프레임, ${fmtSec(total / fps)}, ${(bytes.length / 1024).toFixed(0)}KB (${codec}${side ? ', sidemask' : ''}). [WebM 저장…]으로 저장해요.`);
    } catch (e: any) {
      setMsg(e?.message === 'cancel' ? '굽기를 멈췄어요.' : '만들지 못했어요: ' + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const saveWebm = async () => {
    if (!result) return;
    try {
      const r = await saveBytes('movies', result.name, 'webm', result.bytes);
      if (r) setSaved({ ...r, png: false });
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const tag = (saved?.rel ?? '').replace(/^.*\//, '').replace(/\.(webm|png)$/i, '').replace(/^mask_/i, '').replace(/[^A-Za-z0-9_]+/g, '_').toLowerCase() || 'pattern';
  const rpy = saved?.rel
    ? saved.png
      ? `image ${tag} = "${saved.rel}"`
      : `image ${tag} = Movie(play="${saved.rel}", side_mask=${result?.side ? 'True' : 'False'}, loop=${result?.loop ? 'True' : 'False'})`
    : '';
  const preset = PRESETS.includes(`${o.outW}x${o.outH}`) ? `${o.outW}x${o.outH}` : 'custom';
  const status = !loaded ? '칸에 그림을 1장 이상 넣어 주세요.' : !count ? `켜짐 0/${loaded} — 칸을 누르거나 1~4 키로 다시 켜 주세요.` : `켜짐 ${count}/${loaded} · 출력 ${o.outW}×${o.outH}px · 반복 단위 ${unit?.W}×${unit?.H}px` + (moving ? ` · ${o.loop}초 루프` : ' · 멈춘 그림');

  return (
    <div
      className="itl-pane ptm"
      onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true))}
      onDragLeave={(e) => e.currentTarget === e.target && setDrop(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDrop(false);
        void addFiles([...e.dataTransfer.files]);
      }}
    >
      <div className="mask-head">
        <h3>패턴 메이커</h3>
      </div>
      <p className="mask-lead">그림 1~4장으로 끝없이 이어지는 무늬를 만들어요. 무늬 PNG나 반복 단위(타일) PNG로 저장하고, 움직임을 넣으면 처음과 끝이 맞물리는 WebM으로 구워요. 투명 바탕이면 sidemask로 구워서 렌파이에서도 투명하게 나와요.</p>

      <div className={'ptm-stage checker' + (drop ? ' drag' : '')}>
        {unit ? <canvas ref={pv} /> : <div className="ptm-empty"><b>{loaded ? '켜진 그림이 없어요' : '아직 그림이 없어요'}</b>{loaded ? '칸을 누르거나 1~4 키를 눌러 다시 켜 보세요.' : '아래 칸에 그림을 1~4장 넣으면 바로 무늬가 보여요.'}</div>}
      </div>
      <div className="wm-bar">
        <button className="primary solid" disabled={!unit || !moving || busy} onClick={togglePlay}>{playing ? '⏸ 일시정지' : '▶ 재생'}</button>
        <span className="mask-dim ptm-status">{status}</span>
      </div>

      <div className="ptm-grid">
        <section className="ptm-sec">
          <h4>그림 (1~4장)</h4>
          <div className="ptm-slots">
            {slots.map((s, i) => (
              <div
                key={i}
                className={'ptm-slot checker' + (s ? ' filled' : '') + (s && !s.on ? ' off' : '')}
                title={s ? `${s.name} — 눌러서 ${s.on ? '끄기' : '켜기'} (키 ${i + 1})` : '그림 넣기'}
                onClick={() => (s ? toggle(i) : ((target.current = i), fileIn.current?.click()))}
                onDragOver={(e) => (e.preventDefault(), e.currentTarget.classList.add('drag'))}
                onDragLeave={(e) => e.currentTarget.classList.remove('drag')}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.classList.remove('drag');
                  setDrop(false);
                  void addFiles([...e.dataTransfer.files], i);
                }}
              >
                <span className="ptm-num">{i + 1}</span>
                {s ? (
                  <>
                    <img src={s.url} alt="" draggable={false} />
                    {s.on ? <span className="ptm-on" /> : <span className="ptm-off">OFF</span>}
                    <button className="ptm-rep" title="다른 그림으로 바꾸기" onClick={(e) => (e.stopPropagation(), (target.current = i), fileIn.current?.click())}>↻</button>
                    <button className="ptm-del" title="빼기" onClick={(e) => (e.stopPropagation(), removeSlot(i))}>✕</button>
                  </>
                ) : (
                  <span className="ptm-plus">＋</span>
                )}
              </div>
            ))}
          </div>
          <span className="mask-dim">
            {slots.some((s) => s?.sample) && '지금은 견본 도형이 들어 있어요. 내 그림을 넣으면 견본은 빠져요. '}
            그림을 누르면 켜고 꺼요(1~4 키도). 빈 칸은 누르기, 끌어 놓기, 붙여넣기(Ctrl+V)로 채워요.
          </span>
          <div className="mask-row">
            <button onClick={putSamples}>견본 다시 넣기 (△ □ ✕ ○)</button>
          </div>
          <label className="mask-check"><input type="checkbox" checked={o.trim} onChange={(e) => set('trim', e.target.checked)} />투명 여백 저절로 자르기</label>
          <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => (void addFiles([...(e.target.files ?? [])], target.current), (e.target.value = ''), (target.current = null))} />
        </section>

        <section className="ptm-sec">
          <h4>배치</h4>
          <div className="ptm-chips" role="radiogroup">
            {LAYOUTS.map(([v, l]) => (
              <button key={v} role="radio" aria-checked={o.layout === v} className={o.layout === v ? 'on' : ''} onClick={() => set('layout', v)}>{l}</button>
            ))}
          </div>
          <label className={'ptm-rng' + (count < 2 ? ' dim' : '')}>
            <span>섞는 방식</span>
            <select value={o.order} onChange={(e) => set('order', e.target.value as Order)}>
              <option value="row">가로 순환</option>
              <option value="col">세로 순환</option>
              <option value="diag">대각선</option>
              <option value="random">랜덤</option>
            </select>
          </label>
          <Rng label="크기" min={16} max={600} value={o.size} unit="px" onChange={(v) => set('size', v)} />
          <Rng label="간격" min={0} max={400} value={o.gap} unit="px" onChange={(v) => set('gap', v)} />
          {o.layout === 'scatter' && <Rng label="밀도" min={0.2} max={3} step={0.1} value={o.density} unit="×" onChange={(v) => set('density', v)} />}
        </section>

        <section className="ptm-sec">
          <h4>변형</h4>
          <Rng label="기본 회전" min={0} max={359} value={o.rot} unit="°" onChange={(v) => set('rot', v)} />
          <Rng label="회전 무작위" min={0} max={180} value={o.rotJ} unit="°" onChange={(v) => set('rotJ', v)} />
          <Rng label="크기 무작위" min={0} max={80} value={Math.round(o.scaleJ * 100)} unit="%" onChange={(v) => set('scaleJ', v / 100)} />
          <label className="ptm-rng">
            <span>시드</span>
            <span className="mask-row">
              <input type="number" className="sf-num" value={o.seed} onChange={(e) => set('seed', Math.floor(Number(e.target.value)) || 0)} />
              <button title="새 시드" onClick={() => set('seed', Math.floor(Math.random() * 99999))}>🎲</button>
            </span>
          </label>
          <label className="ptm-rng">
            <span>바탕색</span>
            <span className="mask-row">
              <input type="color" value={o.bg} disabled={o.transparent} onChange={(e) => set('bg', e.target.value)} />
              <label className="mask-check"><input type="checkbox" checked={o.transparent} onChange={(e) => set('transparent', e.target.checked)} />투명 바탕</label>
            </span>
          </label>
        </section>

        <section className="ptm-sec">
          <h4>움직임</h4>
          <Rng label="회전" min={0} max={4} value={o.spin} unit="바퀴" onChange={(v) => set('spin', v)} />
          <label className={'ptm-rng' + (o.spin === 0 ? ' dim' : '')}>
            <span>회전 방향</span>
            <select value={o.spinDir} onChange={(e) => set('spinDir', e.target.value as SpinDir)}>
              <option value="cw">시계 방향</option>
              <option value="ccw">반시계 방향</option>
              <option value="alt">번갈아</option>
              <option value="random">랜덤</option>
            </select>
          </label>
          <Rng label="흔들기" min={0} max={45} value={o.wobble} unit="°" onChange={(v) => set('wobble', v)} />
          <Rng label="부유 거리" min={0} max={80} value={o.float} unit="px" onChange={(v) => set('float', v)} />
          <Rng label="흔들·부유 횟수" min={1} max={6} value={o.cycles} unit="회" onChange={(v) => set('cycles', v)} dim={!o.wobble && !o.float} />
          <Rng label="루프 길이" min={1} max={20} step={0.5} value={o.loop} unit="초" onChange={(v) => set('loop', v)} />
          <label className="mask-check"><input type="checkbox" checked={o.desync} onChange={(e) => set('desync', e.target.checked)} />그림마다 다른 타이밍으로 움직이기</label>
          <span className="mask-dim">회전 수와 횟수는 정수라 루프 끝이 처음과 딱 맞물려요. 모두 0이면 멈춘 그림이에요.</span>
        </section>

        <section className="ptm-sec">
          <h4>출력</h4>
          <label className="ptm-rng">
            <span>크기</span>
            <select value={preset} onChange={(e) => {
              if (e.target.value === 'custom') return;
              const [w, h] = e.target.value.split('x').map(Number);
              setO((p) => ({ ...p, outW: w, outH: h }));
            }}>
              <option value="1080x1080">1080 × 1080 (정사각)</option>
              <option value="2048x2048">2048 × 2048</option>
              <option value="3000x3000">3000 × 3000</option>
              <option value="1920x1080">1920 × 1080 (가로 화면)</option>
              <option value="1280x720">1280 × 720 (가로 화면)</option>
              <option value="1080x1920">1080 × 1920 (세로 화면)</option>
              <option value="2480x3508">2480 × 3508 (A4 300dpi)</option>
              <option value="custom">직접 입력</option>
            </select>
          </label>
          <label className="ptm-rng">
            <span>가로 × 세로</span>
            <span className="mask-row">
              <input type="number" className="sf-num" min={16} max={8000} value={o.outW} onChange={(e) => set('outW', clampInt(Number(e.target.value), 16, 8000))} />×
              <input type="number" className="sf-num" min={16} max={8000} value={o.outH} onChange={(e) => set('outH', clampInt(Number(e.target.value), 16, 8000))} />
            </span>
          </label>
          <label className="ptm-rng">
            <span>영상 크기</span>
            <select value={vidRes} onChange={(e) => setVidRes(e.target.value)}>
              <option value="720">긴 변 720px</option>
              <option value="1080">긴 변 1080px</option>
              <option value="1920">긴 변 1920px</option>
              <option value="full">출력 크기 그대로</option>
            </select>
          </label>
          <label className="ptm-rng">
            <span>fps</span>
            <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
              {[24, 30, 60].map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
          <label className="ptm-rng">
            <span>영상 단위</span>
            <select value={recUnit} onChange={(e) => setRecUnit(e.target.value as 'min' | 'full')}>
              <option value="min">가장 짧은 루프 (저절로 계산)</option>
              <option value="full">정한 루프 길이 전체</option>
            </select>
          </label>
          <label className="ptm-rng">
            <span>반복 횟수</span>
            <select value={repeats} onChange={(e) => setRepeats(Number(e.target.value))}>
              <option value={1}>1회 (루프용)</option>
              <option value={2}>2회</option>
              <option value={3}>3회</option>
              <option value={5}>5회</option>
            </select>
          </label>
          <span className="mask-dim ptm-rec">{recInfo}</span>
        </section>
      </div>

      {msg && <div className={'mask-alert' + (/못|없|너무/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      {(result || saved) && (
        <div className="mask-done">
          {result && !saved?.png && (
            <div className="mask-done-view checker">
              {result.side ? <MaskMovie key={result.url} src={result.url} maxW={240} /> : <video key={result.url} src={result.url} loop muted autoPlay playsInline style={{ maxWidth: 240 }} />}
            </div>
          )}
          <div>
            <b>{saved ? (saved.rel ? '저장했어요' : '내보냈어요') : '영상을 만들었어요 (아직 저장 안 함)'}</b>
            {saved && <code>{saved.rel ? `game/${saved.rel}` : saved.path}</code>}
            {rpy && <pre className="wm-rpy">{rpy}</pre>}
            {saved && !saved.rel && <small>game 폴더 밖이라 원고 줄은 없어요.</small>}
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
            <button onClick={() => (cancel.current = true)}>멈추기</button>
          </>
        ) : (
          <>
            {saved && desktop && <button onClick={() => void (saved.rel ? desktop?.showFile?.('game/' + saved.rel) : desktop?.showSaved?.(saved.path))}>탐색기에서 보기</button>}
            <span className="sp" />
            <button disabled={!unit} onClick={() => void savePng('tile')} title="반복 단위 한 장. 이어 붙이면 끊김 없이 이어져요. 저장 창이 game/images에서 열려요">타일 PNG…</button>
            <button disabled={!unit} onClick={() => void savePng('pattern')} title="출력 크기 그대로. 저장 창이 game/images에서 열려요">무늬 PNG…</button>
            <button className="primary solid" disabled={!unit || !moving} onClick={() => void makeWebm()}>{result ? 'WebM 다시 만들기' : 'WebM 만들기'}</button>
            <button className="primary solid" disabled={!result} onClick={() => void saveWebm()} title="저장 창이 game/movies에서 열려요. 다른 폴더를 고르면 밖으로 내보내요">WebM 저장…</button>
          </>
        )}
      </div>
    </div>
  );
}
