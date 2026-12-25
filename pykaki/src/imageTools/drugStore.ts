// 서류 제작기: 약 템플릿 모음 (화면은 DrugShelf.tsx, 처음부터 있는 것은 drugList.ts).
// 프로젝트에 저장하는 것은 사용자가 만들거나 고친 것뿐이고(.pygaki_docs.json의 book), 고친 것은 처음 것과 id가 같다
import { createContext } from 'react';
import { BASE_DRUGS, BASE_SETS, drug, type DrugSet, type DrugTpl, type Rec, type SetItem } from './drugList';
import { PropDoc } from './propDoc';

/** cautions: 주의사항. 처음부터 있는 것을 고치면 id가 그 이름("졸음 주의"), 새로 만든 것은 c… */
export interface Book { drugs: DrugTpl[]; sets: DrugSet[]; cautions: Rec[] }
export interface Shelf { book: Book; change: (f: (b: Book) => Book) => void; locked: boolean }

export const EMPTY: Book = { drugs: [], sets: [], cautions: [] };
export const ShelfCtx = createContext<Shelf>({ book: EMPTY, change: () => {}, locked: true });

let n = 0;
export const newId = (head: string) => head + Date.now().toString(36) + (n++).toString(36);

const obj = (x: unknown): Rec => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Rec) : {});
const arr = (x: unknown): Rec[] => (Array.isArray(x) ? x.map(obj).filter((i) => typeof i.id === 'string' && i.id) : []);
const str = (x: unknown, or = '') => (typeof x === 'string' || typeof x === 'number' ? String(x) : or);

/** 저장된 약 하나를 지금 꼴로 (꼴이 다른 칸은 처음 값) */
export function fixDrug(x: unknown): Rec {
  const base = drug(), from = obj(x);
  for (const k of Object.keys(base)) {
    const a = base[k], b = from[k];
    if (Array.isArray(a)) base[k] = Array.isArray(b) ? b.filter((i) => typeof i === 'string') : a;
    else if (typeof a === 'boolean') base[k] = !!b;
    else base[k] = str(b, a);
  }
  return base;
}
export function fixBook(x: unknown): Book {
  const o = obj(x);
  return {
    drugs: arr(o.drugs).map((t) => ({ id: t.id, p: fixDrug(t.p) })),
    sets: arr(o.sets).map((s) => ({ id: s.id, name: str(s.name), items: arr(s.items).map((i) => ({ id: i.id, qty: str(i.qty), times: str(i.times), days: str(i.days) })) })),
    cautions: arr(o.cautions).map((c) => ({ id: c.id, name: str(c.name), kind: str(c.kind, 'sym'), sym: str(c.sym, '주의'), ban: !!c.ban, txt: str(c.txt), img: str(c.img) })),
  };
}

type Key = keyof Book;
const merge = <T extends { id: string }>(base: T[], own: T[]) => [...base.map((b) => own.find((x) => x.id === b.id) ?? b), ...own.filter((x) => !base.some((b) => b.id === x.id))];
export const allDrugs = (b: Book) => merge(BASE_DRUGS, b.drugs);
export const allSets = (b: Book) => merge(BASE_SETS, b.sets);
export const isBase = (k: Key, id: string) => (k === 'drugs' ? BASE_DRUGS.some((x) => x.id === id) : k === 'sets' ? BASE_SETS.some((x) => x.id === id) : id in PropDoc.CAUTIONS);

