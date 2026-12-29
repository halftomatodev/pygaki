// 스티커 "전기위험 표지" (형식은 README.md)
import { sticker, g, Pg, R, V } from '../stickerKit';

export default sticker({
  id: 'electric',
  cat: '안전',
  name: '전기위험 표지',
  w: 1000,
  h: 1160,
  colors: { bg: '#f4f4f2', k: '#c8040e', r: '#d20a14', s: '#f7e600' },
  fields: [['n', '세로 글자', '전기위험']],
  draw: (v, c) => {
    // 흰 여백 안에 왼쪽 위 → 오른쪽 아래 빗금
    R(38, 38, 924, 1084, c.r);
    g.save();
    g.beginPath();
    g.rect(46, 46, 908, 1068);
    g.clip();
    for (let x = -1150; x < 1000; x += 292) Pg([[x, 38], [x + 142, 38], [x + 1226, 1122], [x + 1084, 1122]], c.s);
    g.restore();
    g.beginPath();
    g.roundRect(256, 138, 488, 910, 26);
    g.fillStyle = c.bg;
    g.fill();
    g.strokeStyle = c.r;
    g.lineWidth = 6;
    g.stroke();
    V(340, 184, 320, 824, v.n, 'H', c.k);
  },
});
