// [폴더 관리] 화면 (데스크톱 앱만). 예전 툴바 [폴더 관리 ▾] 메뉴를 상단 탭으로 올린 것.
// 왼쪽 탭: 대본 편집기의 기능마다 쓰는 폴더 (찾기 칸으로 걸러짐, ↑↓로 고르기)
// 가운데: 고른 폴더의 파일을 탐색기 없이 미리 봄. 그림은 작은 그림, 소리는 ▶ 듣기, 영상은 첫 장면(mask_는 투명하게),
//         글꼴은 견본 글자. 안의 폴더는 눌러서 들어감
// 오른쪽: 고른 파일의 크기·그림 크기·길이·전체 경로, [탐색기에서 보기]. 게임 폴더 밖(세이브, 앱 설정)은 경로와 [탐색기로 열기]만
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from './Card';
import { Resizer } from './Resizer';
import { desktop, projectInfo } from './desktop';
import { useStore } from './store';
import { MaskMovie } from './maskVideo/MaskMovie';
import { looksSideMask } from './maskVideo/detect';
import { offerMaskPrefix } from './imageRename';

interface Place {
  id: string;
  icon: string;
  title: string;
  rel?: string; // 프로젝트 폴더 기준 ('' = 프로젝트). 없으면 place
  place?: 'appSettings' | 'renpySaves'; // 프로젝트 밖
  use: string; // 이 폴더를 쓰는 기능
  sec: string;
}

const PLACES: Place[] = [
  { sec: '프로젝트', id: 'project', icon: '📁', title: '프로젝트 폴더', rel: '', use: '대본 파일(.flow.json), 오류 기록(traceback.txt, log.txt)' },
  { sec: '프로젝트', id: 'game', icon: '🎮', title: 'game 폴더', rel: 'game', use: '내보낸 원고(script_flow.rpy), 화면(pykaki_screens.rpy), 게임 설정' },
  { sec: '그림과 소리', id: 'images', icon: '🖼', title: '그림', rel: 'game/images', use: '배경(bg), 캐릭터, 기타 그림. 대사·선택지 뒤 그림' },
  { sec: '그림과 소리', id: 'movies', icon: '🎞', title: '영상', rel: 'game/movies', use: '대사·선택지 뒤 영상(webm). 밖에서 고른 영상을 여기로 복사' },
  { sec: '그림과 소리', id: 'audio', icon: '🎵', title: '음악, 효과음', rel: 'game/audio', use: '음악·효과음 줄, 대사 소리' },
  { sec: '그림과 소리', id: 'voice', icon: '🎙', title: '음성', rel: 'game/audio/voice', use: '대사 음성 (이름 규칙: 캐릭터_label_번호, 내레이션은 narrator_label_번호)' },
  { sec: '꾸미기', id: 'fonts', icon: '🔤', title: '글꼴', rel: 'game/fonts', use: '대사·이름·선택지 글꼴' },
  { sec: '꾸미기', id: 'gui', icon: '🧩', title: 'UI 그림 (gui)', rel: 'game/gui', use: '대사창(textbox.png), 이름 칸, 버튼 그림' },
  { sec: '꾸미기', id: 'cursor', icon: '🖱', title: '커서 그림', rel: 'game/gui/cursor', use: '상자의 커서 (폴더 하나가 커서 하나)' },
  { sec: '꾸미기', id: 'ctc', icon: '⏳', title: '클릭 대기 그림', rel: 'game/gui/ctc', use: '상자의 클릭 대기 표시 (폴더 하나가 표시 하나)' },
  { sec: '꾸미기', id: 'effects', icon: '✨', title: '글자 효과, 그림 전환', rel: 'game/ui_kit/effects', use: '[효과] 탭의 효과 파일(.glsl)' },
  { sec: '꾸미기', id: 'shaders', icon: '🌈', title: '화면 셰이더', rel: 'game/screen_fx', use: '[셰이더] 탭의 화면 효과' },
  { sec: '기록', id: 'saves', icon: '💾', title: '렌파이 세이브', place: 'renpySaves', use: '게임의 세이브, 설정 (게임을 한 번 켜면 생김)' },
  { sec: '기록', id: 'app', icon: '⚙', title: 'pygaki 앱 설정', place: 'appSettings', use: '앱 설정, 창 자리' },
];

