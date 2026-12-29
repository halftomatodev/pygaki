// 스티커 "소화기 표지" (형식은 README.md)
import { sticker, g, B, E, Pg, R, T } from '../stickerKit';

// 제목 칸과 아래 화살표가 한 덩어리. d만큼 안쪽으로 들인 모양
const arrow = (d: number) => new Path2D(`M${40 + d} ${44 + d}H${960 - d}V${356 - d}H${598 - d}V${652 + d}H${682 - d * 2.3}L500 ${852 - d * 1.5}L${318 + d * 2.3} ${652 + d}H${402 + d}V${356 - d}H${40 + d}Z`);

// 소화기 그림: (x, y)는 몸통 왼쪽 위. push면 손잡이를 누르고 호스를 든 모양
const tank = (x: number, y: number, push: boolean, c: string, bg: string) => {
  g.save();
  g.translate(x, y);
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, 62);
  g.bezierCurveTo(0, 24, 30, 14, 58, 14);
  g.bezierCurveTo(86, 14, 116, 24, 116, 62);
  g.lineTo(116, 226);
  g.quadraticCurveTo(116, 238, 104, 238);
  g.lineTo(12, 238);
  g.quadraticCurveTo(0, 238, 0, 226);
  g.fill();
  R(-2, 102, 120, 9, bg);
  R(-2, 124, 120, 9, bg);
  R(-2, 146, 120, 9, bg);
  R(36, -18, 34, 28, c);
  if (push) {
    Pg([[72, -18], [142, 4], [138, 20], [72, 0]], c);
    Pg([[72, 4], [136, 26], [130, 40], [72, 14]], c);
  } else {
    R(72, -18, 70, 13, c);
    Pg([[72, 0], [142, 26], [134, 40], [72, 12]], c);
  }
  g.strokeStyle = c;
  g.lineCap = 'butt';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(38, -4);
  if (push) g.bezierCurveTo(-30, -2, -8, 66, -34, 92);
  else g.bezierCurveTo(-16, -2, -18, 30, -18, 112);
  g.stroke();
  if (push) Pg([[-44, 82], [-24, 100], [-62, 134], [-78, 120]], c);
  else Pg([[-27, 116], [-9, 116], [-9, 146], [-14, 164], [-22, 164], [-27, 146]], c);
  // 뽑거나 누르는 자리를 가리키는 짧은 금
  g.lineWidth = 7;
  g.beginPath();
  if (push) {
    g.moveTo(86, -30);
    g.lineTo(102, -48);
  } else {
    g.moveTo(34, -30);
    g.lineTo(18, -48);
  }
  g.stroke();
  g.restore();
};

export default sticker({
  id: 'extinguisher',
  cat: '안전',
  name: '소화기 표지',
  w: 1000,
  h: 940,
  colors: { bg: '#eef1ea', k: '#c9102f', r: '#d3102f', s: '#8b8b8d' },
  fields: [
    ['n', '제목', '소화기'],
    ['e', '영문', 'FIRE EXTINGUISHER'],
    ['s', '왼쪽 설명', '안전핀을 뽑는다'],
    ['s2', '오른쪽 설명', '손잡이를 누른다'],
    ['m', '만든 곳', '은하소방'],
    ['b', '은박 딱지 번호', '00000'],
  ],
  draw: (v, c) => {
    B(40, 44, 920, 850, 8, c.r);
    g.fillStyle = c.r;
    g.fill(arrow(0));
    g.strokeStyle = c.bg;
    g.lineWidth = 4;
    g.stroke(arrow(13));
    T(84, 78, 832, 172, v.n, 'J', c.bg, { t: 1, m: 1.6 });
    T(84, 270, 832, 50, v.e, 'P', c.bg);
    [[v.s, 62], [v.s2, 612]].forEach(([s, x]) => {
      if (!s) return;
      const q = x as number;
      E(q + 17, 397, 17, 17, c.k);
      E(q + 17, 397, 13, 13, c.bg);
      E(q + 17, 397, 10, 10, c.k);
      T(q + 42, 380, 284, 34, s as string, 'G', c.k, { a: 0, gap: 0.08 });
    });
    tank(150, 500, false, c.k, c.bg);
    tank(760, 500, true, c.k, c.bg);
    if (v.m) {
      // 지어낸 상표 (산 모양 둘)
      Pg([[88, 852], [106, 812], [124, 852], [114, 852], [106, 832], [98, 852]], c.k);
      Pg([[112, 812], [122, 812], [140, 852], [130, 852]], c.k);
      T(152, 814, 170, 38, v.m, 'G', c.k, { a: 0, gap: 0.05 });
    }
    if (v.b) {
      const m = g.createLinearGradient(760, 768, 880, 872);
      m.addColorStop(0, '#fff8');
      m.addColorStop(0.5, '#fff0');
      m.addColorStop(1, '#0003');
      R(764, 768, 112, 104, c.s);
      R(764, 768, 112, 104, m as unknown as string);
      // 지어낸 표시 (마름모 안 초승달)
      g.strokeStyle = '#1b1b1d';
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.stroke(new Path2D('M820 776L856 806L820 836L784 806Z'));
      g.fillStyle = '#1b1b1d';
      g.fill(new Path2D('M826 792A15 15 0 1 0 826 820A17 17 0 0 1 826 792Z'));
      T(774, 844, 92, 22, v.b, 'A', '#1b1b1d');
    }
  },
});
