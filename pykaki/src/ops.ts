// 프로젝트를 고치는 함수들. 모두 store.update() 안에서 복사본(draft)에 대해 호출한다.
import type { AnswerCase, BoxNode, Branch, Choice, ExitType, Line, Project } from './types';
import { PALETTE, uid } from './util';

export type LinkKind = 'next' | 'choice' | 'call' | 'then' | 'if' | 'else' | 'screen' | 'answer';
export interface Link { handle: string; target: string | null; kind: LinkKind }

// 상자에서 나가는 선 목록. handle은 React Flow의 sourceHandle id와 같다.
export function exitLinks(b: BoxNode): Link[] {
  const e = b.exit;
  if (e.type === 'next') return [{ handle: 'next', target: e.target, kind: 'next' }];
  if (e.type === 'menu') return e.choices.map((c) => ({ handle: 'c:' + c.id, target: c.target, kind: 'choice' as const }));
  if (e.type === 'if')
    return [
      ...e.branches.map((c) => ({ handle: 'b:' + c.id, target: c.target, kind: 'if' as const })),
      { handle: 'else', target: e.else, kind: 'else' as const },
    ];
  if (e.type === 'screen')
    return [
      ...e.outs.map((o) => ({ handle: 's:' + o.id, target: o.target, kind: 'screen' as const })),
      { handle: 'else', target: e.else, kind: 'else' as const },
    ];
  if (e.type === 'answer')
    return [
      ...e.cases.map((c) => ({ handle: 'a:' + c.id, target: c.target, kind: 'answer' as const })),
      // 맞힐 때까지 다시 묻기(FEATURE 33, 기회 0)면 틀림 갈래가 없다
      ...(e.retry && e.retry.tries <= 0 ? [] : [{ handle: 'else', target: e.else, kind: 'else' as const }]),
    ];
  if (e.type === 'call')
    return [
      { handle: 'call', target: e.target, kind: 'call' },
      { handle: 'then', target: e.then, kind: 'then' },
    ];
  return [];
}

// 흐름상 "바로 다음"으로 이어지는 상자 (jump 없이 이어 쓸 수 있는 대상)
export function fallTarget(b: BoxNode) {
  if (b.exit.type === 'next') return b.exit.target;
  if (b.exit.type === 'call') return b.exit.then;
  if (b.exit.type === 'answer' && b.exit.retry && b.exit.retry.tries <= 0) return null; // 맞힐 때까지 다시 물으면 아래로 안 이어짐
  if (b.exit.type === 'if' || b.exit.type === 'screen' || b.exit.type === 'answer') return b.exit.else; // 조건이 모두 아니면 아래로 이어진다
  return null;
}

export function setLink(b: BoxNode, handle: string, target: string | null) {
  const e = b.exit;
  if (handle === 'next' && e.type === 'next') e.target = target;
  else if (handle === 'call' && e.type === 'call') e.target = target;
  else if (handle === 'then' && e.type === 'call') e.then = target;
  else if (handle === 'else' && (e.type === 'if' || e.type === 'screen' || e.type === 'answer')) e.else = target;
  else if (handle.startsWith('a:') && e.type === 'answer') {
    const c = e.cases.find((x) => 'a:' + x.id === handle);
    if (c) c.target = target;
  }
  else if (handle.startsWith('s:') && e.type === 'screen') {
    const o = e.outs.find((x) => 's:' + x.id === handle);
    if (o) o.target = target;
  }
  else if (handle.startsWith('b:') && e.type === 'if') {
    const c = e.branches.find((c) => 'b:' + c.id === handle);
    if (c) c.target = target;
  } else if (handle.startsWith('c:') && e.type === 'menu') {
    const c = e.choices.find((c) => 'c:' + c.id === handle);
    if (c) c.target = target;
  }
}

// 화자 선택 칸의 값: 'narration' | 'say:캐릭터id' | 연출 종류 | 'command' | 'note'
// 앞 대사에 이어서(extend, FEATURE 36)는 내레이션 줄에 extend 표시. 고르기 창에서는 'extend' 값
// 대사 버블의 [↩ return]은 글이 return 하나인 직접 명령 줄 (저장 형식은 그대로)
export const isReturnLine = (l: Line) => l.type === 'command' && l.text.trim() === 'return';
export const speakerValue = (l: Line) => (l.type === 'say' ? 'say:' + (l.who ?? '') : l.type === 'narration' && l.extend ? 'extend' : isReturnLine(l) ? 'return' : l.type);

export function setSpeaker(l: Line, v: string) {
  delete l.extend;
  if (v === 'return') {
    l.type = 'command';
    l.text = 'return';
    delete l.who;
    delete l.attr;
    return;
  }
  if (v === 'extend') {
    l.type = 'narration';
    l.extend = true;
    delete l.who;
    delete l.attr;
    delete l.vno;
    return;
  }
  if (v.startsWith('say:')) {
    l.type = 'say';
    l.who = v.slice(4);
    return;
  }
  if (isReturnLine(l)) l.text = ''; // return 줄을 다른 종류로 바꾸면 return 글은 남기지 않는다
  l.type = v as Line['type'];
  // 캐릭터 show/hide는 화자와 표정을 이어받는다
  if (v === 'show' || v === 'hide') l.kind ??= 'char';
  else {
    delete l.who;
    delete l.attr;
  }
}