type Kind = 'image' | 'audio' | 'video' | 'font' | 'dir' | 'other';
const EXT: Record<string, Kind> = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', avif: 'image', gif: 'image', bmp: 'image',
  ogg: 'audio', opus: 'audio', mp3: 'audio', wav: 'audio', flac: 'audio',
  webm: 'video', ogv: 'video', mp4: 'video', mkv: 'video', m4v: 'video', mov: 'video',
  ttf: 'font', otf: 'font', ttc: 'font', woff: 'font', woff2: 'font',
};
const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp',
  ogg: 'audio/ogg', opus: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac',
  webm: 'video/webm', ogv: 'video/ogg', mp4: 'video/mp4', mkv: 'video/x-matroska', m4v: 'video/mp4', mov: 'video/quicktime',
  ttf: 'font/ttf', otf: 'font/otf', ttc: 'font/collection', woff: 'font/woff', woff2: 'font/woff2',
};
const extOf = (n: string) => (n.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();
const kindOf = (n: string): Kind => EXT[extOf(n)] ?? 'other';
const isMask = (n: string) => /^mask_/i.test(n) && kindOf(n) === 'video';
const ICON: Record<Kind, string> = { image: '🖼', audio: '🎵', video: '🎞', font: '🔤', dir: '📁', other: '📄' };
// 렌파이가 쓰는 파일만 앞에. 개발용·백업·컴파일 파일은 맨 뒤로
const quiet = (n: string) => /\.(rpyc|rpymc|bak|pykaki-tmp)$/i.test(n) || n.startsWith('.');

interface Entry {
  name: string;
  rel: string; // 프로젝트 기준
  kind: Kind;
}
interface Meta {
  size?: number;
  mtime?: number;
  w?: number;
  h?: number;
  secs?: number;
}

const join = (a: string, b: string) => (!b ? a : a ? a + '/' + b : b);
const human = (n?: number) => (n === undefined ? '' : n < 1024 ? `${n}B` : n < 1048576 ? `${(n / 1024).toFixed(0)}KB` : `${(n / 1048576).toFixed(1)}MB`);
const clock = (s?: number) => (s === undefined || !isFinite(s) ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

// 파일 → 브라우저 주소. 화면을 떠나거나 폴더를 다시 읽으면 풂
const urlCache = new Map<string, Promise<string | null>>();
function urlOf(rel: string): Promise<string | null> {
  let p = urlCache.get(rel);
  if (!p) {
    p = desktop!
      .read(rel)
      .then((b) => (b ? URL.createObjectURL(new Blob([b as BlobPart], { type: MIME[extOf(rel)] ?? '' })) : null))
      .catch(() => null);
    urlCache.set(rel, p);
  }
  return p;
}
function dropUrls() {
  for (const p of urlCache.values()) void p.then((u) => u && URL.revokeObjectURL(u));
  urlCache.clear();
}

// 글꼴 파일은 한 번만 등록
const fontFams = new Map<string, Promise<string | null>>();
let famSeq = 0;
function famOf(rel: string) {
  let p = fontFams.get(rel);
  if (!p) {
    p = urlOf(rel).then(async (u) => {
      if (!u) return null;
      const fam = 'pk-folder-' + famSeq++;
      try {
        document.fonts.add(await new FontFace(fam, `url(${u})`).load());
        return fam;
      } catch {
        return null;
      }
    });
    fontFams.set(rel, p);
  }
  return p;
}

// 보이게 됐을 때만 읽음 (폴더에 그림이 많아도 가볍게)
function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true), { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

function useUrl(rel: string | null, on = true) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setUrl(null);
    if (rel && on) void urlOf(rel).then((u) => live && setUrl(u));
    return () => void (live = false);
  }, [rel, on]);
  return url;
}

