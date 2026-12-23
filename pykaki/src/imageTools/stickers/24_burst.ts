// 스티커 "파격 폭탄 마크" (형식은 README.md)
import { sticker, star, T, W } from '../stickerKit';

export default sticker({
  id: 'burst',
  cat: '생활',
  name: '파격 폭탄 마크',
  w: 1000,
  h: 700,
  colors: { bg: '#fbfbfa', k: '#1f2480', r: '#d3122a' },
  fields: [
    ['o', '폭탄 마크', '파격'],
    ['n', '큰 글자', '수선'],
    ['s', '문구', '(최저수수료, 즉시수선)'],
    ['p', '전화번호', '010-0000-1234'],
  ],
  draw: (v, c) => {
 if(v.o){star(190,184,160,18,.78,c.r);T(92,130,196,108,v.o,'H',W)}T(420,60,520,240,v.n,'H',c.r,{t:1,gap:1});T(130,352,740,100,v.s,'H',c.k);T(40,496,920,154,v.p,'H',c.k,{m:1.5})},
});
