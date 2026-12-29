// 서류 제작기의 칸과 버튼 (DocMaker.tsx와 약 템플릿 DrugShelf.tsx가 같이 씀)
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { cardRow, drug, item, phrase, type Rec } from './docDefaults';
import type { FieldDef } from './docForm';
import { DrugShelf } from './DrugShelf';
import { ShelfCtx, allDrugs, cautionOf, isBase, newId, putCaution, sameDrug, saveDrug, withCautions } from './drugStore';
import { PropDoc } from './propDoc';

/** 값 하나 바꾸기. 묶음 이름이 같은 고침이 이어지면 되돌리기 한 번 */
export type Put = (d: Rec, group?: string) => void;

export const move = <T,>(a: T[], i: number, n: number) => {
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

export function FileBtn({ accept, onFile, title, children }: { accept: string; onFile: (f: File) => void; title?: string; children: ReactNode }) {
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
export function Field({ f, o, put }: { f: FieldDef; o: Rec; put: Put }) {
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
      return <Items o={o} put={put} code={f.code} opt={f.opt} />;
    case 'phrases':
      return <Phrases o={o} put={put} />;
    case 'cards':
      return <Cards o={o} put={put} />;
    case 'drugs':
      return <Drugs o={o} put={put} />;
    case 'shelf':
      return <DrugShelf o={o} put={put} />;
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

export function Chips({ label, opts, value, onPick, pic }: { label: string; opts: [string, string][]; value: string; onPick: (v: string) => void; pic?: (v: string) => ReactNode }) {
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

export function Moves({ i, n, onMove, onDel }: { i: number; n: number; onMove: (by: number) => void; onDel: () => void }) {
  return (
    <span className="doc-moves">
      <button title="위로" aria-label="위로" disabled={!i} onClick={() => onMove(-1)}>↑</button>
      <button title="아래로" aria-label="아래로" disabled={i === n - 1} onClick={() => onMove(1)}>↓</button>
      <button title="빼기" aria-label="빼기" onClick={onDel}>✕</button>
    </span>
  );
}

/** 뒷면에 찍는 컬러 문구들 */
function Phrases({ o, put }: { o: Rec; put: Put }) {
  const a: Rec[] = o.phrases;
  return (
    <>
      {a.map((p, i) => {
        const one: Put = (v, group) => put({ phrases: a.map((x, j) => (j === i ? { ...x, ...v } : x)) }, group && `phrase${i}${group}`);
        return (
          <div key={i} className="doc-item">
            <div className="doc-hd">
              <b>{`문구 ${i + 1}`}</b>
              <Moves i={i} n={a.length} onMove={(n) => put({ phrases: move(a, i, n) })} onDel={() => put({ phrases: a.filter((_, j) => j !== i) })} />
            </div>
            <Field f={{ k: 'text', l: '글', t: 'area' }} o={p} put={one} />
            <Field f={{ k: 'color', l: '색', t: 'color' }} o={p} put={one} />
            <Field f={{ k: 'size', l: '크기', t: 'range', min: 14, max: 80 }} o={p} put={one} />
          </div>
        );
      })}
      <div className="wm-btns"><button onClick={() => put({ phrases: [...a, phrase()] })}>＋ 문구 더하기</button></div>
    </>
  );
}

/** 뒷면 [표1]의 카드사들 */
function Cards({ o, put }: { o: Rec; put: Put }) {
  const a: Rec[] = o.cards;
  const cell = (i: number, k: string, l: string) => (
    <label>
      <span>{l}</span>
      <input type="text" value={a[i][k]} onChange={(e) => put({ cards: a.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) }, `card${i}${k}`)} />
    </label>
  );
  return (
    <>
      {a.map((_, i) => (
        <div key={i} className="doc-item">
          <div className="doc-hd">
            <b>{`카드사 ${i + 1}`}</b>
            <Moves i={i} n={a.length} onMove={(n) => put({ cards: move(a, i, n) })} onDel={() => put({ cards: a.filter((_, j) => j !== i) })} />
          </div>
          <div className="doc-cells">
            {cell(i, 'name', '이름')}
            {cell(i, 'rate', '할부수수료율')}
          </div>
          <div className="doc-cells">{cell(i, 'addr', '주소')}</div>
        </div>
      ))}
      <div className="wm-btns"><button onClick={() => put({ cards: [...a, cardRow()] })}>＋ 카드사 더하기</button></div>
    </>
  );
}

function Items({ o, put, code, opt }: { o: Rec; put: Put; code?: boolean; opt?: boolean }) {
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
          {opt && <Field f={{ k: 'opt', l: '고른 것', t: 'area' }} o={a[i]} put={(v) => put({ items: a.map((x, j) => (j === i ? { ...x, ...v } : x)) }, `item${i}opt`)} />}
        </div>
      ))}
      <div className="wm-btns"><button onClick={() => put({ items: [...a, item()] })}>＋ 품목 더하기</button></div>
      {!opt && <span className="mask-dim">합계와 부가세는 저절로 계산돼요.</span>}
    </>
  );
}

