// 스티커 "검색창 지게차" (형식은 README.md)
import { sticker, R, T, rng, g, K, W } from '../stickerKit';

export default sticker({
  id: 'search',
  cat: '차',
  name: '검색창 지게차',
  w: 1000,
  h: 860,
  colors: { bg: '#1b1fa3', k: '#fbfbfa', s: '#0d7a62' },
  fields: [
    ['q', '검색창', '우리동네 지게차 즉시 출동!'],
    ['n', '상호', '번개 지게차'],
    ['p', '전화번호', '010-0000-1234'],
    ['s', '아래 문구', '24시 · 긴급 · 시내전역 · 야간작업'],
  ],
  draw: (v, c) => {
 R(0,0,1000,176,c.s);R(24,22,142,132,W);const r=rng(7),u=142/19;for(let i=0;i<17;i++)for(let j=0;j<17;j++)if(r()>.5)R(24+u*(i+1),22+(j+1)*132/19,u+.4,7.3,c.s);
 for(const[a,b]of[[31,29],[121,29],[31,109]]){R(a,b,38,38,c.s);R(a+7,b+7,24,24,W);R(a+13,b+13,12,12,c.s)}
 R(184,26,656,124,W);T(204,50,616,76,v.q,'H',K);g.strokeStyle=W;g.lineWidth=16;g.beginPath();g.arc(906,78,34,0,7);g.moveTo(930,102);g.lineTo(962,138);g.stroke();
 T(40,206,920,250,v.n,'H',c.k,{t:1});R(24,482,952,6,c.k);T(40,512,920,212,v.p,'N',c.k);R(24,746,952,5,c.k);T(36,768,928,68,v.s,'H',c.k)},
});
