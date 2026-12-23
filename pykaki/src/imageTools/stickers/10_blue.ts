// 스티커 "파란 테두리 인력" (형식은 README.md)
import { sticker, B, R, T } from '../stickerKit';

export default sticker({
  id: 'blue',
  cat: '일',
  name: '파란 테두리 인력',
  w: 1000,
  h: 890,
  colors: { bg: '#fbfbfa', k: '#1f2480' },
  fields: [
    ['n', '상호', '나루건설인력'],
    ['b', '띠 문구', '건설 잡부 인력 쓰실분 하실분'],
    ['p', '전화번호', '010-0000-1234'],
  ],
  draw: (v, c) => {
 B(22,22,956,846,12,c.k);T(56,64,888,268,v.n,'H',c.k,{t:1});R(22,362,956,146,c.k);T(48,388,904,94,v.b,'H',c.bg);T(50,546,900,284,v.p,'N',c.k)},
});
