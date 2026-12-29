// 카메라 움직임 샘플 (2026-12-04 사용자): [효과] 탭의 [카메라] 칸과 대본 편집의 움직임 고르기 창에서 쓴다.
// 샘플 그림(또는 그 줄 앞의 배경·그림)을 게임과 같은 계산(camera.ts)으로 움직인다. 영상 파일을 찍지 않고 바로 그려서,
// 게임 폴더에 새 .cam 파일을 넣어도 따로 할 일이 없다.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bestMatch } from './bestMatch';
import { createPortal } from 'react-dom';
import { useStore } from './store';
import { useLive } from './showpyLive';
import { useGameFolder, folderReady } from './gameFolder';
import { usePrefs } from './prefs';
import { Card } from './Card';
import { SegTabs } from './SegTabs';
import { Resizer } from './Resizer';
import { GalleryCard, GallerySwitch } from './FxGallery';
import { CAM_DEFAULTS, CAM_IDENTITY, CAM_VALUE_LABEL, EASES, camCode, camCss, camLook, camMove, camMoves, camWobble, isEnterMove, isScrollMove, WAYS, type CamLook, type CamMove, type CamParam } from './camera';
import { camExtras, camExtrasDrop } from './camBoil';
import type { Line } from './types';

// ── 샘플 그림 ──
const picCache = new Map<string, string>();
// 배경: 하늘·해·언덕·바둑판 무늬 (어느 쪽으로 밀리고 도는지 보이게)
function sampleBg(w: number, h: number) {
  const key = `bg${w}x${h}`;
  const hit = picCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2c3a6b');
  sky.addColorStop(0.62, '#e98a6b');
  sky.addColorStop(1, '#f4c37a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.13;
  g.fillStyle = '#ffffff';
  const cell = w / 16;
  for (let y = 0; y * cell < h; y++) for (let x = y % 2; x < 16; x += 2) g.fillRect(x * cell, y * cell, cell, cell);
  g.globalAlpha = 1;
  g.fillStyle = '#ffe9b0';
  g.beginPath();
  g.arc(w * 0.74, h * 0.42, h * 0.11, 0, Math.PI * 2);
  g.fill();
  const hill = (y0: number, amp: number, col: string, ph: number) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 48) g.lineTo(x, y0 + Math.sin((x / w) * Math.PI * 3 + ph) * amp);
    g.lineTo(w, h);
    g.fill();
  };
  hill(h * 0.68, h * 0.05, '#6b4a7a', 0.3);
  hill(h * 0.8, h * 0.035, '#3b2a4f', 1.9);
  // 가운데 + 표시 (화면 가운데)
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = Math.max(2, w / 480);
  g.beginPath();
  g.moveTo(w / 2 - w * 0.015, h / 2);
  g.lineTo(w / 2 + w * 0.015, h / 2);
  g.moveTo(w / 2, h / 2 - w * 0.015);
  g.lineTo(w / 2, h / 2 + w * 0.015);
  g.stroke();
  const url = c.toDataURL();
  picCache.set(key, url);
  return url;
}
// 캐릭터 자리: 사람 모양 실루엣 (그림 하나 대상일 때 움직이는 것)
const FIG_W = 0.36, FIG_H = 0.82; // 화면 높이에 대한 그림 칸 크기
function sampleFigure(h: number) {
  const fw = Math.round(h * FIG_W), fh = Math.round(h * FIG_H);
  const key = `fig${fh}`;
  const hit = picCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = fw;
  c.height = fh;
  const g = c.getContext('2d')!;
  const body = g.createLinearGradient(0, 0, 0, fh);
  body.addColorStop(0, '#fdf3e7');
  body.addColorStop(1, '#c9b8d8');
  g.fillStyle = body;
  g.strokeStyle = '#2a1f3a';
  g.lineWidth = Math.max(2, fh / 160);
  g.beginPath();
  g.arc(fw / 2, fh * 0.2, fh * 0.12, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(fw * 0.5, fh * 0.33);
  g.bezierCurveTo(fw * 0.02, fh * 0.36, fw * 0.04, fh * 0.7, fw * 0.08, fh);
  g.lineTo(fw * 0.92, fh);
  g.bezierCurveTo(fw * 0.96, fh * 0.7, fw * 0.98, fh * 0.36, fw * 0.5, fh * 0.33);
  g.fill();
  g.stroke();
  // 얼굴 쪽을 알 수 있게 눈 둘 (돌면 기운 것이 보임)
  g.fillStyle = '#2a1f3a';
  for (const dx of [-0.045, 0.045]) {
    g.beginPath();
    g.arc(fw / 2 + fh * dx, fh * 0.2, fh * 0.012, 0, Math.PI * 2);
    g.fill();
  }
  const url = c.toDataURL();
  picCache.set(key, url);
  return url;
}

// 원래대로(reset)처럼 처음 모습에서 시작하면 안 보이는 움직임은 기운 모습에서 시작해 보여 준다
const tilted = (w: number, h: number): CamLook => ({ ...CAM_IDENTITY, zoom: 1.35, angle: -8, tx: w * 0.06, ty: h * 0.04 });
export const camStartFor = (v: Record<string, number | null>, w: number, h: number) => (v.reset ? tilted(w, h) : CAM_IDENTITY);

// 움직임 이름 + 바꾼 값 → 계산에 쓰는 값 전부
export function camAll(m: CamMove | undefined, v?: Record<string, number>) {
  return { ...CAM_DEFAULTS, ...(m?.values ?? {}), ...(v ?? {}) } as Record<string, number | null>;
}

// ── 샘플 무대 ──
// target: 'screen'이면 배경과 그림이 다 같이, 'image'면 그림 하나만 움직인다. live가 아니면 움직임 중간의 한 장만 그린다
export function CamStage({ move, values, time, target, bg, img, live, round = 0, start, pivot, dot }: {
  move: CamMove | undefined;
  values?: Record<string, number>;
  time?: number;
  target: 'screen' | 'image';
  bg?: string | null; // 배경 그림 주소 (없으면 샘플)
  img?: string | null; // 그림 하나 주소 (없으면 샘플 실루엣)
  live: boolean;
  round?: number; // 바뀌면 처음부터
  start?: CamLook;
  pivot?: (px: number, py: number) => void; // 누른 자리를 축으로
  dot?: boolean; // 축 점 보이기
}) {
  const look = useGameFolder((s) => s.look);
  const sw = look.width || 1920, sh = look.height || 1080;
  const box = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const [cw, setCw] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCw(el.clientWidth));
    ro.observe(el);
    setCw(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const k = cw / sw; // 게임 픽셀 → 화면 픽셀
  const iw = sh * FIG_W, ih = sh * FIG_H;
  const w = target === 'image' ? iw : sw, h = target === 'image' ? ih : sh;
  const v = useMemo(() => camAll(move, values), [move, values]);
  const t = time ?? move?.time ?? 1;
  const s0 = start ?? camStartFor(v, w, h);
  const bgUrl = bg || sampleBg(Math.min(960, sw), Math.round((Math.min(960, sw) * sh) / sw));
  const figUrl = img || sampleFigure(Math.min(540, sh));
  const cover = target === 'screen' && (v.cover ?? 1) >= 0.5;
  // 진짜 배경은 게임처럼 원래 크기로 아래 가운데 (렌파이는 늘리지 않음). 샘플·크기 읽기 전은 꽉 채움
  const [bgNat, setBgNat] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => setBgNat(null), [bg]);
  const bgStyle = bg && bgNat && k ? { inset: 'auto', width: bgNat.w * k, height: bgNat.h * k, left: ((sw - bgNat.w) / 2) * k, top: (sh - bgNat.h) * k, objectFit: 'fill' as const } : undefined;
  const bgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (bg && el.naturalWidth && (bgNat?.w !== el.naturalWidth || bgNat?.h !== el.naturalHeight)) setBgNat({ w: el.naturalWidth, h: el.naturalHeight });
  };
  const frame = (el: HTMLElement, st: number) => {
    const e = t > 0 ? Math.min(1, st / t) : 1;
    const lk = camLook(s0, v, e, w, h);
    const [dx, dy] = camWobble(v, lk, e, st);
    el.style.transform = camCss(lk, dx, dy, w, h, cover, k);
    camExtras(el, lk, st, k);
  };
  const key = JSON.stringify([v, t, w, h, k, round, target, s0]);
  useEffect(() => {
    const el = mover.current;
    if (!el || !k) return;
    if (!live) {
      // 멈춘 한 장: 흔들림은 앞쪽, 나머지는 거의 끝난 모습
      frame(el, (v.shake ?? 0) > 0 ? t * 0.15 : t * 0.75);
      return () => camExtrasDrop(el);
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const loop = t + 0.9; // 끝난 모습을 잠깐 보여 주고 다시
      frame(el, ((performance.now() - t0) / 1000) % loop);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => (cancelAnimationFrame(raf), camExtrasDrop(el));
  }, [key, live]);
  const px = v.px ?? 0.5, py = v.py ?? 0.5;
  // 그림 칸: 렌파이처럼 아래 가운데
  const fig = { width: iw * k, height: ih * k, left: (sw * k - iw * k) / 2, top: sh * k - ih * k };
  return (
    <div ref={box} className={'cam-st' + (pivot ? ' pick' : '')} style={{ aspectRatio: `${sw} / ${sh}` }}
      title={pivot ? '누르면 그 자리를 줌·회전의 축으로' : undefined}
      onClick={pivot ? (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const round2 = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;
        if (target === 'image') pivot(round2((e.clientX - r.left - fig.left) / fig.width), round2((e.clientY - r.top - fig.top) / fig.height));
        else pivot(round2((e.clientX - r.left) / r.width), round2((e.clientY - r.top) / r.height));
      } : undefined}>
      {target === 'screen' ? (
        <div className="cam-st-layer" ref={mover}>
          <img className="cam-st-bg" src={bgUrl} alt="" draggable={false} style={bgStyle} onLoad={bgLoad} />
          <img className="cam-st-fig" src={figUrl} alt="" draggable={false} style={fig} />
        </div>
      ) : (
        <>
          <div className="cam-st-layer"><img className="cam-st-bg" src={bgUrl} alt="" draggable={false} style={bgStyle} onLoad={bgLoad} /></div>
          <div className="cam-st-figbox" ref={mover} style={fig}>
            <img src={figUrl} alt="" draggable={false} />
          </div>
        </>
      )}
      {dot && k > 0 && <span className="cam-pv-dot" style={target === 'image' ? { left: fig.left + px * fig.width, top: fig.top + py * fig.height } : { left: `${px * 100}%`, top: `${py * 100}%` }} />}
    </div>
  );
}

