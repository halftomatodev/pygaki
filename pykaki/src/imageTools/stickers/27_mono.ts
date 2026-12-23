// 스티커 "흑백 수리" (형식은 README.md)
import { sticker, R, T } from '../stickerKit';

export default sticker({
  id: 'mono',
  cat: '생활',
  name: '흑백 수리',
  w: 1000,
  h: 790,
  colors: { bg: '#fbfbfa', k: '#15120e' },
  fields: [
    ['n', '큰 글자', '휴대폰즉시수리'],
    ['p', '전화번호', '010·0000·1234'],
    ['b', '검은 꼬리표', '누구나'],
    ['s', '아래 문구', '10~80분 당일완료'],
  ],
  draw: (v, c) => {
 T(34,36,932,262,v.n,'H',c.k,{t:1});R(24,324,952,262,c.k);T(48,352,904,206,v.p,'N',c.bg);let x=36;if(v.b){R(30,622,240,122,c.k);T(48,642,204,82,v.b,'H',c.bg);x=292}T(x,630,964-x,106,v.s,'D',c.k)},
});