const upsert = <T extends { id: string }>(a: T[], x: T) => (a.some((y) => y.id === x.id) ? a.map((y) => (y.id === x.id ? x : y)) : [...a, x]);
export const putDrug = (b: Book, id: string, p: Rec): Book => ({ ...b, drugs: upsert(b.drugs, { id, p: { ...p, tpl: '' } }) });
export const putSet = (b: Book, s: DrugSet): Book => ({ ...b, sets: upsert(b.sets, s) });
export const putCaution = (b: Book, c: Rec): Book => ({ ...b, cautions: upsert(b.cautions as { id: string }[], c as { id: string }) });
/** 지우기. 처음부터 있는 것이면 처음 모양으로 돌아감 */
export function drop(b: Book, k: Key, id: string): Book {
  const o = { ...b, [k]: (b[k] as { id: string }[]).filter((x) => x.id !== id) };
  if (isBase(k, id)) return o;
  if (k === 'drugs') o.sets = o.sets.map((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
  if (k === 'cautions') o.drugs = o.drugs.map((t) => ({ ...t, p: { ...t.p, badges: t.p.badges.filter((x: string) => x !== id) } }));
  return o;
}

/** 주의사항 하나의 온전한 값 */
export const cautionOf = (id: string, customs: Rec[]): Rec => ({ txt: '', img: '', ...PropDoc.caution(id, { customs }), id });
const sameCaution = (a: Rec, b: Rec) => ['name', 'kind', 'sym', 'ban', 'txt', 'img'].every((k) => (a[k] || '') === (b[k] || ''));
/** 지금 서류가 이 주의사항을 다른 모양으로 쓰는지 */
export const cautionDiffers = (d: Rec, id: string, b: Book) => d.drugs.some((p: Rec) => p.badges.includes(id)) && !sameCaution(cautionOf(id, d.customs), cautionOf(id, b.cautions));

/** 약 내용이 같은지 (먹는 양과 날수는 빼고) */
export const sameDrug = (a: Rec, b: Rec) => Object.keys(drug()).every((k) => ['qty', 'times', 'days', 'tpl'].includes(k) || JSON.stringify(a[k]) === JSON.stringify(b[k]));

/** 서류에 없는 주의사항만 템플릿 모음에서 가져와 더함 */
export function withCautions(customs: Rec[], drugs: Rec[], from: Rec[]): Rec[] {
  const ids = new Set<string>(drugs.flatMap((p) => p.badges));
  return [...customs, ...from.filter((c) => ids.has(c.id) && !customs.some((x) => x.id === c.id))];
}
/** 템플릿들을 서류에 넣을 약으로 */
export function takeDrugs(b: Book, items: (Pick<SetItem, 'id'> & Partial<SetItem>)[]): Rec[] {
  const all = allDrugs(b);
  return items.flatMap(({ id, ...dose }) => {
    const t = all.find((x) => x.id === id);
    return t ? [{ ...t.p, ...dose, tpl: id }] : [];
  });
}
/** 서류의 약을 템플릿으로. 새로 만든 주의사항도 같이 담음 (처음부터 있는 아이콘을 고친 것은 다른 템플릿까지 바뀌므로 안 담음) */
export const saveDrug = (b: Book, id: string, p: Rec, customs: Rec[]): Book => ({ ...putDrug(b, id, p), cautions: withCautions(b.cautions, [p], customs.filter((c) => !isBase('cautions', c.id))) });
/** 서류의 약들을 세트로. 같은 템플릿이 없는 약은 새 템플릿으로 담음 */
export function saveSet(b: Book, name: string, drugs: Rec[], customs: Rec[]): { book: Book; set: DrugSet; made: number } {
  let made = 0;
  const items = drugs.map((p) => {
    const same = allDrugs(b).filter((t) => sameDrug(t.p, p));
    let id = (same.find((t) => t.id === p.tpl) ?? same[0])?.id;
    if (!id) {
      id = newId('t');
      made++;
      b = saveDrug(b, id, p, customs);
    }
    return { id, qty: p.qty, times: p.times, days: p.days };
  });
  const set = { id: newId('s'), name, items };
  return { book: putSet(b, set), set, made };
}
/** 작은 그림에 바로 나오게 올린 그림을 미리 불러옴 */
export const loadPics = (b: { drugs?: Rec[]; customs?: Rec[]; cautions?: Rec[] }) =>
  Promise.all([...(b.drugs ?? []).flatMap((t) => [(t.p ?? t).photo, (t.p ?? t).photo2]), ...[...(b.customs ?? []), ...(b.cautions ?? [])].map((c) => c.img)].filter(Boolean).map((u) => PropDoc.loadImg(u)));