// 대본에서 이 움직임을 쓴 줄
export function camUses(lines: { nodeId: string; line: Line }[], name: string) {
  return lines.filter((x) => x.line.type === 'camera' && x.line.cam?.name === name);
}
function allLines(p: { nodes: { id: string; title?: string; lines: Line[] }[] }) {
  return p.nodes.flatMap((n) => n.lines.map((line) => ({ nodeId: n.id, box: n.title || '(이름 없는 상자)', line })));
}

const stepOf = (p: CamParam) => (p.max - p.min > 20 ? 1 : 0.05);

// 값 막대 (대본 편집 카메라 칸과 같은 모양). 축(px, py)은 미리보기를 눌러 찍는다
export function CamKnobs({ params, values, onSet, nd = '' }: { params: CamParam[]; values: Record<string, number | null>; onSet(k: string, n: number | null): void; nd?: string }) {
  return (
    <>
      {params.filter((p) => p.name !== 'px' && p.name !== 'py').map((p) => (
        <label key={p.name} className="cam-knob" title={CAM_VALUE_LABEL[p.name]}>
          <span>{p.label}</span>
          {p.name === 'ease' ? (
            <select className={nd} value={Math.round(values.ease ?? 1)} onChange={(e) => onSet('ease', Number(e.target.value))}>
              {EASES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          ) : p.name === 'sdir' ? (
            <select className={nd} value={Math.round(values.sdir ?? 0)} onChange={(e) => onSet('sdir', Number(e.target.value))}>
              <option value={0}>모두</option><option value={1}>가로</option><option value={2}>세로</option>
            </select>
          ) : p.name === 'way' ? (
            <select className={nd} value={Math.round(values.way ?? 0)} onChange={(e) => onSet('way', Number(e.target.value))}>
              {WAYS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          ) : (
            <>
              {/* 스크롤 거리는 그림마다 크게 달라서 막대는 화면 두 개만큼만, 더 길면 숫자로 */}
              <input type="range" min={p.min} max={p.name === 'scroll' ? Math.min(p.max, 4000) : p.max} step={stepOf(p)} value={values[p.name] ?? 0} onChange={(e) => onSet(p.name, Number(e.target.value))} />
              <input type="number" className={nd + ' sf-num'} min={p.min} max={p.max} step={stepOf(p)} value={values[p.name] ?? 0}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  onSet(p.name, e.target.value.trim() === '' || !Number.isFinite(n) ? null : Math.max(p.min, Math.min(p.max, n)));
                }} />
            </>
          )}
        </label>
      ))}
    </>
  );
}

