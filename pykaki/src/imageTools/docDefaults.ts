// 서류 제작기의 처음 내용과 저장 꼴 (화면은 DocMaker.tsx, 그리기는 propDoc.ts).
// 실제 상호, 로고, 약 이름은 넣지 않는다. 여기 글은 서류에 찍히는 견본이라 번역하지 않음 (i18n/extract.cjs에서 뺌)
import { PropDoc, type DocKind } from './propDoc';

export type Rec = Record<string, any>;
export interface Doc { d: Rec; fx: Rec; wm: Rec }
export type Docs = Record<DocKind, Doc>;

const now = new Date();
const p2 = (n: number) => String(n).padStart(2, '0');
const D = `${now.getFullYear()}.${p2(now.getMonth() + 1)}.${p2(now.getDate())}`;
const TM = `${p2(now.getHours())}:${p2(now.getMinutes())}`;

const fx = (o: Rec = {}): Rec => ({ bleed: 35, blur: 12, fade: 18, smudge: 0, streak: 15, dirt: 15, grain: 25, crease: 15, paper: '#f7f6f2', ink: '#1b1b1f', edge: 'zig', seed: 7, scale: 2, ...o });
const wm = (o: Rec = {}): Rec => ({ on: false, text: '', img: '', size: 92, opacity: 16, angle: 0, gap: 230, offset: 70, tile: 'one', style: 'fill', ...o });
const mark = (): Rec => ({ emblem: '달', emblemDraw: '', emblemImg: '', emblemRing: true, emblemSize: 140, markPos: 'l' });
export const MARK_KEYS = Object.keys(mark());

export const drug = (o: Rec = {}): Rec => ({ name: '새 약', klass: '', ingr: '', cat: '', guide: '', caution: '', badges: [], qty: '1', times: '3', days: '3', useDoc: false, color: '하양', color2: '하양', shape: '원형', other: '하트', form: '정제', formEtc: '점안액', score: '없음', front: '', back: '', look: '', photo: '', photo2: '', ...o });
export const item = (o: Rec = {}): Rec => ({ name: '새 품목', price: '1000', qty: '1', disc: '0', code: '', ...o });