// 소리 하나만 동시에
const player = typeof Audio !== 'undefined' ? new Audio() : null;
function usePlaying() {
  const [rel, setRel] = useState<string | null>(null);
  useEffect(() => {
    if (!player) return;
    const end = () => setRel(null);
    player.addEventListener('ended', end);
    player.addEventListener('pause', end);
    return () => {
      player.removeEventListener('ended', end);
      player.removeEventListener('pause', end);
      player.pause();
    };
  }, []);
  const toggle = async (r: string) => {
    if (!player) return;
    if (rel === r) return void player.pause();
    const u = await urlOf(r);
    if (!u) return;
    player.src = u;
    await player.play().catch(() => {});
    setRel(r);
  };
  return [rel, toggle] as const;
}

export function FolderView() {
  const [q, setQ] = useState('');
  const [placeId, setPlaceId] = useState('images');
  const [sub, setSub] = useState(''); // 고른 폴더 안으로 들어간 경로 (폴더 기준)
  const [exists, setExists] = useState<Record<string, { exists: boolean; path?: string }>>({});
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [meta, setMeta] = useState<Record<string, Meta>>({});
  const [root, setRoot] = useState('');
  const [reload, setReload] = useState(0);
  // 이름을 바꾼 뒤 다시 읽고 나서 고를 파일
  const selectAfter = useRef<string | null>(null);
  const [playing, toggle] = usePlaying();
  const navRef = useRef<HTMLDivElement>(null);

  const t = q.trim().toLowerCase();
  const list = PLACES.filter((p) => !t || (p.title + p.use + (p.rel ?? '')).toLowerCase().includes(t));
  const place = PLACES.find((p) => p.id === placeId)!;
  const dirRel = place.rel === undefined ? null : join(place.rel, sub);

  useEffect(() => () => dropUrls(), []);
  useEffect(() => void projectInfo().then((i) => setRoot(i.project)), []);

  // 폴더가 있는지
  useEffect(() => {
    let live = true;
    void Promise.all(
      PLACES.map(async (p): Promise<[string, { exists: boolean; path?: string }]> => {
        if (p.place) {
          const r = await desktop!.placeInfo?.(p.place).catch(() => null);
          return [p.id, r ? { exists: r.exists, path: r.path } : { exists: false }];
        }
        const st = await desktop!.stat(p.rel!).catch(() => null);
        return [p.id, { exists: !!st?.dir }];
      }),
    ).then((r) => live && setExists(Object.fromEntries(r)));
    return () => void (live = false);
  }, [reload]);

  // 고른 폴더 읽기
  useEffect(() => {
    let live = true;
    setEntries(null);
    setSel(null);
    if (dirRel === null) return;
    void desktop!.list(dirRel).then((l) => {
      if (!live) return;
      const es = (l ?? []).map((e) => ({ name: e.name, rel: join(dirRel, e.name), kind: e.dir ? 'dir' : kindOf(e.name) }) as Entry);
      es.sort((a, b) => Number(b.kind === 'dir') - Number(a.kind === 'dir') || Number(quiet(a.name)) - Number(quiet(b.name)) || a.name.localeCompare(b.name, undefined, { numeric: true }));
      setEntries(es);
      if (selectAfter.current && es.some((e) => e.rel === selectAfter.current)) setSel(selectAfter.current);
      selectAfter.current = null;
    });
    return () => void (live = false);
  }, [dirRel, reload]);

  // 파일이 바뀌면 (게임이나 탐색기에서) 그 폴더만 다시
  useEffect(() => {
    if (!desktop || dirRel === null) return;
    let timer = 0;
    const off = desktop.onChange((rel) => {
      const parent = rel.split('/').slice(0, -1).join('/');
      if (parent !== dirRel) return;
      urlCache.get(rel)?.then((u) => u && URL.revokeObjectURL(u));
      urlCache.delete(rel);
      clearTimeout(timer);
      timer = window.setTimeout(() => setReload((n) => n + 1), 300);
    });
    return () => (off(), clearTimeout(timer));
  }, [dirRel]);

  const choose = (id: string) => {
    setPlaceId(id);
    setSub('');
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const i = list.findIndex((p) => p.id === placeId);
    if (e.key === 'ArrowDown') choose(list[(i + 1) % list.length]?.id ?? placeId);
    else if (e.key === 'ArrowUp') choose(list[(i - 1 + list.length) % list.length]?.id ?? placeId);
    else return;
    e.preventDefault();
  };

  const openPlace = async () => {
    const err = place.place ? await desktop!.openPlace?.(place.place) : await desktop!.openFolder(dirRel!, true);
    if (err) useStore.getState().say(`${place.title}: ${err}`);
    else setReload((n) => n + 1);
  };

  const fullPath = (rel: string) => (root ? (root + (rel ? '\\' + rel.split('/').join('\\') : '')) : rel);
  const crumbs = sub ? sub.split('/') : [];
  const files = entries?.filter((e) => e.kind !== 'dir') ?? [];
  const selEntry = entries?.find((e) => e.rel === sel) ?? null;
  const counts = useMemo(() => {
    const c: Partial<Record<Kind, number>> = {};
    for (const e of entries ?? []) c[e.kind] = (c[e.kind] ?? 0) + 1;
    return c;
  }, [entries]);

  return (
    <div className="sp-view fxv fdv">
      <nav className="sp-nav fdv-nav" ref={navRef} onKeyDown={key}>
        <input className="fxv-find fdv-find" value={q} placeholder="폴더 찾기" spellCheck={false} onChange={(e) => setQ(e.target.value)} />
        {list.map((p, i) => (
          <div key={p.id} style={{ display: 'contents' }}>
            {(i === 0 || list[i - 1].sec !== p.sec) && <div className="fdv-sec">{p.sec}</div>}
            <button className={'sp-nav-item fdv-item' + (p.id === placeId ? ' on' : '') + (exists[p.id] && !exists[p.id].exists ? ' missing' : '')} title={p.use} onClick={() => choose(p.id)}>
              <span className="fdv-icon">{p.icon}</span>
              <span className="fdv-title">{p.title}</span>
              {exists[p.id] && !exists[p.id].exists && <span className="sp-badge">없음</span>}
            </button>
          </div>
        ))}
        {!list.length && <p className="tip">맞는 폴더가 없어요</p>}
      </nav>

      <div className="fxv-list fdv-main">
        <div className="fxv-bar">
          <b className="fdv-head">{place.icon} {place.title}</b>
          {dirRel !== null && (
            <span className="fdv-crumbs">
              <button className={'fdv-crumb' + (sub ? '' : ' on')} onClick={() => setSub('')}>{place.rel || '/'}</button>
              {crumbs.map((c, i) => (
                <span key={i}>
                  {' / '}
                  <button className={'fdv-crumb' + (i === crumbs.length - 1 ? ' on' : '')} onClick={() => setSub(crumbs.slice(0, i + 1).join('/'))}>{c}</button>
                </span>
              ))}
            </span>
          )}
          <span className="grow" />
          {dirRel !== null && <button onClick={() => (dropUrls(), setReload((n) => n + 1))} title="폴더를 다시 읽어요">다시 읽기</button>}
          <button onClick={() => void openPlace()} title="이 폴더를 탐색기로 열어요 (game 안 폴더가 없으면 만들어요)">탐색기로 열기</button>
        </div>
        <p className="tip fdv-use">{place.use}</p>

        <div className="fxv-cards fdv-cards">
          {dirRel === null ? (
            <div className="fov-empty">
              <div className="fov-empty-icon">{place.icon}</div>
              <p>게임 폴더 밖에 있는 자리라서 미리보기는 없어요. [탐색기로 열기]로 열어요.</p>
              {exists[place.id]?.path && <code className="fdv-path">{exists[place.id].path}</code>}
              {exists[place.id] && !exists[place.id].exists && <p className="tip">아직 없어요</p>}
            </div>
          ) : entries === null ? (
            <p className="tip">읽는 중…</p>
          ) : !entries.length ? (
            <div className="fov-empty">
              <div className="fov-empty-icon">{place.icon}</div>
              <p>{exists[place.id]?.exists === false && !sub ? '아직 이 폴더가 없어요. [탐색기로 열기]를 누르면 만들고 열어요.' : '빈 폴더예요.'}</p>
            </div>
          ) : (
            <>
              <p className="tip fdv-count">
                {(['dir', 'image', 'video', 'audio', 'font', 'other'] as Kind[])
                  .filter((k) => counts[k])
                  .map((k) => `${ICON[k]} ${counts[k]}`)
                  .join('  ')}
              </p>
              <div className="fdv-grid">
                {entries.map((e) => (
                  <Tile
                    key={e.rel}
                    e={e}
                    on={sel === e.rel}
                    playing={playing === e.rel}
                    onMeta={(m) => setMeta((o) => ({ ...o, [e.rel]: { ...o[e.rel], ...m } }))}
                    onClick={() => (e.kind === 'dir' ? setSub(join(sub, e.name)) : setSel(e.rel))}
                    onPlay={() => void toggle(e.rel)}
                  />
                ))}
              </div>
              {!files.length && <p className="tip">파일 없이 폴더만 있어요. 눌러서 들어가요.</p>}
            </>
          )}
        </div>
      </div>

      <Resizer size="fxSideW" grow={-1} className="right" />
      <div className="fxv-side">
        {selEntry ? (
          <Detail
            e={selEntry}
            meta={meta[selEntry.rel]}
            full={fullPath(selEntry.rel)}
            playing={playing === selEntry.rel}
            onPlay={() => void toggle(selEntry.rel)}
            onMeta={(m) => setMeta((o) => ({ ...o, [selEntry.rel]: { ...o[selEntry.rel], ...m } }))}
            onRenamed={(rel) => ((selectAfter.current = rel), setReload((n) => n + 1))}
          />
        ) : (
          <Card id="fd-none" title="파일">
            <p className="tip">가운데에서 파일을 누르면 크게 보고, 소리는 들어 볼 수 있어요.</p>
            {dirRel !== null && <code className="fdv-path">{fullPath(dirRel)}</code>}
          </Card>
        )}
      </div>
    </div>
  );
}

