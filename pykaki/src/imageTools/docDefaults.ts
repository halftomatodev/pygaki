// 서류 제작기의 처음 내용과 저장 꼴 (화면은 DocMaker.tsx, 그리기는 propDoc.ts).
// 실제 상호, 로고, 약 이름은 넣지 않는다. 여기 글은 서류에 찍히는 견본이라 번역하지 않음 (i18n/extract.cjs에서 뺌)
import { drug, type Rec } from './drugList';
import { EMPTY, takeDrugs } from './drugStore';
import { PropDoc, type DocKind } from './propDoc';

export { drug, type Rec };
export interface Doc { d: Rec; fx: Rec; wm: Rec }
export type Docs = Record<DocKind, Doc>;

const now = new Date();
const p2 = (n: number) => String(n).padStart(2, '0');
const D = `${now.getFullYear()}.${p2(now.getMonth() + 1)}.${p2(now.getDate())}`;
const TM = `${p2(now.getHours())}:${p2(now.getMinutes())}`;

const fx = (o: Rec = {}): Rec => ({ bleed: 35, blur: 12, fade: 18, smudge: 0, streak: 15, dirt: 15, grain: 25, crease: 15, paper: '#f7f6f2', ink: '#1b1b1f', edge: 'zig', seed: 7, scale: 2, ...o });
const wm = (o: Rec = {}): Rec => ({ on: false, text: '', img: '', size: 92, opacity: 16, color: '#000000', imgColor: false, angle: 0, gap: 230, offset: 70, tile: 'one', style: 'fill', ...o });
const mark = (): Rec => ({ emblem: '달', emblemDraw: '', emblemImg: '', emblemRing: true, emblemSize: 140, markPos: 'l' });
export const MARK_KEYS = Object.keys(mark());

