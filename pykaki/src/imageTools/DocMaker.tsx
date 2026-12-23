// [이미지 편집] ⑧ 서류 제작기 (데스크톱 앱만). 영수증, 카드전표, 복약안내표 꼴의 게임 소품 → 투명 PNG.
// 그리기는 propDoc.ts(끄면 안 되는 장치 설명도 거기), 처음 내용은 docDefaults.ts, 칸 목록은 docForm.ts.
// 저장: 처음 자리 game/images/docs/doc_<종류>.png. 보관함은 프로젝트 맨 위 .pygaki_docs.json (배포판에서 빠짐).
// 고치던 것은 이 컴퓨터에 기억한다
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { MARK_KEYS, defaults, drug, fixDoc, isKind, item, type Doc, type Docs, type Rec } from './docDefaults';
import { FX_FIELDS, KINDS, PRESETS, SCHEMA, WM_FIELDS, type FieldDef } from './docForm';
import { PropDoc, type DocKind } from './propDoc';

const KEY = 'pygaki-propdoc';
const BOX = '.pygaki_docs.json';
const ZOOMS = [['fit', '전체'], ['width', '폭 맞춤'], ['real', '실제 크기']];

interface State { tab: DocKind; docs: Docs }
interface Kept { name: string; doc: DocKind; thumb: string; data: Doc }
type Part = 'd' | 'fx' | 'wm';
/** 값 하나 바꾸기. 묶음 이름이 같은 고침이 이어지면 되돌리기 한 번 */
type Put = (d: Rec, group?: string) => void;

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
const move = <T,>(a: T[], i: number, n: number) => {
  const b = [...a];
  [b[i], b[i + n]] = [b[i + n], b[i]];
  return b;
};

