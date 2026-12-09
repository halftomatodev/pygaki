// 카메라 줄 (FEATURE 45) 칸: 대상(화면 전체 / 그림 하나), 움직임, 시간, 움직임 파일의 값 막대, 축 찍기, 다음으로, 작은 미리보기.
// 계산은 camera.ts (게임의 camera.rpy와 같음)
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './store';
import { useGameFolder } from './gameFolder';
import { useMediaPic } from './ScreensView';
import { imageName, lineImage } from './stage';
import type { Line, Project } from './types';
import { CamPicker } from './CamGallery';
import { DescSelect, type DescItem } from './DescSelect';
import { Hint } from './Help';
import { CAM_ENTER, CAM_IDENTITY, CAM_VALUE_LABEL, EASES, camCss, camLook, camPlaceInverse, camPlacePoint, camPlacedCss, type CamPlace, camMove, camMoves, camTime, camValues, camWobble, isEnterMove, type CamLook, type CamParam } from './camera';
import { camExtras, camExtrasDrop } from './camBoil';

type SetLine = (fn: (x: Line) => void, key?: string) => void;

// 대본에서 보이기 줄로 쓰는 그림 태그 (캐릭터 id, 기타 그림 이름 첫 낱말). 배경(bg)은 화면 전체로
function imageTags(p: Project) {
  const tags = new Map<string, string>();
  for (const c of p.characters) tags.set(c.id, c.name || c.id);
  for (const n of p.nodes)
    for (const l of n.lines)
      if (l.type === 'show' && (l.kind ?? 'char') === 'etc') {
        const t = imageName(l).split(' ')[0];
        if (t && !tags.has(t)) tags.set(t, t);
      }
  return [...tags];
}

// 카메라 줄 앞에서 보이던 그림 (미리보기 바탕): 같은 상자에서 이 줄 앞의 마지막 배경, 그림 하나면 그 태그의 마지막 보이기
function shownBefore(p: Project, lineId: string, tag?: string) {
  const box = p.nodes.find((n) => n.lines.some((l) => l.id === lineId));
  if (!box) return { bg: '', img: '', imgLine: null as Line | null, box: '', before: [] as Line[] };
  const at = box.lines.findIndex((l) => l.id === lineId);
  const before = box.lines.slice(0, at);
  // 보이기 줄의 카메라 효과: 그 줄이 보이는 그림 (배경은 그 앞 것)
  const self = box.lines[at];
  if (self.type === 'show') {
    let bg = '';
    for (const l of before) if (l.type === 'scene' || (l.type === 'show' && l.kind === 'bg')) bg = lineImage(l);
    return { bg, img: imageName(self), imgLine: self, box: box.id, before };
  }
  let bg = '', img = '';
  let imgLine: Line | null = null;
  for (const l of before) {
    if (l.type === 'scene' || (l.type === 'show' && l.kind === 'bg')) bg = lineImage(l);
    if (l.type === 'scene') (img = ''), (imgLine = null); // scene은 다른 그림을 지움
    if (tag && l.type === 'show' && imageName(l).split(' ')[0] === tag) (img = imageName(l)), (imgLine = l);
    if (tag && l.type === 'hide' && (l.who === tag || (l.image ?? '').split(' ')[0] === tag)) (img = ''), (imgLine = null);
  }
  return { bg, img, imgLine, box: box.id, before };
}

// 이 줄 앞의 같은 대상 카메라 줄들을 이어서 시작 모습을 만든다 (게임에서 앞 움직임이 끝난 모습에서 이어지는 것과 같게)
function startLook(before: Line[], tag: string | undefined, w: number, h: number): CamLook {
  let look = CAM_IDENTITY;
  for (const l of before) {
    if (l.type === 'scene' && tag) look = CAM_IDENTITY; // 그림 하나 카메라는 scene에서 없어짐
    if (l.type === 'hide' && tag && (l.who === tag || (l.image ?? '').split(' ')[0] === tag)) look = CAM_IDENTITY;
    if (l.type === 'camera' && (l.cam?.tag || undefined) === tag && l.cam?.name) look = camLook(look, camValues(l), 1, w, h);
  }
  return look;
}

