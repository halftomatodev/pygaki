// 스티커 "글자만 폐기물" (형식은 README.md)
import { sticker, T } from '../stickerKit';

export default sticker({
  id: 'waste',
  cat: '생활',
  name: '글자만 폐기물',
  w: 1000,
  h: 820,
  colors: { bg: '#f4f3f2', r: '#d61330' },
  fields: [
    ['n', '큰 글자', '폐기물처리'],
    ['p', '전화번호', '010-0000-1234'],
  ],
  draw: (v, c) => {T(40,50,920,350,v.n,'H',c.r,{t:1});T(40,452,920,310,v.p,'N',c.r)},
});
