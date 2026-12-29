// 서류 제작기의 입력 칸 목록 (화면은 DocMaker.tsx가 이 목록대로 그림). 값의 처음 내용은 docDefaults.ts
import type { DocKind } from './propDoc';

type Opt = [value: string, label: string];
export interface FieldDef {
  k: string;
  l: string;
  t?: 'text' | 'area' | 'select' | 'check' | 'color' | 'range' | 'image' | 'items' | 'phrases' | 'cards' | 'drugs' | 'order' | 'cm' | 'chips' | 'multi' | 'shelf';
  pre?: string; // 늘 0으로 찍히는 앞자리 (엔진이 붙임. 보이기만 함)
  min?: number;
  max?: number;
  o?: Opt[];
  code?: boolean; // 품목: 상품코드 칸
  opt?: boolean; // 품목: 고른 것 칸
}
export interface Section { t: string; f: FieldDef[]; fold?: boolean; only?: string }

export const KINDS: [DocKind, string][] = [['receipt1', '영수증 1 (워터마크)'], ['slip', '카드전표'], ['receipt2', '영수증 2 (브랜드)'], ['order', '주문서'], ['back', '영수증 뒷면'], ['med', '복약안내표']];

const same = (a: string[]): Opt[] => a.map((x) => [x, x]);
const FONT: FieldDef = { k: 'font', l: '글꼴', t: 'select', o: [['gulim', '굴림체'], ['dotum', '돋움체'], ['batang', '바탕체'], ['sans', '맑은 고딕']] };
const PAPER: Section = {
  t: '종이 규격', fold: true,
  f: [FONT, { k: 'dot', l: '프린터 도트 글자', t: 'check' }, { k: 'cols', l: '한 줄 글자 수', t: 'range', min: 36, max: 56 }, { k: 'lh', l: '줄 간격', t: 'range', min: 24, max: 40 }, { k: 'unit', l: '화폐 단위' }],
};
const BIZ: FieldDef = { k: 'biz', l: '사업자번호', pre: '000-00-' };
const CARD: FieldDef = { k: 'cardNo', l: '카드 끝자리', pre: '0000-00**-****-' };
const APPR: FieldDef = { k: 'appr', l: '승인번호', pre: '0000' };
const TEL: FieldDef = { k: 'tel', l: '전화', pre: '000-' };

