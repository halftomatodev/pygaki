// 스티커 "정상 ↔ 차단 라벨": 밸브 구멍 둘레에 붙는 굽은 라벨 (형식은 README.md)
import { sticker, g, T } from '../stickerKit';

const X = 226, Y = 774, Q = 600; // 밸브 가운데와 띠 가운데 줄의 반지름
const A = -1.66, Z = -0.14; // 띠가 시작하고 끝나는 각도
const at = (r: number, a: number): [number, number] => [X + r * Math.cos(a), Y + r * Math.sin(a)];

// 끝이 둥근 굽은 띠 (t는 굵기의 반)
const band = (t: number) => {
  const p = new Path2D();
  p.arc(X, Y, Q + t, A, Z);
  p.arc(...at(Q, Z), t, Z, Z + Math.PI);
  p.arc(X, Y, Q - t, Z, A, true);
  p.arc(...at(Q, A), t, A + Math.PI, A + 2 * Math.PI);
  p.closePath();
  return p;
};
// 양쪽 화살표 (속이 빈 줄 그림)
const arrow = (a: number, z: number) => {
  const p = new Path2D(), n = 0.15;
  p.moveTo(...at(Q, a));
  p.lineTo(...at(Q + 54, a + n));
  p.lineTo(...at(Q + 24, a + n));
  p.arc(X, Y, Q + 24, a + n, z - n);
  p.lineTo(...at(Q + 54, z - n));
  p.lineTo(...at(Q, z));
  p.lineTo(...at(Q - 54, z - n));
  p.lineTo(...at(Q - 24, z - n));
  p.arc(X, Y, Q - 24, z - n, a + n, true);
  p.lineTo(...at(Q - 54, a + n));
  p.closePath();
  return p;
};

export default sticker({
  id: 'valve',
  cat: '안전',
  name: '정상 ↔ 차단 라벨',
  w: 1000,
  h: 866,
  shape: () => band(160),
  tapes: [[60, 262], [850, 836]],
  colors: { bg: '#e9e9e6', k: '#202024' },
  fields: [
    ['a', '위쪽 글자', '정상'],
    ['b', '아래쪽 글자', '차단'],
  ],
  draw: (v, c) => {
    g.strokeStyle = c.k;
    g.lineJoin = 'round';
    g.lineWidth = 7;
    g.stroke(band(143));
    g.stroke(arrow(-1.24, -0.42));
    T(92, 128, 230, 104, v.a, 'H', c.k, { t: 1 });
    T(694, 618, 226, 102, v.b, 'H', c.k, { t: 1 });
  },
});
