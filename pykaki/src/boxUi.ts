// 상자의 커서, 클릭 대기 (types.ts BoxUi). 값마다 상자 → 대본 전체(settings.ui, [모든 상자]) → 게임 처음 값 (앞 상자 것을 이어받지 않음).
// 상자 값 ''는 이 상자는 없음. 대본 전체 값은 원고 맨 위 define custom_ui.script_ui로 (게임 로고부터 걸림, FEATURE 49)
// 원고에는 상자 첫 줄에 $ custom_ui.scene(...)으로 (LINK.md 2장). 대사 소리와 속도는 대사 줄마다(SayStyle.sound, cps)
import type { BoxNode, BoxUi, Project } from './types';
import { useGameFolder } from './gameFolder';

export type UiKey = keyof BoxUi;
export const UI_KEYS: UiKey[] = ['ctc', 'cursor'];

export const uiOfBox = (b: BoxNode): BoxUi => ({ ...(b.ui ?? {}) });

export const usesSceneUi = (p: Project) => p.nodes.some((x) => x.ui && UI_KEYS.some((k) => k in x.ui!));
export const uiCount = (p: Project, k: UiKey) => p.nodes.filter((x) => x.ui && k in x.ui).length;

// 게임의 pygaki 플러그인이 custom_ui.scene을 아는지 (. 폴더를 연결하지 않았으면 안다고 본다)
export const sceneSupported = () => useGameFolder.getState().sceneUi !== false;
// 대본 전체 값과 상자 값 ''(없음)을 아는지 (FEATURE 49)
export const scriptUiSupported = () => useGameFolder.getState().scriptUi !== false;
export const usesScriptUi = (p: Project) => !!p.settings.ui && UI_KEYS.some((k) => !!p.settings.ui![k]);
export const usesNoneUi = (p: Project) => p.nodes.some((x) => x.ui && UI_KEYS.some((k) => x.ui![k] === ''));

const py = (s: string) => JSON.stringify(s);

// 상자 첫 줄. 이 상자에 정한 값이 하나도 없으면 $ custom_ui.scene() (대본 전체 값 → 게임 처음 값으로 되돌림).
// none: 플러그인이 ''(없음)을 알 때만 적음
export function sceneCode(u: BoxUi, none = true): string {
  const a: string[] = [];
  for (const k of UI_KEYS) if (u[k] || (none && u[k] === '')) a.push(`${k}=${py(u[k]!)}`);
  return `$ custom_ui.scene(${a.join(', ')})`;
}

// 원고 맨 위: 대본 전체 값 (init에서 읽혀 로고 화면부터)
export function scriptUiCode(u: BoxUi): string {
  const a = UI_KEYS.filter((k) => u[k]).map((k) => `${py(k)}: ${py(u[k]!)}`);
  return `define custom_ui.script_ui = {${a.join(', ')}}`;
}

// 대본 전체 값 정하기 (undefined면 지움 = 없음)
export function setScriptUi(p: Project, k: UiKey, v: string | undefined) {
  const u = { ...(p.settings.ui ?? {}) };
  if (v) u[k] = v;
  else delete u[k];
  if (Object.keys(u).length) p.settings.ui = u;
  else delete p.settings.ui;
}

// 그림 묶음 이름: gui/ctc 바로 아래 묶음은 '샘플' (새 프로젝트에 들어 있는 것)
export function setLabel(k: UiKey, dir: string): string {
  return dir.replace(`gui/${k}`, '').replace(/^\//, '') || '샘플';
}

// 모든 상자에 이 값을 건다 / 대본 전체에서 지운다
export function applyAll(p: Project, k: UiKey, v: string) {
  for (const n of p.nodes) n.ui = { ...(n.ui ?? {}), [k]: v };
}
export function clearAll(p: Project, k: UiKey) {
  for (const x of p.nodes) dropKey(x, k);
}
export function dropKey(x: { ui?: BoxUi }, k: UiKey) {
  if (!x.ui) return;
  delete x.ui[k];
  if (!Object.keys(x.ui).length) delete x.ui;
}