/** 끌거나 화살표로 차례를 바꾸는 조각들 */
export function Sorter({ list, onSort, onEdit, onDel }: { list: { k: string; label: string; pic?: ReactNode }[]; onSort: (keys: string[]) => void; onEdit?: (k: string) => void; onDel?: (k: string) => void }) {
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
          {onEdit && <button title="이름과 아이콘 바꾸기" aria-label="이름과 아이콘 바꾸기" onClick={() => onEdit(k)}>✎</button>}
          {onDel && <button title="빼기" aria-label="빼기" onClick={() => onDel(k)}>✕</button>}
        </div>
      ))}
    </div>
  );
}

// ── 구석 문양 ── 늘 하나는 찍힌다 ("없음"을 만들지 않음, propDoc.ts 맨 위)
export function Emblem({ o, put }: { o: Rec; put: Put }) {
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
  const stroke = (a: [number, number], b: [number, number]) => {
    const g = ref.current!.getContext('2d')!;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = pen.erase ? '#fff' : '#111';
    g.lineWidth = pen.w * (pen.erase ? 2 : 1);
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
          stroke(p, p);
        }}
        onPointerMove={(e) => {
          const l = line.current;
          if (l?.id !== e.pointerId) return;
          const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
          for (const q of all.length ? all : [e.nativeEvent]) {
            const p = at(q);
            stroke(l.at, p);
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
export function Pic({ w, h, sig, draw }: { w: number; h: number; sig: string; draw: (c: CanvasRenderingContext2D) => void }) {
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

/** 약 앞뒤 그림. tick은 사진을 불러온 뒤 다시 그리게 */
export function PillPic({ p, tick = 0 }: { p: Rec; tick?: number }) {
  const sig = [p.form, p.formEtc, p.shape, p.other, p.color, p.color2, p.score, p.front, p.back, p.photo.length, p.photo2.length, p.photo.slice(-20), p.photo2.slice(-20), tick].join();
  return (
    <Pic
      w={76}
      h={38}
      sig={sig}
      draw={(c) => {
        if (p.photo ? !p.photo2 : p.form === '기타') return PropDoc.pill(c, 38, 19, 17, p);
        PropDoc.pill(c, 20, 19, 16, p, 'front');
        PropDoc.pill(c, 56, 19, 16, p, 'back');
      }}
    />
  );
}

function Drugs({ o, put }: { o: Rec; put: Put }) {
  const a: Rec[] = o.drugs;
  const [open, setOpen] = useState(-1);
  const [tick, redraw] = useState(0);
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
        const isOpen = open === i;
        return (
          <div key={i} className="doc-item">
            <div className="doc-hd">
              <button className="doc-drug" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                <PillPic p={p} tick={tick} />
                <b data-no-tr>{p.name || '-'}</b>
                <i aria-hidden="true">{isOpen ? '▾' : '▸'}</i>
              </button>
              <Moves i={i} n={a.length} onMove={(n) => (setOpen(-1), put({ drugs: move(a, i, n) }))} onDel={() => (setOpen(-1), put({ drugs: a.filter((_, j) => j !== i) }))} />
            </div>
            {isOpen && (
              <>
                <DrugForm o={o} p={p} put={put} set={set} />
                <ToShelf o={o} p={p} set={set} put={put} />
              </>
            )}
          </div>
        );
      })}
      <div className="wm-btns"><button onClick={() => (put({ drugs: [...a, drug()] }), setOpen(a.length))}>＋ 약 더하기</button></div>
    </>
  );
}

