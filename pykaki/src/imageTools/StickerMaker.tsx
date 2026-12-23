// [이미지 편집] ⑦ 스티커 제작기 (데스크톱 앱만). 길거리 전단 꼴 스티커 → 투명 PNG.
// 스티커 종류는 stickers/ 폴더에 파일 하나씩(README.md), 그리기는 stickerKit.ts.
// 저장: 처음 자리 game/images/stickers/sticker <이름>.png. 보관함은 프로젝트 맨 위 .pygaki_stickers.json
// (점으로 시작하는 맨 위 파일은 렌파이가 게임 배포판에 넣지 않음). 지금 고치던 것은 이 컴퓨터에 기억한다
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { AGES, FX, fakeNumbers, fx0, loadFonts, outSize, render, values, type Fx, type Spec } from './stickerKit';
import { CATS, STICKERS, byId } from './stickers';

const KEY = 'pygaki-sticker';
const BOX = '.pygaki_stickers.json';
const COLOR_NAMES: Record<string, string> = { bg: '바탕', k: '글자', r: '강조', s: '보조' };
const FONTS = [['', '스티커 기본'], ['H', '두꺼운 고딕'], ['D', '각진 간판체'], ['J', '둥근 손글씨'], ['G', '반듯한 고딕']];
const TAPES = [['', '없음'], ['#0f6b4c', '초록'], ['#17181a', '검정'], ['#a9693f', '갈색'], ['#ffffff66', '투명']];
const WALLS = [['none', '투명'], ['panel', '흰 벽'], ['steel', '녹슨 철판']];
const TILTS = [-2, 1.5, 0, 3, -1, -3, 2];

// 글자와 색은 스티커마다 따로 기억, 나머지(글꼴·테이프·낡음)는 같이 씀
interface State { id: string; per: Record<string, { v: Record<string, string>; c: Record<string, string> }>; font: string; edge: boolean; tape: string; fx: Fx; px: number; wall: string }
interface Kept { name: string; spec: Spec }

const start = (): State => {
  const d: State = { id: STICKERS[0].id, per: {}, font: '', edge: true, tape: '', fx: fx0(), px: 500, wall: 'panel' };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    const s = { ...d, ...o, fx: { ...d.fx, ...o.fx } };
    return byId(s.id) ? s : { ...s, id: d.id };
  } catch {
    return d;
  }
};
const specOf = (s: State): Spec => ({ id: s.id, v: s.per[s.id]?.v ?? {}, c: s.per[s.id]?.c ?? {}, font: s.font, edge: s.edge, tape: s.tape, fx: s.fx });
const textOf = (s: Spec) => {
  const p = byId(s.id);
  return p ? Object.values(values(p, s.v)).join('') : '';
};
const cleanName = (s: string) => s.toLowerCase().replace(/[^a-z0-9_ ]+/g, '').replace(/ +/g, ' ').trimStart();
const clampPx = (n: number) => Math.min(4000, Math.max(50, Math.round(n) || 500));