const W = 192, H = 108; // 미리보기 칸 (16:9)
const dotAt = ([x, y]: [number, number], k: number) => ({ left: x * k, top: y * k });

// 보이기 줄의 그림 태그 (그림 효과의 카메라 효과는 이 그림에 건다)
export const showTag = (l: Line) => imageName(l).split(' ')[0];

// enter: 보이기 줄의 그림 효과 [카메라 효과] (FEATURE 46)의 세부 값. 고르기는 TransPicker의 탭, 대상은 그 줄의 그림, 다음으로는 보이기 줄 것
export function CamFields({ l, set, nd, firstId, enter }: { l: Line; set: SetLine; nd: string; firstId?: string; enter?: boolean }) {
  const project = useStore((s) => s.project);
  useGameFolder((s) => s.fxSeq); // 게임 폴더를 다시 읽으면 움직임 목록이 바뀜
  const moves = camMoves();
  const mv = camMove(l.cam?.name);
  const tags = useMemo(() => imageTags(project), [project]);
  const tag = enter ? showTag(l) : l.cam?.tag;
  const v = camValues(l);
  const own = moves.filter((m) => !isEnterMove(m));
  const setCam = (fn: (c: NonNullable<Line['cam']>) => void, key?: string) =>
    set((x) => {
      x.cam = { ...(x.cam ?? { name: '' }) };
      fn(x.cam);
      if (x.cam.v && !Object.keys(x.cam.v).length) delete x.cam.v;
    }, key);
  const setVal = (k: string, n: number | null) =>
    setCam((c) => {
      const def = enter && k in CAM_ENTER ? CAM_ENTER[k] : mv?.values[k];
      c.v = { ...(c.v ?? {}) };
      if (n === null || n === def) delete c.v[k];
      else c.v[k] = n;
    }, 'cam' + k + l.id);
  // 카메라 효과면 서서히 나타나기 막대도 (파일에는 없는 값)
  const params: CamParam[] = [...(mv?.params ?? []), ...(enter && mv && !mv.params.some((p) => p.name === 'fade') ? [{ name: 'fade', min: 0, max: 1, label: '서서히 나타나기' }] : [])];
  const hasPivot = params.some((p) => p.name === 'px' || p.name === 'py');
  const [picking, setPicking] = useState(false);
  // 고르기 창 카드 배경: 이 줄 앞의 배경(그림 하나면 그 그림도). 창을 열 때만 읽는다
  const shown = useMemo(() => (picking ? shownBefore(project, l.id, tag) : null), [picking, project, l.id, tag]);
  const bgPic = useMediaPic(shown?.bg ?? '');
  const imgPic = useMediaPic(shown?.img ?? '');

  return (
    <div className="cam-f">
      <div className="sf-row">
        {enter && <span className="cam-enter-name" title={mv?.note}>🎥 {mv ? mv.label : `${l.cam?.name} (파일 없음)`}</span>}
        {!enter && <button type="button" id={firstId} className={nd + ' sf-in cam-pickbtn' + (l.cam?.name ? '' : ' invalid')}
          title={(mv?.note ? mv.note + '\n' : '') + '누르면 움직임을 미리보기로 보며 골라요 (게임의 ui_kit/camera 폴더의 .cam 파일 하나가 움직임 하나)'}
          onClick={() => setPicking(true)}>
          🎥 {mv ? mv.label : l.cam?.name ? `${l.cam.name} (파일 없음)` : own.length ? '움직임 고르기' : '움직임 파일 없음'} <span className="cam-pick-caret">▾</span>
        </button>}
        {enter && l.cam?.name && (
          <button type="button" className={nd + ' fx-x'} title="카메라 효과를 빼요 (그림 효과만)" onClick={() => set((x) => void delete x.cam)}>✕</button>
        )}
        {picking && (
          <CamPicker value={l.cam?.name ?? ''} target={tag ? 'image' : 'screen'} bg={bgPic && !bgPic.video ? bgPic.url : null} img={imgPic && !imgPic.video ? imgPic.url : null}
            onClose={() => setPicking(false)}
            onPick={(name) => name !== l.cam?.name && setCam((c) => {
              c.name = name;
              delete c.v;
              delete c.time;
            })} />
        )}
        {!enter && <select className={nd} value={tag ?? ''} title="화면 전체: 배경과 그림이 다 같이 움직여요(대사창은 그대로). 장면이 바뀌어도 남아요.&#10;그림 하나: 그 그림만 움직여요. 그 그림을 숨기면 없어져요"
          onChange={(e) => setCam((c) => void (e.target.value ? (c.tag = e.target.value) : delete c.tag))}>
          <option value="">화면 전체</option>
          {tags.map(([t, name]) => (
            <option key={t} value={t}>{name}</option>
          ))}
          {tag && !tags.some(([t]) => t === tag) && <option value={tag}>{tag}</option>}
        </select>}
        {(!enter || mv) && <><input type="number" className={nd + ' sf-num sf-sec'} min={0} max={120} step={0.1} placeholder={`${mv?.time ?? 1}초`} title="움직이는 시간 (초). 비우면 움직임 파일의 시간"
          value={l.cam?.time ?? ''}
          onChange={(e) => setCam((c) => {
            const n = Number(e.target.value);
            if (e.target.value.trim() === '' || !Number.isFinite(n)) delete c.time;
            else c.time = Math.max(0, Math.min(120, Math.round(n * 100) / 100));
          }, 'camtime' + l.id)} />
        <span className="tip">초</span></>}
        {!enter && <CamWait l={l} set={set} nd={nd} />}
      </div>
      {mv && (
        <div className="cam-body">
          <div className="cam-knobs">
            {params.filter((p) => p.name !== 'px' && p.name !== 'py').map((p) => (
              <label key={p.name} className="cam-knob" title={CAM_VALUE_LABEL[p.name]}>
                <span>{p.label}</span>
                {p.name === 'ease' ? (
                  <select className={nd} value={Math.round(v.ease ?? 1)} onChange={(e) => setVal('ease', Number(e.target.value))}>
                    {EASES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                  </select>
                ) : p.name === 'sdir' ? (
                  <select className={nd} value={Math.round(v.sdir ?? 0)} onChange={(e) => setVal('sdir', Number(e.target.value))}>
                    <option value={0}>모두</option><option value={1}>가로</option><option value={2}>세로</option>
                  </select>
                ) : (
                  <>
                    <input type="range" min={p.min} max={p.max} step={stepOf(p)} value={v[p.name] ?? 0} onChange={(e) => setVal(p.name, Number(e.target.value))} />
                    <input type="number" className={nd + ' sf-num'} min={p.min} max={p.max} step={stepOf(p)} value={v[p.name] ?? 0}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setVal(p.name, e.target.value.trim() === '' || !Number.isFinite(n) ? null : Math.max(p.min, Math.min(p.max, n)));
                      }} />
                  </>
                )}
              </label>
            ))}
            {!tag && (
              <label className="cam-knob" title="화면을 돌리거나 줄이면 모서리에 빈 곳(검은 곳)이 보여요. 켜면 알아서 조금 키워서 가려요">
                <span>빈 곳 가리기</span>
                <input type="checkbox" checked={(v.cover ?? 1) >= 0.5} onChange={(e) => setVal('cover', e.target.checked ? 1 : 0)} />
              </label>
            )}
          </div>
          <CamPreview l={l} tag={tag} pivot={hasPivot ? (px, py) => setCam((c) => (c.v = { ...(c.v ?? {}), px, py })) : undefined} />
        </div>
      )}
    </div>
  );
}
const stepOf = (p: CamParam) => (p.max - p.min > 20 ? 1 : 0.05);

