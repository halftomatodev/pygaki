// showpy 화면의 "커서, 클릭 대기(CTC)" 칸 (게임 안 편집기의 custom_ui 탭. 대사 소리·텍스트 속도·퀵메뉴는 게임 안 탭에만).
// 값은 게임이 갖고 있고 여기서는 custom_ui.set으로 보내기만 한다. 저장은 게임이 custom_ui_layout.rpy에.
// 그림 미리보기는 앱이 프로젝트의 game 폴더에서 그림을 직접 읽어 24fps로 돌린다.
import { Hint } from './Help';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { desktop } from './desktop';
import { liveSend, useLive, type CustomUIState, type CustomUIValues, type GameFiles } from './showpyLive';

type Key = keyof CustomUIValues;
type AnimKey = 'ctc' | 'cursor';

const set = (key: Key, value: unknown) => liveSend({ cmd: 'custom_ui.set', key, value });
const reset = (key: Key) => liveSend({ cmd: 'custom_ui.reset', key });

const LABEL: Record<AnimKey, string> = { ctc: '클릭 대기 표시', cursor: '커서' };
const FOLDER: Record<AnimKey, string> = { ctc: 'game/gui/ctc/', cursor: 'game/gui/cursor/' };

export function CustomUIPanel({ cu }: { cu: CustomUIState | null | undefined }) {
  const files = useLive((s) => s.files);
  const [slot, setSlot] = useState<{ key: AnimKey; index: number } | null>(null);

  useEffect(() => {
    if (!files) liveSend({ cmd: 'files' });
  }, [files]);

  if (!cu) return <p className="sp-warn">이 게임에는 커서/대사 소리 기능(custom_ui)이 없어요.</p>;
  if (!cu.ok) return <p className="sp-warn">{cu.why || '지금은 쓸 수 없어요.'}</p>;
  if (!cu.values) return <p className="tip">예전 플러그인이라 여기서 못 고쳐요.</p>;

  const v = cu.values;
  const edited = new Set(cu.edited ?? []);
  const fps = cu.fps ?? 24;
  const max = cu.max_frames ?? 12;
  const needReload = (cu.reload_keys ?? []).some((k) => edited.has(k));

  const Mark = ({ k }: { k: Key }) =>
    edited.has(k) ? (
      <button className="sp-undo" title="이 값의 저장 안 한 변경 되돌리기" onClick={() => reset(k)}>
        ● 되돌리기
      </button>
    ) : null;

  return (
    <div className="sp-cu">
      <section>
        <div className="sp-cu-head">
          <b>미리보기</b>
          <span className="tip">게임 화면과 같은 비율, 같은 속도로 돌려요. 커서는 화면 위에 마우스를 올려 봐요</span>
        </div>
        <Preview v={v} cps={cu.cps ?? 0} fps={fps} screen={cu.screen ?? [1280, 720]} />
      </section>

      {(['ctc', 'cursor'] as AnimKey[]).map((key) => {
        const frames = v[`${key}_frames`];
        const missing = files ? frames.filter((f) => !files.images.includes(f)) : [];
        const hold = v[`${key}_hold`] === 1 ? 1 : 2;
        return (
          <section key={key}>
            <div className="sp-cu-head">
              <label className="sp-check strong">
                <input type="checkbox" checked={v[key]} onChange={(e) => set(key, e.target.checked)} />
                {LABEL[key]}
              </label>
              <Mark k={key} />
              <Mark k={`${key}_frames`} />
              <Mark k={`${key}_hold`} />
              {key === 'cursor' && <Mark k="cursor_mode" />}
              {key === 'cursor' && <Mark k="cursor_hotspot" />}
              {key === 'ctc' && <Mark k="ctc_offset" />}
            </div>
            <div className="sp-seg">
              <button className={hold === 1 ? 'on' : ''} onClick={() => set(`${key}_hold`, 1)}>
                1프레임마다
              </button>
              <button className={hold === 2 ? 'on' : ''} onClick={() => set(`${key}_hold`, 2)}>
                2프레임마다
              </button>
            </div>
            <p className="tip">{speedLabel(frames.length, hold, key === 'cursor' && v.cursor_mode === 'hardware' ? HW_FPS : fps)}</p>
            {key === 'ctc' && v.ctc_offset && (
              <div className="sp-row">
                <span className="sp-cu-lab">위치 조정</span>
                <SmallNum value={v.ctc_offset[0]} onSet={(n) => set('ctc_offset', [n, v.ctc_offset![1]])} />
                <SmallNum value={v.ctc_offset[1]} onSet={(n) => set('ctc_offset', [v.ctc_offset![0], n])} />
                <span className="tip">글자와 어긋나 보이면 x, y 픽셀만큼 옮겨요(오른쪽·아래가 +). 게임 화면에 바로 보여요</span>
              </div>
            )}
            {key === 'cursor' && (
              <>
                <div className="sp-seg">
                  <button className={v.cursor_mode !== 'hardware' ? 'on' : ''} onClick={() => set('cursor_mode', 'software')} title="렌파이가 화면에 그려요. 24fps가 정확하고 그림 크기 제한이 없어요">
                    소프트웨어 (24fps)
                  </button>
                  <button className={v.cursor_mode === 'hardware' ? 'on' : ''} onClick={() => set('cursor_mode', 'hardware')} title="운영체제가 그려요. 반응이 가장 빠르지만 초당 20프레임까지만">
                    기본 커서 (최대 20fps)
                  </button>
                </div>
                <div className="sp-row">
                  <span className="sp-cu-lab">클릭 기준점</span>
                  <SmallNum value={v.cursor_hotspot[0]} onSet={(n) => set('cursor_hotspot', [n, v.cursor_hotspot[1]])} />
                  <SmallNum value={v.cursor_hotspot[1]} onSet={(n) => set('cursor_hotspot', [v.cursor_hotspot[0], n])} />
                  <span className="tip">그림 왼쪽 위에서 x, y</span>
                </div>
              </>
            )}
            <div className="sp-slots">
              {Array.from({ length: max }, (_, i) => {
                const on = slot?.key === key && slot.index === i;
                if (i < frames.length)
                  return (
                    <button
                      key={i}
                      className={'sp-slot' + (on ? ' on' : '') + (missing.includes(frames[i]) ? ' missing' : '')}
                      title={`${i + 1}번 칸: ${frames[i]}` + (missing.includes(frames[i]) ? ' (게임 폴더에 없는 그림)' : '')}
                      onClick={() => setSlot({ key, index: i })}
                    >
                      <Thumb path={frames[i]} />
                    </button>
                  );
                if (i === frames.length)
                  return (
                    <button key={i} className={'sp-slot add' + (on ? ' on' : '')} title={`${i + 1}번 칸에 그림 넣기`} onClick={() => setSlot({ key, index: i })}>
                      +
                    </button>
                  );
                return <span key={i} className="sp-slot empty" />;
              })}
            </div>
            <p className="tip">
              <code>{FOLDER[key]}</code>
              <Hint text={`${key === 'cursor' ? 'cursor1.png' : 'ctc1.png'}부터 순서대로, 12장까지, 64×64 권장. 같은 이름으로 덮어쓰면 바로 바뀌어요`} topic="GUI 편집] 화면" />
            </p>
            {missing.length > 0 && (
              <p className="sp-warn">
                게임 폴더에 없는 그림이 {missing.length}장 있어요. <code>{FOLDER[key]}</code>에 넣거나 칸을 눌러 다른 그림으로 바꿔요.
              </p>
            )}
            {slot?.key === key && (
              <Picker
                files={files}
                label={`${LABEL[key]} ${slot.index + 1}번 칸`}
                frames={frames}
                index={slot.index}
                max={max}
                onPick={(path) => {
                  const fr = [...frames];
                  if (slot.index < fr.length) fr[slot.index] = path;
                  else fr.push(path);
                  set(`${key}_frames`, fr.slice(0, max));
                  // 다음 칸으로 (연달아 고를 수 있게)
                  if (slot.index + 1 < max) setSlot({ key, index: Math.min(slot.index + 1, fr.length) });
                  else setSlot(null);
                }}
                onFill={(imgs) => {
                  set(`${key}_frames`, imgs.slice(0, max));
                  setSlot(null);
                }}
                onClear={() => {
                  set(`${key}_frames`, frames.filter((_, i) => i !== slot.index));
                  setSlot(null);
                }}
                onClose={() => setSlot(null)}
              />
            )}
          </section>
        );
      })}

      {needReload && <p className="sp-warn">저장하면 게임을 다시 불러온 뒤 적용돼요.</p>}
    </div>
  );
}

