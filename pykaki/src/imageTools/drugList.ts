// 서류 제작기: 처음부터 들어 있는 약 템플릿과 약 세트. 이름, 성분, 새긴 글자는 모두 지어낸 것 (실제 약 이름을 넣지 않는다).
// 더하는 법: BASE_DRUGS에 한 줄 (id는 b_로 시작, 한번 정하면 바꾸지 않음: 사용자가 고친 것이 이 id로 저장됨), 세트에 쓰려면 BASE_SETS에.
// 서류에 찍히는 견본이라 번역하지 않음 (i18n/extract.cjs에서 뺌). 세트 이름만 i18n/strings.tsv에 손으로 넣음
export type Rec = Record<string, any>;

/** 약 하나. tpl은 어느 템플릿에서 왔는지 */
export const drug = (o: Rec = {}): Rec => ({ name: '새 약', klass: '', ingr: '', cat: '', guide: '', caution: '', badges: [], qty: '1', times: '3', days: '3', useDoc: false, color: '하양', color2: '하양', shape: '원형', other: '하트', form: '정제', formEtc: '점안액', score: '없음', front: '', back: '', look: '', photo: '', photo2: '', tpl: '', ...o });

export interface DrugTpl { id: string; p: Rec }
export interface SetItem { id: string; qty: string; times: string; days: string }
export interface DrugSet { id: string; name: string; items: SetItem[] }

const t = (id: string, o: Rec): DrugTpl => ({ id, p: drug(o) });
const etc = (formEtc: string, o: Rec): Rec => ({ form: '기타', formEtc, ...o });