// 다음으로: 기본은 움직임이 끝나면 (사용자 2026-12-04). 항목마다 설명이 보이는 고르기 (DescSelect)
const CAM_WAITS: DescItem[] = [
  { k: '', label: '움직임이 끝나면', desc: '다 움직인 뒤 다음 줄로. 누르면 끝 모습으로 건너뛰어요' },
  { k: 'now', label: '바로', desc: '움직이는 동안 다음 대사가 같이 나와요' },
  { k: 'click', label: '클릭할 때까지', desc: '움직임을 보여 주고 누를 때까지 멈춰요' },
  { k: 'secs', label: '몇 초 뒤', desc: '그 초만큼 멈춰요. 누르면 넘어가요' },
];
function CamWait({ l, set, nd }: { l: Line; set: SetLine; nd: string }) {
  const k = l.wait === undefined || l.wait === 'end' ? '' : l.wait === false ? 'now' : l.wait === true ? 'click' : 'secs';
  return (
    <>
      <span className="tip">다음으로<Hint text="카메라가 움직이는 동안과 끝난 뒤, 다음 줄(대사)로 언제 넘어갈지 정해요" /></span>
      <DescSelect className={nd} value={k} items={CAM_WAITS} label="다음으로"
        onPick={(t) => set((x) => {
          if (t === 'now') x.wait = false;
          else if (t === 'click') x.wait = true;
          else if (t === 'secs') x.wait = typeof x.wait === 'number' ? x.wait : 2;
          else delete x.wait;
        })} />
      {typeof l.wait === 'number' && (
        <>
          <input type="number" className={nd + ' sf-num sf-sec'} min={0.1} max={600} step={0.1} value={l.wait} title="멈출 초. 누르면 넘어가요"
            onChange={(e) => set((x) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n) && n > 0) x.wait = Math.min(600, Math.round(n * 100) / 100);
            }, 'wait' + l.id)} />
          <span className="tip">초</span>
        </>
      )}
    </>
  );
}

