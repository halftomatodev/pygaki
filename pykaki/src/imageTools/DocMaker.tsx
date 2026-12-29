// [이미지 편집] ⑧ 서류 제작기 (데스크톱 앱만). 영수증(앞면, 뒷면), 카드전표, 주문서, 복약안내표 꼴의 게임 소품 → 투명 PNG.
// 그리기는 propDoc.ts(끄면 안 되는 장치 설명도 거기), 처음 내용은 docDefaults.ts, 칸 목록은 docForm.ts.
// 약 템플릿과 세트는 DrugShelf.tsx (모음 자료 drugStore.ts, 처음부터 있는 약 drugList.ts).
// 저장: 처음 자리 game/images/docs/doc_<종류>.png. 보관함은 프로젝트 맨 위 .pygaki_docs.json (배포판에서 빠짐).
// 고치던 것은 이 컴퓨터에 기억한다
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { MARK_KEYS, defaults, fixDoc, isKind, type Doc, type Docs, type Rec } from './docDefaults';
import { Emblem, Field, FileBtn, type Put } from './docFields';
import { FX_FIELDS, KINDS, PRESETS, SCHEMA, WM_FIELDS, type FieldDef } from './docForm';
import { EMPTY, ShelfCtx, fixBook, loadPics, type Book } from './drugStore';
import { PropDoc, type DocKind } from './propDoc';

const KEY = 'pygaki-propdoc';
const BOX = '.pygaki_docs.json';
const ZOOMS = [['fit', '전체'], ['width', '폭 맞춤'], ['real', '실제 크기']];

interface State { tab: DocKind; docs: Docs }
interface Kept { name: string; doc: DocKind; thumb: string; data: Doc }
type Part = 'd' | 'fx' | 'wm';

const start = (): State => {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    return readState(o);
  } catch {
    return { tab: 'receipt1', docs: defaults() };
  }
};
function readState(o: any): State {
  const docs = Object.fromEntries(KINDS.map(([k]) => [k, fixDoc(k, o?.docs?.[k])])) as Docs;
  return { tab: isKind(o?.tab) ? o.tab : 'receipt1', docs };
}
const cleanName = (s: string) => s.toLowerCase().replace(/[^a-z0-9_ ]+/g, '').replace(/ +/g, ' ').trimStart();

// 굴림체가 이 컴퓨터에 있는지 (없으면 맑은 고딕으로 찍힘)
let userFont: FontFace | null = null;
function hasGulim() {
  const g = document.createElement('canvas').getContext('2d')!;
  const m = (f: string) => {
    g.font = '72px ' + f;
    return g.measureText('iiWW').width;
  };
  return ['GulimChe', '굴림체'].some((n) => m(`"${n}",serif`) === m(`"${n}",sans-serif`));
}