function speedLabel(n: number, hold: number, fps: number) {
  if (!n) return '그림 없음';
  return `초당 ${+(fps / hold).toFixed(2)}장, 한 바퀴 ${((n * hold) / fps).toFixed(2)}초`;
}

function SmallNum({ value, onSet }: { value: number; onSet: (n: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null);
  return (
    <input
      className="sp-small-num"
      type="number"
      step={1}
      value={txt ?? String(value)}
      onFocus={() => setTxt(String(value))}
      onBlur={() => setTxt(null)}
      onChange={(e) => {
        setTxt(e.target.value);
        const n = parseInt(e.target.value, 10);
        if (!Number.isNaN(n)) onSet(n);
      }}
    />
  );
}

// ── 그림 읽기 (game 폴더 기준 경로). 렌파이 압축 파일(.rpa) 안의 그림은 읽지 못해 이름만 보여준다 ──

const urls = new Map<string, Promise<string | null>>();
const MIME: Record<string, string> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', avif: 'image/avif' };

function imageUrl(path: string): Promise<string | null> {
  let p = urls.get(path);
  if (!p) {
    const ext = path.split('.').pop()?.toLowerCase() ?? '';
    p = desktop
      ? desktop.read('game/' + path).then((b) => (b ? URL.createObjectURL(new Blob([b as BlobPart], { type: MIME[ext] ?? 'image/png' })) : null), () => null)
      : Promise.resolve(null);
    urls.set(path, p);
  }
  return p;
}

function useImage(path: string | null) {
  const [url, setUrl] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    imageUrl(path).then((u) => alive && setUrl({ path, url: u }));
    return () => void (alive = false);
  }, [path]);
  return url && url.path === path ? url.url : undefined;
}