function Tile({ e, on, playing, onClick, onPlay, onMeta }: { e: Entry; on: boolean; playing: boolean; onClick: () => void; onPlay: () => void; onMeta: (m: Meta) => void }) {
  const [ref, seen] = useSeen<HTMLButtonElement>();
  const want = seen && (e.kind === 'image' || e.kind === 'video' || e.kind === 'font');
  const url = useUrl(e.kind === 'font' ? null : e.rel, want);
  const [fam, setFam] = useState<string | null>(null);
  useEffect(() => {
    if (e.kind === 'font' && seen) void famOf(e.rel).then(setFam);
  }, [e.kind, e.rel, seen]);
  let view: React.ReactNode = <span className="fdv-big-icon">{ICON[e.kind]}</span>;
  if (e.kind === 'image' && url) view = <img src={url} alt="" draggable={false} onLoad={(ev) => onMeta({ w: ev.currentTarget.naturalWidth, h: ev.currentTarget.naturalHeight })} />;
  else if (e.kind === 'video' && url)
    view = (
      <video
        className={isMask(e.name) ? 'fdv-mask-half' : ''}
        src={url + '#t=0.1'}
        muted
        preload="metadata"
        onLoadedMetadata={(ev) => onMeta({ w: ev.currentTarget.videoWidth >> (isMask(e.name) ? 1 : 0), h: ev.currentTarget.videoHeight, secs: ev.currentTarget.duration })}
      />
    );
  else if (e.kind === 'font' && fam) view = <span className="fdv-font" style={{ fontFamily: fam }}>가Aa</span>;
  return (
    <button ref={ref} className={'fdv-tile' + (on ? ' on' : '') + (quiet(e.name) ? ' quiet' : '')} onClick={onClick} onDoubleClick={() => e.kind !== 'dir' && void desktop!.showFile?.(e.rel)} title={e.kind === 'dir' ? '눌러서 들어가요' : e.name}>
      <span className={'fdv-thumb' + (e.kind === 'image' || isMask(e.name) ? ' checker' : '')}>
        {view}
        {e.kind === 'audio' && (
          <span
            role="button"
            className={'fdv-play' + (playing ? ' on' : '')}
            title={playing ? '멈추기' : '듣기'}
            onClick={(ev) => (ev.stopPropagation(), onPlay())}
          >
            {playing ? '■' : '▶'}
          </span>
        )}
        {e.kind === 'video' && <span className="fdv-tag">{isMask(e.name) ? '투명' : '영상'}</span>}
      </span>
      <span className="fdv-name">{e.name}</span>
    </button>
  );
}

