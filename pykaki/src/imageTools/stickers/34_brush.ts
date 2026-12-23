// 스티커 "파란 붓칠 광고" (형식은 README.md)
import { sticker, E, T, rng, g } from '../stickerKit';

export default sticker({
  id: 'brush',
  cat: '알림',
  name: '파란 붓칠 광고',
  w: 1000,
  h: 960,
  colors: { bg: '#f2f4f5', k: '#17191c', r: '#3d92cf' },
  fields: [
    ['s', '위 문구', '화제의 베스트셀러'],
    ['n', '제목', '새벽을지나 노을로'],
    ['s2', '작은 문구', '이웃들이 함께 읽은 책'],
    ['b', '아래 문구', '가까운 책방, 도서관에서'],
  ],
  draw: (v, c) => {
 const q=rng(12);g.save();g.lineCap='round';g.strokeStyle=c.r;for(let i=0;i<46;i++){g.globalAlpha=.25+q()*.45;g.lineWidth=5+q()*20;const x=40+q()*190;g.beginPath();g.moveTo(x,70+q()*90);g.bezierCurveTo(x+q()*60-30,300,x+q()*70-20,600,x+q()*50-10,800+q()*120);g.stroke()}g.globalAlpha=.85;g.lineWidth=22;g.beginPath();g.moveTo(230,120);g.lineTo(930,104);g.lineTo(940,840);g.lineTo(200,856);g.stroke();g.restore();E(170,110,46,64,'#1b4d78');
 T(390,220,430,72,v.s,'H',c.k);T(290,356,610,150,v.n,'H',c.k,{t:1});T(350,552,500,56,v.s2,'G',c.k);T(300,664,600,90,v.b,'H',c.k)},
});