export function Thumb({ path }: { path: string }) {
  const url = useImage(path);
  if (url) return <img src={url} alt="" draggable={false} />;
  return <span className="sp-thumb-name">{url === null ? path.split('/').pop() : ''}</span>;
}

// ── 그림 고르기 ──

const dirOf = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

function Picker(props: {
  files: GameFiles | null;
  label: string;
  frames: string[];
  index: number;
  max: number;
  onPick: (path: string) => void;
  onFill: (imgs: string[]) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const { files, frames, index } = props;
  const folders = useMemo(() => {
    const seen = new Map<string, number>();
    for (const f of files?.images ?? []) seen.set(dirOf(f), (seen.get(dirOf(f)) ?? 0) + 1);
    // gui 폴더 먼저, 나머지는 이름 순
    const gui = (d: string) => Number(!(d === 'gui' || d.startsWith('gui/')));
    return [...seen.keys()].sort((a, b) => gui(a) - gui(b) || (a < b ? -1 : a > b ? 1 : 0));
  }, [files]);
  const near = frames[index] ?? frames[frames.length - 1];
  const [folder, setFolder] = useState<string | null>(near !== undefined ? dirOf(near) : null);
  const cur = folder ?? folders[0] ?? null;
  const imgs = (files?.images ?? []).filter((f) => dirOf(f) === cur);

  return (
    <div className="sp-picker">
      <div className="sp-row">
        <b className="grow">그림 고르기 - {props.label}</b>
        <button onClick={() => liveSend({ cmd: 'files' })} title="게임 폴더에 그림을 새로 넣었으면 눌러요">
          목록 새로
        </button>
        <button onClick={props.onClose}>닫기</button>
      </div>
      {!files ? (
        <p className="tip">게임에서 파일 목록을 받는 중...</p>
      ) : !folders.length ? (
        <p className="tip">game 폴더에 그림이 없어요.</p>
      ) : (
        <>
          <div className="sp-folders">
            {folders.map((d) => (
              <button key={d} className={d === cur ? 'on' : ''} onClick={() => setFolder(d)}>
                {d || 'game'}
              </button>
            ))}
          </div>
          <div className="sp-pick-grid">
            {imgs.map((f) => (
              <button key={f} className={f === frames[index] ? 'on' : ''} title={f} onClick={() => props.onPick(f)}>
                <Thumb path={f} />
                <span>{f.split('/').pop()}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="sp-row">
        <button disabled={!imgs.length} onClick={() => props.onFill(imgs)}>
          이 폴더 통째로 넣기 (최대 {props.max}장)
        </button>
        <button disabled={index >= frames.length} onClick={props.onClear}>
          이 칸 비우기
        </button>
      </div>
      {imgs.length > props.max && <p className="tip">이 폴더는 그림이 {imgs.length}장이라 통째로 넣으면 앞의 {props.max}장만 들어가요.</p>}
    </div>
  );
}


// ── 미리보기: 게임 화면 비율의 판에 대사 상자, 클릭 대기 표시, 커서 ──
// [▶ 플레이]를 누르면 글자가 게임의 지금 속도로 나오고, 다 나오면 클릭 대기 표시가 돌고, 커서도 돈다.
// 그림은 게임 화면에서와 같은 크기 비율로 그린다 (판 가로 / 게임 가로). 기본 커서는 렌파이처럼 초당 20프레임.

const SAMPLE = '클릭 대기 표시와 커서가 게임에서 이렇게 돌아요. 가나다라마바사.';
const HW_FPS = 20;

function useFrame(n: number, hold: number, fps: number, on: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || n < 2) return setI(0);
    const t0 = performance.now();
    const id = setInterval(() => setI(Math.floor(((performance.now() - t0) / 1000) * (fps / hold)) % n), 1000 / fps);
    return () => clearInterval(id);
  }, [n, hold, fps, on]);
  return n ? i % n : 0;
}

// 그림의 원래 크기 × scale
function ScaledImg({ path, scale, style }: { path: string; scale: number; style?: React.CSSProperties }) {
  const url = useImage(path);
  const [size, setSize] = useState<[number, number] | null>(null);
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])}
      style={{ ...style, width: size ? size[0] * scale : undefined, height: size ? size[1] * scale : undefined, visibility: size ? 'visible' : 'hidden' }}
    />
  );
}

