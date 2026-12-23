// 스티커 "초록 바탕" (형식은 README.md)
import { sticker, T } from '../stickerKit';

export default sticker({
  id: 'green',
  cat: '생활',
  name: '초록 바탕',
  w: 1000,
  h: 740,
  colors: { bg: '#14653f', k: '#fbfbfa', r: '#a3131f' },
  fields: [
    ['n', '큰 글자', '컴퓨터수리'],
    ['s', '가운데 문구', '10분~100분 빠른수리 부품판매'],
    ['p', '전화번호', '010·0000·1234'],
  ],
  draw: (v, c) => {
 T(52,48,896,268,v.n,'H',c.r,{t:1});T(52,350,896,72,v.s,'H','#f0b9ae');T(44,462,912,232,v.p,'N',c.k)},
});
