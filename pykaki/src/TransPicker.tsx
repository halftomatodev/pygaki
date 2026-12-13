// 배경·보이기·숨기기 줄의 "효과" 고르기 창 (세션 34, 격자 창은 2026-12-13 사용자).
// 단추를 누르면 글자 효과 고르기 창(FxPicker)과 같은 틀의 샘플 격자 창이 뜬다. 카드에는 그 줄의 그림(img, 없으면 견본 그림)으로 만든 샘플,
// 마우스를 올리면 움직임. 묶음은 기본(렌파이 전환) / 나타나기([효과] 화면의 그림 효과, 효과 폴더에 있는 것만·숨긴 것은 빠짐) /
// 계속 걸기(보이기 줄만, FEATURE 52: 화면 셰이더를 그 그림에만 계속. 원고 at screen_fx.image_fx("이름")).
// 나타나기와 계속 걸기는 하나씩 같이 고를 수 있어서, 계속 걸기가 있는 창은 눌러도 닫히지 않는다(두 번 누르면 고르고 닫음).
// 보이기 줄이면 [카메라 효과] 탭도 (FEATURE 46): 카메라 움직임 하나를 등장으로 (그 움직임을 하고 제자리에서 멈춤). 그림 효과와 같이 쓸 수 있음
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { effectCatalog, type EffectCard } from './effectsLib';
import { SOURCE_LABEL, samplePicture } from './EffectsView';
import { GalleryCard, ShaderLive, ShaderStill, TransitionLive, TransitionStill } from './FxGallery';
import { screenFxBlocked } from './fx/ScreenFxCanvas';
import { THUMB_WIDTH } from './fx/thumbs';
import { holdFx, shaderEffect } from './fx/textShaders';
import { imageFxCode, parseImageFx } from './stage';
import { shaderInfo, shaderList, shaderOff } from './shader';
import { useGameFolder } from './gameFolder';
import { CAM_ENTER, camMove, camMoves, isEnterMove, isResetMove } from './camera';
import { CamStage } from './CamGallery';
import { useMediaPic } from './ScreensView';

const BASIC: [string, string, string][] = [
  ['', '효과 없음', '전환 없이 바로 나와요'],
  ['dissolve', '서서히', '렌파이 기본 dissolve'],
  ['fade', '검게 페이드', '렌파이 기본 fade: 검게 됐다가 나와요'],
];
const NONE: [string, string, string][] = [['', '없음', '효과 없이 바로 나와요']];

// 그림 하나에 걸면 투명한 곳까지 그림 네모 전체를 칠하는 셰이더 (2026-12-13 렌파이 8.6.1에서 봄)
const BOX_FILL = ['ascii', 'retro_term', 'vhs_crt'];
const COLS_KEY = 'pygaki.transPickerCols';