export const BASE_DRUGS: DrugTpl[] = [
  // 감기
  t('b_fever', { name: '솜구름정500밀리그램', klass: '해열진통제', ingr: '누비페논 500mg', cat: '해열진통제', guide: '열을 내리고 두통, 몸살 통증을 줄입니다.', caution: '하루 정해진 양을 넘기지 마세요', badges: ['음주 금지'], shape: '장방형', front: 'SG', back: '500' }),
  t('b_nose', { name: '마른이슬정', klass: '콧물약', ingr: '드라밀진 5mg', cat: '항히스타민제', guide: '콧물, 재채기, 코 가려움을 줄입니다.', caution: '입이 마를 수 있어요', badges: ['졸음 주의', '운전 주의'], color: '노랑', front: 'DR', back: '5' }),
  t('b_cough', { name: '고요새시럽', klass: '기침약', ingr: '세리놀 15mg/10mL', cat: '진해제', guide: '기침을 가라앉힙니다. 계량컵으로 재어 드세요.', badges: ['흔들어서 사용', '졸음 주의'], ...etc('시럽', { color: '보라', front: 'GOYO' }), qty: '10mL' }),
  t('b_phlegm', { name: '맑은샘캡슐', klass: '가래약', ingr: '샘루신 200mg', cat: '거담제', guide: '가래를 묽게 하여 뱉어 내기 쉽게 합니다.', badges: ['충분한 물 섭취'], form: '경질캡슐', color2: '연두', front: 'MS|200' }),
  t('b_anti', { name: '방패연캡슐250밀리그램', klass: '항생제', ingr: '실두실린 250mg', cat: '항생제', guide: '세균 감염을 치료합니다. 증상이 나아져도 끝까지 드세요.', caution: '발진이 생기면 바로 알려 주세요', badges: ['시간 지켜 복용', '유제품 주의'], form: '경질캡슐', color: '빨강', color2: '회색', front: 'BP|250' }),
  // 위장
  t('b_acid', { name: '달무리캡슐40밀리그램', klass: '위산과다증약', ingr: '루나졸 40mg', cat: '위장질환치료제', guide: '위산분비를 감소시켜 속쓰림을 가라앉힙니다.', caution: '설사, 어지러움 주의하세요', badges: ['졸음 주의'], form: '경질캡슐', color: '갈색', color2: '주황', front: 'LN|40', times: '1' }),
  t('b_digest', { name: '든든콩정', klass: '소화제', ingr: '콩다제 100mg', cat: '소화효소제', guide: '음식물 소화를 돕고 더부룩함을 줄입니다.', badges: ['식후 복용'], color: '연두', shape: '타원형', front: 'DD' }),
  t('b_antac', { name: '조약돌현탁액', klass: '제산제', ingr: '마그나톤 1.5g', cat: '제산제', guide: '위벽을 감싸 속쓰림과 위통을 덜어 줍니다.', caution: '다른 약과 30분 이상 띄워 드세요', badges: ['흔들어서 사용'], ...etc('가루약(포)', { color: '파랑', front: 'JOYAK' }) }),
  t('b_lacto', { name: '꼬마숲산', klass: '정장제', ingr: '숲유산균 250mg', cat: '정장제', guide: '장 속 균형을 맞춰 설사와 복부 팽만을 줄입니다.', badges: ['냉장 보관'], ...etc('가루약(포)', { color: '초록', front: 'FOREST' }) }),
  // 통증
  t('b_nsaid', { name: '시린나정', klass: '소염진통제', ingr: '시리노펜 68mg', cat: '소염진통제', guide: '열을 내리고 통증을 줄입니다.', caution: '위장장애, 부종에 주의하세요', badges: ['충분한 물 섭취', '위장장애 주의'], score: '(-)형', front: 'SR|13' }),
  t('b_relax', { name: '느슨해정', klass: '근이완제', ingr: '루즈페린 50mg', cat: '근이완제', guide: '뭉친 근육을 풀어 통증을 덜어 줍니다.', caution: '힘이 빠지는 느낌이 들 수 있어요', badges: ['졸음 주의', '운전 주의'], color: '분홍', shape: '삼각형', front: 'NS' }),
  t('b_balm', { name: '산들연고', klass: '바르는 약', ingr: '산들멘톨 10mg/g', cat: '외용소염제', guide: '아픈 곳에 얇게 펴 바르세요. 상처에는 쓰지 마세요.', badges: ['외용제'], ...etc('연고', { color: '초록', front: 'SANDEUL' }), times: '2', days: '7' }),
  // 잠, 마음
  t('b_sleep', { name: '별잠정10밀리그램', klass: '수면유도제', ingr: '노크투람 10mg', cat: '수면유도제', guide: '잠들기 어려울 때 드세요. 먹은 뒤 바로 누우세요.', caution: '다음 날 아침까지 졸릴 수 있어요', badges: ['취침 전 복용', '음주 금지', '운전 주의'], color: '남색', shape: '타원형', score: '(-)형', front: 'BJ|10', times: '1', days: '7' }),
  t('b_calm', { name: '잔물결정', klass: '신경안정제', ingr: '스틸라제 0.5mg', cat: '신경안정제', guide: '불안과 긴장을 가라앉힙니다.', caution: '마음대로 끊거나 늘리지 마세요', badges: ['졸음 주의', '음주 금지'], color: '청록', shape: '사각형', score: '(+)형', times: '2', days: '7' }),
  t('b_mood', { name: '아침볕캡슐', klass: '기분조절제', ingr: '솔라틴 20mg', cat: '정신신경용제', guide: '가라앉은 기분을 천천히 나아지게 합니다. 2주쯤 지나야 효과가 나타나요.', badges: ['카페인 주의', '시간 지켜 복용'], form: '경질캡슐', color: '주황', color2: '노랑', front: 'AB|20', times: '1', days: '14' }),
  // 눈, 알레르기
  t('b_eye', { name: '이슬론점안액', klass: '안약', cat: '인공누액', guide: '눈의 건조감이나 이물감을 덜어 줍니다.', badges: ['점안액'], ...etc('점안액', { color: '파랑', front: 'ISLON' }), useDoc: true, times: '4', days: '7' }),
  t('b_allergy', { name: '꽃바람정', klass: '알레르기약', ingr: '플로라딘 10mg', cat: '항알레르기제', guide: '가려움, 두드러기, 눈물, 재채기를 줄입니다.', badges: ['졸음 주의'], color: '자주', shape: '기타', other: '꽃', times: '1', days: '7' }),
  // 오래 먹는 약
  t('b_press', { name: '고른숨정5밀리그램', klass: '혈압약', ingr: '하모디핀 5mg', cat: '혈압강하제', guide: '혈관을 넓혀 혈압을 낮춥니다. 매일 같은 때에 드세요.', caution: '갑자기 일어나면 어지러울 수 있어요', badges: ['시간 지켜 복용'], shape: '마름모형', front: 'GS', back: '5', times: '1', days: '30' }),
  t('b_blood', { name: '초록별정80밀리그램', klass: '혈액순환제', ingr: '스텔라민 80mg', cat: '말초혈관확장제', guide: '말초혈관확장제로 어지러움, 이명, 기억력 감퇴 등을 개선합니다.', caution: '가벼운 위장관 불쾌감 주의하세요', badges: ['위장장애 주의'], color: '초록', shape: '장방형', front: 'ST', back: '80' }),
  t('b_vita', { name: '햇살씨앗연질캡슐', klass: '비타민', ingr: '솔라비트 1000IU', cat: '비타민제', guide: '부족한 비타민을 채워 줍니다.', badges: ['식후 복용'], form: '연질캡슐', color: '노랑', shape: '타원형', times: '1', days: '30' }),
  // 어린이
  t('b_kid', { name: '아기곰츄어블정', klass: '어린이 해열제', ingr: '누비페논 80mg', cat: '해열진통제', guide: '열을 내립니다. 씹거나 녹여서 먹이세요.', badges: ['어린이 주의'], color: '분홍', shape: '기타', other: '하트' }),
  // 이야기에 쓰는 수상한 약
  t('b_blank', { name: '무명정', klass: '', ingr: '성분 표시 없음', cat: '분류 없음', guide: '설명서가 들어 있지 않습니다.', caution: '누가 처방했는지 확인하세요', badges: ['음주 금지'], color: '검정', shape: '육각형', front: '?', times: '1', days: '1' }),
  t('b_forget', { name: '그믐캡슐', klass: '기억완화제', ingr: '레테논 13mg', cat: '기억완화제', guide: '지우고 싶은 하루를 흐리게 합니다. 지운 것은 돌아오지 않습니다.', caution: '두 알을 함께 먹지 마세요', badges: ['취침 전 복용', '씹지 말 것'], form: '경질캡슐', color: '검정', color2: '투명', front: '13', times: '1', days: '1' }),
];