/** 올린 그림을 가로세로 700px 안으로 줄여 글로 (보관함 파일이 너무 커지지 않게) */
async function readImage(f: File): Promise<string> {
  const b = await createImageBitmap(f);
  const k = Math.min(1, 700 / Math.max(b.width, b.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * k));
  c.height = Math.max(1, Math.round(b.height * k));
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  const url = c.toDataURL('image/webp', 0.92);
  await PropDoc.loadImg(url);
  return url;
}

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

  // ── 보관함 ──
  useEffect(() => {
    let on = true;
    void (async () => {
      const b = await desktop?.read(BOX).catch(() => null);
      if (!b || !on) return;
      try {
        const o = JSON.parse(new TextDecoder().decode(b));
        if (!Array.isArray(o.docs)) throw new Error('docs');
        setKept(o.docs.filter((k: any) => isKind(k?.doc)).map((k: any) => ({ name: String(k.name ?? ''), doc: k.doc, thumb: /^data:image\//.test(k.thumb) ? k.thumb : '', data: fixDoc(k.doc, k.data) })));
      } catch {
        setBoxBad(true); // 못 읽은 파일을 덮어쓰지 않게 잠금
      }
    })();
    return () => void (on = false);
  }, []);
  const writeBox = async (list: Kept[]) => {
    try {
      await desktop?.write(BOX, JSON.stringify({ format: 'pygaki-docs', version: 1, docs: list }, null, 1));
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
  const openKept = (k: Kept) => {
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
    <div className="itl-pane stk doc">
      <div className="mask-head">
        <h3>서류 제작기</h3>
      </div>
      <p className="mask-lead">게임에 나올 영수증, 카드전표, 복약안내표를 채워서 투명 PNG로 저장해요. 실제 증빙으로 쓰이지 않도록 번호 앞자리는 늘 0으로 찍혀요.</p>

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
            <button disabled={!desktop || boxBad || busy} onClick={() => void keep()}>보관함에 담기</button>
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
                  setMsg('네 서류의 문양을 모두 이것으로 바꿨어요');
                }}
              >네 서류 모두 이 문양으로</button>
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
                <button className="stk-th" title="열어서 고치기" aria-label={k.name} onClick={() => openKept(k)}>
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

function FileBtn({ accept, onFile, title, children }: { accept: string; onFile: (f: File) => void; title?: string; children: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button title={title} onClick={() => ref.current?.click()}>{children}</button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(f);
        }}
      />
    </>
  );
}

// ── 칸 ──
function Field({ f, o, put }: { f: FieldDef; o: Rec; put: Put }) {
  const v = o[f.k];
  const set = (x: unknown, group = f.k) => put({ [f.k]: x }, group);
  const [bad, setBad] = useState(false);
  switch (f.t) {
    case 'area':
      return (
        <label className="ptm-rng stk-text doc-area">
          <span>{f.l}</span>
          <textarea rows={Math.min(5, Math.max(2, String(v ?? '').split('\n').length))} value={v ?? ''} onChange={(e) => set(e.target.value)} title={f.k === 'notice' ? '--- 만 적은 줄은 구분선이 돼요' : undefined} />
        </label>
      );
    case 'select':
      return (
        <label className="ptm-rng">
          <span>{f.l}</span>
          <select value={v} onChange={(e) => set(e.target.value, '')}>{f.o!.map(([x, l]) => <option key={x} value={x}>{l}</option>)}</select>
        </label>
      );
    case 'check':
      return <label className="mask-check"><input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked, '')} />{f.l}</label>;
    case 'color':
      return <label className="ptm-rng doc-color"><span>{f.l}</span><input type="color" value={v} onChange={(e) => set(e.target.value)} /></label>;
    case 'range':
      return (
        <label className="ptm-rng">
          <span>{f.l}</span>
          <input type="range" min={f.min ?? 0} max={f.max ?? 100} value={v} onChange={(e) => set(Number(e.target.value))} />
          <output>{v}</output>
        </label>
      );
    case 'image':
      return (
        <div className="ptm-rng doc-row">
          <span>{f.l}</span>
          <div className="doc-img">
            {v && <img src={v} alt="" />}
            <FileBtn accept="image/*" onFile={(x) => void readImage(x).then((u) => (setBad(false), set(u, '')), () => setBad(true))}>{v ? '바꾸기…' : '그림 올리기…'}</FileBtn>
            {v && <button onClick={() => set('', '')}>지우기</button>}
            {bad && <span className="mask-dim">그림을 읽지 못했어요.</span>}
          </div>
        </div>
      );
    case 'chips':
      return <Chips label={f.l} opts={f.o!} value={v} onPick={(x) => set(x, '')} />;
    case 'multi':
      return (
        <div className="ptm-rng doc-row">
          <span>{f.l}</span>
          <div className="ptm-chips">
            {f.o!.map(([x, l]) => {
              const on = v.includes(x);
              return <button key={x} aria-pressed={on} className={on ? 'on' : ''} onClick={() => set(on ? v.filter((y: string) => y !== x) : [...v, x], '')}>{l}</button>;
            })}
          </div>
        </div>
      );
    case 'cm':
      return <Chips label={f.l} opts={[['both', '아이콘 + 글자'], ['icon', '아이콘만'], ['text', '글자만']]} value={v[o.layout] ?? 'both'} onPick={(x) => set({ ...v, [o.layout]: x }, '')} />;
    case 'order':
      return (
        <div className="doc-block">
          <span className="mask-dim">칸 순서 (끌거나 화살표로)</span>
          <Sorter list={PropDoc.orderOf(o).map((k) => ({ k, label: PropDoc.COLS[o.layout][k][0] }))} onSort={(a) => set({ ...v, [o.layout]: a }, 'order')} />
          {v[o.layout] && (
            <div className="wm-btns">
              <button onClick={() => set(Object.fromEntries(Object.entries(v).filter(([k]) => k !== o.layout)), '')}>원래 순서로</button>
            </div>
          )}
        </div>
      );
    case 'items':
      return <Items o={o} put={put} code={f.code} />;
    case 'drugs':
      return <Drugs o={o} put={put} />;
    default:
      return (
        <label className="ptm-rng stk-text">
          <span>{f.l}</span>
          {f.pre ? (
            <span className="doc-pre" title="앞자리는 늘 0이에요">
              <i>{f.pre}</i>
              <input type="text" value={v ?? ''} onChange={(e) => set(e.target.value)} />
            </span>
          ) : (
            <input type="text" value={v ?? ''} onChange={(e) => set(e.target.value)} />
          )}
        </label>
      );
  }
}

function Chips({ label, opts, value, onPick, pic }: { label: string; opts: [string, string][]; value: string; onPick: (v: string) => void; pic?: (v: string) => ReactNode }) {
  return (
    <div className="ptm-rng doc-row">
      <span>{label}</span>
      <div className="ptm-chips" role="radiogroup" aria-label={label}>
        {opts.map(([v, l]) => (
          <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>{pic?.(v)}<span>{l}</span></button>
        ))}
      </div>
    </div>
  );
}

function Moves({ i, n, onMove, onDel }: { i: number; n: number; onMove: (by: number) => void; onDel: () => void }) {
  return (
    <span className="doc-moves">
      <button title="위로" aria-label="위로" disabled={!i} onClick={() => onMove(-1)}>↑</button>
      <button title="아래로" aria-label="아래로" disabled={i === n - 1} onClick={() => onMove(1)}>↓</button>
      <button title="빼기" aria-label="빼기" onClick={onDel}>✕</button>
    </span>
  );
}

function Items({ o, put, code }: { o: Rec; put: Put; code?: boolean }) {
  const a: Rec[] = o.items;
  const cell = (i: number, k: string, l: string) => (
    <label key={k}>
      <span>{l}</span>
      <input type="text" value={a[i][k]} onChange={(e) => put({ items: a.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) }, `item${i}${k}`)} />
    </label>
  );
  return (
    <>
      {a.map((_, i) => (
        <div key={i} className="doc-item">
          <div className="doc-hd">
            <b>{`품목 ${i + 1}`}</b>
            <Moves i={i} n={a.length} onMove={(n) => put({ items: move(a, i, n) })} onDel={() => put({ items: a.filter((_, j) => j !== i) })} />
          </div>
          <div className="doc-cells">
            {cell(i, 'name', '이름')}
            {code && cell(i, 'code', '상품코드')}
          </div>
          <div className="doc-cells">
            {cell(i, 'price', '단가')}
            {cell(i, 'qty', '수량')}
            {cell(i, 'disc', '할인')}
          </div>
        </div>
      ))}
      <div className="wm-btns"><button onClick={() => put({ items: [...a, item()] })}>＋ 품목 더하기</button></div>
      <span className="mask-dim">합계와 부가세는 저절로 계산돼요.</span>
    </>
  );
}