interface Props {
  value: string | undefined;
  onPick(v: string): void;
  className?: string;
  // 글 상자 그림 효과(FEATURE 28)처럼 렌파이 기본 전환을 못 쓰는 곳: 기본은 [없음] 하나만
  noBasic?: boolean;
  // 보이기 줄의 [카메라 효과] 탭 (플러그인 연결을 켰을 때만). img는 그 줄의 그림 이름 (샘플에 씀)
  cam?: { value: string | undefined; img: string; onPick(name: string): void };
  // 보이기 줄의 계속 걸기 (FEATURE 52, 플러그인 연결을 켰을 때만): 화면 셰이더 이름. ''는 없음
  sfx?: { value: string | undefined; onPick(name: string): void };
  // 그 줄의 그림 이름: 샘플을 이 그림으로 보임 (없으면 견본 그림)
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

// 계속 거는 셰이더의 보일 이름 (게임에 없으면 이름 그대로)
export const sfxLabel = (id: string) => shaderInfo(id)?.label ?? `${id} (이 게임에 없음)`;

export function TransPicker({ value, onPick, className = '', noBasic = false, cam, img, sfx }: Props) {
  const [open, setOpen] = useState(false);
  useGameFolder((f) => f.fxSeq); // 효과를 넣거나 끄면 이름도 다시
  const cur = parseImageFx(value)?.name;
  const basic = noBasic ? NONE : BASIC;
  const curLabel =
    basic.find(([k]) => k === (value ?? ''))?.[1] ??
    (cur ? (effectCatalog().find((c) => c.kind === 'transition' && c.name === cur)?.label ?? cur) : value ?? '바로');
  const camLabel = cam?.value ? (camMove(cam.value)?.label ?? `${cam.value} (파일 없음)`) : '';
  // 단추 글: 나타나기 + 🎥 카메라 + 계속 거는 셰이더. 아무것도 없으면 [효과] (2026-12-09 사용자: '바로' 대신 '효과')
  const parts = [value ? curLabel : '', camLabel ? `🎥 ${camLabel}` : '', sfx?.value ? `${sfxLabel(sfx.value)} · 계속` : ''].filter(Boolean);
  return (
    <div className={'tp ' + className}>
      <button
        className="tp-btn"
        title={'나타나는 방식: 눌러서 샘플을 보며 골라요' + (sfx ? '. [계속 걸기]의 셰이더는 그림이 있는 동안 계속 걸려요' : '') + (cam ? '. [카메라 효과] 탭에서는 카메라 움직임을 하며 나타나게 해요' : '')}
        onClick={() => setOpen(true)}
      >
        {parts.length ? parts.join(' + ') : '효과'} ▾
      </button>
      {open && <TransModal value={value} onPick={onPick} noBasic={noBasic} cam={cam} sfx={sfx} img={img} onClose={() => setOpen(false)} />}
    </div>
  );
}

function TransModal({ value, onPick, noBasic, cam, sfx, img, onClose }: Omit<Props, 'className'> & { onClose(): void }) {
  const basic = noBasic ? NONE : BASIC;
  const fxSeq = useGameFolder((f) => f.fxSeq); // 효과를 넣거나 끄면 목록을 다시 그린다
  const look = useGameFolder((s) => s.look);
  const [tab, setTab] = useState<'fx' | 'cam'>(cam?.value && !value && !sfx?.value ? 'cam' : 'fx');
  const [q, setQ] = useState('');
  const [cols, setCols] = useState<2 | 3>(() => (localStorage.getItem(COLS_KEY) === '2' ? 2 : 3));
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
  useLayoutEffect(() => {
    body.current?.querySelector('.gal-card.on')?.scrollIntoView({ block: 'nearest' });
  }, [tab]);

  const mp = useMediaPic(cam?.img ?? img ?? '');
  const picUrl = mp && !mp.video ? mp.url : null;
  const picture = useLoadedImage(picUrl);
  // 멈춘 그림 (기본 전환·없음·카메라 카드): 그 줄의 그림, 없으면 견본 그림
  const still = useMemo(
    () => picUrl ?? samplePicture(THUMB_WIDTH, Math.round((THUMB_WIDTH * (look.height || 9)) / (look.width || 16)), true, null).toDataURL(),
    [picUrl, look.width, look.height],
  );
  const stillImg = <img src={still} alt="" draggable={false} />;

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (...s: string[]) => words.every((w) => s.join(' ').toLowerCase().includes(w));
  const cur = parseImageFx(value)?.name;
  // 계속 도는 그림 효과(울렁거림 등)는 글 상자 그림 효과(noBasic)에서만
  const cards = effectCatalog().filter((c) => c.kind === 'transition' && c.ready && (c.on || c.name === cur) && (noBasic || !holdFx(shaderEffect(c.name, true))));
  const shaders = sfx ? shaderList().filter((s) => !shaderOff(s.id) || s.id === sfx.value) : [];
  const moves = cam ? camMoves().filter((m) => !isResetMove(m) && !isEnterMove(m)) : [];

  // 계속 걸기가 있으면 고른 뒤에도 창을 둔다 (나타나기와 셰이더를 같이 고르게). 두 번 누르면 고르고 닫음
  const stay = !!sfx;
  const pickTrans = (v: string) => (onPick(v), !stay && onClose());
  const pickCard = (c: EffectCard) => pickTrans(imageFxCode(c.name));
  const pickSfx = (id: string) => sfx?.onPick(id);
  const pickCam = (name: string) => (cam?.onPick(name), !stay && onClose());

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // 창은 body에 그리지만 React 이벤트는 줄·상자로 올라간다
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };
  const grid = (head: string, note: string, items: ReactNode[]) =>
    items.length > 0 && (
      <section key={head}>
        <h4 className="ip-head">{head}<span>{note}</span></h4>
        <div className="fp-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>{items}</div>
      </section>
    );
  const card = (key: string, on: boolean, label: string, name: string, pick: () => void, still: ReactNode, live?: ReactNode, top?: ReactNode, title?: string) => (
    <div key={key} className="tp-cell" title={title} onDoubleClick={() => (pick(), onClose())}>
      <GalleryCard on={on} label={label} name={name} still={still} live={live} top={top ?? (on ? <span className="sp-badge fp-now">지금</span> : undefined)} onPick={pick} />
    </div>
  );

