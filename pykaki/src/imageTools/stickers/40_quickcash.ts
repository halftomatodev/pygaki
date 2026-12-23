// 스티커 "소액결제 흑백" (형식은 README.md)
import { sticker, g, Pg, R, T } from '../stickerKit';

export default sticker({
  id: 'quickcash',
  cat: '생활',
  name: '소액결제 흑백',
  w: 1000,
  h: 580,
  colors: { bg: '#f8f8f8', k: '#111012' },
  fields: [
    ['n', '제목', '휴대폰소액결재'],
    ['p', '전화번호', '010·0000·1234'],
    ['b', '말풍선', '누구나'],
    ['s', '아래 문구', '10~80만원 즉시입금'],
  ],
  draw: (v, c) => {
    T(30, 26, 940, 166, v.n, 'H', c.k, { t: 1 });
    R(0, 212, 1000, 218, c.k);
    T(30, 240, 940, 162, v.p, 'N', c.bg);
    if (v.b) {
      g.fillStyle = c.k;
      g.beginPath();
      g.roundRect(28, 446, 196, 88, 22);
      g.fill();
      Pg([[156, 528], [200, 528], [168, 566]], c.k);
      T(46, 464, 160, 52, v.b, 'H', c.bg);
    }
    T(v.b ? 244 : 30, 450, v.b ? 726 : 940, 98, v.s, 'D', c.k);
  },
});
