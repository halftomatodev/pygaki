// 스티커 "둥근 글씨 사다리차" (형식은 README.md)
import { sticker, B, R, E, T, g } from '../stickerKit';

export default sticker({
  id: 'ladder',
  cat: '차',
  name: '둥근 글씨 사다리차',
  w: 1000,
  h: 740,
  colors: { bg: '#f0cf8e', k: '#15120e' },
  fields: [
    ['n', '상호', '으뜸 사다리차'],
    ['s', '문구 1', '철거 · 자재양중 · 유리작업'],
    ['s2', '문구 2', '현장임대 · 샷시 · 스카이차'],
    ['p', '전화번호', '010-0000-1234'],
  ],
  draw: (v, c) => {
 R(18,18,964,202,c.k);E(120,119,84,84,c.bg);E(120,119,74,74,c.k);g.strokeStyle=c.bg;g.lineWidth=11;g.beginPath();g.moveTo(88,172);g.lineTo(122,62);g.moveTo(122,178);g.lineTo(156,68);for(let i=0;i<4;i++){g.moveTo(97+i*8.6,146-i*26);g.lineTo(130+i*8.6,152-i*26)}g.stroke();
 T(232,48,722,142,v.n,'J',c.bg,{t:1});T(44,252,912,96,v.s,'G',c.k);T(44,378,912,96,v.s2,'G',c.k);R(18,502,964,220,c.k);T(48,528,904,168,v.p,'N',c.bg);B(8,8,984,724,5,c.k)},
});