// 작은 미리보기: 이 줄 앞의 배경(그림 하나면 그 그림도)을 게임과 같은 계산으로 움직인다. 누르면 축을 그 자리로
function CamPreview({ l, tag, pivot }: { l: Line; tag?: string; pivot?: (px: number, py: number) => void }) {
  const project = useStore((s) => s.project);
  const shown = useMemo(() => shownBefore(project, l.id, tag), [project, l.id, tag]);
  const bg = useMediaPic(shown.bg);
  const img = useMediaPic(shown.img);
  const look = useGameFolder((s) => s.look);
  const sw = look.width || 1920, sh = look.height || 1080;
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [bgBox, setBgBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => setBgBox(null), [bg?.url]);
  // 그림 하나: 그림 칸 크기 (게임 픽셀, 원래 그림 크기). 그림을 못 읽으면 화면 높이의 3/4 정사각
  const iw = box?.w ?? sh * 0.75, ih = box?.h ?? sh * 0.75;
  // 그림 하나의 자리 (2026-12-04): 게임 안 편집이 stage_layout.rpy에 적은 자리·크기·기울임을 그대로 그린다.
  // 정하는 순서는 게임과 같음: 원고의 at(왼쪽·오른쪽) → (이 상자, 태그) → (태그) → 아래 가운데
  const place: CamPlace = useMemo(() => {
    const at = shown.imgLine?.at;
    const base = { zoom: 1, xzoom: 1, yzoom: 1, angle: 0, y: sh };
    if (at === 'left') return { ...base, x: iw / 2 };
    if (at === 'right') return { ...base, x: sw - iw / 2 };
    const p = tag ? (look.placed[shown.box + '|' + tag] ?? look.placed[tag]) : undefined;
    return p ?? { ...base, x: sw / 2 };
  }, [shown.imgLine, shown.box, tag, look.placed, sw, sh, iw]);
  const w = tag ? iw : sw, h = tag ? ih : sh;
  const v = camValues(l);
  const time = camTime(l);
  const start = useMemo(() => startLook(shown.before, tag, w, h), [shown.before, tag, w, h]);
  // 미리보기 칸 = 게임 화면을 줄인 것. 그림 하나도 게임과 같은 크기·자리
  const k = W / sw;
  const ref = useRef<HTMLDivElement>(null);
  const [t0, setT0] = useState(() => performance.now());
  const key = JSON.stringify([l.cam, w, h]);
  useEffect(() => setT0(performance.now()), [key]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const st = (performance.now() - t0) / 1000;
      const loop = time + 0.8; // 끝난 모습을 잠깐 보여 주고 다시
      const t = st % loop;
      const e = time > 0 ? Math.min(1, t / time) : 1;
      const lk = camLook(start, v, e, w, h);
      const [dx, dy] = camWobble(v, lk, e, t);
      const el = ref.current;
      if (el) {
        el.style.transform = tag ? camPlacedCss(lk, dx, dy, w, h, place, k) : camCss(lk, dx, dy, w, h, (v.cover ?? 1) >= 0.5, k);
        camExtras(el, lk, t, k);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
  useEffect(() => () => camExtrasDrop(ref.current), []);
  const px = v.px ?? 0.5, py = v.py ?? 0.5;
  return (
    <div className="cam-pv" title={pivot ? '누르면 그 자리를 줌·회전의 축으로' : '미리보기 (이 줄 앞의 배경으로)'}
      onClick={(e) => {
        if (!pivot) return;
        const r = e.currentTarget.getBoundingClientRect();
        const round = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;
        if (!tag) return pivot(round((e.clientX - r.left) / r.width), round((e.clientY - r.top) / r.height));
        // 그림 하나: 줄이거나 기울이기 전 그림 안의 자리 (카메라 없이 놓인 그림 기준)
        const kk = r.width / sw;
        const [u, uv] = camPlaceInverse(place, iw, ih, (e.clientX - r.left) / kk, (e.clientY - r.top) / kk);
        pivot(round(u), round(uv));
      }}>
      <div className="cam-pv-stage" ref={tag ? undefined : ref}>
        {/* 배경은 게임처럼 원래 크기로 화면 아래 가운데 (렌파이는 늘리지 않음. 배경 태그는 게임 안 편집 자리도 안 씀).
            크기를 읽기 전에는 칸에 꽉 채워 둠 */}
        {bg && !bg.video && (
          <img className="cam-pv-bg" src={bg.url} alt=""
            style={bgBox ? { width: bgBox.w * k, height: bgBox.h * k, left: ((sw - bgBox.w) / 2) * k, top: (sh - bgBox.h) * k } : { inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            onLoad={(e) => {
              const t = e.currentTarget;
              if (t.naturalWidth && (bgBox?.w !== t.naturalWidth || bgBox?.h !== t.naturalHeight)) setBgBox({ w: t.naturalWidth, h: t.naturalHeight });
            }} />
        )}
        {!bg && !tag && <span className="cam-pv-grid" />}
      </div>
      {tag && (
        <div className="cam-pv-img" ref={ref} style={{ width: iw * k, height: ih * k, left: 0, top: 0, transformOrigin: '50% 50%' }}>
          {img && !img.video ? (
            <img src={img.url} alt="" onLoad={(e) => {
              const t = e.currentTarget;
              if (t.naturalWidth && (box?.w !== t.naturalWidth || box?.h !== t.naturalHeight)) setBox({ w: t.naturalWidth, h: t.naturalHeight });
            }} />
          ) : <span className="cam-pv-ph">{tag}</span>}
        </div>
      )}
      {pivot && <span className="cam-pv-dot" style={tag ? dotAt(camPlacePoint(place, iw, ih, px, py), k) : { left: px * W, top: py * H }} />}
    </div>
  );
}