  const fxTab = (
    <>
      {grid('기본', noBasic ? '' : '렌파이에 들어 있는 전환', basic.filter(([k, l]) => hit(k, l)).map(([k, label, title]) =>
        card('b' + k, (value ?? '') === k, label, k || '바로', () => pickTrans(k), stillImg, undefined, undefined, title)))}
      {grid('나타나기', '그림이 나올 때 한 번', cards.filter((c) => hit(c.name, c.label)).map((c) => {
        const fx = shaderEffect(c.name, true);
        const hold = holdFx(fx);
        return card(
          c.name, cur === c.name, c.label + (hold ? ' · 계속' : ''), c.name, () => pickCard(c),
          fx?.kind === 'transition' ? <TransitionStill effect={fx} args={{}} picture={picture} seq={fxSeq} /> : stillImg,
          fx?.kind === 'transition' ? <TransitionLive effect={fx} args={{}} picture={picture} /> : undefined,
          cur === c.name ? <span className="sp-badge fp-now">지금</span> : <span className="sp-badge">{SOURCE_LABEL[c.source]}</span>,
          hold ? c.name + ': 나타난 뒤에도 그 대사가 있는 동안 계속 돌아요' : c.name,
        );
      }))}
      {sfx && grid('계속 걸기', '그림이 있는 동안 계속 · 화면 셰이더를 이 그림에만', [
        ...(hit('없음 none') ? [card('s-', !sfx.value, '없음', 'none', () => pickSfx(''), stillImg, undefined, undefined, '계속 거는 셰이더 없이')] : []),
        ...shaders.filter((s) => hit(s.id, s.label)).map((s) =>
          card(
            's' + s.id, sfx.value === s.id, s.label + (shaderOff(s.id) ? ' (숨김)' : ''), s.id, () => pickSfx(s.id),
            <ShaderStill info={s} args={{}} picture={picture} seq={fxSeq} />,
            !screenFxBlocked(s) && <ShaderLive info={s} args={{}} picture={picture} />,
            sfx.value === s.id ? <span className="sp-badge fp-now">지금</span> : BOX_FILL.includes(s.id) ? <span className="sp-badge" title="투명한 곳까지 그림 네모 전체에 걸려요. 네모난 그림(TV 화면 등)에 알맞아요">네모째</span> : undefined,
            s.id + ': 그림이 있는 동안 계속 걸려요. 값은 게임의 ' + s.id + '_config.rpy 설정대로',
          )),
        ...(sfx.value && !shaderInfo(sfx.value) ? [card('s?', true, sfx.value, '이 게임에 없음', () => pickSfx(sfx.value!), stillImg)] : []),
      ])}
      {!cards.length && !words.length && <p className="tip">게임에 그림 효과가 없어요. pygaki 플러그인의 효과 폴더(ui_kit/effects)를 새 판으로 바꾸면 생겨요.</p>}
    </>
  );
  const camTab = cam && (
    <>
      {grid('카메라 움직임', '그 움직임을 하며 나타나고, 끝나면 제자리', [
        ...(hit('없음') ? [card('c-', !cam.value, '없음', 'none', () => pickCam(''), stillImg, undefined, undefined, '카메라 움직임 없이 나타나요')] : []),
        ...moves.filter((m) => hit(m.name, m.label)).map((m) =>
          card('c' + m.name, cam.value === m.name, m.label, m.name, () => pickCam(m.name), stillImg,
            <div className="tp-cam"><CamStage move={m} values={CAM_ENTER} target="image" img={picUrl} live /></div>,
            cam.value === m.name ? <span className="sp-badge fp-now">지금</span> : <span className="sp-badge">{m.time}초</span>, m.note ?? m.name)),
      ])}
      {!moves.length && <p className="tip">게임의 ui_kit/camera 폴더에 움직임 파일이 없어요.</p>}
      {cam.value && !camMove(cam.value) && <p className="tip">지금 값: {cam.value} (게임에 없는 움직임)</p>}
    </>
  );
  const anyHit = tab === 'cam' && cam
    ? hit('없음') || moves.some((m) => hit(m.name, m.label))
    : basic.some(([k, l]) => hit(k, l)) || cards.some((c) => hit(c.name, c.label)) || (!!sfx && (hit('없음 none') || shaders.some((s) => hit(s.id, s.label))));
  const now = [
    value ? basic.find(([k]) => k === value)?.[1] ?? (cur ? cards.find((c) => c.name === cur)?.label ?? cur : value) : '',
    cam?.value ? '🎥 ' + (camMove(cam.value)?.label ?? cam.value) : '',
    sfx?.value ? sfxLabel(sfx.value) + ' · 계속' : '',
  ].filter(Boolean).join(' + ');

