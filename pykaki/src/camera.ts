// 카메라 (FEATURE 45): 화면 전체나 그림 하나를 옮기고, 키우고, 돌리고, 흔드는 줄.
// 움직임 하나가 ui_kit/camera/*.cam 파일 하나이고, 파일에는 값의 기본값만 있다. 계산은 pygaki 플러그인
// showpy/game/ui_kit/engine/camera.rpy와 이 파일이 똑같이 한다 (LINK.md 14장). 원고는 $ cam_fx.move("이름", 초, tag=…, 값=…)
import type { Line } from './types';
import { secs } from './stage';

export interface CamParam { name: string; min: number; max: number; label: string }
export interface CamMove { name: string; label: string; time: number; values: Record<string, number>; params: CamParam[]; file?: string; note?: string }

// 값 이름과 기본값 (camera.rpy DEFAULTS와 같음). hand는 없으면 앞 모습 그대로
export const CAM_DEFAULTS: Record<string, number | null> = {
  x: 0, y: 0, zoom: 0, angle: 0, px: 0.5, py: 0.5,
  shake: 0, count: 6, decay: 1, sdir: 0,
  hand: null, hspeed: 1,
  ease: 1, cover: 1, reset: 0,
  enter: 0, fade: 0,
  boil: null, bfps: 10, bsize: 40,
  bob: null, bobsec: 2,
  scroll: 0, way: 0,
};
// 값 막대의 한글 이름 (파일에 @param이 없을 때)
export const CAM_VALUE_LABEL: Record<string, string> = {
  x: '옆으로 (%)', y: '위아래로 (%)', zoom: '가까이 (%)', angle: '각도 (도)', px: '축 가로', py: '축 세로',
  shake: '흔들림 폭', count: '횟수', decay: '잦아듦', sdir: '방향', hand: '손떨림 폭', hspeed: '빠르기',
  ease: '이징', cover: '빈 곳 가리기', reset: '처음 모습에서',
  enter: '등장', fade: '서서히 나타나기', boil: '울렁거림 폭', bfps: '1초에 바뀌는 수', bsize: '무늬 크기',
  bob: '둥둥 폭', bobsec: '한 번 오르내리는 초',
  scroll: '스크롤 거리 (화면 픽셀)', way: '그림이 가는 방향',
};
// FEATURE 46에 더한 값 이름 (예전 camera.rpy는 모르는 이름이라 오류로 멈춤)
export const NEW_CAM_KEYS = ['enter', 'fade', 'boil', 'bfps', 'bsize'];
// FEATURE 50에 더한 값 이름 (둥둥. 그 전 camera.rpy는 모르는 이름이라 오류로 멈춤)
export const BOB_CAM_KEYS = ['bob', 'bobsec'];
// FEATURE 55에 더한 값 이름 (스크롤. 그 전 camera.rpy는 모르는 이름이라 오류로 멈춤)
export const SCROLL_CAM_KEYS = ['scroll', 'way'];
export const WAYS: [number, string][] = [[0, '위로 (종)'], [1, '아래로 (종)'], [2, '왼쪽으로 (횡)'], [3, '오른쪽으로 (횡)']];
// 예전 등장 전용 움직임 파일 (@set enter 1, FEATURE 46 첫 판에만 있었음): 목록에서 뺀다
export const isEnterMove = (m?: CamMove) => !!m?.values.enter;
// 원래대로 (@set reset 1): 그림 효과의 [카메라 효과] 탭에서는 뺀다
export const isResetMove = (m?: CamMove) => !!m?.values.reset;
// 스크롤: 빈 곳 가리기(cover)가 스크롤을 세지 않아서 그 체크를 보이지 않는다
export const isScrollMove = (m?: CamMove) => !!m?.values.scroll;
// 그림 효과의 [카메라 효과] (보이기 줄 cam): 그 움직임을 그대로 하고 제자리에서 멈춤. 기본은 서서히 나타나기
export const CAM_ENTER: Record<string, number> = { enter: 1, fade: 1 };
// 움직임 파일이 fade를 정했으면 그것 (스크롤은 길게 흘러가서 0: 처음부터 다 보임)
export const camEnterValues = (m?: CamMove): Record<string, number> => ({ ...CAM_ENTER, ...(m?.values.fade !== undefined ? { fade: m.values.fade } : {}) });
// 예전 등장 움직임 이름 → 같은 꼴의 보통 움직임 (판에 안 나간 FEATURE 46 첫 판 대본을 열 때)
export const OLD_ENTER: Record<string, string> = { enter_zoom: 'zoomin', enter_spin: 'rotate', enter_rise: 'tilt' };
// 등장에 쓰는 거꾸로 값: 옮김·각도는 반대로, 배율은 역수로 (camera.rpy _undo와 같음)
export function camUndo(v: Record<string, number | null>): Record<string, number | null> {
  const zoom = v.zoom ?? 0;
  // 스크롤은 거꾸로 하지 않음: 제자리에서 시작
  return { ...v, x: -(v.x ?? 0), y: -(v.y ?? 0), angle: -(v.angle ?? 0), zoom: (1 / Math.max(0.01, 1 + zoom / 100) - 1) * 100, scroll: 0 };
}
// 스크롤로 옮길 화면 픽셀 (camera.rpy _scroll과 같음)
export function camScroll(v: Record<string, number | null>): [number, number] {
  const n = v.scroll ?? 0;
  const k = Math.round(v.way ?? 0);
  return k === 1 ? [0, n] : k === 2 ? [-n, 0] : k === 3 ? [n, 0] : [0, -n];
}
export const EASES: [number, string][] = [[0, '일정하게'], [1, '천천히 시작·멈춤'], [2, '천천히 시작'], [3, '천천히 멈춤']];

