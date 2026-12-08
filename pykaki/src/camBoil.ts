// 카메라 미리보기의 투명도(등장)와 울렁거림. 게임은 camera.rpy의 셰이더(pygaki.cam_boil)가 그림을 노이즈 방향으로
// boil 픽셀만큼 밀고 1초에 bfps번 무늬를 바꾼다. 미리보기는 SVG 필터(노이즈 + 밀기)로 비슷하게 그린다 (같은 식은 아님).
import type { CamLook } from './camera';

const filters = new Map<HTMLElement, { svg: SVGSVGElement; turb: SVGFETurbulenceElement; disp: SVGFEDisplacementMapElement; id: string }>();
let seq = 0;
const NS = 'http://www.w3.org/2000/svg';

function filterFor(el: HTMLElement) {
  let f = filters.get(el);
  if (f) return f;
  const id = 'cam-boil-' + ++seq;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  const filter = document.createElementNS(NS, 'filter');
  filter.id = id;
  // 그림 둘레도 밖으로 울렁이게 여백
  filter.setAttribute('x', '-5%');
  filter.setAttribute('y', '-5%');
  filter.setAttribute('width', '110%');
  filter.setAttribute('height', '110%');
  const turb = document.createElementNS(NS, 'feTurbulence');
  turb.setAttribute('type', 'fractalNoise');
  turb.setAttribute('numOctaves', '1');
  turb.setAttribute('result', 'n');
  const disp = document.createElementNS(NS, 'feDisplacementMap');
  disp.setAttribute('in', 'SourceGraphic');
  disp.setAttribute('in2', 'n');
  disp.setAttribute('xChannelSelector', 'R');
  disp.setAttribute('yChannelSelector', 'G');
  filter.append(turb, disp);
  svg.append(filter);
  document.body.append(svg);
  f = { svg, turb, disp, id };
  filters.set(el, f);
  return f;
}

// 모습의 투명도와 울렁거림을 el에 씌운다. st는 움직임이 시작된 뒤 초, k는 게임 픽셀 → 화면 픽셀
export function camExtras(el: HTMLElement, look: CamLook, st: number, k: number) {
  el.style.opacity = look.alpha < 0.999 ? String(Math.max(0, look.alpha)) : '';
  if (!(look.boil > 0) || !k) {
    if (el.style.filter) el.style.filter = '';
    return;
  }
  const f = filterFor(el);
  const frame = Math.floor(st * Math.max(0.1, look.bfps)) % 1000;
  f.turb.setAttribute('baseFrequency', String(1 / Math.max(1, look.bsize * k)));
  f.turb.setAttribute('seed', String(frame + 1));
  // 밀기는 scale × (노이즈 - 0.5)라 폭의 두 배 (노이즈가 가운데로 몰려서 조금 더 키움)
  f.disp.setAttribute('scale', String(look.boil * k * 3));
  el.style.filter = `url(#${f.id})`;
}

// 미리보기가 없어질 때 필터도 지움
export function camExtrasDrop(el: HTMLElement | null) {
  if (!el) return;
  const f = filters.get(el);
  if (f) f.svg.remove();
  filters.delete(el);
}
