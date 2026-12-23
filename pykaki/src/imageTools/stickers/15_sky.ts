// 스티커 "스카이차" (형식은 README.md)
import { sticker, B, R, T } from '../stickerKit';

export default sticker({
  id: 'sky',
  cat: '차',
  name: '스카이차',
  w: 1000,
  h: 800,
  colors: { bg: '#fdb913', k: '#15120e' },
  fields: [
    ['n', '제목', '스카이차'],
    ['p', '전화번호', '010-0000-1234'],
    ['s', '아래 글자', '사다리차'],
  ],
  draw: (v, c) => {
 B(28,28,944,744,10,c.k);T(74,70,852,240,v.n,'H',c.k,{t:1,m:1.6});R(28,344,944,280,c.k);T(56,376,888,216,v.p,'N',c.bg);T(240,654,520,82,v.s,'H',c.k,{m:1.6,gap:1})},
});
