// 스티커 "금연 표지" (형식은 README.md)
import { sticker, g, R, T, E, Ban } from '../stickerKit';

export default sticker({
  id: 'nosmoke',
  cat: '알림',
  name: '금연 표지',
  w: 1000,
  h: 1340,
  colors: { bg: '#f1f1ec', k: '#1a1a1b', r: '#e3121c' },
  fields: [
    ['n', '제목', '금 연'],
    ['s', '설명 1', '금연구역(계단, 복도, 엘리베이터, 지하주차장)'],
    ['s2', '설명 2', '흡연시 5만원의 과태료가 부과됩니다.'],
    ['c', '기관', '은하광역시 달빛구보건소'],
  ],
  draw: (v, c) => {
    const k = c.k;
    R(282, 402, 326, 68, k);
    R(622, 402, 18, 68, k);
    R(652, 402, 18, 68, k);
    g.strokeStyle = k;
    g.lineWidth = 17;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(631, 392);
    g.bezierCurveTo(634, 300, 548, 350, 566, 292);
    g.bezierCurveTo(580, 256, 540, 262, 540, 226);
    g.moveTo(661, 392);
    g.bezierCurveTo(670, 270, 596, 330, 630, 270);
    g.bezierCurveTo(650, 236, 616, 246, 612, 226);
    g.stroke();
    Ban(484, 400, 262, 56, c.r);
    T(250, 760, 468, 158, v.n, 'H', c.r, { t: 1 });
    R(0, 970, 1000, 370, c.r);
    T(50, 1010, 900, 72, v.s, 'G', '#fff');
    T(50, 1106, 900, 80, v.s2, 'G', '#fff');
    if (v.c) {
      // 지어낸 기관 표시 (둥근 바탕에 초승달)
      E(236, 1254, 32, 32, '#fff');
      E(248, 1244, 24, 24, c.r);
      T(290, 1224, 540, 60, v.c, 'G', '#fff');
    }
  },
});
