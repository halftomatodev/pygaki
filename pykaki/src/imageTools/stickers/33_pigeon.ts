// 스티커 "비둘기 안내문" (형식은 README.md)
import { sticker, R, E, Pg, T, rng, g } from '../stickerKit';

export default sticker({
  id: 'pigeon',
  cat: '알림',
  name: '비둘기 안내문',
  w: 1000,
  h: 880,
  colors: { bg: '#e6e3dc', k: '#1b1b1c', r: '#c01c33' },
  fields: [
    ['h', '왼쪽 위', '#노을에살아요'],
    ['h2', '오른쪽 위', '노을동 주민모임'],
    ['s', '검은 줄 1', '비둘기가 스스로 먹이를 찾아 생태계의'],
    ['s2', '검은 줄 2', '당당한 일원이 될 수 있도록 도와주세요'],
    ['r', '붉은 줄 1', '비둘기에게 먹이를 주지 마세요'],
    ['r2', '붉은 줄 2', '새와 이웃을 함께 지키는 약속입니다'],
  ],
  draw: (v, c) => {
 const k=c.k;T(40,36,250,36,v.h,'J',k,{a:0});T(700,36,260,36,v.h2,'G',k,{a:1});g.fillStyle=k;g.beginPath();g.moveTo(372,330);g.quadraticCurveTo(430,240,500,228);g.quadraticCurveTo(505,190,538,192);g.quadraticCurveTo(562,196,560,222);g.lineTo(584,232);g.lineTo(558,240);g.quadraticCurveTo(552,310,486,326);g.quadraticCurveTo(430,336,372,330);g.fill();
 R(478,322,8,36,k);R(504,316,8,40,k);Pg([[640,220],[610,262],[588,276],[606,292],[650,280],[690,250]],k);const q=rng(3);for(let i=0;i<34;i++)E(556+q()*70,300+q()*80,4.5,4.5,k);g.strokeStyle=c.r;g.lineWidth=26;g.beginPath();g.arc(520,282,152,0,7);g.moveTo(412,390);g.lineTo(628,174);g.stroke();
 T(50,486,900,68,v.s,'G',k);T(50,576,900,68,v.s2,'G',k);T(120,672,760,68,v.r,'G',c.r);T(50,764,900,68,v.r2,'G',c.r)},
});