// .cam 파일 → 움직임 목록 (camera.rpy parse와 같은 규칙). 틀리면 던진다
export function parseCam(text: string): CamMove[] {
  const out: CamMove[] = [];
  let cur: CamMove | null = null;
  let note: string[] = [];
  for (const raw of text.replace(/﻿/g, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('//') || line.startsWith('#')) {
      if (!cur) note.push(line.replace(/^(\/\/|#)\s*/, ''));
      continue;
    }
    if (!line.startsWith('@')) throw new Error('@로 시작하지 않는 줄: ' + line);
    const sp = line.search(/\s/);
    const head = sp < 0 ? line : line.slice(0, sp);
    const rest = sp < 0 ? '' : line.slice(sp).trim();
    if (head === '@camera') {
      const m = /^(\S+)\s*(.*)$/.exec(rest);
      if (!m) throw new Error('@camera 뒤에 이름이 없어요');
      if (!/^[a-z][a-z0-9_]*$/.test(m[1])) throw new Error('이름은 영어 소문자, 숫자, _만 써요: ' + m[1]);
      cur = { name: m[1], label: m[2].trim() || m[1], time: 1, values: {}, params: [], note: note.join(' ') || undefined };
      note = [];
      out.push(cur);
      continue;
    }
    if (!cur) throw new Error('@camera 줄보다 먼저 나온 줄: ' + line);
    const bits = rest.split(/\s+/);
    if (head === '@time') cur.time = num(bits[0], line);
    else if (head === '@set') {
      if (bits.length !== 2) throw new Error('@set 이름 값: ' + line);
      if (!(bits[0] in CAM_DEFAULTS)) throw new Error('모르는 값 이름: ' + bits[0]);
      cur.values[bits[0]] = num(bits[1], line);
    } else if (head === '@param') {
      if (bits.length < 3 || !(bits[0] in CAM_DEFAULTS)) throw new Error('@param 이름 최소 최대 한글이름: ' + line);
      cur.params.push({ name: bits[0], min: num(bits[1], line), max: num(bits[2], line), label: bits.slice(3).join(' ') || bits[0] });
    } else throw new Error('모르는 표시: ' + head);
  }
  return out;
}
function num(s: string | undefined, line: string) {
  const n = Number(s);
  if (s === undefined || !Number.isFinite(n)) throw new Error('숫자가 아니에요: ' + line);
  return n;
}

// ── 움직임 목록 ──
// 게임 폴더를 연결했고 플러그인이 있으면 그 게임의 camera 폴더, 아니면 플러그인에 든 기본 파일(빌드할 때 가져옴)
const SAMPLES = import.meta.glob('../../showpy/game/ui_kit/camera/*.cam', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const CAM_SAMPLES = Object.keys(SAMPLES).sort().map((p) => ({ name: p.split('/').pop()!, text: SAMPLES[p] }));
let moves: CamMove[] = [];
let seen = '';
export let camEpoch = 0;
export function setCamFiles(files: { name: string; text: string }[] | null): [string, string][] {
  const list = [...(files ?? CAM_SAMPLES)].sort((a, b) => (a.name < b.name ? -1 : 1));
  const key = JSON.stringify(list);
  const errors: [string, string][] = [];
  if (key === seen) return errors;
  seen = key;
  camEpoch++;
  const out: CamMove[] = [];
  for (const f of list) {
    try {
      const found = parseCam(f.text);
      for (const m of found) if (m.name === 'reset_all' || out.some((o) => o.name === m.name)) throw new Error('이미 있는 이름이에요: ' + m.name);
      found.forEach((m) => (m.file = f.name));
      out.push(...found);
    } catch (e) {
      errors.push([f.name, (e as Error).message]);
    }
  }
  moves = out;
  return errors;
}
setCamFiles(null);
export const camMoves = () => moves;
export const camMove = (name?: string) => moves.find((m) => m.name === name);

// ── 원고 ──
// 줄의 값: 파일 기본값 위에 줄에 적은 값
export function camValues(l: Line): Record<string, number | null> {
  return { ...CAM_DEFAULTS, ...(camMove(l.cam?.name)?.values ?? {}), ...(l.type === 'show' ? camEnterValues(camMove(l.cam?.name)) : {}), ...(l.cam?.v ?? {}) };
}
export function camTime(l: Line) {
  return l.cam?.time ?? camMove(l.cam?.name)?.time ?? 1;
}
const pyNum = (n: number) => String(Math.round(n * 1000) / 1000);
export function camCode(l: Line): { code: string | null; problem: string | null } {
  const c = l.cam;
  if (!c?.name) return { code: null, problem: '카메라 움직임을 골라 주세요' };
  const a = [JSON.stringify(c.name)];
  if (c.time !== undefined) a.push(secs(c.time));
  if (c.tag) a.push(`tag=${JSON.stringify(c.tag)}`);
  for (const [k, v] of Object.entries(c.v ?? {})) a.push(`${k}=${pyNum(v)}`);
  // 다음으로: 없으면 움직임이 끝나면(플러그인 기본), false 바로, true 클릭, 숫자 초
  if (l.wait === false) a.push('wait=False');
  else if (l.wait === true) a.push('wait=True');
  else if (typeof l.wait === 'number') a.push(`wait=${secs(l.wait)}`);
  return { code: `$ cam_fx.move(${a.join(', ')})`, problem: null };
}

// 원고 한 줄 → 카메라 줄 (inbox.ts 되읽기). 모르는 꼴이면 null
export function parseCamCode(raw: string): Pick<Line, 'cam' | 'wait'> | null {
  const m = /^\$\s*cam_fx\.move\((.*)\)\s*$/.exec(raw.trim());
  if (!m) return null;
  const args = splitArgs(m[1]);
  if (!args.length) return null;
  const name = /^"([a-z][a-z0-9_]*)"$/.exec(args[0]);
  if (!name) return null;
  const cam: NonNullable<Line['cam']> = { name: name[1] };
  const out: Pick<Line, 'cam' | 'wait'> = { cam };
  let i = 1;
  if (args[1] !== undefined && !args[1].includes('=')) {
    const t = Number(args[1]);
    if (!Number.isFinite(t)) return null;
    cam.time = t;
    i = 2;
  }
  for (; i < args.length; i++) {
    const kv = /^(\w+)\s*=\s*(.+)$/.exec(args[i]);
    if (!kv) return null;
    const [, k, v] = kv;
    if (k === 'tag') {
      const s = /^"([^"]*)"$/.exec(v);
      if (!s) return null;
      cam.tag = s[1];
    } else if (k === 'wait') {
      if (v === 'False') out.wait = false;
      else if (v === 'True') out.wait = true;
      else if (v !== '"end"') {
        const n = Number(v);
        if (!Number.isFinite(n)) return null;
        out.wait = n;
      }
    } else if (k in CAM_DEFAULTS) {
      const n = Number(v);
      if (!Number.isFinite(n)) return null;
      (cam.v ??= {})[k] = n;
    } else return null;
  }
  return out;
}
function splitArgs(s: string) {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (const ch of s) {
    if (ch === '"') q = !q;
    if (ch === ',' && !q) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// ── 계산 (camera.rpy Move와 같음) ──
// alpha 투명도(등장), hand 손떨림, boil 울렁거림(폭·bfps·bsize), bob 둥둥(폭·bobsec)은 끝나도 남는 값.
// sx, sy는 스크롤로 옮긴 화면 픽셀 (tx, ty와 따로 두어 cover가 세지 않게)
export interface CamLook { zoom: number; angle: number; tx: number; ty: number; hand: number; hspeed: number; alpha: number; boil: number; bfps: number; bsize: number; bob: number; bobsec: number; sx: number; sy: number }
export const CAM_IDENTITY: CamLook = { zoom: 1, angle: 0, tx: 0, ty: 0, hand: 0, hspeed: 1, alpha: 1, boil: 0, bfps: 10, bsize: 40, bob: 0, bobsec: 2, sx: 0, sy: 0 };
// 모습 s에서 end로 이징 뒤 진행 p만큼 (camera.rpy _toward)
function toward(s: CamLook, end: CamLook, p: number): CamLook {
  const mix = (a: number, b: number) => a + (b - a) * p;
  return { ...end, zoom: s.zoom * Math.pow(end.zoom / s.zoom, p), angle: mix(s.angle, end.angle), tx: mix(s.tx, end.tx), ty: mix(s.ty, end.ty), alpha: mix(s.alpha, end.alpha), sx: mix(s.sx, end.sx), sy: mix(s.sy, end.sy) };
}
const ease = (k: number, e: number) => {
  e = Math.min(1, Math.max(0, e));
  const r = Math.round(k);
  return r === 1 ? e * e * (3 - 2 * e) : r === 2 ? e * e : r === 3 ? 1 - (1 - e) * (1 - e) : e;
};
const rot = (a: number, x: number, y: number): [number, number] => {
  const r = (a * Math.PI) / 180;
  return [Math.cos(r) * x - Math.sin(r) * y, Math.sin(r) * x + Math.cos(r) * y];
};
// 시작 모습 s에서 값 v로, 진행 e(0~1, 이징 전)의 모습. 칸 크기 w×h (화면 전체면 화면)
export function camLook(s0: CamLook, v: Record<string, number | null>, e: number, w: number, h: number): CamLook {
  const p = ease(v.ease ?? 1, e);
  if (v.enter) {
    // 등장: 그 움직임을 그대로 하고 처음 모습에서 멈춘다. 값을 거꾸로 한 모습(투명도 1 - fade)에서 처음 모습으로. 손떨림·울렁거림·둥둥은 값대로 남음.
    // 스크롤만은 제자리에서 시작해 간 자리에서 멈춘다
    const [ex, ey] = camScroll(v);
    const from = camLook(CAM_IDENTITY, { ...camUndo(v), enter: 0, reset: 0, ease: 0 }, 1, w, h);
    from.alpha = 1 - Math.min(1, Math.max(0, v.fade ?? 0));
    return toward(from, { ...CAM_IDENTITY, hand: from.hand, hspeed: from.hspeed, boil: from.boil, bfps: from.bfps, bsize: from.bsize, bob: from.bob, bobsec: from.bobsec, sx: ex, sy: ey }, p);
  }
  if (v.reset) {
    // 원래대로: 처음 모습에서 값을 더한 끝 모습으로, 지금 모습에서 서서히 간다 (한 번에 튀지 않게)
    return toward(s0, camLook(CAM_IDENTITY, { ...v, reset: 0, ease: 0 }, 1, w, h), p);
  }
  const s = s0;
  const z1 = Math.max(0.01, s.zoom + (v.zoom ?? 0) / 100);
  const k = 1 + (z1 / s.zoom - 1) * p;
  const phi = (v.angle ?? 0) * p;
  const cx = w / 2, cy = h / 2;
  const px = (v.px ?? 0.5) * w, py = (v.py ?? 0.5) * h;
  const [rx, ry] = rot(phi, cx + s.tx - px, cy + s.ty - py);
  // 스크롤로 옮겨 둔 만큼도 같이 키우고 돌린 뒤, 이번 스크롤을 더함
  const [ox, oy] = rot(phi, s.sx, s.sy);
  const [mx, my] = camScroll(v);
  const hand = v.hand ?? s.hand;
  const hspeed = v.hand != null ? (v.hspeed ?? 1) : s.hspeed;
  const boiled = v.boil != null;
  const bobbed = v.bob != null;
  return {
    alpha: s.alpha,
    boil: boiled ? v.boil! : s.boil,
    bfps: boiled ? (v.bfps ?? 10) : s.bfps,
    bsize: boiled ? (v.bsize ?? 40) : s.bsize,
    bob: bobbed ? v.bob! : s.bob,
    bobsec: bobbed ? (v.bobsec ?? 2) : s.bobsec,
    zoom: s.zoom * k,
    angle: s.angle + phi,
    tx: px - cx + k * rx - ((v.x ?? 0) / 100) * w * p,
    ty: py - cy + k * ry - ((v.y ?? 0) / 100) * h * p,
    hand,
    hspeed,
    sx: k * ox + mx * p,
    sy: k * oy + my * p,
  };
}
// 흔들림·손떨림·둥둥 (픽셀). e는 움직임 진행(0~1), st는 줄이 시작된 뒤 초
export function camWobble(v: Record<string, number | null>, look: CamLook, e: number, st: number): [number, number] {
  let dx = 0, dy = 0;
  const a = v.shake ?? 0;
  if (a > 0 && e < 1) {
    const f = a * Math.pow(1 - e, Math.max(0, v.decay ?? 1));
    const w = 2 * Math.PI * (v.count ?? 6) * e;
    const d = Math.round(v.sdir ?? 0);
    if (d !== 2) dx = f * Math.sin(w);
    if (d !== 1) dy = f * Math.sin(w * 1.37 + 1);
  }
  if (look.hand > 0) {
    const t = st * look.hspeed;
    dx += look.hand * (0.6 * Math.sin(1.3 * t) + 0.4 * Math.sin(2.9 * t + 1.7));
    dy += look.hand * (0.6 * Math.sin(1.7 * t + 0.6) + 0.4 * Math.sin(3.3 * t + 2.3));
  }
  if (look.bob > 0) {
    // 둥둥: 위아래로 천천히 (camera.rpy state와 같음)
    const sec = Math.max(0.05, look.bobsec);
    dy -= look.bob * Math.sin(((st % sec) / sec) * 2 * Math.PI);
  }
  return [dx, dy];
}
// 화면 네 모서리가 그림 밖으로 안 나가는 가장 작은 배율 (camera.rpy cover_zoom)
export function coverZoom(z: number, angle: number, tx: number, ty: number, w: number, h: number) {
  let need = z;
  for (const sx of [0, w])
    for (const sy of [0, h]) {
      const [ux, uy] = rot(-angle, sx - w / 2 - tx, sy - h / 2 - ty);
      need = Math.max(need, Math.abs(ux) / (w / 2), Math.abs(uy) / (h / 2));
    }
  return need;
}
// 그림 하나 카메라 + 게임 안 편집으로 놓은 자리 (camera.rpy _inner_center와 같은 계산, 2026-12-04).
// 그림(원래 크기 w×h)의 기준점 A(아래 가운데)를 화면 (x, y)에 두고 A를 축으로 배율·회전한 위에 카메라를 겹친다.
// 카메라로 옮긴(tx, ty) 그림 가운데가 갈 화면 자리: P + R·Z(c + t - A)
export interface CamPlace { x: number; y: number; zoom: number; xzoom: number; yzoom: number; angle: number }
const AX = 0.5, AY = 1.0; // stage.pos 기본 기준점
export function camPlaceCenter(pl: CamPlace, w: number, h: number, tx: number, ty: number): [number, number] {
  const [rx, ry] = rot(pl.angle, (w / 2 + tx - AX * w) * pl.zoom * pl.xzoom, (h / 2 + ty - AY * h) * pl.zoom * pl.yzoom);
  return [pl.x + rx, pl.y + ry];
}
// 그림 안 자리(0~1) → 화면 자리 (카메라 없이), 그 거꾸로
export function camPlacePoint(pl: CamPlace, w: number, h: number, u: number, v: number): [number, number] {
  const [rx, ry] = rot(pl.angle, (u - AX) * w * pl.zoom * pl.xzoom, (v - AY) * h * pl.zoom * pl.yzoom);
  return [pl.x + rx, pl.y + ry];
}
export function camPlaceInverse(pl: CamPlace, w: number, h: number, x: number, y: number): [number, number] {
  const [qx, qy] = rot(-pl.angle, x - pl.x, y - pl.y);
  return [AX + qx / (w * pl.zoom * pl.xzoom || 1), AY + qy / (h * pl.zoom * pl.yzoom || 1)];
}
// 자리 잡은 그림의 CSS transform. 칸은 left 0, top 0에 원래 크기×scale, transform-origin 50% 50%
export function camPlacedCss(look: CamLook, dx: number, dy: number, w: number, h: number, pl: CamPlace, scale = 1) {
  const [cx, cy] = camPlaceCenter(pl, w, h, look.tx, look.ty);
  const x = (cx + dx + look.sx - w / 2) * scale, y = (cy + dy + look.sy - h / 2) * scale;
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${look.angle.toFixed(3)}deg) scale(${look.zoom.toFixed(4)}) rotate(${pl.angle.toFixed(3)}deg) scale(${(pl.zoom * pl.xzoom).toFixed(4)}, ${(pl.zoom * pl.yzoom).toFixed(4)})`;
}
// 모습 → CSS transform (칸의 가운데를 축으로: transform-origin 50% 50%). 화면 전체면 cover를 적용
export function camCss(look: CamLook, dx: number, dy: number, w: number, h: number, cover: boolean, scale = 1) {
  const tx = look.tx + dx, ty = look.ty + dy;
  const z = cover ? coverZoom(look.zoom, look.angle, tx, ty, w, h) : look.zoom;
  const f = z / look.zoom; // 스크롤은 cover로 더 키운 만큼만 같이 늘림
  return `translate(${((tx + look.sx * f) * scale).toFixed(2)}px, ${((ty + look.sy * f) * scale).toFixed(2)}px) rotate(${look.angle.toFixed(3)}deg) scale(${z.toFixed(4)})`;
}