/** 서류의 약 ↔ 템플릿 */
function ToShelf({ o, p, put, set }: { o: Rec; p: Rec; put: Put; set: Put }) {
  const { book, change, locked } = useContext(ShelfCtx);
  const t = allDrugs(book).find((x) => x.id === p.tpl);
  const same = !!t && sameDrug(t.p, p);
  return (
    <>
      <h5>템플릿</h5>
      <span className="mask-dim">{!t ? '템플릿으로 담아 두면 다른 서류에서도 꺼내 쓸 수 있어요.' : same ? '템플릿과 같은 내용이에요.' : '템플릿에서 꺼낸 뒤 고친 약이에요.'}</span>
      <div className="wm-btns">
        {t && !same && <button disabled={locked} onClick={() => change((b) => saveDrug(b, t.id, p, o.customs))}>고친 대로 템플릿 바꾸기</button>}
        {t && !same && <button onClick={() => put({ drugs: o.drugs.map((x: Rec) => (x === p ? { ...t.p, qty: p.qty, times: p.times, days: p.days, tpl: t.id } : x)), customs: withCautions(o.customs, [t.p], book.cautions) })}>템플릿대로 되돌리기</button>}
        {!same && (
          <button
            disabled={locked}
            onClick={() => {
              const id = newId('t');
              change((b) => saveDrug(b, id, p, o.customs));
              set({ tpl: id });
            }}
          >새 템플릿으로 담기</button>
        )}
      </div>
    </>
  );
}

/** 약 하나의 칸들. 템플릿을 고칠 때(shelf)는 생김새부터 보임 */
export function DrugForm({ o, p, put, set, shelf }: { o: Rec; p: Rec; put: Put; set: Put; shelf?: boolean }) {
  const f = (k: string, l: string, t?: FieldDef['t']) => <Field key={k} f={{ k, l, t }} o={p} put={set} />;
  const pick = (k: string, l: string, opts: string[], pic?: (v: string) => ReactNode) => <Chips label={l} opts={same(opts)} value={p[k]} onPick={(v) => set({ [k]: v })} pic={pic} />;
  const etc = p.form === '기타', cap = p.form === '경질캡슐';
  const look = (
    <>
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
    </>
  );
  return (
    <>
      {shelf && look}
      <h5>내용</h5>
      {f('name', '약 이름')}
      {f('klass', '짧은 분류')}
      {f('cat', '약효 분류')}
      {f('ingr', '성분, 용량')}
      <Doses p={p} put={set} />
      {o.layout === 'card' && f('useDoc', '"의사 지시대로 사용"으로 찍기', 'check')}
      {f('guide', '복약안내', 'area')}
      <label className="ptm-rng stk-text">
        <span>생김새 설명</span>
        <input type="text" data-no-tr value={p.look} placeholder={PropDoc.look({ ...p, look: '' })} onChange={(e) => set({ look: e.target.value }, 'look')} />
      </label>
      {!shelf && look}
      <h5>주의사항</h5>
      {f('caution', '설명 글', 'area')}
      <Cautions o={o} p={p} put={put} set={set} shelf={shelf} />
    </>
  );
}

export function Doses({ p, put }: { p: Rec; put: Put }) {
  return (
    <div className="doc-cells">
      {[['qty', '1회 양'], ['times', '1일 횟수'], ['days', '일수']].map(([k, l]) => (
        <label key={k}><span>{l}</span><input type="text" value={p[k]} onChange={(e) => put({ [k]: e.target.value }, k)} /></label>
      ))}
    </div>
  );
}

export const Icon = ({ q, s = 20 }: { q: any; s?: number }) => <Pic w={s} h={s} sig={[q.kind, q.sym, q.txt, q.ban, (q.img || '').length, (q.img || '').slice(-20)].join()} draw={(c) => PropDoc.drawIcon(c, q, 0, 0, s, { frame: false, lw: 3 })} />;