export const SCHEMA: Record<DocKind, Section[]> = {
  receipt1: [
    { t: '가게', f: [{ k: 'slogan', l: '맨 위 문구' }, { k: 'company', l: '회사, 지점' }, { k: 'addr', l: '매장 주소' }, { k: 'ceo', l: '대표' }, BIZ, { k: 'hq', l: '본사 주소' }, { k: 'notice', l: '안내 문구', t: 'area' }] },
    { t: '품목', f: [{ k: 'items', l: '', t: 'items', code: true }] },
    { t: '결제', f: [{ k: 'pos', l: 'POS 번호' }, { k: 'date', l: '일시' }, { k: 'pay', l: '결제 수단' }, { k: 'cardName', l: '카드 이름' }, CARD, APPR] },
    { t: '아래쪽', f: [{ k: 'tail', l: '문의 문구', t: 'area' }, { k: 'barcode', l: '바코드 숫자' }, { k: 'foot', l: '맺음말', t: 'area' }] },
    PAPER,
  ],
  slip: [
    { t: '가맹점', f: [{ k: 'company', l: '상호' }, { k: 'ceo', l: '대표자' }, BIZ, TEL, { k: 'addr', l: '주소' }, { k: 'shopNo', l: '가맹점번호', pre: '000' }] },
    {
      t: '거래',
      f: [{ k: 'cardName', l: '카드 이름' }, { k: 'kind', l: '승인 방식' }, CARD, { k: 'acq', l: '매입사명' }, { k: 'amount', l: '금액' }, { k: 'inst', l: '할부' }, { k: 'tax', l: '과세', t: 'select', o: [['free', '비과세'], ['tax', '과세 (부가세 자동)']] }, { k: 'date', l: '거래일시' }, APPR],
    },
    { t: '단말기 정보', fold: true, f: [{ k: 'cat', l: 'CATID' }, { k: 'serial', l: '일련번호' }, { k: 'net', l: '통신망' }, { k: 'uid', l: '고유번호' }, { k: 'sign', l: '서명 표시' }, { k: 'copy', l: '보관용 구분' }, { k: 'note', l: '추가 문구', t: 'area' }, { k: 'foot', l: '맺음말' }] },
    PAPER,
  ],
  receipt2: [
    {
      t: '브랜드',
      f: [{ k: 'brand', l: '브랜드 이름' }, { k: 'brandStyle', l: '모양', t: 'select', o: [['italic', '굵은 기울임'], ['plain', '굵은 글씨'], ['invert', '검은 바탕'], ['box', '테두리'], ['line', '밑줄']] }, { k: 'brandSize', l: '크기', t: 'range', min: 36, max: 130 }, { k: 'logo', l: '이름 대신 로고', t: 'image' }],
    },
    { t: '매장', f: [{ k: 'call', l: '호출번호' }, { k: 'copy', l: '보관용 구분' }, { k: 'store', l: '매장' }, TEL, { k: 'addr', l: '주소' }, BIZ, { k: 'ceo', l: '대표자' }, { k: 'kind', l: '거래 구분' }, { k: 'pos', l: '기기' }, { k: 'date', l: '일시' }] },
    { t: '품목', f: [{ k: 'items', l: '', t: 'items' }, { k: 'taxnote', l: '세금 안내' }] },
    { t: '결제', f: [{ k: 'pay', l: '결제 수단' }, { k: 'cardName', l: '카드 이름' }, CARD, APPR, { k: 'foot', l: '맺음말', t: 'area' }, { k: 'barcode', l: '바코드 숫자' }] },
    PAPER,
  ],
  order: [
    { t: '맨 위', f: [{ k: 'call', l: '주문 번호' }, { k: 'callSize', l: '번호 크기', t: 'range', min: 60, max: 180 }, { k: 'title', l: '제목' }, { k: 'logo', l: '회사 로고', t: 'image' }, { k: 'logoSize', l: '로고 크기', t: 'range', min: 30, max: 160 }] },
    { t: '매장', f: [{ k: 'store', l: '매장' }, TEL, { k: 'pos', l: '기기' }, { k: 'no', l: '영수번호' }, { k: 'eat', l: '요청 표시', t: 'area' }, { k: 'date', l: '일시' }] },
    { t: '품목', f: [{ k: 'items', l: '', t: 'items', opt: true }] },
    { t: '아래쪽', f: [{ k: 'foot', l: '맺음말', t: 'area' }, { k: 'qr', l: 'QR 무늬 (찍어도 안 읽혀요)', t: 'check' }] },
    PAPER,
  ],
  back: [
    { t: '회사 로고', f: [{ k: 'logo', l: '로고', t: 'image' }, { k: 'logoName', l: '회사 이름' }, { k: 'logoColor', l: '이름 색', t: 'color' }, { k: 'logoSize', l: '크기', t: 'range', min: 24, max: 160 }] },
    { t: '컬러 문구', f: [{ k: 'phrases', l: '', t: 'phrases' }] },
    { t: '종이', f: [{ k: 'tone', l: '계약서 글자 색', t: 'color' }, { k: 'len', l: '길이', t: 'range', min: 500, max: 2400 }, { k: 'start', l: '잘린 자리', t: 'range' }, { k: 'width', l: '폭', t: 'range', min: 492, max: 732 }, FONT] },
    { t: '계약서', fold: true, f: [{ k: 'title', l: '제목' }, { k: 'clauses', l: '조항', t: 'area' }] },
    { t: '카드사 표', fold: true, f: [{ k: 'tableTitle', l: '제목' }, { k: 'cards', l: '', t: 'cards' }, { k: 'note', l: '표 아래 문구', t: 'area' }] },
    { t: '요청서', fold: true, f: [{ k: 'reqTitle', l: '제목' }, { k: 'reqNote', l: '표 아래 문구', t: 'area' }] },
  ],
  med: [
    {
      t: '양식',
      f: [
        { k: 'layout', l: '양식', t: 'chips', o: [['table', '바랜 표'], ['card', '약국 서식'], ['app', '약 정보형']] },
        { k: 'title', l: '제목' }, { k: 'patient', l: '성명' }, { k: 'date', l: '조제일' }, { k: 'pharmacy', l: '약국' },
        { k: 'order', l: '칸 순서', t: 'order' }, { k: 'cm', l: '주의사항', t: 'cm' },
        { k: 'photoMode', l: '약 사진', t: 'select', o: [['color', '컬러'], ['faded', '물 빠진 컬러'], ['mono', '흑백']] }, FONT,
      ],
    },
    { t: '약 세트와 템플릿', f: [{ k: 'shelf', l: '', t: 'shelf' }] },
    { t: '약', f: [{ k: 'drugs', l: '', t: 'drugs' }] },
    { t: '아래쪽', f: [{ k: 'foot', l: '추가 문구', t: 'area' }] },
    {
      t: '복용 표시 칸', only: 'card', fold: true,
      f: [{ k: 'accent', l: '서식 색', t: 'color' }, { k: 'bTimes', l: '1일 몇 회' }, { k: 'bDays', l: '며칠분' }, { k: 'when', l: '복용 시점', t: 'chips', o: same(['식후30분', '식전30분', '식후즉시', '식전즉시']) }, { k: 'slots', l: '먹는 때', t: 'multi', o: same(['아침', '점심', '저녁', '취침전']) }],
    },
  ],
};