function Detail({ e, meta, full, playing, onPlay, onMeta, onRenamed }: { e: Entry; meta?: Meta; full: string; playing: boolean; onPlay: () => void; onMeta: (m: Meta) => void; onRenamed: (rel: string) => void }) {
  const url = useUrl(e.kind === 'other' ? null : e.rel);
  // 이름에 mask_가 없는데 투명 영상 꼴(왼쪽 색 + 오른쪽 투명도)로 보이는 영상
  const [sideLike, setSideLike] = useState(false);
  // 이 보기의 경로는 프로젝트 기준(game/movies/…), mask_ 붙이기는 game 기준(movies/…)
  const gameRel = e.rel.startsWith('game/') ? e.rel.slice(5) : '';
  useEffect(() => {
    setSideLike(false);
    if (e.kind !== 'video' || isMask(e.name) || !url || !gameRel.startsWith('movies/')) return;
    let live = true;
    void looksSideMask(url).then((r) => live && setSideLike(r));
    return () => void (live = false);
  }, [e.rel, url]);
  const [fam, setFam] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void desktop!.stat(e.rel).then((s) => live && s && onMeta({ size: s.size, mtime: s.mtime }));
    if (e.kind === 'font') void famOf(e.rel).then((f) => live && setFam(f));
    else setFam(null);
    return () => void (live = false);
  }, [e.rel]);
  // 소리 길이
  useEffect(() => {
    if (e.kind !== 'audio' || !url || meta?.secs !== undefined) return;
    const a = new Audio();
    a.preload = 'metadata';
    a.onloadedmetadata = () => onMeta({ secs: a.duration });
    a.src = url;
  }, [e.kind, url]);
  const facts = [
    meta?.w && meta?.h ? `${meta.w}×${meta.h}` : '',
    meta?.secs !== undefined ? clock(meta.secs) : '',
    human(meta?.size),
    meta?.mtime ? new Date(meta.mtime).toLocaleString() : '',
  ].filter(Boolean);
  return (
    <Card id="fd-file" title={<>{ICON[e.kind]} {e.name}</>}>
      <div className={'fdv-detail-view' + (e.kind === 'image' || isMask(e.name) ? ' checker' : '')}>
        {e.kind === 'image' && url && <img src={url} alt="" />}
        {e.kind === 'video' && url && (isMask(e.name) ? <MaskMovie key={url} src={url} maxW={400} /> : <video key={url} src={url} controls loop />)}
        {e.kind === 'audio' && (
          <button className="primary fdv-listen" onClick={onPlay}>{playing ? '■ 멈추기' : '▶ 듣기'}</button>
        )}
        {e.kind === 'font' && fam && (
          <div className="fdv-font-sample" style={{ fontFamily: fam }}>
            <div>가나다 ABC abc 123</div>
            <div className="fdv-font-small">다람쥐 헌 쳇바퀴에 타고파. The quick brown fox.</div>
          </div>
        )}
        {e.kind === 'other' && <span className="fdv-big-icon">{ICON.other}</span>}
      </div>
      {isMask(e.name) && <p className="tip">왼쪽 색 + 오른쪽 투명도로 된 투명 영상이라 투명하게 합쳐서 보여 줘요.</p>}
      {sideLike && (
        <p className="tip">
          왼쪽 색 + 오른쪽 투명도로 된 투명 영상 같아요. 이름 앞에 mask_를 붙여야 렌파이에서 투명하게 나와요.{' '}
          <button onClick={() => void offerMaskPrefix(gameRel).then((rel) => rel !== gameRel && onRenamed('game/' + rel))}>mask_ 붙이기</button>
        </p>
      )}
      {facts.length > 0 && <p className="fdv-facts">{facts.join(' · ')}</p>}
      <code className="fdv-path">{full}</code>
      <div className="fxv-row">
        <button onClick={() => void desktop!.showFile?.(e.rel)} title="탐색기를 열고 이 파일을 골라 둬요">탐색기에서 보기</button>
      </div>
    </Card>
  );
}
