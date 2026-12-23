// 스티커 "신문 무단수거 금지" (형식은 README.md)
import { sticker, g, R, E, T, Arc, Ban } from '../stickerKit';

export default sticker({
  id: 'onecopy',
  cat: '알림',
  name: '신문 무단수거 금지',
  w: 1000,
  h: 660,
  colors: { bg: '#f6f6f3', k: '#1d1c1f', r: '#c8173f', s: '#0d6b45' },
  fields: [
    ['a', '둥근 문구', '신문은 한 부씩만 가져가세요'],
    ['s', '오른쪽 위 1', '여러 부를 가져가시면'],
    ['s2', '오른쪽 위 2 (빨강)', '무단수거로 보아 단속'],
    ['s3', '오른쪽 위 3', '대상이 됩니다.'],
    ['n', '설명 1', '생활정보신문을 함부로 거두어 파는 행위는'],
    ['r', '빨간 강조', '‘절도 및 장물죄’'],
    ['n2', '강조 뒤', '에 해당되는 중죄입니다.'],
    ['b', '상자 안', '노을지방법원 판결 (사건 0000고정000)'],
    ['q', '따옴표 문구 1', '“노을신문,'],
    ['q2', '따옴표 문구 2', ' 우리 모두의 소중한 재산입니다”'],
    ['f', '아래 띠', '신문 무단수거 신고전화'],
    ['p', '전화번호', '000-1234'],
  ],
  draw: (v, c) => {
    g.strokeStyle = c.r;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(20, 20, 960, 700, 20);
    g.stroke();
    // 손수레를 끌고 가는 사람
    const k = c.k;
    R(286, 122, 62, 34, k);
    R(292, 104, 48, 14, k);
    E(302, 164, 13, 13, k);
    E(334, 164, 13, 13, k);
    E(392, 108, 10, 10, k);
    g.strokeStyle = k;
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(348, 140);
    g.lineTo(374, 136);
    g.lineTo(390, 124);
    g.stroke();
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(391, 124);
    g.lineTo(388, 146);
    g.lineTo(376, 172);
    g.moveTo(388, 146);
    g.lineTo(403, 172);
    g.stroke();
    Ban(344, 138, 76, 13, c.r);
    Arc(344, 138, 100, v.a, 'G', k, 24);
    T(520, 72, 430, 34, v.s, 'G', k, { a: 0, gap: 0 });
    T(520, 118, 430, 38, v.s2, 'G', c.r, { a: 0, gap: 0 });
    T(520, 168, 430, 32, v.s3, 'G', k, { a: 0, gap: 0 });
    T(56, 254, 888, 52, v.n, 'G', k);
    T(56, 326, 400, 66, v.r, 'H', c.r, { a: 0 });
    T(474, 338, 470, 50, v.n2, 'G', k);
    if (v.b) {
      g.strokeStyle = k;
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(136, 412, 728, 58, 14);
      g.stroke();
      T(160, 425, 680, 32, v.b, 'G', k);
    }
    T(70, 492, 860, 50, [[v.q, c.r], [v.q2, c.s]], 'G', k);
    R(0, 566, 1000, 94, c.s);
    T(56, 588, 560, 50, v.f, 'G', '#fff');
    T(650, 586, 294, 54, v.p, 'A', '#f4e04a');
  },
});
