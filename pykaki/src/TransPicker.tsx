// 배경·보이기·숨기기 줄의 "나타나는 방식" 고르기 창 (세션 34).
// [효과] 화면의 그림 효과와 같은 목록(effectCatalog)에 샘플을 붙여 보여 준다. 게임의 효과 폴더에 있는 것만 (숨긴 것은 빠짐).
// 샘플은 늘 보임: 그 줄의 그림(img)이 있으면 그 그림으로, 없으면 견본 그림. 효과에 마우스를 올리면 그 그림으로 효과가 돎 (2026-12-10 사용자)
// 보이기 줄이면 [카메라 효과] 탭도 (FEATURE 46): 카메라 움직임 하나를 등장으로 (그 움직임을 하고 제자리에서 멈춤). 그림 효과와 같이 쓸 수 있음
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GooMenu } from './GooMenu';
import { effectCatalog, type EffectCard } from './effectsLib';
import { PictureSample, SAMPLE_WIDTH, SOURCE_LABEL, samplePicture } from './EffectsView';
import { holdFx, shaderEffect } from './fx/textShaders';
import { imageFxCode, parseImageFx } from './stage';
import { useGameFolder } from './gameFolder';
import { CAM_ENTER, camMove, camMoves, isEnterMove, isResetMove } from './camera';
import { CamStage } from './CamGallery';
import { useMediaPic } from './ScreensView';

const BASIC: [string, string, string][] = [
  ['', '효과 없음', '전환 없이 바로 나와요'],
  ['dissolve', '서서히', '렌파이 기본 dissolve'],
  ['fade', '검게 페이드', '렌파이 기본 fade: 검게 됐다가 나와요'],
];

interface Props {
  value: string | undefined;
  onPick(v: string): void;
  className?: string;
  // 글 상자 그림 효과(FEATURE 28)처럼 렌파이 기본 전환을 못 쓰는 곳: 기본은 [없음] 하나만
  noBasic?: boolean;
  // 보이기 줄의 [카메라 효과] 탭 (플러그인 연결을 켰을 때만). img는 그 줄의 그림 이름 (샘플에 씀)
  cam?: { value: string | undefined; img: string; onPick(name: string): void };
  // 그 줄의 그림 이름: 그림 효과 샘플을 이 그림으로 보임 (없으면 견본 그림)
  img?: string;
}

// 그림 주소를 다 읽은 그림으로 (효과 샘플 캔버스에 그리려고)
function useLoadedImage(url: string | null): HTMLImageElement | null {
  const [el, setEl] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) return setEl(null);
    let live = true;
    const im = new Image();
    im.onload = () => live && setEl(im);
    im.onerror = () => live && setEl(null);
    im.src = url;
    return () => void (live = false);
  }, [url]);
  return el;
}

const NONE: [string, string, string][] = [['', '없음', '효과 없이 바로 나와요']];