// 줄(선택지·조건 갈래도)을 from 자리에서 빼서 to 자리(빼기 전 기준, 그 줄 앞)에 넣는다
export function moveIn<T>(a: T[], from: number, to: number) {
  const [l] = a.splice(from, 1);
  a.splice(to > from ? to - 1 : to, 0, l);
}

// 새 상자 id: n01, n02 … (만든 순서). 원고의 label 이름(label 장면.n03)이고 세이브와 showpy가 상자를 찾는 열쇠라
// 한번 붙으면 안 바꾼다. 지운 번호도 다시 쓰지 않게 지금 있는 가장 큰 번호 다음을 준다. 99를 넘으면 n100
// 예전 상자의 id(n + 글자 여섯 개)는 그대로 둔다
export function nextBoxId(p: Project) {
  let max = 0;
  for (const n of p.nodes) {
    const m = /^n(\d+)$/.exec(n.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return 'n' + String(max + 1).padStart(2, '0');
}

export const findBox =(p: Project, id: string) => p.nodes.find((n) => n.id === id);

export function connect(p: Project, src: string, handle: string | null | undefined, target: string | null) {
  const b = findBox(p, src);
  if (b) setLink(b, handle ?? 'next', target);
}

export const newChoice = (target: string | null = null, text = ''): Choice => ({
  id: uid('c'), text, target, mode: 'jump', condition: null, actions: [],
});

export const newAnswer = (target: string | null = null, text = ''): AnswerCase => ({ id: uid('a'), text, target });
export const newBranch = (target: string | null = null, cond = ''): Branch => ({ id: uid('b'), cond, target });

export function addGroup(p: Project, name?: string) {
  let i = p.labels.length + 1;
  while (p.labels.some((l) => l.name === 'scene_' + i)) i++;
  const g = { id: uid('g'), name: name ?? 'scene_' + i, title: '', color: PALETTE[p.labels.length % PALETTE.length], entry: null };
  p.labels.push(g);
  return g.id;
}

export function addBox(p: Project, pos: { x: number; y: number }, groupId?: string | null) {
  let gid = groupId && p.labels.some((l) => l.id === groupId) ? groupId : p.labels[0]?.id;
  if (!gid) gid = addGroup(p);
  const b: BoxNode = {
    id: nextBoxId(p),
    group: gid,
    title: '',
    pos: { x: Math.round(pos.x), y: Math.round(pos.y) },
    lines: [{ id: uid('l'), type: 'narration', text: '' }],
    exit: { type: 'next', target: null },
  };
  p.nodes.push(b);
  const g = p.labels.find((l) => l.id === gid)!;
  if (!g.entry) g.entry = b.id;
  if (!p.project.startNode) p.project.startNode = b.id;
  return b.id;
}

// 각 label의 첫 상자가 실제로 그 label에 있는지 맞춘다
export function fixEntries(p: Project) {
  for (const g of p.labels) {
    if (!g.entry || !p.nodes.some((n) => n.id === g.entry && n.group === g.id))
      g.entry = p.nodes.find((n) => n.group === g.id)?.id ?? null;
  }
}

export function setGroup(p: Project, ids: string[], gid: string) {
  for (const n of p.nodes) if (ids.includes(n.id)) n.group = gid;
  fixEntries(p);
}

export function deleteBoxes(p: Project, ids: string[]) {
  const set = new Set(ids);
  p.nodes = p.nodes.filter((n) => !set.has(n.id));
  for (const n of p.nodes) for (const l of exitLinks(n)) if (l.target && set.has(l.target)) setLink(n, l.handle, null);
  if (p.project.startNode && set.has(p.project.startNode)) p.project.startNode = p.nodes[0]?.id ?? null;
  fixEntries(p);
}

export function setExitType(b: BoxNode, t: ExitType) {
  const first = exitLinks(b).map((l) => l.target).find(Boolean) ?? null;
  if (t === 'next') b.exit = { type: 'next', target: first };
  else if (t === 'menu') b.exit = { type: 'menu', choices: [newChoice(first), newChoice(null)] };
  else if (t === 'if') b.exit = { type: 'if', branches: [newBranch(first)], else: null };
  else if (t === 'call') b.exit = { type: 'call', target: first, then: null };
  else if (t === 'screen') b.exit = { type: 'screen', screen: null, outs: [], else: first };
  else if (t === 'answer') b.exit = { type: 'answer', ask: '', cases: [newAnswer(first)], else: null };
  else b.exit = { type: 'return' };
}

// 선 더블클릭: 다음(jump) ↔ call 전환
export function toggleCall(p: Project, src: string, handle: string | null | undefined) {
  const b = findBox(p, src);
  if (!b) return;
  if (handle === 'next' && b.exit.type === 'next') b.exit = { type: 'call', target: b.exit.target, then: null };
  else if (handle === 'call' && b.exit.type === 'call') b.exit = { type: 'next', target: b.exit.target };
}