/** 끌거나 화살표로 차례를 바꾸는 조각들 */
function Sorter({ list, onSort, onDel }: { list: { k: string; label: string; pic?: ReactNode }[]; onSort: (keys: string[]) => void; onDel?: (k: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState('');
  const live = useRef({ keys: [] as string[], onSort });
  live.current = { keys: list.map((x) => x.k), onSort };
  useEffect(() => {
    if (!drag) return;
    const over = (e: PointerEvent) => {
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.doc-so');
      const { keys } = live.current;
      const to = t && t.parentElement === box.current ? keys.indexOf(t.dataset.k!) : -1;
      const from = keys.indexOf(drag);
      if (to < 0 || to === from) return;
      // 폭이 다른 조각끼리 왔다 갔다 하지 않게, 같은 줄이면 가운데를 넘어야 바꿈
      const r = t!.getBoundingClientRect(), me = box.current!.children[from].getBoundingClientRect(), mid = r.left + r.width / 2;
      if (Math.abs(r.top - me.top) < 4 && (to > from ? e.clientX < mid : e.clientX > mid)) return;
      const a = keys.filter((k) => k !== drag);
      a.splice(to, 0, drag);
      live.current.onSort(a);
    };
    const end = () => setDrag('');
    window.addEventListener('pointermove', over);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', over);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [drag]);
  const keys = list.map((x) => x.k);
  return (
    <div className="doc-sort" ref={box} role="list">
      {list.map(({ k, label, pic }, i) => (
        <div key={k} data-k={k} className={'doc-so' + (drag === k ? ' drag' : '')} role="listitem">
          <button title="앞으로" aria-label="앞으로" disabled={!i} onClick={() => onSort(move(keys, i, -1))}>←</button>
          <span
            className="doc-grip"
            title="끌어서 옮기기"
            onPointerDown={(e) => {
              if (e.button) return;
              e.preventDefault();
              setDrag(k);
            }}
          >{pic}<span>{label}</span></span>
          <button title="뒤로" aria-label="뒤로" disabled={i === list.length - 1} onClick={() => onSort(move(keys, i, 1))}>→</button>
          {onDel && <button title="빼기" aria-label="빼기" onClick={() => onDel(k)}>✕</button>}
        </div>
      ))}
    </div>
  );
}

// ── 구석 문양 ── 늘 하나는 찍힌다 ("없음"을 만들지 않음, propDoc.ts 맨 위)
function Emblem({ o, put }: { o: Rec; put: Put }) {
  const own = o.emblem === '그리기' || o.emblem === '이미지';
  const cur = own || PropDoc.EMBLEMS.includes(o.emblem) ? o.emblem : PropDoc.EMBLEMS[0];
  return (
    <>
      <div className="ptm-chips" role="radiogroup" aria-label="구석 문양">
        {PropDoc.EMBLEMS.map((k) => (
          <button key={k} role="radio" aria-checked={cur === k} title={k} aria-label={k} className={cur === k ? 'on doc-pic' : 'doc-pic'} onClick={() => put({ emblem: k })}>
            <Pic w={26} h={26} sig={k} draw={(c) => PropDoc.emblem(c, k, 13, 13, 11.5)} />
          </button>
        ))}
        <button role="radio" aria-checked={cur === '그리기'} className={cur === '그리기' ? 'on' : ''} onClick={() => put({ emblem: '그리기' })}>직접 그리기</button>
        <button role="radio" aria-checked={cur === '이미지'} className={cur === '이미지' ? 'on' : ''} onClick={() => put({ emblem: '이미지' })}>그림 올리기</button>
      </div>
      {cur === '그리기' && <Pad value={o.emblemDraw} onDraw={(u) => put({ emblemDraw: u })} />}
      {cur === '이미지' && <Field f={{ k: 'emblemImg', l: '그림', t: 'image' }} o={o} put={put} />}
      {own && <Field f={{ k: 'emblemRing', l: '둥근 테두리 두르기', t: 'check' }} o={o} put={put} />}
      {own && <span className="mask-dim">비워 두면 달 문양이 찍혀요.</span>}
      <Field f={{ k: 'emblemSize', l: '문양 크기', t: 'range', min: 80, max: 400 }} o={o} put={put} />
      <Chips label="문양 자리" opts={[['l', '왼쪽'], ['c', '가운데'], ['r', '오른쪽']]} value={o.markPos} onPick={(v) => put({ markPos: v })} />
    </>
  );
}

const PAD = 320;
function Pad({ value, onDraw }: { value: string; onDraw: (url: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [pen, setPen] = useState({ w: 10, erase: false });
  const mine = useRef<string | null>(null); // 방금 여기서 그린 것이면 다시 불러오지 않음
  const line = useRef<{ id: number; at: [number, number] } | null>(null);
  useEffect(() => {
    if (mine.current === value) return;
    mine.current = value;
    const g = ref.current!.getContext('2d')!;
    const wipe = () => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, PAD, PAD);
    };
    if (!value) return wipe();
    const i = new Image();
    i.onload = () => {
      if (mine.current !== value) return;
      wipe();
      g.drawImage(i, 0, 0, PAD, PAD);
    };
    i.src = value;
  }, [value]);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = ref.current!.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * PAD, ((e.clientY - b.top) / b.height) * PAD];
  };
  const stroke = (a: [number, number], b: [number, number], e: PointerEvent) => {
    const g = ref.current!.getContext('2d')!;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = pen.erase ? '#fff' : '#111';
    g.lineWidth = pen.w * (pen.erase ? 2 : 1) * (e.pointerType === 'pen' && e.pressure ? 0.4 + e.pressure * 1.2 : 1);
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(b[0] + 0.01, b[1]);
    g.stroke();
  };
  const done = (e: React.PointerEvent) => {
    if (line.current?.id !== e.pointerId) return;
    line.current = null;
    mine.current = ref.current!.toDataURL();
    onDraw(mine.current);
  };
  return (
    <div className="doc-pad">
      <canvas
        ref={ref}
        width={PAD}
        height={PAD}
        aria-label="문양 그리는 칸"
        onPointerDown={(e) => {
          if (e.button || line.current) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e);
          line.current = { id: e.pointerId, at: p };
          stroke(p, p, e.nativeEvent);
        }}
        onPointerMove={(e) => {
          const l = line.current;
          if (l?.id !== e.pointerId) return;
          const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const q of all.length ? all : [e.nativeEvent]) {
            const p = at(q);
            stroke(l.at, p, q);
            l.at = p;
          }
        }}
        onPointerUp={done}
        onPointerCancel={done}
      />
      <div>
        <div className="ptm-chips">
          <button aria-pressed={!pen.erase} className={pen.erase ? '' : 'on'} onClick={() => setPen({ ...pen, erase: false })}>펜</button>
          <button aria-pressed={pen.erase} className={pen.erase ? 'on' : ''} onClick={() => setPen({ ...pen, erase: true })}>지우개</button>
          <button disabled={!value} onClick={() => onDraw('')}>모두 지우기</button>
        </div>
        <label className="doc-thick">
          <span className="mask-dim">굵기</span>
          <input type="range" min={2} max={40} value={pen.w} onChange={(e) => setPen({ ...pen, w: Number(e.target.value) })} />
        </label>
      </div>
    </div>
  );
}