export function TransPicker({ value, onPick, className = '', noBasic = false, cam, img }: Props) {
  const basic = noBasic ? NONE : BASIC;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'fx' | 'cam'>('fx');
  const [camHover, setCamHover] = useState<string | null>(null);
  const camPic = useMediaPic(open ? (cam?.img ?? img ?? '') : '');
  const picUrl = camPic && !camPic.video ? camPic.url : null;
  const picEl = useLoadedImage(picUrl);
  const look = useGameFolder((s) => s.look);
  // 아무 효과도 안 돌 때 보이는 멈춘 그림 (그림이 없으면 견본 그림)
  const still = useMemo(
    () => (open ? picUrl ?? samplePicture(SAMPLE_WIDTH, Math.round((SAMPLE_WIDTH * (look.height || 9)) / (look.width || 16)), true, null).toDataURL() : ''),
    [open, picUrl, look.width, look.height],
  );
  const stillBox = (note: string) => (
    <div className="tp-cam tp-still" style={{ aspectRatio: `${look.width || 16} / ${look.height || 9}` }}>
      {still && <img src={still} alt="" />}
      <span className="tp-note">{note}</span>
    </div>
  );
  const moves = open && cam ? camMoves().filter((m) => !isResetMove(m) && !isEnterMove(m)) : [];
  const camNow = cam?.value ? camMove(cam.value) : undefined;
  const camLabel = cam?.value ? (camNow?.label ?? `${cam.value} (파일 없음)`) : '';
  const [hover, setHover] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ left: number; top: number; maxH: number } | null>(null);
  useGameFolder((f) => f.fxSeq); // 효과를 넣거나 끄면 목록을 다시 그린다
  const cards = open ? effectCatalog().filter((c) => c.kind === 'transition') : [];
  // 계속 도는 효과(울렁거림 등)는 글 상자 그림 효과(noBasic)에서만
  const ready = cards.filter((c) => c.ready && c.on && (noBasic || !holdFx(shaderEffect(c.name, true))));

  const cur = parseImageFx(value)?.name;
  const curLabel =
    basic.find(([k]) => k === (value ?? ''))?.[1] ??
    (cur ? (effectCatalog().find((c) => c.kind === 'transition' && c.name === cur)?.label ?? cur) : value ?? '바로');

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);

  // 칸 밖으로 잘리지 않게 창 위에 띄운다 (단추 아래, 모자라면 위로)
  const toggle = () => {
    if (open) return setOpen(false);
    const r = box.current!.getBoundingClientRect();
    const W = 280;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const maxH = Math.min(520, Math.max(below, above));
    const top = below >= Math.min(520, above) ? r.bottom + 4 : Math.max(8, r.top - 4 - maxH);
    setAt({ left, top, maxH });
    setTab(cam?.value && !value ? 'cam' : 'fx');
    setCamHover(null);
    setOpen(true);
  };
  const pick = (v: string) => {
    onPick(v);
    setOpen(false);
  };
  const pickCard = (c: EffectCard) => pick(imageFxCode(c.name));
  const pickCam = (name: string) => {
    cam?.onPick(name);
    setOpen(false);
  };
  const camShow = camMove(camHover ?? cam?.value);

  // 샘플: 마우스를 올린 효과, 없으면 지금 고른 효과
  const show = hover ?? cur ?? null;
  const fx = show ? shaderEffect(show, true) : undefined;
  const row = (key: string, label: string, tag: string, on: boolean, click: () => void, title?: string, name?: string) => (
    <button key={key} className={'tp-item' + (on ? ' on' : '')} title={title} onMouseEnter={() => setHover(name ?? null)} onClick={click}>
      <span className="tp-label">{label}</span>
      <span className="sp-badge">{tag}</span>
    </button>
  );

  return (
    <div className={'tp ' + className} ref={box}>
      <button ref={btn} className="tp-btn" title={'나타나는 방식: 눌러서 [효과] 화면의 그림 효과 가운데서 골라요' + (cam ? '. [카메라 효과] 탭에서는 줌·팬·틸트·회전 같은 카메라 움직임을 하며 나타나게 해요' : '')} onClick={toggle}>
        {/* 아무 효과도 안 골랐으면 [효과], 카메라만 골랐으면 [🎥 팬] (2026-12-09 사용자: '바로' 대신 '효과') */}
        {!value ? (camLabel ? `🎥 ${camLabel}` : '효과') : curLabel + (camLabel ? ` + 🎥 ${camLabel}` : '')} ▾
      </button>
      {open && at && createPortal(
        <div className="tp-pop" ref={pop} style={{ left: at.left, top: at.top, maxHeight: at.maxH }} onMouseLeave={() => setHover(null)}>
          <GooMenu anchor={btn.current} ready />
          {cam && (
            <div className="tp-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'fx'} className={tab === 'fx' ? 'on' : ''} onClick={() => setTab('fx')}>그림 효과</button>
              <button type="button" role="tab" aria-selected={tab === 'cam'} className={tab === 'cam' ? 'on' : ''} onClick={() => setTab('cam')}>🎥 카메라 효과</button>
            </div>
          )}
          {tab === 'cam' && cam ? (
            <>
              <div className="tp-sample">
                {camShow ? (
                  <div className="tp-cam" style={{ aspectRatio: `${look.width || 16} / ${look.height || 9}` }}>
                    <CamStage key={camShow.name} move={camShow} values={CAM_ENTER} target="image" img={picUrl} live />
                  </div>
                ) : (
                  stillBox('움직임에 마우스를 올리면 이 그림이 그렇게 움직이며 나타나요')
                )}
              </div>
              <div className="tp-list" onMouseLeave={() => setCamHover(null)}>
                <button className={'tp-item' + (!cam.value ? ' on' : '')} title="카메라 움직임 없이 나타나요" onMouseEnter={() => setCamHover(null)} onClick={() => pickCam('')}>
                  <span className="tp-label">없음</span>
                </button>
                <div className="tp-sub">카메라 움직임을 하며 나타나기 · 끝나면 제자리</div>
                {!moves.length && <p className="tip">게임의 ui_kit/camera 폴더에 움직임 파일이 없어요.</p>}
                {moves.map((m) => (
                  <button key={m.name} className={'tp-item' + (cam.value === m.name ? ' on' : '')} title={m.note ?? m.name} onMouseEnter={() => setCamHover(m.name)} onClick={() => pickCam(m.name)}>
                    <span className="tp-label">{m.label}</span>
                    <span className="sp-badge">{m.time}초</span>
                  </button>
                ))}
                {cam.value && !camNow && <p className="tip">지금 값: {cam.value} (게임에 없는 움직임)</p>}
              </div>
            </>
          ) : (<>
          <div className="tp-sample">
            {fx?.kind === 'transition' ? (
              <PictureSample key={fx.name} effect={fx} args={{}} time={fx.time} picture={picEl} onReplay={() => setHover((h) => h)} />
            ) : (
              stillBox(show === null ? '효과에 마우스를 올리면 이 그림으로 샘플이 돌아요' : '렌파이 기본 전환이에요')
            )}
          </div>
          <div className="tp-list">
            <div className="tp-sub">기본</div>
            {basic.map(([k, label, title]) => row('b' + k, label, '렌파이', (value ?? '') === k, () => pick(k), title))}
            <div className="tp-sub">그림 효과</div>
            {!ready.length && <p className="tip">게임에 그림 효과가 없어요.</p>}
            {ready.map((c) => (holdFx(shaderEffect(c.name, true))
              ? row(c.name, c.label + ' · 계속', SOURCE_LABEL[c.source], cur === c.name, () => pickCard(c), c.name + ': 나타난 뒤에도 그 대사가 있는 동안 계속 돌아요', c.name)
              : row(c.name, c.label, SOURCE_LABEL[c.source], cur === c.name, () => pickCard(c), c.name, c.name)))}
            {value && !basic.some(([k]) => k === value) && !cur && <p className="tip">지금 값: {value}</p>}
          </div>
          </>)}
        </div>,
        document.body,
      )}
    </div>
  );
}
