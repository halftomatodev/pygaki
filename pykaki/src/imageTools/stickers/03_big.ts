// 스티커 "큰 번호 지게차" (형식은 README.md)
import { sticker, B, T, V } from '../stickerKit';

export default sticker({
  id: 'big',
  cat: '차',
  name: '큰 번호 지게차',
  w: 1000,
  h: 840,
  colors: { bg: '#f6b41c', k: '#15120e' },
  fields: [
    ['n', '상호', '만세지게차'],
    ['a', '지역번호', '02'],
    ['p', '전화번호', '000-1234'],
  ],
  draw: (v, c) => {
 B(22,22,956,796,7,c.k);T(60,62,880,270,v.n,'H',c.k,{t:1});const x=v.a?150:55;if(v.a){T(62,396,64,34,'︵','G',c.k,{m:3});V(66,446,58,250,v.a,'A',c.k);T(62,722,64,34,'︶','G',c.k,{m:3})}T(x,384,945-x,380,v.p,'N',c.k)},
});