/** 작은 그림. sig가 바뀔 때만 다시 그림 */
function Pic({ w, h, sig, draw }: { w: number; h: number; sig: string; draw: (c: CanvasRenderingContext2D) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    c.width = w * 2;
    c.height = h * 2;
    g.scale(2, 2);
    draw(g);
  }, [sig, w, h]);
  return <canvas ref={ref} style={{ width: w, height: h }} aria-hidden="true" />;
}

// ── 약 ──
const Shape = ({ d, fill }: { d: string; fill: string }) => <svg viewBox="-1.15 -1.1 2.3 2.2" aria-hidden="true"><path d={d} fill={fill} stroke="#0003" strokeWidth=".05" /></svg>;
const same = (a: string[]) => a.map((x) => [x, x] as [string, string]);

function ColorPick({ label, value, onPick }: { label: string; value: string; onPick: (v: string) => void }) {
  const C = PropDoc.COLORS;
  const fam = Object.keys(C).find((f) => C[f][value]) ?? '하양';
  const dot = (v: string) => {
    const h = Object.values(C[v]);
    return <i className="doc-dot" style={{ background: h.length > 1 ? `linear-gradient(135deg, ${h[0]} 50%, ${h[Math.min(3, h.length - 1)]} 50%)` : v === '투명' ? 'repeating-linear-gradient(45deg, #fff 0 3px, #ccc 3px 5px)' : h[0] }} />;
  };
  return (
    <>
      <Chips label={label} opts={same(Object.keys(C))} value={fam} onPick={(v) => onPick(Object.keys(C[v])[0])} pic={dot} />
      {Object.keys(C[fam]).length > 1 && <Chips label="" opts={same(Object.keys(C[fam]))} value={value} onPick={onPick} pic={(v) => <i className="doc-dot" style={{ background: PropDoc.hex(v) }} />} />}
    </>
  );
}

