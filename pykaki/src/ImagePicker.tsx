// 이미지 넣기 줄의 그림 고르기 창 (2026-12-03 사용자). 예전 오른쪽 칸 아래 작은 격자(BgPick·PicPick)를 바꾼 것.
// 화면 가운데 대화 상자(modal)에 연결한 게임 폴더의 images·movies 그림을 모두 보여 준다.
// 위쪽 막대: 찾기 칸, 캐릭터 드롭다운(고르면 그 캐릭터 그림만, "모든 그림"이면 캐릭터별로 묶어 차례대로),
// [배경] 토글(bg 그림만), [목록 | 갤러리] 보기(이 컴퓨터에 기억), [📂 파일 고르기].
// 찾기 칸에 커서가 있는 채로 ↑↓←→로 고르고 Enter로 넣는다. Esc는 닫기
// 그림 칸의 ✎(또는 F2)로 그림 이름(= 파일 이름)을 바꾼다 (2026-12-04, imageRename.ts). 렌파이에 안 맞는 이름의 파일을 고르면 바로 이름 칸이 열린다
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { pictureOf, picturePath, scanFolder, useGameFolder } from './gameFolder';
import { useStore } from './store';
import { imageGroup } from './stage';
import { desktop } from './desktop';
import { imageOfPath, pickGameFile } from './StageCards';
import { imageNameProblem, offerMaskPrefix, renameImage, suggestImageName } from './imageRename';

type View = 'list' | 'gallery';
const VIEW_KEY = 'pygaki.imagePickerView';
const loadView = (): View => (localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'gallery');

interface Item { name: string; group: string; label: string; once: boolean }
interface Section { key: string; title: string; items: Item[] }