  return createPortal(
    <div
      className="modal-bg ip-bg"
      onMouseDown={(e) => (e.stopPropagation(), e.target === e.currentTarget && onClose())}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="modal ip-modal fp-modal tp-modal nodrag" role="dialog" aria-label="효과 고르기" onKeyDown={onKey}>
        <div className="ip-bar">
          <h3>효과</h3>
          {cam && (
            <span className="ip-seg" role="tablist" aria-label="효과 종류">
              <button type="button" role="tab" aria-selected={tab === 'fx'} className={tab === 'fx' ? 'on' : ''} onClick={() => setTab('fx')}>그림 효과</button>
              <button type="button" role="tab" aria-selected={tab === 'cam'} className={tab === 'cam' ? 'on' : ''} onClick={() => setTab('cam')}>🎥 카메라 효과</button>
            </span>
          )}
          <input ref={search} className="ip-search" value={q} placeholder="찾기 (이름)" onChange={(e) => setQ(e.target.value)} aria-label="효과 찾기" />
          <span className="ip-seg" role="group" aria-label="칸 수">
            {([2, 3] as const).map((n) => (
              <button key={n} type="button" className={cols === n ? 'on' : ''} aria-pressed={cols === n} onClick={() => setCols(n)} title={n === 2 ? '크게 (한 줄에 둘)' : '한 줄에 셋'}>
                {n === 2 ? '▦ 크게' : '▦ 작게'}
              </button>
            ))}
          </span>
          <button type="button" className="ip-x" onClick={onClose} title="닫기 (Esc)" aria-label="닫기">✕</button>
        </div>
        <div ref={body} className="ip-body">
          {tab === 'cam' && cam ? camTab : fxTab}
          {words.length > 0 && !anyHit && <p className="tip ip-empty">찾는 효과가 없어요.</p>}
        </div>
        <div className="fp-foot">
          <span className="ip-help">{stay ? '누르면 고름 (나타나기·계속 걸기를 하나씩 같이) · 두 번 누르면 고르고 닫기 · 올리면 움직임 · Esc 닫기' : '누르면 고르고 닫기 · 올리면 움직임 · Esc 닫기'}</span>
          {stay && <span className="tp-now">{now || '효과 없음'}</span>}
          {stay && <button type="button" className="primary" onClick={onClose}>다 골랐어요</button>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
