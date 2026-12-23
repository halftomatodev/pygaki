// 스티커 "생활정보 배부함" (형식은 README.md)
import { sticker, g, T } from '../stickerKit';

const OUT = 'M462 9Q500 -3 538 9L956 146Q996 160 996 200Q996 246 940 246H60Q4 246 4 200Q4 160 44 146Z';
const LINE = 'M468 24Q500 14 532 24L948 160Q980 171 980 200Q980 231 938 231H62Q20 231 20 200Q20 171 52 160Z';

export default sticker({
  id: 'newsbox',
  cat: '알림',
  name: '생활정보 배부함',
  w: 1000,
  h: 250,
  shape: () => new Path2D(OUT),
  colors: { bg: '#e3a637', k: '#241a63' },
  fields: [
    ['n', '제목', '생활정보'],
    ['s', '왼쪽 문구', '은하광역시'],
    ['s2', '오른쪽 문구', '구청 승인'],
    ['x', '동그라미 안', ''],
  ],
  draw: (v, c) => {
    g.strokeStyle = c.k;
    g.lineWidth = 5;
    g.stroke(new Path2D(LINE));
    T(320, 72, 350, 88, v.n, 'H', c.k, { t: 1 });
    T(300, 184, 170, 34, v.s, 'G', c.k);
    T(540, 184, 150, 34, v.s2, 'G', c.k);
    g.beginPath();
    g.arc(768, 176, 43, 0, 7);
    g.stroke();
    T(738, 158, 60, 36, v.x, 'G', c.k);
  },
});