export function DocMaker() {
  const [s, setS] = useState<State>(start);
  const [past, setPast] = useState<State[]>([]);
  const last = useRef({ key: '', at: 0 });
  const [zoom, setZoom] = useState('fit');
  const [size, setSize] = useState<[number, number] | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [fontTick, setFontTick] = useState(0);
  const [name, setName] = useState('');
  const [kept, setKept] = useState<Kept[]>([]);
  const [boxBad, setBoxBad] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const gulim = useMemo(hasGulim, []);

  const doc = s.docs[s.tab];
  const { d, fx, wm } = doc;

  const edit = (key: string, f: (o: State) => State) => {
    const now = Date.now();
    if (!key || key !== last.current.key || now - last.current.at > 900) setPast((h) => [...h.slice(-59), s]);
    last.current = { key, at: now };
    setS(f);
  };
  const put = (part: Part): Put => (v, group = '') =>
    edit(group && s.tab + part + group, (o) => ({ ...o, docs: { ...o.docs, [o.tab]: { ...o.docs[o.tab], [part]: { ...o.docs[o.tab][part], ...v } } } }));
  const undo = () => {
    if (!past.length) return;
    last.current = { key: '', at: 0 };
    setS(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };
  const goTab = (tab: DocKind) => {
    if (tab === s.tab) return;
    setS((o) => ({ ...o, tab }));
    setName('');
    setSaved(null);
    setMsg('');
  };

  // ── 기억 ── (그림을 많이 올리면 자리가 모자라 실패함 → 알려 줌)
  const [full, setFull] = useState(false);
  const now = useRef(s);
  now.current = s;
  const remember = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(now.current));
      return true;
    } catch {
      return false;
    }
  };
  useEffect(() => {
    const t = setTimeout(() => setFull(!remember()), 400);
    return () => clearTimeout(t);
  }, [s]);
  useEffect(() => () => void remember(), []);

  // ── 미리보기 ── 한 번에 하나만 그리고, 그리는 동안 바뀌면 끝난 뒤 다시
  const job = useRef({ on: false, again: false, alive: true, ms: 0 });
  const paint = async () => {
    const j = job.current;
    if (j.on) {
      j.again = true;
      return;
    }
    j.on = true;
    setDrawing(true);
    do {
      j.again = false;
      await new Promise((r) => setTimeout(r, 20)); // [그리는 중]이 먼저 보이게
      const { tab, docs } = now.current, at = performance.now();
      try {
        const c = await PropDoc.render(tab, docs[tab].d, docs[tab].fx, docs[tab].wm);
        j.ms = performance.now() - at;
        const out = cv.current;
        if (out && j.alive) {
          out.width = c.width;
          out.height = c.height;
          out.getContext('2d')!.drawImage(c, 0, 0);
          setSize([c.width, c.height]);
        }
      } catch (e: any) {
        if (j.alive) setMsg('그리지 못했어요: ' + (e?.message ?? e));
      }
    } while (j.again && j.alive);
    j.on = false;
    if (j.alive) setDrawing(false);
  };
  useEffect(() => {
    job.current.alive = true;
    return () => void (job.current.alive = false);
  }, []);
  useEffect(() => {
    // 그리는 동안 화면이 멈추므로, 오래 걸리는 서류일수록 글자 치기가 끝나기를 더 기다림
    const t = setTimeout(() => void paint(), Math.min(700, Math.max(220, job.current.ms * 0.5)));
    return () => clearTimeout(t);
  }, [doc, fontTick]);

  // ── 보관함 ── 담은 서류(docs)와 약 템플릿 모음(book)이 한 파일
  const [book, setBook] = useState<Book>(EMPTY);
  const [ready, setReady] = useState(!desktop); // 다 읽기 전에 쓰면 있던 것이 지워짐
  const box = useRef({ docs: [] as Kept[], book: EMPTY });
  useEffect(() => {
    let on = true;
    void (async () => {
      const b = await desktop?.read(BOX).catch(() => null);
      if (!on) return;
      if (!b) return setReady(true);
      try {
        const o = JSON.parse(new TextDecoder().decode(b));
        if (!Array.isArray(o.docs)) throw new Error('docs');
        const docs: Kept[] = o.docs.filter((k: any) => isKind(k?.doc)).map((k: any) => ({ name: String(k.name ?? ''), doc: k.doc, thumb: /^data:image\//.test(k.thumb) ? k.thumb : '', data: fixDoc(k.doc, k.data) }));
        const mine = fixBook(o.book);
        await loadPics(mine);
        if (!on) return;
        box.current = { docs, book: mine };
        setKept(docs);
        setBook(mine);
        setReady(true);
      } catch {
        setBoxBad(true); // 못 읽은 파일을 덮어쓰지 않게 잠금
      }
    })();
    return () => void (on = false);
  }, []);
  // 쓰기가 겹치면 차례대로
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const later = useRef(0);
  const flush = () => {
    clearTimeout(later.current);
    later.current = 0;
    const job = queue.current.then(() => desktop?.write(BOX, JSON.stringify({ format: 'pygaki-docs', version: 1, ...box.current }, null, 1)));
    queue.current = job.catch(() => {});
    return job;
  };
  const changeBook = (f: (b: Book) => Book) => {
    if (!ready || boxBad) return;
    box.current = { ...box.current, book: f(box.current.book) };
    setBook(box.current.book);
    clearTimeout(later.current);
    later.current = window.setTimeout(() => void flush().catch((e) => setMsg('약 템플릿을 저장하지 못했어요: ' + (e?.message ?? e))), 400);
  };
  useEffect(() => () => void (later.current && flush().catch(() => {})), []);
  const writeBox = async (list: Kept[]) => {
    try {
      box.current = { ...box.current, docs: list };
      await flush();
      setKept(list);
      return true;
    } catch (e: any) {
      setMsg('보관함에 저장하지 못했어요: ' + (e?.message ?? e));
      return false;
    }
  };
  const fileName = cleanName(name).trim() || 'doc_' + s.tab;
  const keep = async () => {
    setBusy(true);
    try {
      const c = await PropDoc.render(s.tab, d, { ...fx, scale: 1 }, wm);
      const k = Math.min(240 / c.width, 200 / c.height);
      const t = document.createElement('canvas');
      t.width = Math.round(c.width * k);
      t.height = Math.round(c.height * k);
      const g = t.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(c, 0, 0, t.width, t.height);
      const one: Kept = { name: fileName, doc: s.tab, thumb: t.toDataURL('image/webp', 0.8), data: doc };
      const ok = await writeBox(kept.some((x) => x.name === fileName) ? kept.map((x) => (x.name === fileName ? one : x)) : [one, ...kept]);
      if (ok) setMsg(`보관함에 담았어요: ${fileName}`);
    } catch (e: any) {
      setMsg('보관함에 저장하지 못했어요: ' + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const openKept = async (k: Kept) => {
    await loadPics(k.data.d);
    edit('', (o) => ({ tab: k.doc, docs: { ...o.docs, [k.doc]: k.data } }));
    setName(k.name);
    setSaved(null);
    setMsg('');
  };
  // 웹판 서류 제작기의 [설정 저장] 파일
  const openFile = async (f: File) => {
    try {
      const o = JSON.parse(await f.text());
      if (!KINDS.some(([k]) => o?.docs?.[k]?.d)) throw new Error('docs');
      edit('', () => readState(o));
      setMsg('설정 파일을 열었어요');
    } catch {
      setMsg('서류 제작기에서 저장한 설정 파일이 아니라서 열지 못했어요.');
    }
  };

  // ── 저장 ──
  const savePng = async () => {
    setBusy(true);
    setSaved(null);
    try {
      const blob = await PropDoc.toPNG(await PropDoc.render(s.tab, d, fx, wm));
      if (!desktop?.saveFile) {
        const a = document.createElement('a'); // 개발 서버(브라우저)에서는 내려받기로
        a.href = URL.createObjectURL(blob);
        a.download = fileName + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        return;
      }
      const r = await desktop.saveFile('images/docs', fileName + '.png', 'png', new Uint8Array(await blob.arrayBuffer()));
      if (!r) return;
      setSaved(r);
      setMsg('');
      if (r.rel) await scanFolder().catch(() => {});
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };
  const base = (saved?.rel ?? '').replace(/^.*\//, '').replace(/\.png$/i, '').toLowerCase();
  const rpy = !saved?.rel
    ? ''
    : /^images\//i.test(saved.rel) && /^[a-z_][a-z0-9_]*( [a-z0-9_]+)*$/.test(base)
      ? `show ${base}`
      : `image doc_${s.tab} = "${saved.rel}"\nshow doc_${s.tab}`;

  const pickFont = async (f: File) => {
    try {
      const x = new FontFace('UserFont', await f.arrayBuffer());
      await x.load();
      if (userFont) document.fonts.delete(userFont);
      document.fonts.add(x);
      userFont = x;
      setFontTick((t) => t + 1);
      if (d.font !== 'gulim') put('d')({ font: 'gulim' });
    } catch {
      setMsg('글꼴을 읽지 못했어요. TTF, OTF, WOFF만 돼요.');
    }
  };

  const one = (part: Part, f: FieldDef) => <Field key={part + f.k} f={f} o={doc[part]} put={put(part)} />;

  return (
    <ShelfCtx.Provider value={{ book, change: changeBook, locked: !ready || boxBad }}>
    <div className="itl-pane stk doc">
      <div className="mask-head">
        <h3>서류 제작기</h3>
      </div>
      <p className="mask-lead">게임에 나올 영수증, 카드전표, 주문서, 복약안내표를 채워서 투명 PNG로 저장해요. 실제 증빙으로 쓰이지 않도록 번호 앞자리는 늘 0으로 찍혀요.</p>

      <div className="ptm-chips" role="radiogroup" aria-label="서류 종류">
        {KINDS.map(([k, l]) => (
          <button key={k} role="radio" aria-checked={s.tab === k} className={s.tab === k ? 'on' : ''} onClick={() => goTab(k)}>{l}</button>
        ))}
      </div>

      <div className="stk-body">
        <div className="stk-view">
          <div className={'stk-stage doc-stage ' + zoom} aria-busy={drawing}>
            <canvas ref={cv} role="img" aria-label="서류 미리보기" style={zoom === 'real' && size ? { width: size[0] / devicePixelRatio } : undefined} />
            {drawing && <span className="doc-busy">그리는 중…</span>}
          </div>
          <div className="wm-bar">
            <button disabled={!past.length} onClick={undo}>↶ 되돌리기</button>
            <span className="sp" />
            <div className="ptm-chips" role="radiogroup" aria-label="미리보기 크기">
              {ZOOMS.map(([v, l]) => (
                <button key={v} role="radio" aria-checked={zoom === v} className={zoom === v ? 'on' : ''} onClick={() => setZoom(v)}>{l}</button>
              ))}
            </div>
          </div>

          {msg && <div className={'mask-alert' + (/못/.test(msg) ? ' err' : '')} role="status">{msg}</div>}
          {full && <div className="mask-alert" role="status">올린 그림이 커서 고치던 것을 기억하지 못해요. 다른 화면으로 가기 전에 [보관함에 담기]를 눌러 두세요.</div>}
          {saved && (
            <div className="mask-done">
              <div>
                <b>{saved.rel ? '저장했어요' : '내보냈어요'}</b>
                <code>{saved.rel ? `game/${saved.rel}` : saved.path}</code>
                {rpy && <pre className="wm-rpy">{rpy}</pre>}
                {!saved.rel && <small>game 폴더 밖이라 원고 줄은 없어요.</small>}
              </div>
            </div>
          )}
          <div className="mask-foot">
            {saved && desktop && <button onClick={() => void (saved.rel ? desktop?.showFile?.('game/' + saved.rel) : desktop?.showSaved?.(saved.path))}>탐색기에서 보기</button>}
            <span className="sp" />
            <button disabled={!desktop || !ready || boxBad || busy} onClick={() => void keep()}>보관함에 담기</button>
            <button className="primary solid" disabled={busy} onClick={() => void savePng()} title="저장 창이 game/images/docs에서 열려요">PNG 저장…</button>
          </div>
        </div>

        <div className="stk-side" key={s.tab}>
          {SCHEMA[s.tab].filter((x) => !x.only || d.layout === x.only).map((x) => (
            <Sec key={x.t} title={x.t} fold={x.fold}>{x.f.map((f) => one('d', f))}</Sec>
          ))}
          <Sec title="인쇄 상태">
            <div className="ptm-chips">
              {PRESETS.map(([l, v]) => {
                const on = Object.entries(v).every(([k, n]) => fx[k] === n);
                return <button key={l} aria-pressed={on} className={on ? 'on' : ''} onClick={() => put('fx')(v)}>{l}</button>;
              })}
            </div>
            {FX_FIELDS.map((f) => one('fx', f))}
            <div className="wm-btns">
              <button title="정도는 그대로 두고 얼룩과 구김 자리만 바꿔요" onClick={() => put('fx')({ seed: 1 + Math.floor(Math.random() * 9999) })}>🎲 얼룩 자리 바꾸기</button>
            </div>
          </Sec>
          <Sec title="뒤 워터마크" fold={!wm.on}>{WM_FIELDS.map((f) => one('wm', f))}</Sec>
          <Sec title="구석 문양" fold>
            <Emblem o={d} put={put('d')} />
            <div className="wm-btns">
              <button
                onClick={() => {
                  const m = Object.fromEntries(MARK_KEYS.map((k) => [k, d[k]]));
                  edit('', (o) => ({ ...o, docs: Object.fromEntries(Object.entries(o.docs).map(([k, v]) => [k, { ...v, d: { ...v.d, ...m } }])) as unknown as Docs }));
                  setMsg('모든 서류의 문양을 이것으로 바꿨어요');
                }}
              >모든 서류를 이 문양으로</button>
            </div>
          </Sec>
          <Sec title="저장">
            <label className="ptm-rng stk-text">
              <span>이름</span>
              <input type="text" value={name} placeholder={'doc_' + s.tab} title="영문 소문자, 숫자, 빈칸, _ 만. 렌파이에서 show 뒤에 적는 이름이에요" onChange={(e) => setName(cleanName(e.target.value))} />
            </label>
            <div className="ptm-rng doc-row">
              <span>출력 배율</span>
              <div className="ptm-chips" role="radiogroup" aria-label="출력 배율">
                {[1, 2, 3].map((n) => (
                  <button key={n} role="radio" aria-checked={fx.scale === n} className={fx.scale === n ? 'on' : ''} onClick={() => put('fx')({ scale: n })}>{n + '×'}</button>
                ))}
              </div>
            </div>
            {size && <span className="mask-dim stk-out">{`PNG 크기 ${size[0]} × ${size[1]}`}</span>}
            <span className="mask-dim">{userFont ? '올린 글꼴로 찍고 있어요. 앱을 다시 켜면 또 올려야 해요.' : gulim ? '이 컴퓨터의 굴림체로 찍고 있어요.' : '이 컴퓨터에 굴림체가 없어서 맑은 고딕으로 찍고 있어요.'}</span>
            <div className="wm-btns">
              <FileBtn accept=".ttf,.otf,.woff,.woff2" onFile={pickFont}>다른 글꼴 올리기…</FileBtn>
              <FileBtn accept=".json" onFile={openFile} title="웹판 서류 제작기에서 [설정 저장]으로 받은 파일">설정 파일 열기…</FileBtn>
              <button onClick={() => edit('', (o) => ({ ...o, docs: { ...o.docs, [o.tab]: defaults()[o.tab] } }))}>처음 내용으로</button>
            </div>
          </Sec>
        </div>
      </div>

      <section className="ptm-sec">
        <h4>보관함</h4>
        {boxBad && <div className="mask-alert err" role="alert">보관함 파일을 읽지 못했어요. 덮어쓰지 않도록 잠가 두었어요. 프로젝트 폴더의 .pygaki_docs.json을 확인해 주세요.</div>}
        {!boxBad && !kept.length && <span className="mask-dim">[보관함에 담기]를 누르면 이 프로젝트에 남아서 나중에 다시 열어 고칠 수 있어요.</span>}
        {!!kept.length && (
          <div className="stk-kept">
            {kept.map((k, i) => (
              <div key={k.name + i} className="stk-card">
                <button className="stk-th" title="열어서 고치기" aria-label={k.name} onClick={() => void openKept(k)}>
                  {k.thumb ? <img src={k.thumb} alt="" /> : <span className="mask-dim">{KINDS.find(([x]) => x === k.doc)?.[1]}</span>}
                </button>
                <span className="stk-name" title={k.name}>{k.name}</span>
                <button className="stk-del" title="보관함에서 빼기 (저장한 PNG는 그대로)" onClick={() => void writeBox(kept.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
    </ShelfCtx.Provider>
  );
}

function Sec({ title, fold, children }: { title: string; fold?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!fold);
  return (
    <section className="ptm-sec doc-sec">
      <button className="doc-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}</span>
        <i aria-hidden="true">{open ? '▾' : '▸'}</i>
      </button>
      {open && children}
    </section>
  );
}