/** 주의사항 하나의 이름과 아이콘 고치기 */
export function CautionForm({ m, put, children }: { m: Rec; put: Put; children: ReactNode }) {
  return (
    <div className="doc-custom">
      <Field f={{ k: 'name', l: '이름' }} o={m} put={put} />
      <Chips label="아이콘" opts={[['sym', '고르기'], ['txt', '글자'], ['img', '그림'], ['none', '없음']]} value={m.kind} onPick={(v) => put({ kind: v })} />
      {m.kind === 'sym' && (
        <div className="ptm-chips">
          {Object.keys(PropDoc.SYM).map((x) => (
            <button key={x} title={x} aria-label={x} aria-pressed={m.sym === x} className={'doc-pic' + (m.sym === x ? ' on' : '')} onClick={() => put({ sym: x })}><Icon q={{ kind: 'sym', sym: x }} s={24} /></button>
          ))}
        </div>
      )}
      {m.kind === 'txt' && <Field f={{ k: 'txt', l: '1~3글자' }} o={m} put={put} />}
      {m.kind === 'img' && <Field f={{ k: 'img', l: '그림', t: 'image' }} o={m} put={put} />}
      {m.kind === 'img' && <span className="mask-dim">흰 바탕은 비치고 진한 부분만 찍혀요.</span>}
      {m.kind !== 'none' && <Field f={{ k: 'ban', l: '금지 사선 긋기', t: 'check' }} o={m} put={put} />}
      <div className="wm-btns">{children}</div>
    </div>
  );
}

function Cautions({ o, p, put, set, shelf }: { o: Rec; p: Rec; put: Put; set: Put; shelf?: boolean }) {
  const { book, change, locked } = useContext(ShelfCtx);
  const [editing, setEditing] = useState('');
  // 서류에 있는 것이 먼저, 없으면 템플릿 모음의 것
  const customs: Rec[] = [...o.customs, ...book.cautions.filter((c) => !o.customs.some((x: Rec) => x.id === c.id))];
  const name = (q: Rec) => q.name || '이름 없음';
  const on = (id: string) => cautionOf(id, o.customs);
  const rest = [...new Set([...Object.keys(PropDoc.CAUTIONS), ...customs.map((x) => x.id)])].filter((k) => !p.badges.includes(k));
  const m = p.badges.includes(editing) ? on(editing) : null;
  const base = isBase('cautions', editing);
  const own = o.customs.some((x: Rec) => x.id === editing);
  const upd: Put = (v, g) => {
    const x = { ...on(editing), ...v };
    put({ customs: own ? o.customs.map((c: Rec) => (c.id === editing ? x : c)) : [...o.customs, x] }, g && 'cu' + editing + g);
  };
  const add = (id: string, c?: Rec) => {
    const q = c ?? customs.find((x) => x.id === id);
    put({
      customs: q && !o.customs.some((x: Rec) => x.id === id) ? [...o.customs, q] : o.customs,
      drugs: o.drugs.map((x: Rec) => (x === p ? { ...x, badges: [...x.badges, id] } : x)),
    });
  };
  const make = () => {
    const id = newId('c');
    add(id, { id, name: '새 주의사항', kind: 'sym', sym: '주의', ban: false, txt: '', img: '' });
    setEditing(id);
  };
  return (
    <>
      {!!p.badges.length && (
        <Sorter
          list={p.badges.map((k: string) => ({ k, label: name(on(k)), pic: <Icon q={on(k)} /> }))}
          onSort={(a) => set({ badges: a }, 'badges')}
          onEdit={(k) => setEditing(k === editing ? '' : k)}
          onDel={(k) => set({ badges: p.badges.filter((x: string) => x !== k) })}
        />
      )}
      {m && (
        <CautionForm m={m} put={upd}>
          <button onClick={() => setEditing('')}>다 됐어요</button>
          {!shelf && own && <button disabled={locked} title="다음에 만드는 서류에서도 이 모양으로 나와요" onClick={() => change((b) => putCaution(b, m))}>템플릿에도 담기</button>}
          {own && base && <button onClick={() => put({ customs: o.customs.filter((x: Rec) => x.id !== m.id) })}>원래 아이콘으로</button>}
          {!base && !shelf && <button onClick={() => put({ customs: o.customs.filter((x: Rec) => x.id !== m.id), drugs: o.drugs.map((x: Rec) => ({ ...x, badges: x.badges.filter((b: string) => b !== m.id) })) })}>모든 약에서 지우기</button>}
          <span className="mask-dim">{shelf ? '이 주의사항을 쓰는 템플릿이 모두 같이 바뀌어요.' : '이 서류에서 이 주의사항을 쓰는 약이 모두 같이 바뀌어요.'}</span>
        </CautionForm>
      )}
      <span className="mask-dim">눌러서 더하기</span>
      <div className="ptm-chips doc-more">
        {rest.map((k) => {
          const q = cautionOf(k, customs);
          return <button key={k} onClick={() => add(k)}><Icon q={q} /><span>{name(q)}</span></button>;
        })}
        <button className="doc-new" onClick={make}>＋ 새로 만들기</button>
      </div>
    </>
  );
}