export function ImagePicker({ value, onPick, onClose }: { value: string; onPick: (name: string) => void; onClose: () => void }) {
  const images = useGameFolder((s) => s.media.images);
  const linked = useGameFolder((s) => !!s.name);
  const chars = useStore((s) => s.project.characters);
  const ids = chars.map((c) => c.id);
  const first = value ? imageGroup(value, ids) : null;
  const [view, setView] = useState<View>(loadView);
  const [q, setQ] = useState('');
  // 처음 거르기: 지금 든 그림이 배경이면 [배경], 캐릭터면 그 캐릭터
  const [bgOnly, setBgOnly] = useState(first === 'bg');
  const [who, setWho] = useState<string>(first && typeof first === 'object' ? first.char : '');
  const [cur, setCur] = useState<string | null>(value || null);
  const search = useRef<HTMLInputElement>(null);
  // 이름 바꾸기: 바꾸는 그림, 칸의 글, 안 되는 까닭, 바꾼 뒤 바로 넣을지 (파일 고르기에서 왔을 때)
  const [ren, setRen] = useState<{ name: string; draft: string; err: string | null; thenPick: boolean; busy?: boolean } | null>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => localStorage.setItem(VIEW_KEY, view), [view]);
  useLayoutEffect(() => search.current?.focus(), []);
  // 열 때 폴더를 다시 읽는다 (탐색기로 넣거나 바꾼 그림도 보이게)
  useEffect(() => void (linked && scanFolder().catch(() => {})), []);

  const sections = useMemo<Section[]>(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const item = (n: string): Item => {
      const g = imageGroup(n, ids);
      const rest = n.split(' ').slice(1).join(' ');
      const key = g === 'bg' ? 'bg' : g === 'etc' ? 'etc' : 'c:' + g.char;
      const label = g === 'etc' ? n : rest || '(기본)';
      return { name: n, group: key, label, once: images.includes(n + '_loop') };
    };
    const charName = (id: string) => chars.find((c) => c.id === id)?.name ?? id;
    const all = images.map(item).filter((it) => {
      if (bgOnly && it.group !== 'bg') return false;
      if (!bgOnly && who && it.group !== 'c:' + who) return false;
      const hay = (it.name + ' ' + (it.group.startsWith('c:') ? charName(it.group.slice(2)) : '')).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    // 캐릭터별(대본의 캐릭터 차례) → 배경 → 기타
    const order: [string, string][] = [...chars.map((c) => ['c:' + c.id, c.name] as [string, string]), ['bg', '배경'], ['etc', '기타 그림']];
    return order.map(([key, title]) => ({ key, title, items: all.filter((it) => it.group === key) })).filter((s) => s.items.length);
  }, [images, chars, q, bgOnly, who]);
  const flat = sections.flatMap((s) => s.items);

  // 지금 고른 것이 걸러져 사라지면 첫 그림으로
  useEffect(() => {
    if (!flat.length) return;
    if (!cur || !flat.some((it) => it.name === cur)) setCur(flat[0].name);
  }, [flat.map((it) => it.name).join('|')]);
  useLayoutEffect(() => {
    if (cur) body.current?.querySelector(`[data-name="${CSS.escape(cur)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cur, view]);

  const pick = (n: string) => {
    onPick(n);
    onClose();
    // 투명 영상 꼴인데 이름에 mask_가 없으면 붙일지 묻는다 (그림 이름은 그대로라 고른 값은 안 바뀜)
    const path = picturePath(n);
    if (path) void offerMaskPrefix(path);
  };
  // 갤러리에서 ↑↓는 한 줄(칸 수)만큼. 칸 수는 첫 묶음 격자의 grid-template-columns로 잰다
  const cols = () => {
    if (view === 'list') return 1;
    const g = body.current?.querySelector('.ip-grid') as HTMLElement | null;
    return g ? Math.max(1, getComputedStyle(g).gridTemplateColumns.split(' ').length) : 1;
  };
  const onKey = (e: React.KeyboardEvent) => {
    // 창은 body에 그리지만 React 이벤트는 줄·상자로 올라간다 (상자의 Enter 줄 추가, 단축키 등). 여기서 끊는다
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return onClose();
    }
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'F2' && cur && desktop?.renameMedia) {
      e.preventDefault();
      return startRen(cur);
    }
    const i = Math.max(0, flat.findIndex((it) => it.name === cur));
    const step: Record<string, number> = { ArrowDown: cols(), ArrowUp: -cols() };
    if (view === 'gallery') Object.assign(step, { ArrowRight: 1, ArrowLeft: -1 });
    if (e.key in step && flat.length) {
      e.preventDefault();
      setCur(flat[Math.max(0, Math.min(flat.length - 1, i + step[e.key]))].name);
    } else if (e.key === 'Enter' && cur) {
      e.preventDefault();
      pick(cur);
    }
  };
  const startRen = (name: string, thenPick = false) => {
    const draft = imageNameProblem(name, name, []) ? suggestImageName(name) : name;
    setCur(name);
    setRen({ name, draft, err: imageNameProblem(draft, name, images), thenPick });
  };
  const endRen = () => (setRen(null), setTimeout(() => search.current?.focus(), 0));
  const commitRen = async () => {
    if (!ren || ren.busy) return;
    const next = ren.draft.trim().replace(/\s+/g, ' ');
    const err = next === ren.name ? null : imageNameProblem(next, ren.name, images);
    if (err) return setRen({ ...ren, err });
    setRen({ ...ren, busy: true });
    const fail = await renameImage(ren.name, next);
    if (fail) return setRen({ ...ren, err: fail, busy: false });
    setCur(next);
    if (ren.thenPick) return pick(next);
    endRen();
  };
  const fromFile = () =>
    void pickGameFile('image').then((rel) => {
      if (!rel) return;
      const n = imageOfPath(rel);
      // 렌파이에 안 맞는 이름이면 넣기 전에 이름부터 바꾸게 한다
      if (!desktop?.renameMedia || !imageNameProblem(n, n, [])) return pick(n);
      setQ('');
      setWho('');
      setBgOnly(false);
      startRen(n, true);
    });

  const hasChar = (id: string) => images.some((n) => n.split(' ')[0] === id);
  const empty = !linked
    ? '프로젝트를 연결하면 game/images, movies 폴더의 그림이 여기 나와요.'
    : !images.length
      ? 'images, movies 폴더에 그림·영상이 없어요.'
      : bgOnly
        ? 'images 폴더에 bg로 시작하는 그림이 없어요 (예: "bg room.png").'
        : who
          ? `images 폴더에 "${who}"로 시작하는 그림이 없어요 (예: "${who} smile.png").`
          : '찾는 그림이 없어요.';

  return createPortal(
    <div
      className="modal-bg ip-bg"
      onMouseDown={(e) => (e.stopPropagation(), e.target === e.currentTarget && onClose())}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="modal ip-modal nodrag" role="dialog" tabIndex={-1} style={{ outline: 'none' }} aria-label="그림 고르기" onKeyDown={onKey}>
        <div className="ip-bar">
          <h3>그림 고르기</h3>
          <input ref={search} className="ip-search" value={q} placeholder="찾기 (이름, 캐릭터)" onChange={(e) => setQ(e.target.value)} aria-label="그림 찾기" />
          <select
            className={'ip-who' + (who && !bgOnly ? ' on' : '')}
            value={bgOnly ? '' : who}
            onChange={(e) => (setWho(e.target.value), setBgOnly(false))}
            title="캐릭터를 고르면 그 캐릭터 그림(표정)만 보여요. 모든 그림이면 캐릭터별로 묶어 보여요"
            aria-label="캐릭터"
          >
            <option value="">모든 그림 (캐릭터별)</option>
            {chars.map((c) => (
              <option key={c.id} value={c.id} disabled={!hasChar(c.id)}>
                {c.name}
                {hasChar(c.id) ? '' : ' (그림 없음)'}
              </option>
            ))}
          </select>
          <button type="button" className={'ip-toggle' + (bgOnly ? ' on' : '')} aria-pressed={bgOnly} onClick={() => setBgOnly(!bgOnly)} title="배경 그림(bg로 시작하는 이름)만 보여요">
            🖼 배경
          </button>
          <span className="ip-seg" role="group" aria-label="보기">
            <button type="button" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')} title="목록으로 보기">
              ☰ 목록
            </button>
            <button type="button" className={view === 'gallery' ? 'on' : ''} aria-pressed={view === 'gallery'} onClick={() => setView('gallery')} title="큰 그림으로 보기">
              ▦ 갤러리
            </button>
          </span>
          {desktop?.pickFile && (
            <button type="button" className="ip-file" onClick={fromFile} title="탐색기 창에서 그림·영상 파일을 골라요">
              📂 파일 고르기
            </button>
          )}
          <button type="button" className="ip-x" onClick={onClose} title="닫기 (Esc)" aria-label="닫기">
            ✕
          </button>
        </div>
        {desktop?.pickFile && (
          // 가져오기 전에 이름부터 고치게 한다 (@ 든 이름은 렌파이 자동 등록을 멈추게 했음). 규칙은 imageRename.ts OK와 같음
          <div className="ip-warn" role="note">
            <p>⚠ 그림·영상 파일 이름은 영어 소문자·숫자·_로만 지어 주세요.</p>
            <p>
              <span>쓰면 안 되는 것:</span> <code>{'@  -  .  (  )  [  ]  {  }  #  %  &  !  \''}</code> <span>한글, 대문자</span>
            </p>
            <p>이런 글자가 있으면 탐색기에서 파일 이름을 먼저 바꾼 뒤(파일을 누르고 F2) 가져와 주세요.</p>
          </div>
        )}
        <div ref={body} className={'ip-body ip-' + view}>
          {!sections.length && <p className="tip ip-empty">{empty}</p>}
          {sections.map((s) => (
            <section key={s.key}>
              {sections.length > 1 || (!who && !bgOnly) ? <h4 className="ip-head">{s.title} <span>{s.items.length}</span></h4> : null}
              <div className={view === 'gallery' ? 'ip-grid' : 'ip-rows'} role="listbox" aria-label={s.title}>
                {s.items.map((it) =>
                  ren?.name === it.name ? (
                    <div key={it.name} className="ip-cell">
                      <div className={'ip-item cur ip-renaming'} data-name={it.name}>
                        <Thumb name={it.name} />
                        <input
                          className="ip-ren-in"
                          autoFocus
                          value={ren.draft}
                          disabled={ren.busy}
                          spellCheck={false}
                          aria-label="새 그림 이름"
                          aria-invalid={!!ren.err}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setRen({ ...ren, draft: e.target.value, err: imageNameProblem(e.target.value, ren.name, images) })}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.nativeEvent.isComposing) return;
                            if (e.key === 'Enter') (e.preventDefault(), void commitRen());
                            else if (e.key === 'Escape') (e.preventDefault(), ren.thenPick ? pick(ren.name) : endRen());
                          }}
                          onBlur={() => !ren.busy && !ren.thenPick && endRen()}
                        />
                        <span className={'ip-ren-tip' + (ren.err ? ' bad' : '')}>
                          {ren.err ??
                            (ren.draft.trim().split(/\s+/)[0] === 'bg'
                              ? '배경 그림이 돼요. Enter 바꾸기 · Esc 그만'
                              : '배경으로 쓰려면 bg로 시작 (예: bg room). Enter 바꾸기 · Esc 그만')}
                        </span>
                        {ren.thenPick && <span className="ip-ren-tip">이 이름은 렌파이에 안 맞아서 파일 이름을 바꿔 넣어요 (Esc면 그대로 넣음)</span>}
                      </div>
                    </div>
                  ) : (
                  <div key={it.name} className="ip-cell">
                  <button
                    type="button"
                    role="option"
                    data-name={it.name}
                    aria-selected={it.name === cur}
                    className={'ip-item' + (it.name === cur ? ' cur' : '') + (it.name === value ? ' on' : '')}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setCur(it.name)}
                    onClick={() => pick(it.name)}
                    title={it.once ? `${it.name}: 처음 한 번 틀고 그 뒤로 ${it.name}_loop를 반복해요 (렌파이 8.6부터. 8.5에서는 ${it.name}만 반복)` : it.name}
                  >
                    <Thumb name={it.name} />
                    <span className="ip-label">{it.label}</span>
                    {view === 'list' && <code className="ip-code">{it.name}</code>}
                    {it.once && <em className="ip-tag">한 번 → 반복</em>}
                  </button>
                  {desktop?.renameMedia && (
                    <button type="button" className="ip-ren" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => startRen(it.name)} title="그림 이름(파일 이름) 바꾸기 (F2). 이 이름을 쓰던 대본 줄도 같이 고쳐요" aria-label={it.name + ' 이름 바꾸기'}>
                      ✎
                    </button>
                  )}
                  </div>
                  ),
                )}
              </div>
            </section>
          ))}
        </div>
        <div className="ip-help">↑↓←→ 고르기 · Enter 넣기 · F2 이름 바꾸기 · Esc 닫기{value ? ` · 지금: ${value}` : ''}</div>
      </div>
    </div>,
    document.body,
  );
}

// 보이는 칸만 그림을 읽는다 (그림이 수백 장이어도 열 때 느리지 않게)
function Thumb({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [p, setP] = useState<{ url: string; video: boolean } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return;
    let live = true;
    pictureOf(name).then((v) => live && setP(v));
    return () => void (live = false);
  }, [name, seen]);
  return (
    <span ref={ref} className="ip-thumb checker">
      {p && (p.video ? <video src={p.url + '#t=0.1'} muted preload="metadata" /> : <img src={p.url} alt="" draggable={false} />)}
      {p?.video && <i className="ip-vid">영상</i>}
    </span>
  );
}