const s = (id: string, name: string, items: string): DrugSet => ({
  id,
  name,
  items: items.split(' ').map((x) => {
    const [d, qty, times, days] = x.split('/');
    const p = BASE_DRUGS.find((b) => b.id === 'b_' + d)!.p;
    return { id: 'b_' + d, qty: qty || p.qty, times: times || p.times, days: days || p.days };
  }),
});
/** 약/1회 양/1일 횟수/일수 (비우면 템플릿 값) */
export const BASE_SETS: DrugSet[] = [
  s('s_cold', '감기약', 'fever nose cough phlegm'),
  s('s_throat', '목감기 (항생제)', 'anti//3/5 fever//3/5 antac//3/5'),
  s('s_stomach', '속쓰림, 소화불량', 'acid//1/7 digest//3/7 antac//3/7 lacto//2/7'),
  s('s_pain', '근육통', 'nsaid relax digest balm'),
  s('s_sleep', '잠이 안 올 때', 'sleep calm mood//1/7'),
  s('s_eye', '눈, 알레르기', 'eye allergy nose//2/7'),
  s('s_old', '매일 먹는 약 (한 달)', 'press blood//2/30 vita'),
  s('s_kid', '어린이 감기', 'kid cough/5mL lacto'),
  s('s_odd', '수상한 약', 'blank forget sleep//1/1'),
];