export const FX_FIELDS: FieldDef[] = [
  { k: 'bleed', l: '잉크 번짐', t: 'range' }, { k: 'blur', l: '흐림', t: 'range' }, { k: 'fade', l: '잉크 바램', t: 'range' }, { k: 'smudge', l: '문지른 얼룩', t: 'range' }, { k: 'streak', l: '프린터 줄', t: 'range' },
  { k: 'dirt', l: '먼지와 때', t: 'range' }, { k: 'grain', l: '거친 입자', t: 'range' }, { k: 'crease', l: '구김', t: 'range' }, { k: 'paper', l: '종이 색', t: 'color' }, { k: 'ink', l: '잉크 색', t: 'color' },
  { k: 'edge', l: '가장자리', t: 'select', o: [['none', '반듯하게'], ['zig', '톱니 절취선'], ['torn', '찢어짐']] },
];
export const WM_FIELDS: FieldDef[] = [
  { k: 'on', l: '워터마크 인쇄', t: 'check' }, { k: 'text', l: '회사 이름' }, { k: 'color', l: '색', t: 'color' }, { k: 'img', l: '로고', t: 'image' }, { k: 'imgColor', l: '로고를 원래 색으로', t: 'check' }, { k: 'size', l: '크기', t: 'range', min: 30, max: 260 }, { k: 'opacity', l: '진하기', t: 'range', min: 3, max: 60 },
  { k: 'angle', l: '기울기', t: 'range', min: -60, max: 60 }, { k: 'gap', l: '세로 간격', t: 'range', min: 20, max: 900 }, { k: 'offset', l: '시작 위치', t: 'range', min: -50, max: 700 },
  { k: 'tile', l: '배치', t: 'select', o: [['one', '한 줄에 하나'], ['row', '빽빽하게']] }, { k: 'style', l: '글씨', t: 'select', o: [['fill', '채움'], ['outline', '외곽선']] },
];
/** 인쇄 상태 한 번에 고르기 */
export const PRESETS: [string, Record<string, number | string>][] = [
  ['새것', { bleed: 12, blur: 0, fade: 0, smudge: 0, streak: 0, dirt: 0, grain: 10, crease: 0 }],
  ['보통', { bleed: 35, blur: 12, fade: 18, smudge: 0, streak: 15, dirt: 15, grain: 25, crease: 15 }],
  ['오래됨', { bleed: 40, blur: 24, fade: 68, smudge: 18, streak: 35, dirt: 45, grain: 40, crease: 50, paper: '#efe8d6' }],
  ['물에 젖음', { bleed: 75, blur: 42, fade: 35, smudge: 80, streak: 5, dirt: 35, grain: 25, crease: 45 }],
  ['구겨진 채 발견', { bleed: 42, blur: 15, fade: 35, smudge: 25, streak: 15, dirt: 75, grain: 45, crease: 100 }],
];
