// 스티커 "작은 사다리차" (형식은 README.md)
import { sticker, T } from '../stickerKit';

export default sticker({
  id: 'small',
  cat: '차',
  name: '작은 사다리차',
  w: 1000,
  h: 860,
  colors: { bg: '#f5bf2a', k: '#15120e' },
  fields: [
    ['n', '상호', '사다리차'],
    ['p', '전화번호', '010·0000·1234'],
    ['s', '아래 문구', '스카이 · 이삿짐 · 폐기물'],
  ],
  draw: (v, c) => {
 T(50,46,900,350,v.n,'H',c.k,{t:1});T(50,434,900,234,v.p,'N',c.k);T(60,710,880,102,v.s,'H',c.k)},
});