function Drugs({ o, put }: { o: Rec; put: Put }) {
  const a: Rec[] = o.drugs;
  const [open, setOpen] = useState(-1);
  const [, redraw] = useState(0);
  // 보관함에서 연 약 사진은 불러온 뒤에야 작은 그림에 나옴
  const photos = a.flatMap((p) => [p.photo, p.photo2]).filter(Boolean);
  useEffect(() => {
    let on = true;
    if (photos.length) void Promise.all(photos.map((u) => PropDoc.loadImg(u))).then(() => on && redraw((n) => n + 1));
    return () => void (on = false);
  }, [photos.join('|')]);
  return (
    <>
      {a.map((p, i) => {
        const set: Put = (v, g) => put({ drugs: a.map((x, j) => (j === i ? { ...x, ...v } : x)) }, g && `drug${i}${g}`);
        const f = (k: string, l: string, t?: FieldDef['t']) => <Field key={k} f={{ k, l, t }} o={p} put={set} />;
        const pick = (k: string, l: string, opts: string[], pic?: (v: string) => ReactNode) => <Chips label={l} opts={same(opts)} value={p[k]} onPick={(v) => set({ [k]: v })} pic={pic} />;
        const etc = p.form === '기타', cap = p.form === '경질캡슐', isOpen = open === i;
        const look = [p.form, p.formEtc, p.shape, p.other, p.color, p.color2, p.score, p.front, p.back, p.photo.length, p.photo2.length, p.photo.slice(-20)].join();
        return (
          <div key={i} className="doc-item">
            <div className="doc-hd">
              <button className="doc-drug" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                <Pic
                  w={76}
                  h={38}
                  sig={look + photos.length}
                  draw={(c) => {
                    if (etc) return PropDoc.pill(c, 38, 19, 17, p);
                    PropDoc.pill(c, 20, 19, 16, p, 'front');
                    PropDoc.pill(c, 56, 19, 16, p, 'back');
                  }}
                />
                <b data-no-tr>{p.name || '-'}</b>
                <i aria-hidden="true">{isOpen ? '▾' : '▸'}</i>
              </button>
              <Moves i={i} n={a.length} onMove={(n) => (setOpen(-1), put({ drugs: move(a, i, n) }))} onDel={() => (setOpen(-1), put({ drugs: a.filter((_, j) => j !== i) }))} />
            </div>
            {isOpen && (
              <>
                <h5>내용</h5>
                {f('name', '약 이름')}
                {f('klass', '짧은 분류')}
                {f('cat', '약효 분류')}
                {f('ingr', '성분, 용량')}
                <div className="doc-cells">
                  {[['qty', '1회 양'], ['times', '1일 횟수'], ['days', '일수']].map(([k, l]) => (
                    <label key={k}><span>{l}</span><input type="text" value={p[k]} onChange={(e) => set({ [k]: e.target.value }, k)} /></label>
                  ))}
                </div>
                {o.layout === 'card' && f('useDoc', '"의사 지시대로 사용"으로 찍기', 'check')}
                {f('guide', '복약안내', 'area')}
                <label className="ptm-rng stk-text">
                  <span>생김새 설명</span>
                  <input type="text" data-no-tr value={p.look} placeholder={PropDoc.look({ ...p, look: '' })} onChange={(e) => set({ look: e.target.value }, 'look')} />
                </label>

                <h5>생김새</h5>
                {f('photo', p.photo ? '앞면 사진' : '사진으로', 'image')}
                {p.photo && f('photo2', '뒷면 사진', 'image')}
                {!p.photo && (
                  <>
                    {pick('form', '제형', ['정제', '경질캡슐', '연질캡슐', '기타'])}
                    {etc && pick('formEtc', '종류', ['점안액', '가루약(포)', '시럽', '연고'])}
                    {!etc && !cap && pick('shape', '모양', PropDoc.SHAPES, (v) => v !== '기타' && <Shape d={PropDoc.shapePath(v)} fill="#8b8b8b" />)}
                    {!etc && !cap && p.shape === '기타' && pick('other', '기타 모양', PropDoc.OTHER, (v) => <Shape d={PropDoc.shapePath('기타', v)} fill="#8b8b8b" />)}
                    <ColorPick label={cap ? '왼쪽 색' : etc ? '라벨 색' : '색'} value={p.color} onPick={(v) => set({ color: v })} />
                    {cap && <ColorPick label="오른쪽 색" value={p.color2} onPick={(v) => set({ color2: v })} />}
                    {p.form === '정제' && pick('score', '분할선', ['없음', '(+)형', '(-)형', '기타'])}
                    {f('front', etc ? '라벨 글자' : '앞면 글자')}
                    {!etc && f('back', '뒷면 글자')}
                    {!etc && <span className="mask-dim">글자 가운데에 | 를 넣으면 분할선 양쪽으로 나뉘어요.</span>}
                  </>
                )}

                <h5>주의사항</h5>
                {f('caution', '설명 글', 'area')}
                <Cautions o={o} p={p} put={put} set={set} />
              </>
            )}
          </div>
        );
      })}
      <div className="wm-btns"><button onClick={() => (put({ drugs: [...a, drug()] }), setOpen(a.length))}>＋ 약 더하기</button></div>
    </>
  );
}