const Thumb = memo(function Thumb({ spec, px, tick }: { spec: Spec; px: number; tick: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sig = JSON.stringify(spec);
  useEffect(() => {
    const p = byId(spec.id);
    if (p && ref.current) render(p, spec, px, ref.current);
  }, [sig, px, tick]);
  return <canvas ref={ref} aria-hidden="true" />;
});

export function StickerMaker() {
  const [s, setS] = useState<State>(start);
  const [past, setPast] = useState<State[]>([]);
  const last = useRef({ key: '', at: 0 });
  const [cat, setCat] = useState('');
  const [tick, setTick] = useState(0); // 글꼴이 새로 들어오면 다시 그림
  const [name, setName] = useState('');
  const [kept, setKept] = useState<Kept[]>([]);
  const [boxBad, setBoxBad] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  const p = byId(s.id)!;
  const spec = useMemo(() => specOf(s), [s]);
  const vals = values(p, spec.v);
  const [outW, outH] = outSize(p, spec, s.px);

  // key가 같은 고침이 이어지면(글자 치기, 막대 끌기) 되돌리기 한 번으로 묶음
  const edit = (key: string, f: (o: State) => State) => {
    const now = Date.now();
    if (!key || key !== last.current.key || now - last.current.at > 900) setPast((h) => [...h.slice(-59), s]);
    last.current = { key, at: now };
    setS(f);
  };
  const patch = (key: string, d: Partial<State>) => edit(key, (o) => ({ ...o, ...d }));
  const setPer = (key: string, d: { v?: Record<string, string>; c?: Record<string, string> }) =>
    edit(key, (o) => ({ ...o, per: { ...o.per, [o.id]: { v: d.v ?? o.per[o.id]?.v ?? {}, c: d.c ?? o.per[o.id]?.c ?? {} } } }));
  const undo = () => {
    if (!past.length) return;
    last.current = { key: '', at: 0 };
    setS(past[past.length - 1]);
    setPast(past.slice(0, -1));
  };

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // 기억 못 해도 됨
    }
  }, [s]);
  useEffect(() => {
    if (cv.current) render(p, spec, 900, cv.current);
  }, [spec, tick]);
  const text = textOf(spec);
  // 글자를 빨리 쳐서 다음 불러오기가 이미 시작됐어도, 먼저 것이 끝나면 꼭 다시 그림
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  useEffect(() => {
    const all = STICKERS.flatMap((t) => t.fields.map((f) => f[2])).join('') + kept.map((k) => textOf(k.spec)).join('');
    void loadFonts(text + all).then((fresh) => alive.current && fresh && setTick((t) => t + 1));
  }, [text, kept]);
  useEffect(() => setTick((t) => t + 1), []); // 글꼴을 이미 불러온 뒤 탭을 다시 열었을 때

  // ── 보관함 ──
  useEffect(() => {
    let on = true;
    void (async () => {
      const b = await desktop?.read(BOX).catch(() => null);
      if (!b || !on) return;
      try {
        const o = JSON.parse(new TextDecoder().decode(b));
        if (!Array.isArray(o.stickers)) throw new Error('stickers');
        setKept(o.stickers.filter((k: any) => k?.spec?.id).map((k: any) => ({ name: String(k.name ?? ''), spec: { ...k.spec, v: k.spec.v ?? {}, c: k.spec.c ?? {}, font: k.spec.font ?? '', tape: k.spec.tape ?? '', edge: k.spec.edge !== false, fx: { ...fx0(), ...k.spec.fx } } })));
      } catch {
        setBoxBad(true); // 못 읽은 파일을 덮어쓰지 않게 보관함을 잠금
      }
    })();
    return () => void (on = false);
  }, []);
  const writeBox = async (list: Kept[]) => {
    try {
      await desktop?.write(BOX, JSON.stringify({ format: 'pygaki-stickers', version: 1, stickers: list }, null, 2));
      setKept(list);
      return true;
    } catch (e: any) {
      setMsg('보관함에 저장하지 못했어요: ' + (e?.message ?? e));
      return false;
    }
  };
  const fileName = (cleanName(name).trim() || 'sticker ' + p.id);
  // 같은 이름이 있으면 그 자리를 바꿈
  const keep = async () => {
    const one = { name: fileName, spec };
    const ok = await writeBox(kept.some((k) => k.name === fileName) ? kept.map((k) => (k.name === fileName ? one : k)) : [one, ...kept]);
    if (ok) setMsg(`보관함에 담았어요: ${fileName}`);
  };
  const openKept = (k: Kept) => {
    if (!byId(k.spec.id)) return;
    edit('', (o) => ({ ...o, id: k.spec.id, per: { ...o.per, [k.spec.id]: { v: k.spec.v, c: k.spec.c } }, font: k.spec.font, edge: k.spec.edge, tape: k.spec.tape, fx: k.spec.fx }));
    setName(k.name);
    setSaved(null);
  };

  // ── 저장 ──
  const savePng = async () => {
    setBusy(true);
    setSaved(null);
    try {
      await loadFonts(text);
      const c = render(p, spec, s.px);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (!blob) return setMsg('PNG를 만들지 못했어요. 가로 크기를 줄여 보세요.');
      if (!desktop?.saveFile) {
        // 개발 서버(브라우저)에서는 내려받기로
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fileName + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        return;
      }
      const r = await desktop.saveFile('images/stickers', fileName + '.png', 'png', new Uint8Array(await blob.arrayBuffer()));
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
  // images 안의 그림은 파일 이름(소문자)이 그대로 렌파이 이미지 이름. 영문이 아니면 이름을 따로 붙여 줌
  const base = (saved?.rel ?? '').replace(/^.*\//, '').replace(/\.png$/i, '').toLowerCase();
  const rpy = !saved?.rel
    ? ''
    : /^images\//i.test(saved.rel) && /^[a-z_][a-z0-9_]*( [a-z0-9_]+)*$/.test(base)
      ? `show ${base}`
      : `image sticker ${p.id} = "${saved.rel}"\nshow sticker ${p.id}`;

  const list = STICKERS.filter((t) => !cat || t.cat === cat);
  const pick = (id: string) => {
    if (id === s.id) return;
    patch('', { id });
    setName('');
    setSaved(null);
  };

  return (
    <div className="itl-pane stk">
      <div className="mask-head">
        <h3>스티커 제작기</h3>
      </div>
      <p className="mask-lead">길거리 전단 꼴 스티커를 골라 글자와 색을 바꾸고, 낡게 만들어 투명 PNG로 저장해요. 글자는 칸에 맞춰 저절로 늘고 줄어요.</p>

      <div className="ptm-chips" role="radiogroup" aria-label="스티커 분류">
        {['', ...CATS].map((c) => (
          <button key={c} role="radio" aria-checked={cat === c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c || '전체'}</button>
        ))}
      </div>
      <div className="stk-list">
        {list.map((t, i) => (
          <button key={t.id} className={'stk-th' + (t.id === s.id ? ' on' : '')} title={t.name} aria-label={t.name} aria-pressed={t.id === s.id} onClick={() => pick(t.id)}>
            <Thumb px={150} tick={tick} spec={{ id: t.id, v: s.per[t.id]?.v ?? {}, c: s.per[t.id]?.c ?? {}, font: '', edge: true, tape: '', fx: { ...fx0(), rot: TILTS[i % 7] } }} />
          </button>
        ))}
      </div>

      <div className="stk-body">
      <div className="stk-view">
      <div className={'stk-stage ' + (s.wall === 'none' ? 'checker' : s.wall)}>
        <canvas ref={cv} role="img" aria-label="스티커 미리보기" />
      </div>
      <div className="wm-bar">
        <button disabled={!past.length} onClick={undo}>↶ 되돌리기</button>
        <span className="sp" />
        <span className="mask-dim">미리보기 벽</span>
        <div className="ptm-chips" role="radiogroup" aria-label="미리보기 벽" title="벽은 보기만 하는 것이고 PNG에는 안 들어가요">
          {WALLS.map(([v, l]) => (
            <button key={v} role="radio" aria-checked={s.wall === v} className={s.wall === v ? 'on' : ''} onClick={() => setS((o) => ({ ...o, wall: v }))}>{l}</button>
          ))}
        </div>
      </div>

      {msg && <div className={'mask-alert' + (/못/.test(msg) ? ' err' : '')} role="status">{msg}</div>}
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
        <button disabled={!desktop || boxBad} onClick={() => void keep()}>보관함에 담기</button>
        <button className="primary solid" disabled={busy} onClick={() => void savePng()} title="저장 창이 game/images/stickers에서 열려요">PNG 저장…</button>
      </div>
      </div>

      <div className="stk-side">
        <section className="ptm-sec">
          <h4>글자</h4>
          {p.fields.map(([k, l]) => (
            <label key={p.id + k} className="ptm-rng stk-text">
              <span>{l}</span>
              <input type="text" value={vals[k]} onChange={(e) => setPer('v' + k, { v: { ...spec.v, [k]: e.target.value } })} />
            </label>
          ))}
          <div className="wm-btns">
            <button title="실제로 쓰이지 않는 번호(010-0…)로 채워요" onClick={() => setPer('', { v: { ...spec.v, ...fakeNumbers(p) } })}>가짜 번호</button>
            <button onClick={() => setPer('', { v: Object.fromEntries(p.fields.map(([k]) => [k, ''])) })}>글자 비우기</button>
            <button onClick={() => setPer('', { v: {} })}>처음 글자로</button>
          </div>
          <span className="mask-dim">빈 칸은 그리지 않아요.</span>
        </section>

        <section className="ptm-sec">
          <h4>모양</h4>
          <div className="stk-colors">
            {Object.entries(p.colors).map(([k, v]) => (
              <label key={k}>
                <input type="color" value={spec.c[k] ?? v} onChange={(e) => setPer('c' + k, { c: { ...spec.c, [k]: e.target.value } })} />
                <span>{COLOR_NAMES[k] ?? k}</span>
              </label>
            ))}
            <button onClick={() => setPer('', { c: {} })}>원래 색</button>
          </div>
          <label className="ptm-rng">
            <span>제목 글꼴</span>
            <select value={s.font} onChange={(e) => patch('', { font: e.target.value })}>
              {FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="ptm-rng">
            <span>테이프</span>
            <select value={s.tape} onChange={(e) => patch('', { tape: e.target.value })}>
              {TAPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="ptm-rng">
            <span>기울기</span>
            <input type="range" min={-20} max={20} value={s.fx.rot} onChange={(e) => patch('rot', { fx: { ...s.fx, rot: Number(e.target.value) } })} />
            <output>{s.fx.rot + '°'}</output>
          </label>
          <label className="mask-check"><input type="checkbox" checked={s.edge} onChange={(e) => patch('', { edge: e.target.checked })} />흰 여백 두르기</label>
        </section>

        <section className="ptm-sec">
          <h4>낡은 정도</h4>
          <div className="ptm-chips">
            {AGES.map(([l, a]) => {
              const on = FX.every(([k], i) => s.fx[k] === a[i]);
              return <button key={l} aria-pressed={on} className={on ? 'on' : ''} onClick={() => patch('', { fx: { ...s.fx, ...Object.fromEntries(FX.map(([k], i) => [k, a[i]])) } })}>{l}</button>;
            })}
          </div>
          {FX.map(([k, l]) => (
            <label key={k} className="ptm-rng">
              <span>{l}</span>
              <input type="range" min={0} max={100} value={s.fx[k]} onChange={(e) => patch('fx' + k, { fx: { ...s.fx, [k]: Number(e.target.value) } })} />
              <output>{s.fx[k]}</output>
            </label>
          ))}
          <div className="wm-btns">
            <button disabled={FX.every(([k]) => !s.fx[k])} title="낡은 정도는 그대로 두고 얼룩과 찢긴 자리만 바꿔요" onClick={() => patch('', { fx: { ...s.fx, seed: Math.floor(Math.random() * 1e6) } })}>🎲 다른 모양으로 낡게</button>
          </div>
        </section>

        <section className="ptm-sec">
          <h4>저장</h4>
          <label className="ptm-rng stk-text">
            <span>이름</span>
            <input type="text" value={name} placeholder={'sticker ' + p.id} title="영문 소문자, 숫자, 빈칸, _ 만. 렌파이에서 show 뒤에 적는 이름이에요" onChange={(e) => setName(cleanName(e.target.value))} />
          </label>
          <label className="ptm-rng">
            <span>가로 크기</span>
            <span className="mask-row">
              <PxInput value={s.px} onChange={(px) => setS((o) => ({ ...o, px }))} />px
            </span>
          </label>
          <span className="mask-dim stk-out">{`PNG 크기 ${outW} × ${outH}`}</span>
          <span className="mask-dim">여백, 테이프, 기울기만큼 PNG가 조금 더 커져요. 게임에 보일 크기로 저장하면 가장 또렷해요.</span>
        </section>
      </div>
      </div>

      <section className="ptm-sec">
        <h4>보관함</h4>
        {boxBad && <div className="mask-alert err" role="alert">보관함 파일을 읽지 못했어요. 덮어쓰지 않도록 잠가 두었어요. 프로젝트 폴더의 .pygaki_stickers.json을 확인해 주세요.</div>}
        {!boxBad && !kept.length && <span className="mask-dim">[보관함에 담기]를 누르면 이 프로젝트에 남아서 나중에 다시 열어 고칠 수 있어요.</span>}
        {!!kept.length && (
          <div className="stk-kept">
            {kept.map((k, i) => (
              <div key={k.name + i} className="stk-card">
                <button className="stk-th" disabled={!byId(k.spec.id)} title="열어서 고치기" aria-label={k.name} onClick={() => openKept(k)}>
                  {byId(k.spec.id) ? <Thumb px={150} tick={tick} spec={k.spec} /> : <span className="mask-dim">이 판에 없는 스티커</span>}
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

// 치는 동안에는 범위를 안 맞추고, 칸을 떠나거나 Enter에서 맞춤
function PxInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [t, setT] = useState<string | null>(null);
  const done = () => {
    if (t !== null) onChange(clampPx(Number(t)));
    setT(null);
  };
  return <input type="number" className="sf-num" min={50} max={4000} step={50} value={t ?? value} onChange={(e) => setT(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === 'Enter' && done()} />;
}