export const item = (o: Rec = {}): Rec => ({ name: '새 품목', price: '1000', qty: '1', disc: '0', code: '', opt: '', ...o });
export const phrase = (o: Rec = {}): Rec => ({ text: '새 문구', color: '#2f9e6e', size: 24, ...o });
export const cardRow = (o: Rec = {}): Rec => ({ name: '새 카드', addr: '', rate: '', ...o });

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
  order: {
    d: {
      ...mark(), font: 'gulim', dot: true, cols: 40, lh: 30, unit: '',
      logo: '', logoSize: 64, call: '1117', callSize: 120, title: '주문서', store: '73489 달빛역점', tel: '790-2220', pos: '11번 KIOSK', no: '0067', eat: '매장식사\n일회용품 주세요.', date: `${D.replace(/\./g, '/')} ${TM}:31`,
      items: [item({ name: '모퉁이 클럽 세트', price: '7900', opt: '- 빵 선택 : 납작빵[토스팅]\n- 치즈 선택 : 슈레드 치즈\n- 야채 선택 : 오이 제외, 피클 제외\n- 소스 선택 : 랜치, 홀스래디시\n- 세트 구성 : 탄산음료, 라즈베리 쿠키' })],
      foot: '', qr: true,
    },
    fx: fx({ bleed: 25, blur: 8, fade: 22, streak: 30, crease: 10, edge: 'none' }),
    wm: wm({ text: '모퉁이샌드' }),
  },
  back: {
    d: {
      ...mark(), font: 'sans', tone: '#55555b', width: 588, len: 1400, start: 0,
      logo: '', logoName: '달무리정보통신', logoColor: '#33343a', logoSize: 44,
      phrases: [phrase({ text: '달무리체크는 숲을 위해 100% 재생지를 사용합니다.', color: '#3aa876', size: 22 }), phrase({ text: 'BPA, BPS Free', color: '#33343a', size: 32 })],
      title: '할부거래계약서',
      clauses: [
        '제1조 (할부수수료율) 할부수수료의 실제 연간요율은 [표1]과 같다.',
        '제2조 (목적물의 인도) 물건은 계약서를 받은 날에 넘겨주는 것으로 한다.',
        '제3조 (회원의 철회권) 회원은 계약서를 받은 날부터 7일 안에 서면으로 할부거래를 철회할 수 있다. 다만 회원의 잘못으로 물건이 없어지거나 망가진 경우, 또는 20만원보다 적은 거래인 경우에는 철회할 수 없다.',
        '제4조 (회원의 항변권) 회원은 할부로 산 물건에 다툼이 생기면 카드사에 알리고 해결될 때까지 남은 할부금을 내지 않을 수 있다.',
        '제5조 (기한이익 상실) 할부금을 2회 이상 잇달아 내지 않고 그 금액이 전체의 10%를 넘으면 남은 금액을 한꺼번에 내야 한다.',
        '제6조 (소유권 유보) 할부금을 모두 낼 때까지 물건의 소유권은 가맹점에 둘 수 있다.',
        '제7조 (계약 해제) 가맹점은 회원이 할부금을 내지 않으면 14일 이상의 기간을 두고 서면으로 알린 뒤 계약을 해제할 수 있다.',
        '제8조 (특약사항) 매출표 앞면에 적힌 카드사를 신용제공자로 본다.',
      ].join('\n'),
      tableTitle: '[표1] 신용제공자의 주소 및 할부수수료율',
      cards: [['새 벽 카 드', '은하시 해오름구 새문로 76'], ['노 을 카 드', '은하시 달빛구 솔길로 170 솔길타워'], ['구 름 카 드', '은하시 해오름구 한들대로 67'], ['이 슬 카 드', '은하시 달빛구 솔길로 100 가온빌딩'], ['바 람 카 드', '은하시 별내구 별내로1길 50'], ['초승은행', '은하시 별내구 둔덕로 120']].map(([name, addr], i) => cardRow({ name, addr, rate: `년 ${(8.1 + ((i * 7) % 5) * 0.6).toFixed(1)}~19.9 %` })),
      note: '※ 할부수수료율은 카드사 사정에 따라 바뀔 수 있습니다.',
      reqTitle: '철회 · 항변 요청서', reqNote: '※ 철회·항변을 요청할 때는 위 사항을 빠짐없이 적어 카드사에 내 주십시오.',
    },
    fx: fx({ bleed: 15, blur: 10, fade: 40, streak: 0, dirt: 12, grain: 20, crease: 15, paper: '#fafaf8', edge: 'none' }),
    wm: wm({ text: '달무리정보통신' }),
  },
  med: {
    d: {
      ...mark(), font: 'gulim', layout: 'table', photoMode: 'faded', accent: '#2f9a6c', title: '복약안내문', patient: '김○○', date: D, pharmacy: '초승약국', foot: '',
      bTimes: '3', bDays: '3', when: '식후30분', slots: ['아침', '점심', '저녁'], order: {}, cm: { table: 'both', card: 'both', app: 'both' }, customs: [],
      drugs: [
        ...takeDrugs(EMPTY, ['b_acid', 'b_blood', 'b_nsaid', 'b_eye'].map((id) => ({ id }))),
      ],
    },
    fx: fx({ bleed: 30, blur: 16, fade: 30, smudge: 45, streak: 0, dirt: 22, crease: 12, paper: '#fbfbfa', edge: 'none' }),
    wm: wm({ text: '초승약국', size: 120, gap: 420, offset: 260, opacity: 9 }),
  },
});

export const isKind = (k: unknown): k is DocKind => typeof k === 'string' && ['receipt1', 'slip', 'receipt2', 'order', 'back', 'med'].includes(k);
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
  for (const [o, k] of [[out.wm, 'color'], [d, 'tone'], [d, 'logoColor']] as [Rec, string][]) if (k in o && !/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = (o === d ? base.d : base.wm)[k];
  f.scale = Math.min(3, Math.max(1, Math.round(Number(f.scale)) || 2));
  if (Array.isArray(d.items)) d.items = d.items.map((i: unknown) => item(obj(i)));
  if (Array.isArray(d.phrases)) {
    d.phrases = d.phrases.map((p: unknown) => {
      const q = phrase(obj(p));
      return { ...q, color: /^#[0-9a-f]{6}$/i.test(q.color) ? q.color : phrase().color };
    });
  }
  if (Array.isArray(d.cards)) d.cards = d.cards.map((c: unknown) => cardRow(obj(c)));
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