const Icon = ({ q, s = 20 }: { q: any; s?: number }) => <Pic w={s} h={s} sig={[q.kind, q.sym, q.txt, q.ban, (q.img || '').length].join()} draw={(c) => PropDoc.drawIcon(c, q, 0, 0, s, { frame: false, lw: 3 })} />;

function Cautions({ o, p, put, set }: { o: Rec; p: Rec; put: Put; set: Put }) {
  const [editing, setEditing] = useState('');
  const C = (id: string) => PropDoc.caution(id, o);
  const name = (id: string) => C(id).name || '이름 없음';
  const rest = [...Object.keys(PropDoc.CAUTIONS), ...o.customs.map((x: Rec) => x.id)].filter((k) => !p.badges.includes(k));
  const m: Rec | undefined = o.customs.find((x: Rec) => x.id === editing && p.badges.includes(x.id));
  const upd: Put = (v, g) => put({ customs: o.customs.map((x: Rec) => (x.id === editing ? { ...x, ...v } : x)) }, g && 'cu' + editing + g);
  const make = () => {
    const id = 'c' + Date.now().toString(36);
    put({
      customs: [...o.customs, { id, name: '새 주의사항', kind: 'sym', sym: '주의', ban: false, txt: '', img: '' }],
      drugs: o.drugs.map((x: Rec) => (x === p ? { ...x, badges: [...x.badges, id] } : x)),
    });
    setEditing(id);
  };
  return (
    <>
      {!!p.badges.length && <Sorter list={p.badges.map((k: string) => ({ k, label: name(k), pic: <Icon q={C(k)} /> }))} onSort={(a) => set({ badges: a }, 'badges')} onDel={(k) => set({ badges: p.badges.filter((x: string) => x !== k) })} />}
      <div className="wm-btns">
        {o.customs.filter((x: Rec) => p.badges.includes(x.id) && x.id !== editing).map((x: Rec) => (
          <button key={x.id} onClick={() => setEditing(x.id)}>✎ <span data-no-tr>{x.name || '-'}</span></button>
        ))}
      </div>
      {m && (
        <div className="doc-custom">
          <Field f={{ k: 'name', l: '이름' }} o={m} put={upd} />
          <Chips label="아이콘" opts={[['sym', '고르기'], ['txt', '글자'], ['img', '그림'], ['none', '없음']]} value={m.kind} onPick={(v) => upd({ kind: v })} />
          {m.kind === 'sym' && (
            <div className="ptm-chips">
              {Object.keys(PropDoc.SYM).map((x) => (
                <button key={x} title={x} aria-label={x} aria-pressed={m.sym === x} className={'doc-pic' + (m.sym === x ? ' on' : '')} onClick={() => upd({ sym: x })}><Icon q={{ kind: 'sym', sym: x }} s={24} /></button>
              ))}
            </div>
          )}
          {m.kind === 'txt' && <Field f={{ k: 'txt', l: '1~3글자' }} o={m} put={upd} />}
          {m.kind === 'img' && <Field f={{ k: 'img', l: '그림', t: 'image' }} o={m} put={upd} />}
          {m.kind !== 'none' && <Field f={{ k: 'ban', l: '금지 사선 긋기', t: 'check' }} o={m} put={upd} />}
          <div className="wm-btns">
            <button onClick={() => setEditing('')}>다 됐어요</button>
            <button onClick={() => put({ customs: o.customs.filter((x: Rec) => x.id !== m.id), drugs: o.drugs.map((x: Rec) => ({ ...x, badges: x.badges.filter((b: string) => b !== m.id) })) })}>모든 약에서 지우기</button>
          </div>
        </div>
      )}
      <span className="mask-dim">눌러서 더하기</span>
      <div className="ptm-chips doc-more">
        {rest.map((k) => <button key={k} onClick={() => set({ badges: [...p.badges, k] })}><Icon q={C(k)} /><span>{name(k)}</span></button>)}
        <button className="doc-new" onClick={make}>＋ 새로 만들기</button>
      </div>
    </>
  );
}