function Preview({ v, cps, fps, screen }: { v: CustomUIValues; cps: number; fps: number; screen: [number, number] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const [sw, sh] = screen[0] > 0 && screen[1] > 0 ? screen : [1280, 720];
  const scale = w / sw;
  const h = w * (sh / sw);

  const [play, setPlay] = useState(false);
  const [run, setRun] = useState(0);
  const [shown, setShown] = useState(SAMPLE.length);
  useEffect(() => {
    if (!play || !cps) return setShown(SAMPLE.length);
    setShown(0);
    const t0 = performance.now();
    const id = setInterval(() => {
      const n = Math.floor(((performance.now() - t0) / 1000) * cps);
      setShown(Math.min(n, SAMPLE.length));
      if (n >= SAMPLE.length) clearInterval(id);
    }, 20);
    return () => clearInterval(id);
  }, [cps, run, play]);
  const done = shown >= SAMPLE.length;

  const hw = v.cursor_mode === 'hardware';
  const ctcI = useFrame(v.ctc_frames.length, v.ctc_hold === 1 ? 1 : 2, fps, play && v.ctc && done);
  const curI = useFrame(v.cursor_frames.length, v.cursor_hold === 1 ? 1 : 2, hw ? HW_FPS : fps, play && v.cursor);
  const [mouse, setMouse] = useState<[number, number] | null>(null);
  const showCursor = v.cursor && v.cursor_frames.length > 0;
  const cur = mouse ?? [w * 0.62, h * 0.38];
  // 기본 커서는 운영체제가 그려서 게임 화면 크기와 상관없이 그림 그대로의 크기
  const curScale = hw ? 1 : scale;
  const ctcFrame = v.ctc && v.ctc_frames.length ? v.ctc_frames[ctcI] : null;

  return (
    <div className="sp-stage-wrap">
      <div
        ref={box}
        className={'sp-stage' + (showCursor ? ' no-cursor' : '')}
        style={{ height: h || undefined }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMouse([e.clientX - r.left, e.clientY - r.top]);
        }}
        onPointerLeave={() => setMouse(null)}
        onClick={() => {
          setPlay(true);
          setRun((r) => r + 1);
        }}
        title="누르면 글자를 처음부터 다시 보여줘요"
      >
        {w > 0 && (
          <div className="sp-stage-box" style={{ height: h * 0.26, padding: `${h * 0.045}px ${w * 0.2}px 0 ${w * 0.2}px`, fontSize: h * 0.034 }}>
            <span className="sp-stage-who" style={{ left: w * 0.2, top: -h * 0.06, fontSize: h * 0.04 }}>
              이름
            </span>
            {SAMPLE.slice(0, shown)}
            {done && ctcFrame && (
              <ScaledImg
                path={ctcFrame}
                scale={scale}
                style={{ verticalAlign: 'text-bottom', position: 'relative', left: (v.ctc_offset?.[0] ?? 0) * scale, top: (v.ctc_offset?.[1] ?? 0) * scale }}
              />
            )}
          </div>
        )}
        {w > 0 && showCursor && (
          <ScaledImg
            path={v.cursor_frames[curI]}
            scale={curScale}
            style={{ position: 'absolute', left: cur[0] - v.cursor_hotspot[0] * curScale, top: cur[1] - v.cursor_hotspot[1] * curScale, pointerEvents: 'none' }}
          />
        )}
        {!play && <span className="sp-stage-hint">▶ 플레이를 누르면 돌아요</span>}
      </div>
      <div className="sp-row">
        {play ? (
          <button onClick={() => setPlay(false)}>■ 멈추기</button>
        ) : (
          <button
            className="primary"
            onClick={() => {
              setPlay(true);
              setRun((r) => r + 1);
            }}
          >
            ▶ 플레이
          </button>
        )}
        <button disabled={!play} onClick={() => setRun((r) => r + 1)}>
          글자 다시
        </button>
        <span className="tip">
          {sw}×{sh} 화면 · 글자 {cps ? `1초에 ${cps}글자` : '한 번에'}
          {!v.ctc && ' · 클릭 대기 표시 꺼짐'}
          {!v.cursor && ' · 커서 꺼짐'}
          {v.cursor && hw && ' · 기본 커서는 초당 20프레임, 그림 크기 그대로'}
        </span>
      </div>
    </div>
  );
}