export const defaults = (): Docs => ({
  receipt1: {
    d: {
      ...mark(), font: 'gulim', dot: true, cols: 44, lh: 28, unit: '',
      slogan: '"없는 것 빼고 다, 두루상회"', company: '(주)두루상회_달빛점', addr: '은하시 달빛구 별내로 62 (초승동)', ceo: '나두루', biz: '52063', hq: '은하시 해오름구 새벽로 274 (여명동)',
      notice: '교환/환불 14일 이내,\n영수증, 결제카드 지참 후 구입매장에서 가능\n포장/가격 택 훼손시 교환/환불 불가',
      pos: '0019533', date: `${D} ${TM}:26`,
      items: [item({ name: '반짝이 알카라인건전지', code: '1010735' }), item({ name: '튼튼 노끈 10m', price: '2000', qty: '2', code: '55569' }), item({ name: '새콤 츄어블 12정', code: '286314' })],
      pay: '카드/간편결제', cardName: '새벽카드', cardNo: '0415', appr: '3286', tail: '상품 및 기타 문의 : 0000-4400', barcode: '20612120310919533', foot: '◈ 두루상회를 찾아 주셔서 감사합니다 ◈',
    },
    fx: fx(),
    wm: wm({ on: true, text: '두루상회' }),
  },
  slip: {
    d: {
      ...mark(), font: 'gulim', dot: true, cols: 46, lh: 29, unit: '원',
      company: '별빛의원', ceo: '한별', biz: '00455', tel: '478-5522', addr: '은하시 달빛구 둔덕중로 38 603호(초승동, 샛별빌딩)',
      cardName: '새벽카드', kind: 'IC 승인', cat: '00022****1', serial: '3834', cardNo: '5105', date: `${D.slice(2).replace(/\./g, '/')} ${TM}:38`, appr: '9044', shopNo: '553908',
      net: 'MOON/I/ETHERNET', acq: '새벽카드', inst: '일시불', tax: 'free', amount: '1000', note: '(전자전표/창구매입불가)', uid: '1701-3819-6383', sign: '전자서명전표', copy: '고객용', foot: '감사합니다!',
    },
    fx: fx({ bleed: 58, blur: 10, fade: 8, streak: 10, dirt: 10, crease: 25, paper: '#eef0ef', edge: 'none' }),
    wm: wm({ text: '새벽카드' }),
  },
  receipt2: {
    d: {
      ...mark(), font: 'gulim', dot: true, cols: 46, lh: 28, unit: '',
      brand: '모퉁이샌드', brandStyle: 'italic', brandSize: 72, logo: '', call: '96', copy: '고객용', store: '73489 달빛역점', tel: '790-2220', addr: '은하시 달빛구 한들대로 69 (한들동, 푸른빌딩) 113호', biz: '61605', ceo: '송모퉁',
      kind: '판매', date: `${D.replace(/\./g, '/')} ${TM}:08`, pos: 'KIOSK NO : 10',
      items: [item({ name: '모퉁이 클럽 세트', price: '7900' }), item({ name: '오트밀 쿠키', price: '1500', qty: '2', disc: '300' })],
      taxnote: '* 상품은 부가세 면세품목입니다', pay: '신용카드', cardName: '새벽카드', cardNo: '0415', appr: '1177', foot: '맛있게 드세요!', barcode: '',
    },
    fx: fx({ bleed: 30, fade: 12, crease: 10 }),
    wm: wm({ text: '모퉁이샌드' }),
  },
  med: {
    d: {
      ...mark(), font: 'gulim', layout: 'table', photoMode: 'faded', accent: '#2f9a6c', title: '복약안내문', patient: '김○○', date: D, pharmacy: '초승약국', foot: '',
      bTimes: '3', bDays: '3', when: '식후30분', slots: ['아침', '점심', '저녁'], order: {}, cm: { table: 'both', card: 'both', app: 'both' }, customs: [],
      drugs: [
        drug({ name: '달무리캡슐40밀리그램', klass: '위산과다증약', ingr: '루나졸 40mg', cat: '위장질환치료제', guide: '위산분비를 감소시켜 속쓰림을 가라앉힙니다.', caution: '설사, 어지러움 주의하세요', badges: ['졸음 주의'], form: '경질캡슐', color: '갈색', color2: '주황', front: 'LN|40', times: '1' }),
        drug({ name: '초록별정80밀리그램', klass: '혈액순환제', ingr: '스텔라민 80mg', cat: '말초혈관확장제', guide: '말초혈관확장제로 어지러움, 이명, 기억력 감퇴 등을 개선합니다.', caution: '가벼운 위장관 불쾌감 주의하세요', badges: ['위장장애 주의'], color: '초록', shape: '장방형', front: 'ST', back: '80' }),
        drug({ name: '시린나정', klass: '소염진통제', ingr: '시리노펜 68mg', cat: '소염진통제', guide: '열을 내리고 통증을 줄입니다.', caution: '위장장애, 부종에 주의하세요', badges: ['충분한 물 섭취', '위장장애 주의'], score: '(-)형', front: 'SR|13' }),
        drug({ name: '이슬론점안액', klass: '안약', cat: '인공누액', guide: '눈의 건조감이나 이물감을 덜어 줍니다.', badges: ['점안액'], form: '기타', formEtc: '점안액', color: '파랑', front: 'ISLON', useDoc: true, times: '4', days: '7' }),
      ],
    },
    fx: fx({ bleed: 30, blur: 16, fade: 30, smudge: 45, streak: 0, dirt: 22, crease: 12, paper: '#fbfbfa', edge: 'none' }),
    wm: wm({ text: '초승약국', size: 120, gap: 420, offset: 260, opacity: 9 }),
  },
});

export const isKind = (k: unknown): k is DocKind => typeof k === 'string' && ['receipt1', 'slip', 'receipt2', 'med'].includes(k);
const obj = (x: unknown): Rec => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Rec) : {});

/** 저장한 서류 하나를 지금 꼴로 (없는 칸은 처음 값, 꼴이 다른 칸은 버림) */
export function fixDoc(kind: DocKind, x: unknown): Doc {
  const base = defaults()[kind];
  const out: Doc = { d: base.d, fx: base.fx, wm: base.wm };
  for (const part of ['d', 'fx', 'wm'] as const) {
    const from = obj(obj(x)[part]);
    for (const k of Object.keys(base[part])) {
      const a = base[part][k], b = from[k];
      if (b === undefined || b === null || Array.isArray(a) !== Array.isArray(b) || (typeof a === 'object') !== (typeof b === 'object')) continue;
      out[part][k] = b;
    }
  }
  const { d, fx: f } = out;
  for (const k of ['paper', 'ink']) if (!/^#[0-9a-f]{6}$/i.test(f[k])) f[k] = base.fx[k];
  f.scale = Math.min(3, Math.max(1, Math.round(Number(f.scale)) || 2));
  if (Array.isArray(d.items)) d.items = d.items.map((i: unknown) => item(obj(i)));
  if (kind === 'med') {
    if (!(d.layout in PropDoc.COLS)) d.layout = 'table';
    d.customs = d.customs.filter((c: any) => c?.id);
    d.drugs = d.drugs.map((p: unknown) => {
      const q = drug(obj(p));
      return { ...q, badges: Array.isArray(q.badges) ? q.badges : [] };
    });
  }
  return out;
}
