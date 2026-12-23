// 스티커 "별 세 개" (형식은 README.md)
import { sticker, star, T } from '../stickerKit';

export default sticker({
  id: 'stars',
  cat: '생활',
  name: '별 세 개',
  w: 1000,
  h: 760,
  colors: { bg: '#fbfbfa', k: '#23307e', r: '#d3122a' },
  fields: [
    ['n', '큰 글자', '도장'],
    ['s', '문구 1', '▸ 즉시제작, 당일, 배달'],
    ['s2', '문구 2', '▸ 한자이름 풀이 무료'],
    ['p', '전화번호', '010·0000·1234'],
  ],
  draw: (v, c) => {
 T(50,48,610,270,v.n,'H',c.r,{t:1,gap:.8});star(860,90,66,5,.42,c.r);star(776,238,66,5,.42,c.r);star(920,250,66,5,.42,c.r);T(50,354,720,66,v.s,'G',c.k,{a:0});T(50,436,720,66,v.s2,'G',c.k,{a:0});T(36,540,928,180,v.p,'N',c.k)},
});