// ── [효과] 탭의 [카메라] 칸 ──
export function CamEffects({ bar }: { bar: React.ReactNode }) {
  const project = useStore((s) => s.project);
  const say = useStore((s) => s.say);
  const fxSeq = useGameFolder((s) => s.fxSeq);
  const camErrors = useGameFolder((s) => s.camErrors);
  const camera = useGameFolder((s) => s.camera);
  const gallery = usePrefs((p) => p.gallery);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState('');
  const [target, setTarget] = useState<'screen' | 'image'>('screen');
  const [vals, setVals] = useState<Record<string, Record<string, number>>>({}); // 구경용 값 (저장 안 함)
  const [times, setTimes] = useState<Record<string, number>>({});
  const [round, setRound] = useState(0);
  const moves = useMemo(() => camMoves(), [fxSeq]);
  const lines = useMemo(() => allLines(project), [project]);
  const q = query.trim().toLowerCase();
  const shown = moves.filter((m) => !q || m.label.toLowerCase().includes(q) || m.name.includes(q));
  const sel = moves.find((m) => m.name === picked) ?? shown[0] ?? null;
  const mine = (sel && vals[sel.name]) || {};
  const all = camAll(sel ?? undefined, mine);
  const setVal = (k: string, n: number | null) =>
    sel &&
    setVals((a) => {
      const next = { ...(a[sel.name] ?? {}) };
      if (n === null || n === sel.values[k] || (sel.values[k] === undefined && n === CAM_DEFAULTS[k])) delete next[k];
      else next[k] = n;
      return { ...a, [sel.name]: next };
    });
  const hasPivot = !!sel?.params.some((p) => p.name === 'px' || p.name === 'py');
  // 원고에 적는 법: 구경용 값 그대로
  const code = sel ? camCode({ id: '', type: 'camera', cam: { name: sel.name, ...(times[sel.name] !== undefined ? { time: times[sel.name] } : {}), ...(target === 'image' || isEnterMove(sel) ? { tag: project.characters[0]?.id || 'mina' } : {}), ...(Object.keys(mine).length ? { v: mine } : {}) } } as Line).code ?? '' : '';
  const uses = (m: CamMove) => camUses(lines.map((x) => ({ nodeId: x.nodeId, line: x.line })), m.name).length;
  const goTo = (nodeId: string, lineId: string) => {
    useLive.setState({ view: 'script' });
    useStore.getState().select([nodeId]);
    useStore.getState().focusNodes([nodeId]);
    useStore.setState({ tab: 'edit', hideRight: false, focusLineId: lineId });
  };
  const countBadge = (m: CamMove) => {
    const n = uses(m);
    return n > 0 ? <span className="fxv-uses" title="대본에서 이 움직임을 쓴 줄">{n}줄</span> : null;
  };
  const row = (m: CamMove) => (
    <div key={m.name} className={'fxv-card' + (sel?.name === m.name ? ' on' : '')} onClick={() => (setPicked(m.name), setRound((r) => r + 1))}>
      <span className="fxv-label">{m.label}</span>
      <span className="fxv-name">{m.name}</span>
      <span className="grow" />
      {countBadge(m)}
      <span className="sp-badge">{m.time}초</span>
    </div>
  );
  const tile = (m: CamMove) => (
    <GalleryCard
      key={m.name}
      on={sel?.name === m.name}
      label={m.label}
      name={m.name}
      onPick={() => (setPicked(m.name), setRound((r) => r + 1))}
      top={<span className="sp-badge">{m.time}초</span>}
      bottom={countBadge(m)}
      still={<CamStage move={m} values={vals[m.name]} time={times[m.name]} target={isEnterMove(m) ? 'image' : target} live={false} />}
      live={<CamStage move={m} values={vals[m.name]} time={times[m.name]} target={isEnterMove(m) ? 'image' : target} live />}
    />
  );
  const selUses = sel ? lines.filter((x) => x.line.type === 'camera' && x.line.cam?.name === sel.name) : [];
  const where = !folderReady() ? '프로젝트를 연결하지 않아서 pygaki 플러그인에 든 기본 움직임을 보여 줘요' : camera ? '' : '이 게임에 camera 폴더가 없어서 pygaki 플러그인에 든 기본 움직임을 보여 줘요';

  return (
    <div className="sp-view fxv">
      <div className="fxv-list">
        <div className="fxv-bar">
          {bar}
          <input className="fxv-find" placeholder="찾기 (이름)" value={query} onChange={(e) => setQuery(e.target.value)} />
          <span className="grow" />
          <GallerySwitch />
        </div>
        {where && <p className="tip fxv-note">{where}.</p>}
        {camErrors.length > 0 && <p className="tip warn-text fxv-note">camera 폴더에서 못 읽은 파일: {camErrors.map(([f, why]) => `${f} (${why})`).join(' / ')}</p>}
        <div className="fxv-cards">
          <h4>카메라 움직임 <span className="tip">{shown.length}</span></h4>
          {gallery ? <div className="gal-grid">{shown.map(tile)}</div> : shown.map(row)}
          {!shown.length && <p className="tip">{q ? '찾는 움직임이 없어요.' : '카메라 움직임 파일이 없어요. pygaki 플러그인의 ui_kit/camera 폴더를 새 판으로 바꾸면 생겨요.'}</p>}
        </div>
      </div>
      <Resizer size="fxSideW" grow={-1} className="right" />
      <div className="fxv-side">
        {!sel ? (
          <Card id="cam-none" title="샘플">
            <p className="tip">왼쪽에서 움직임을 골라 주세요.</p>
          </Card>
        ) : (
          <>
            <Card id="cam-sample" title={<>{sel.label} <span className="fxv-name">{sel.name}</span></>}>
              {(sel.note || sel.file) && <p className="tip">{sel.note}{sel.file ? ` · ${sel.file}` : ''}</p>}
              <CamStage key={sel.name} move={sel} values={mine} time={times[sel.name]} target={isEnterMove(sel) ? 'image' : target} live round={round} dot={hasPivot}
                pivot={hasPivot ? (px, py) => (setVal('px', px), setVal('py', py)) : undefined} />
              <div className="fxv-row">
                <b>대상</b>
                <SegTabs className="cam-target" label="대상" value={target} onChange={(t) => (setTarget(t), setRound((r) => r + 1))}
                  items={[
                    { id: 'screen', label: '화면 전체', title: '배경과 그림이 다 같이 움직여요' },
                    { id: 'image', label: '그림 하나', title: '그 그림만 움직여요' },
                  ]} />
                <span className="grow" />
                <button onClick={() => setRound((r) => r + 1)}>다시 보기</button>
              </div>
              <div className="fxv-row">
                <b>원고에 적는 법</b>
                <code className="fxv-code grow" title="대본 편집에서는 대사 버블 → 연출 → 카메라로 넣어요. 그림 하나면 tag에 그 그림 이름을 적어요">{code}</code>
                <button onClick={() => navigator.clipboard.writeText(code).then(() => say('복사했어요: ' + code), () => alert(code))}>복사</button>
              </div>
            </Card>
            <Card id="cam-knobs" title="세부 값" hint="구경용이라 저장하지 않아요. 값은 카메라 줄마다 정해요" topic="효과 관리">
              <div className="cam-knobs">
                <label className="cam-knob" title="움직이는 시간 (초)">
                  <span>시간 (초)</span>
                  <input type="range" min={0.1} max={Math.max(10, sel.time)} step={0.1} value={times[sel.name] ?? sel.time}
                    onChange={(e) => setTimes((a) => ({ ...a, [sel.name]: Number(e.target.value) }))} />
                  <input type="number" className="sf-num" min={0} max={120} step={0.1} value={times[sel.name] ?? sel.time}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setTimes((a) => {
                        const next = { ...a };
                        if (e.target.value.trim() === '' || !Number.isFinite(n) || n === sel.time) delete next[sel.name];
                        else next[sel.name] = Math.max(0, Math.min(120, n));
                        return next;
                      });
                    }} />
                </label>
                <CamKnobs params={sel.params} values={all} onSet={setVal} />
                {target === 'screen' && !isScrollMove(sel) && (
                  <label className="cam-knob" title="화면을 돌리거나 줄이면 모서리에 빈 곳(검은 곳)이 보여요. 켜면 알아서 조금 키워서 가려요">
                    <span>빈 곳 가리기</span>
                    <input type="checkbox" checked={(all.cover ?? 1) >= 0.5} onChange={(e) => setVal('cover', e.target.checked ? 1 : 0)} />
                  </label>
                )}
                {hasPivot && <p className="tip">축(분홍 점)은 위 샘플을 눌러서 옮겨요.</p>}
                {(Object.keys(mine).length > 0 || times[sel.name] !== undefined) && (
                  <button onClick={() => (setVals((a) => ({ ...a, [sel.name]: {} })), setTimes((a) => {
                    const next = { ...a };
                    delete next[sel.name];
                    return next;
                  }))}>기본값으로</button>
                )}
              </div>
            </Card>
            <Card id="cam-uses" title={<>쓰인 곳 <span className="tip">{selUses.length ? `대본 ${selUses.length}줄` : '대본에서 안 써요'}</span></>}>
              {selUses.slice(0, 30).map((u) => (
                <div className="fxv-use" key={u.line.id}>
                  <span className="fxv-use-box">{u.box}</span>
                  <span className="fxv-use-text">{u.line.cam?.tag ? `그림 ${u.line.cam.tag}` : '화면 전체'}</span>
                  <button onClick={() => goTo(u.nodeId, u.line.id)} title="[대본 편집]에서 이 줄이 든 상자로 가요">보기</button>
                </div>
              ))}
              {selUses.length > 30 && <p className="tip">… 외 {selUses.length - 30}줄</p>}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

// ── 대본 편집: 카메라 움직임 고르기 창 (FxPicker와 같은 틀) ──
const COLS_KEY = 'pygaki.camPickerCols';
export function CamPicker({ value, target, bg, img, onPick, onClose }: {
  value: string;
  target: 'screen' | 'image';
  bg?: string | null; // 그 줄 앞의 배경
  img?: string | null; // 그림 하나면 그 그림
  onPick(name: string): void;
  onClose(): void;
}) {
  useGameFolder((f) => f.fxSeq);
  const look = useGameFolder((s) => s.look);
  const [cols, setCols] = useState<2 | 3>(() => (localStorage.getItem(COLS_KEY) === '2' ? 2 : 3));
  const [q, setQ] = useState('');
  const own = () => camMoves().filter((m) => !isEnterMove(m)); // 예전 등장 전용 파일은 뺌
  const [cur, setCur] = useState(value || own()[0]?.name || '');
  const [hover, setHover] = useState<string | null>(null);
  const [round, setRound] = useState<Record<string, number>>({});
  const search = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => search.current?.focus(), []);
  useEffect(() => {
    try {
      localStorage.setItem(COLS_KEY, String(cols));
    } catch {
      /* 이번 창에서만 */
    }
  }, [cols]);
  const items = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return own().filter((m) => words.every((w) => (m.name + ' ' + m.label + ' ' + (m.note ?? '')).toLowerCase().includes(w)));
  }, [q]);
  // 찾으면 가장 잘 맞는 것을 골라 둔다 (바로 Enter를 눌러도 찾은 것이 들어가게)
  useLayoutEffect(() => {
    const best = q.trim() && bestMatch(items, q, (m) => [m.label, m.name]);
    if (best) setCur(best.name);
  }, [q]);
  useLayoutEffect(() => {
    body.current?.querySelector(`[data-name="${CSS.escape(cur || '-')}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cur, cols]);
  const pick = (n: string) => {
    if (!n) return;
    onPick(n);
    onClose();
  };
  const replay = (n: string) => setRound((r) => ({ ...r, [n]: (r[n] ?? 0) + 1 }));
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // 창은 body에 그리지만 React 이벤트는 줄·상자로 올라간다
    if (e.key === 'Escape') {
      e.preventDefault();
      return onClose();
    }
    if (e.nativeEvent.isComposing || !items.length) return;
    const i = Math.max(0, items.findIndex((m) => m.name === cur));
    const step: Record<string, number> = { ArrowDown: cols, ArrowUp: -cols, ArrowRight: 1, ArrowLeft: -1 };
    if (e.key in step) {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && q && (e.target as HTMLElement).tagName === 'INPUT') return;
      e.preventDefault();
      const n = items[Math.max(0, Math.min(items.length - 1, i + step[e.key]))].name;
      setCur(n);
      replay(n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(cur);
    }
  };
  const curLabel = camMove(cur)?.label ?? cur;
  return createPortal(
    <div
      className="modal-bg ip-bg"
      onMouseDown={(e) => (e.stopPropagation(), e.target === e.currentTarget && onClose())}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="modal ip-modal fp-modal nodrag" role="dialog" tabIndex={-1} style={{ outline: 'none' }} aria-label="카메라 움직임 고르기" onKeyDown={onKey}>
        <div className="ip-bar">
          <h3>카메라 움직임</h3>
          <input ref={search} className="ip-search" value={q} placeholder="찾기 (이름)" onChange={(e) => setQ(e.target.value)} aria-label="움직임 찾기" />
          <span className="ip-seg" role="group" aria-label="칸 수">
            {([2, 3] as const).map((n) => (
              <button key={n} type="button" className={cols === n ? 'on' : ''} aria-pressed={cols === n} onClick={() => setCols(n)} title={n === 2 ? '크게 (한 줄에 둘)' : '한 줄에 셋'}>
                {n === 2 ? '▦ 크게' : '▦ 작게'}
              </button>
            ))}
          </span>
          <button type="button" className="ip-x" onClick={onClose} title="닫기 (Esc)" aria-label="닫기">
            ✕
          </button>
        </div>
        <div ref={body} className="ip-body">
          <div className="fp-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="listbox" aria-label="카메라 움직임">
            {items.map((m) => {
              const live = hover === m.name || cur === m.name;
              return (
                <div
                  key={m.name}
                  role="option"
                  data-name={m.name}
                  aria-selected={m.name === cur}
                  className={'gal-card fp-card' + (m.name === cur ? ' on' : '') + (m.name === value ? ' now' : '')}
                  title={m.note}
                  onMouseEnter={() => setHover(m.name)}
                  onMouseLeave={() => setHover((h) => (h === m.name ? null : h))}
                  onClick={() => (setCur(m.name), replay(m.name))}
                  onDoubleClick={() => pick(m.name)}
                >
                  <div className="gal-pic" style={{ aspectRatio: `${look.width} / ${look.height}` }}>
                    <CamStage move={m} target={target} bg={bg} img={img} live={live} round={round[m.name] ?? 0} />
                    <button type="button" className="fp-replay" title="처음부터 다시 보기" onClick={(e) => (e.stopPropagation(), setCur(m.name), replay(m.name))}>
                      ↻
                    </button>
                  </div>
                  <div className="gal-meta">
                    <div className="gal-line">
                      <span className="fxv-label">{m.label}</span>
                      <span className="grow" />
                      {m.name === value && <span className="sp-badge fp-now">지금</span>}
                      <span className="sp-badge">{m.time}초</span>
                    </div>
                    <div className="gal-line"><span className="fxv-name">{m.name}</span></div>
                  </div>
                </div>
              );
            })}
          </div>
          {!items.length && <p className="tip ip-empty">찾는 움직임이 없어요.</p>}
        </div>
        <div className="fp-foot">
          <span className="ip-help">↑↓←→ 고르기 · 올리면 움직임 · 누르면 다시 보기 · 두 번 누르기·Enter 넣기 · Esc 닫기</span>
          <span className="grow" />
          <button type="button" className="primary" disabled={!cur} onClick={() => pick(cur)}>
            {cur === value ? '그대로 두기' : `"${curLabel}" 넣기`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
