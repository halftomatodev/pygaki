// 렌파이 game 폴더 연결: 그림/소리 목록, script_flow.rpy 쓰기, showpy_inbox.json 받아 적기.
// 크롬·엣지의 폴더 권한을 쓴다. 다른 브라우저에서는 연결 없이 지금처럼 글자로 적는다.
import { create } from 'zustand';
import { snapAdd } from './persist';
import { applyInbox, type InboxOp } from './inbox';
import { useStore } from './store';
import { gameDir, isDesktop, projectDir, projectInfo } from './desktop';
import { setCamFiles } from './camera';
import { setFolderEffects, type EffectPack } from './fx/textShaders';
import { imageSafe, parseEffectsOff, refreshEffects, setEffectsOff } from './stage';
import { setShaderList, setShadersOff } from './shader';
import { codeImages, type ImageBook } from './imageCheck';
import { SCREENS_FILE, SCREENS_META_FILE } from './screens';
import { LATIN_RANGE, readBold, readGroups, type FontGroupDef } from './fontsLib';
import { buildLevels, voiceFiles, VOICE_LEVELS_FILE, type LevelsFile } from './voiceLevels';

export const hasDirPicker = isDesktop; // 폴더는 앱에서만 연다 (웹 버전은 2026-11-12에 없앰)
export const INBOX_FILE = 'showpy_inbox.json';
export const RPY_FILE = 'script_flow.rpy';
export const SHADER_LIST_FILE = 'shader_list.json'; // 셰이더 목록 (screen_fx 안, 플러그인이 씀. LINK.md 11장)
export const SHADERS_OFF_FILE = 'shaders_off.txt'; // 끈 셰이더 목록 (screen_fx 안)
export const EFFECTS_OFF_FILE = 'effects_off.txt'; // 끈 효과 목록 (ui_kit/effects 안, LINK.md 8-2)
export const GOTO_FILE = 'pykaki_goto.json'; // 자동 내보내기 뒤 게임이 옮겨 갈 줄 (showpy editor_preview.rpy가 읽음, LINK.md 7-1)

export interface Media {
  images: string[]; // "bg hall", "mina scared", "ghost", 영상도 같은 이름 규칙
  audio: string[]; // audio 폴더 기준 경로
  fonts: string[]; // game 폴더 기준 경로
  // 커서와 클릭 대기 표시의 그림 묶음: 그림이 든 폴더 하나가 한 묶음 (gui/ctc, gui/ctc/heart …). first는 첫 그림 (작은 그림용)
  frames?: { ctc: FrameSet[]; cursor: FrameSet[] };
}
// stage_layout.rpy의 stage.pos(x, y, zoom=, angle=, xzoom=, yzoom=) 한 칸 (게임 픽셀, 기준점 아래 가운데. LINK.md 4장)
export interface StagePlace { x: number; y: number; zoom: number; xzoom: number; yzoom: number; angle: number }
export interface FrameSet { dir: string; first: string; n: number }

// 플레이 화면을 게임처럼 그리는 데 쓰는 값. gui.rpy 등에서 읽고, 없으면 렌파이 기본값 (1280x720)
export interface GameLook {
  width: number;
  height: number;
  textSize: number;
  nameSize: number;
  textColor: string;
  font: string | null;
  textboxHeight: number;
  textboxYalign: number;
  nameX: number;
  nameY: number;
  dialogueX: number;
  dialogueY: number;
  dialogueWidth: number;
  textCps: number; // 0이면 한 번에
  textbox: string | null; // gui/textbox.png
  namebox: string | null; // gui/namebox.png
  placed: Record<string, StagePlace>; // stage_layout.rpy. "태그" 또는 "상자|태그"
  pixel: boolean; // 레트로 해상도 (game/pixel_perfect.rpy의 pixel_perfect = True): 게임은 정수 배율로 각진 픽셀 그대로 키움
}

export const DEFAULT_LOOK: GameLook = {
  width: 1280, height: 720, textSize: 22, nameSize: 30, textColor: '#ffffff', font: null,
  textboxHeight: 185, textboxYalign: 1, nameX: 240, nameY: 0, dialogueX: 268, dialogueY: 50, dialogueWidth: 744,
  textCps: 0, textbox: null, namebox: null, placed: {}, pixel: false,
};

interface F {
  name: string | null; // 연결한 폴더 이름
  media: Media;
  look: GameLook;
  startClash: string | null; // label start가 있는 다른 파일
  hasShowpy: boolean; // game 폴더에 ui_kit이 있는지
  fxErrors: [string, string][]; // 효과 폴더(ui_kit/effects)에서 못 읽은 파일과 이유
  endMarks: boolean; // 이 게임의 플러그인이 줄 끝 표시를 읽는지 (script_edit.rpy의 PK_END_MARKS)
  newMark: boolean; // 이 게임의 플러그인이 새 머리말 문구(pygaki가 만든 파일)를 알아보는지 (PK_NEW_MARK)
  mediaBox: boolean | null; // 대사·선택지 뒤 그림/영상을 아는지 (text_box.rpy BOX_KINDS의 "media"). 플러그인이 없거나 폴더를 안 열었으면 null
  mediaGroup: boolean | null; // 글 상자 묶기·네 점 변형·그림 효과를 아는지 (text_box.rpy의 def link_base). 모르면 null
  camera: boolean | null; // 카메라 줄(cam_fx, FEATURE 45)을 아는지 (engine/camera.rpy가 있는지). 모르면 null
  camEnter: boolean | null; // 그림 효과의 카메라 효과·울렁거림(FEATURE 46, camera.rpy DEFAULTS의 enter·boil)을 아는지. 모르면 null
  camBob: boolean | null; // 카메라 둥둥(FEATURE 50, camera.rpy DEFAULTS의 bob)을 아는지. 모르면 null
  camScroll: boolean | null; // 카메라 스크롤(FEATURE 55, camera.rpy DEFAULTS의 scroll)을 아는지. 모르면 null
  hscale: boolean | null; // 장평 {hscale=}(FEATURE 47, say_style.rpy의 custom_text_tags["hscale"])을 아는지. 모르면 null
  imgSfx: boolean | null; // 그림 줄의 계속 걸기(FEATURE 52, stage.rpy fx_only와 screen_fx 폴더)를 아는지. 모르면 null
  keep: boolean | null; // 상자 끝까지 남기기(FEATURE 48, say_style.rpy가 retain_layer를 대사 층으로 맞추는지). 모르면 null
  camErrors: [string, string][]; // camera 폴더에서 못 읽은 파일과 이유
  waitEnd: boolean | null; // "다 틀고 나서"(stage.wait_end, FEATURE 42)를 아는지 (stage.rpy의 def wait_end). 모르면 null
  textShape: boolean | null; // 글 상자 없는 글의 크기·회전·네 점 변형(text_zoom 등)을 아는지 (text_box.rpy의 def free_box). 모르면 null
  shapeXY: boolean | null; // 가로·세로 따로인 배율과 이름 칸 모양(FEATURE 43)을 아는지 (text_box.rpy의 def name_wrap). 모르면 null
  layerOrder: boolean | null; // 앞뒤 layer_z·order·z(FEATURE 44)를 아는지 (engine/layer_order.rpy가 있는지). 플러그인이 없으면 null
  sceneUi: boolean | null; // custom_ui.scene이 있는지. 플러그인이 없거나 폴더를 안 열었으면 null
  scriptUi: boolean | null; // 대본 전체 값 custom_ui.script_ui와 상자 값 ""(없음)을 아는지 (FEATURE 49, def _script_ui). 모르면 null
  imageBook: ImageBook | null; // 그림 이름 검사에 쓰는 그림 목록 (FEATURE 15). 폴더를 안 열었으면 null
  fxSeq: number; // 효과 목록이 바뀔 때마다 오른다 (목록을 쓰는 화면이 다시 그리게)
  fxFiles: string[]; // 효과 폴더에 있는 효과 파일 이름
  fxOff: string[]; // 끈 효과 이름 (effects_off.txt)
  shOff: string[]; // 끈 셰이더 이름 (screen_fx/shaders_off.txt)
  set(v: Partial<F>): void;
}

const NO_MEDIA: Media = { images: [], audio: [], fonts: [], frames: { ctc: [], cursor: [] } };

export const useGameFolder = create<F>((set) => ({
  name: null,
  media: NO_MEDIA,
  look: DEFAULT_LOOK,
  startClash: null,
  hasShowpy: false,
  fxErrors: [],
  endMarks: false,
  newMark: false,
  mediaBox: null,
  mediaGroup: null,
  textShape: null,
  shapeXY: null,
  layerOrder: null,
  waitEnd: null,
  camera: null,
  camEnter: null,
  camBob: null,
  camScroll: null,
  hscale: null,
  imgSfx: null,
  keep: null,
  camErrors: [],
  sceneUi: null,
  scriptUi: null,
  imageBook: null,
  fxSeq: 0,
  fxFiles: [],
  fxOff: [],
  shOff: [],
  set: (v) => set(v),
}));

let dir: any = null;
// 웹: 프로젝트 폴더(game 폴더 위)를 골랐을 때 그 손잡이. 대본 파일(.flow.json)을 여기에 둔다. game 폴더를 바로 골랐으면 null
let pictures = new Map<string, { path: string; video: boolean }>(); // 렌파이 그림 이름 → game 폴더 기준 경로
const urls = new Map<string, string>(); // 경로 → 읽어 둔 주소

// 렌파이 그림 이름: 파일 이름에서 확장자를 빼고 소문자로. 안쪽 폴더는 이름에 안 들어간다
export const imageNameOf = (file: string) => file.replace(/\.[^.]+$/, '').toLowerCase().split('@')[0].trim();
// 영상: 앞의 mask_는 투명 영상 표시라서 뺀다
// 렌파이 그림 이름에 못 쓰는 글자([ ] , 그림 문자 등)는 _로 바꾼다: "[bg]_2" → "bg_2" (플러그인 stage.rpy image_safe와 같은 규칙, LINK.md 5장)
export const movieNameOf = (file: string) => imageSafe(imageNameOf(file).replace(/^mask_/, ''));

const IMG = /\.(png|jpe?g|webp|avif)$/i;
const MOV = /\.webm$/i;
const SND = /\.(ogg|opus|mp3|wav|flac)$/i;
const FONT = /\.(ttf|otf|ttc|woff2?)$/i;

async function walk(d: any, prefix = ''): Promise<string[]> {
  const out: string[] = [];
  for await (const [name, h] of d.entries()) {
    if (h.kind === 'directory') out.push(...(await walk(h, prefix + name + '/')));
    else out.push(prefix + name);
  }
  return out;
}

// game 폴더의.rpy 파일 (pygaki가 쓰는 원고와 그림·소리·저장 폴더는 뺌)
// 그림 정의를 읽을 때 pygaki가 쓴 화면 원고도 뺀다
const SKIP_FILES = new Set([RPY_FILE, SCREENS_FILE]);
const SKIP_DIRS = new Set(['images', 'movies', 'audio', 'cache', 'saves', 'gui', 'fonts', 'tl', 'ui_kit_backup']);
async function walkRpy(d: any, top = true): Promise<any[]> {
  const out: any[] = [];
  for await (const [name, h] of d.entries()) {
    if (h.kind === 'directory') {
      if (!(top && SKIP_DIRS.has(name.toLowerCase()))) out.push(...(await walkRpy(h, false)));
    } else if (/\.rpy$/i.test(name) && !(top && SKIP_FILES.has(name))) out.push(h);
  }
  return out;
}

async function sub(d: any, name: string) {
  try {
    return await d.getDirectoryHandle(name);
  } catch {
    return null;
  }
}

async function readText(d: any, name: string): Promise<string | null> {
  try {
    return await (await (await d.getFileHandle(name)).getFile()).text();
  } catch {
    return null;
  }
}

async function writeText(d: any, name: string, text: string) {
  const ws = await (await d.getFileHandle(name, { create: true })).createWritable();
  await ws.write(text);
  await ws.close();
}

// game 폴더 기준 경로의 파일을 브라우저 주소로. 없으면 null
export async function fileUrl(path: string): Promise<string | null> {
  if (!dir) return null;
  const had = urls.get(path);
  if (had) return had;
  try {
    let d = dir;
    const parts = path.split('/').filter(Boolean);
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
    const url = URL.createObjectURL(await (await d.getFileHandle(parts[parts.length - 1])).getFile());
    urls.set(path, url);
    return url;
  } catch {
    return null;
  }
}

// 이 그림 이름이 movies 폴더의 영상인지 ("다 틀고 나서"를 고를 수 있게)
export const isVideoImage = (name: string) => !!pictures.get(name)?.video;
// 그림 이름 → game 폴더 기준 파일 경로 (이름 바꾸기에 씀)
export const picturePath = (name: string) => pictures.get(name)?.path ?? null;

// 그림 이름 → game 기준 파일 경로 (없으면 null)
export const pictureFile = (name: string) => pictures.get(name)?.path ?? null;
export async function pictureOf(name: string) {
  const p = pictures.get(name);
  if (!p) return null;
  const url = await fileUrl(p.path);
  return url ? { url, video: p.video } : null;
}

// 대본의 소리 파일 이름은 audio 폴더 기준일 수도, game 폴더 기준일 수도 있다
export const soundUrl = async (file: string) => (await fileUrl(file)) ?? (await fileUrl('audio/' + file));

// 게임 글꼴을 브라우저에 등록하고 글꼴 이름을 돌려준다. 다 읽기 전에는 다음 글꼴로 보인다
const families = new Map<string, string>();
let boldOf: Record<string, string> = {}; // 글꼴 → 굵은 글꼴 파일 (gui.rpy)
let groupsOf: Record<string, FontGroupDef> = {}; // 글꼴 묶음 이름 → 영문·나머지 글꼴 (gui.rpy)
let familySeq = 0; // 폴더를 다시 읽어도 이름이 겹치지 않게 계속 센다
export function gameFont(path: string | null | undefined) {
  if (!path || !dir) return undefined;
  let name = families.get(path);
  if (!name) {
    name = 'pk-game-' + familySeq++;
    families.set(path, name);
    const family = name;
    const face = (file: string, desc: FontFaceDescriptors) =>
      void fileUrl(file)
        .then(async (u) => {
          if (!u) return;
          document.fonts.add(await new FontFace(family, `url(${u})`, desc).load());
        })
        .catch((e) => console.warn('글꼴을 못 읽었어요', file, e));
    // 굵은 글꼴 짝([글꼴] 탭, gui.rpy의 config.font_replacement_map): 굵게 그릴 때 그 파일로 (게임과 같게)
    const withBold = (file: string, range?: string) => {
      face(file, range ? { unicodeRange: range } : {});
      if (boldOf[file]) face(boldOf[file], range ? { weight: 'bold', unicodeRange: range } : { weight: 'bold' });
    };
    // 글꼴 묶음(config.font_name_map): 영문·숫자는 latin, 나머지는 main. 범위가 겹치지 않게 나눠 한 이름으로
    const g = groupsOf[path];
    if (g) {
      withBold(g.latin, LATIN_RANGE);
      withBold(g.main, 'U+0-1F, U+7F-10FFFF');
    } else withBold(path);
  }
  return name;
}
// 글꼴 묶음 이름들 (대사 줄 글꼴 칸에서 고를 수 있게)
export const fontGroups = () => groupsOf;

const num = (src: string, key: string, def: number) => {
  const m = new RegExp(`^define\\s+gui\\.${key}\\s*=\\s*(-?[\\d.]+)`, 'm').exec(src);
  return m ? Number(m[1]) : def;
};
const quoted = (src: string, key: string) => new RegExp(`^define\\s+gui\\.${key}\\s*=\\s*"([^"]+)"`, 'm').exec(src)?.[1] ?? null;

// stage_layout.rpy의 stage.placed (LINK.md 4장). 플러그인은 repr로 써서 보통 작은따옴표,
// 손으로 고친 큰따옴표도 받는다 (따옴표 짝은 맞춤)
function readPlaced(layout: string, sw: number, sh: number) {
  const placed: GameLook['placed'] = {};
  const placeRe = /(?:(["'])(\w+)\1|\(\s*(["'])([^"']+)\3\s*,\s*(["'])(\w+)\5\s*\))\s*:\s*(["'])stage\.pos\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)((?:(?!\7).)*)/g;
  for (const m of layout.matchAll(placeRe)) {
    const kw = (k: string) => {
      const v = new RegExp('\\b' + k + '\\s*=\\s*(-?[\\d.]+)').exec(m[10]);
      return v ? Number(v[1]) : null;
    };
    // 소수는 화면 비율 (stage.pos와 같음)
    const px = (v: string, size: number) => (v.includes('.') ? Number(v) * size : Number(v));
    placed[m[2] ?? m[4] + '|' + m[6]] = { x: px(m[8], sw), y: px(m[9], sh), zoom: kw('zoom') ?? 1, xzoom: kw('xzoom') ?? 1, yzoom: kw('yzoom') ?? 1, angle: kw('angle') ?? 0 };
  }
  return placed;
}

// 게임 안 pygaki editor가 그림 자리를 저장한 뒤 앱으로 돌아오면 그 자리만 다시 읽는다 (폴더 전체 다시 읽기는 무거움)
let layoutText: string | null = null;
export async function refreshPlaced() {
  if (!dir) return;
  const uiKit = await sub(dir, 'ui_kit').catch(() => null);
  const layout = uiKit ? (await readText(uiKit, 'stage_layout.rpy')) ?? '' : '';
  if (layout === layoutText) return;
  layoutText = layout;
  const g = useGameFolder.getState();
  g.set({ look: { ...g.look, placed: readPlaced(layout, g.look.width, g.look.height) } });
}

// 시험(smoke.cjs)이 읽은 그림 자리를 본다
if (typeof window !== 'undefined') (window as any).pykakiPlaced = () => useGameFolder.getState().look.placed;

// 게임의 설정 파일을 읽는다. 게임 안의 코드는 실행하지 않고 값만 찾는다
async function readLook(): Promise<GameLook> {
  const d = DEFAULT_LOOK;
  const gui = (await readText(dir, 'gui.rpy')) ?? '';
  boldOf = readBold(gui);
  groupsOf = readGroups(gui);
  const size = /gui\.init\(\s*(\d+)\s*,\s*(\d+)\s*\)/.exec(gui);
  const options = (await readText(dir, 'options.rpy')) ?? '';
  const uiKit = await sub(dir, 'ui_kit');
  const uiConfig = uiKit ? (await readText(uiKit, 'custom_ui_config.rpy')) ?? '' : '';
  const layout = uiKit ? (await readText(uiKit, 'stage_layout.rpy')) ?? '' : '';
  layoutText = layout;
  const pixelRpy = (await readText(dir, 'pixel_perfect.rpy')) ?? '';
  const cps = /^define\s+custom_ui\.text_cps\s*=\s*(\d+)/m.exec(uiConfig) ?? /^default\s+preferences\.text_cps\s*=\s*(\d+)/m.exec(options);

  const sw = size ? Number(size[1]) : d.width, sh = size ? Number(size[2]) : d.height;
  const placed = readPlaced(layout, sw, sh);

  return {
    width: size ? Number(size[1]) : d.width,
    height: size ? Number(size[2]) : d.height,
    textSize: num(gui, 'text_size', d.textSize),
    nameSize: num(gui, 'name_text_size', d.nameSize),
    textColor: quoted(gui, 'text_color') ?? d.textColor,
    font: quoted(gui, 'text_font'),
    textboxHeight: num(gui, 'textbox_height', d.textboxHeight),
    textboxYalign: num(gui, 'textbox_yalign', d.textboxYalign),
    nameX: num(gui, 'name_xpos', d.nameX),
    nameY: num(gui, 'name_ypos', d.nameY),
    dialogueX: num(gui, 'dialogue_xpos', d.dialogueX),
    dialogueY: num(gui, 'dialogue_ypos', d.dialogueY),
    dialogueWidth: num(gui, 'dialogue_width', d.dialogueWidth),
    textCps: cps ? Number(cps[1]) : d.textCps,
    textbox: await fileUrl('gui/textbox.png'),
    namebox: await fileUrl('gui/namebox.png'),
    placed,
    pixel: /^\s*pixel_perfect\s*=\s*True\b/m.test(pixelRpy),
  };
}

export async function scanFolder() {
  if (!dir) return;
  // 그림을 바꾸고 돌아와도 새 파일이 보이게 다시 읽는다. 옛 주소는 화면이 새 값을 받은 뒤에 버린다
  const oldUrls = [...urls.values()];
  urls.clear();
  families.clear();
  const media: Media = { images: [], audio: [], fonts: [] };
  const found = new Map<string, { path: string; video: boolean }>();
  const images = await sub(dir, 'images');
  if (images) for (const f of await walk(images)) if (IMG.test(f)) found.set(imageNameOf(f.split('/').pop()!), { path: 'images/' + f, video: false });
  const movies = await sub(dir, 'movies');
  if (movies) for (const f of await walk(movies)) if (MOV.test(f)) found.set(movieNameOf(f.split('/').pop()!), { path: 'movies/' + f, video: true });
  pictures = found;
  media.images = [...found.keys()].sort();
  const audio = await sub(dir, 'audio');
  if (audio) for (const f of await walk(audio)) if (SND.test(f)) media.audio.push(f);
  media.audio.sort();
  for await (const [name, h] of dir.entries()) if (h.kind === 'file' && FONT.test(name)) media.fonts.push(name);
  const fonts = await sub(dir, 'fonts');
  if (fonts) for (const f of await walk(fonts)) if (FONT.test(f)) media.fonts.push('fonts/' + f);
  media.fonts.sort();
  // 커서·클릭 대기 그림 묶음 (custom_ui.scene의 ctc=, cursor=에 적는 폴더)
  const gui = await sub(dir, 'gui');
  const sets = async (name: 'ctc' | 'cursor') => {
    const d = gui ? await sub(gui, name) : null;
    if (!d) return [];
    const by = new Map<string, string[]>();
    for (const f of await walk(d)) {
      if (!/\.(png|webp|jpe?g)$/i.test(f)) continue;
      const at = f.lastIndexOf('/');
      const k = at < 0 ? '' : f.slice(0, at);
      by.set(k, [...(by.get(k) ?? []), f]);
    }
    return [...by.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, fs]) => ({ dir: `gui/${name}` + (k ? '/' + k : ''), first: `gui/${name}/` + fs.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0], n: fs.length }));
  };
  media.frames = { ctc: await sets('ctc'), cursor: await sets('cursor') };
  const look = await readLook();

  // 그림 이름 검사: images·movies 폴더 이름 + 게임 코드의 image 정의 (그림·소리·저장 폴더와 대본 원고는 안 읽음)
  const imageBook: ImageBook = { names: [...media.images], anyTags: [] };
  for (const f of await walkRpy(dir)) {
    const c = codeImages(await (await f.getFile()).text());
    imageBook.names.push(...c.names);
    imageBook.anyTags.push(...c.anyTags);
  }

  // 대본에 이름이 start인 label을 만들면 script.rpy의 label start와 겹친다
  let startClash: string | null = null;
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !/\.rpy$/i.test(name) || name === RPY_FILE) continue;
    if (/^label\s+start\s*(\(|:)/m.test(await (await h.getFile()).text())) {
      startClash = name;
      break;
    }
  }
  const uiKit = await sub(dir, 'ui_kit');
  const hasShowpy = !!uiKit;
  // 효과 폴더: ui_kit/effects/*.glsl (showpy text_effects.rpy가 읽는 것과 같은 파일)
  // 플러그인이 있는 게임이면 그 폴더의 파일만 쓴다 (샘플도 게임에서 뺐으면 목록에서 빠짐). 없으면 앱에 든 샘플
  const packs: EffectPack[] = [];
  const fxDir = uiKit ? await sub(uiKit, 'effects') : null;
  if (fxDir)
    for await (const [name, h] of fxDir.entries())
      if (h.kind === 'file' && /\.glsl$/i.test(name)) packs.push({ name, text: await (await h.getFile()).text() });
  const fxOff = parseEffectsOff((fxDir && (await readText(fxDir, EFFECTS_OFF_FILE))) || '');
  const fxErrors = setFolderEffects(uiKit ? packs : null);
  setEffectsOff(fxOff);
  refreshEffects();
  // 화면 셰이더: 플러그인이 내놓은 목록과 끈 목록 (shader.ts)
  const sfx = await sub(dir, 'screen_fx');
  setShaderList(sfx ? await readText(sfx, SHADER_LIST_FILE) : null);
  const shOff = parseEffectsOff((sfx && (await readText(sfx, SHADERS_OFF_FILE))) || '');
  setShadersOff(shOff);
  const engine = uiKit ? await sub(uiKit, 'engine') : null;
  const seText = (engine && (await readText(engine, 'script_edit.rpy'))) || '';
  const endMarks = /^\s*PK_END_MARKS\s*=\s*True/m.test(seText);
  const newMark = /^\s*PK_NEW_MARK\s*=\s*True/m.test(seText);
  const cuText = engine ? await readText(engine, 'custom_ui.rpy') : null;
  const sceneUi = cuText === null ? null : /^\s*def scene\(/m.test(cuText);
  const scriptUi = cuText === null ? null : /^\s*def _script_ui\(/m.test(cuText);
  const tbText = engine ? await readText(engine, 'text_box.rpy') : null;
  const mediaBox = tbText === null ? null : /BOX_KINDS\s*=\s*\([^)]*"media"/.test(tbText);
  const mediaGroup = tbText === null ? null : /^\s*def link_base\(/m.test(tbText);
  const textShape = tbText === null ? null : /^\s*def free_box\(/m.test(tbText);
  const shapeXY = tbText === null ? null : /^\s*def name_wrap\(/m.test(tbText);
  const layerOrder = engine ? (await readText(engine, 'layer_order.rpy')) !== null : null;
  const stText = engine ? await readText(engine, 'stage.rpy') : null;
  const waitEnd = stText === null ? null : /^\s*def wait_end\(/m.test(stText);
  const imgSfx = stText === null ? null : !!sfx && /^\s*def fx_only\(/m.test(stText);
  // 카메라: engine/camera.rpy가 있으면 아는 판. 움직임은 ui_kit/camera/*.cam (없으면 앱에 든 기본 파일)
  const camText = engine ? await readText(engine, 'camera.rpy') : null;
  const camera = engine ? camText !== null : null;
  const camEnter = camText === null ? null : /enter=0\.0/.test(camText) && /boil=None/.test(camText);
  const camBob = camText === null ? null : /bob=None/.test(camText);
  const camScroll = camText === null ? null : /scroll=0\.0/.test(camText);
  const ssText = engine ? await readText(engine, 'say_style.rpy') : null;
  const hscale = ssText === null ? null : /custom_text_tags\["hscale"\]/.test(ssText);
  const keep = ssText === null ? null : /retain_layer/.test(ssText);
  const camDir = uiKit ? await sub(uiKit, 'camera') : null;
  const camPacks: { name: string; text: string }[] = [];
  if (camDir)
    for await (const [name, h] of camDir.entries())
      if (h.kind === 'file' && /\.cam$/i.test(name)) camPacks.push({ name, text: await (await h.getFile()).text() });
  const camErrors = setCamFiles(camera ? camPacks : null);
  if (camErrors.length) useStore.getState().say('camera 폴더에서 못 읽은 파일: ' + camErrors.map(([f, why]) => `${f} (${why})`).join(' / '));
  const g = useGameFolder.getState();
  if (fxErrors.length && JSON.stringify(fxErrors) !== JSON.stringify(g.fxErrors))
    useStore.getState().say('효과 폴더에서 못 읽은 파일: ' + fxErrors.map(([f, why]) => `${f} (${why})`).join(' / '));
  g.set({ name: g.name ?? dir.name, media, look, startClash, hasShowpy, endMarks, newMark, mediaBox, mediaGroup, textShape, shapeXY, layerOrder, waitEnd, camera, camEnter, camBob, camScroll, hscale, keep, imgSfx, camErrors, sceneUi, scriptUi, imageBook, fxErrors, fxSeq: g.fxSeq + 1, fxFiles: packs.map((f) => f.name).sort(), fxOff, shOff });
  setTimeout(() => oldUrls.forEach((u) => URL.revokeObjectURL(u)), 5000);
}

// 권한은 프로젝트 폴더에 받으면 안의 game 폴더까지 같이 된다
const allowed = async (ask: boolean) => {
  const root = dir;
  if (!root) return false;
  const o = { mode: 'readwrite' };
  if ((await root.queryPermission(o)) === 'granted') return true;
  return ask ? (await root.requestPermission(o)) === 'granted' : false;
};

// 앱을 켤 때: 연 렌파이 프로젝트의 game 폴더를 읽는다
export async function restoreFolder() {
  // 데스크톱 앱: 연 렌파이 프로젝트의 game 폴더가 곧 연결한 폴더
  if (isDesktop) {
    dir = gameDir();
    const { name } = await projectInfo();
    useGameFolder.getState().set({ name });
    await scanFolder();
    useGameFolder.getState().set({ name });
  }
}

export const folderReady = () => !!dir;


// 받아 적기. 받은 것이 있으면 저장본을 먼저 남기고, 다 적은 기록은 파일에서 지운다
export async function pullInbox(ask = false) {
  if (!(await allowed(ask))) return 0;
  const text = await readText(dir, INBOX_FILE);
  if (!text) return 0;
  let ops: InboxOp[] = [];
  try {
    ops = JSON.parse(text).ops ?? [];
  } catch {
    return 0; // showpy가 쓰는 중이면 다음에 다시 읽는다
  }
  if (!ops.length) return 0;
  const s = useStore.getState();
  await snapAdd('받아 적기 전 자동 백업', s.project).catch(() => {});
  let res = { applied: 0, moved: [] as string[], dropped: [] as string[] };
  s.update((p) => void (res = applyInbox(p, ops)));

  // 읽는 동안 showpy가 더 적었으면 그 기록은 남긴다
  const done = new Set(ops.map((o) => o.id));
  let rest: InboxOp[] = [];
  try {
    rest = (JSON.parse((await readText(dir, INBOX_FILE)) ?? '{}').ops ?? []).filter((o: InboxOp) => !done.has(o.id));
  } catch {
    /* 비운다 */
  }
  await writeText(dir, INBOX_FILE, JSON.stringify({ format: 'showpy-inbox', version: 1, ops: rest }, null, 2));

  const extra = [res.moved.length ? `기준 줄이 없어 상자 끝에 넣음 ${res.moved.length}개` : '', res.dropped.length ? `넣을 곳이 없어 뺌: ${res.dropped.join(', ')}` : ''].filter(Boolean).join(' / ');
  s.say(`게임 안 pygaki editor에서 고친 ${res.applied}곳을 받아 적었어요${extra ? ' (' + extra + ')' : ''}`);
  return res.applied;
}

export const readRpyFromFolder = () => readText(dir, RPY_FILE);

// 음성 빛이 읽는 소리 크기 표 (game/pykaki_voice_levels.json, LINK.md 13장). 크기가 같은 파일은 다시 재지 않는다
async function writeVoiceLevels() {
  let old: LevelsFile | null = null;
  try {
    old = JSON.parse((await readText(dir, VOICE_LEVELS_FILE)) ?? 'null');
  } catch {
    old = null;
  }
  const files = voiceFiles(useStore.getState().project, useGameFolder.getState().media.audio);
  const read = async (rel: string) => {
    const url = await fileUrl(rel);
    return url ? (await fetch(url)).arrayBuffer() : null;
  };
  const next = await buildLevels(files, old, read);
  if (next) await writeText(dir, VOICE_LEVELS_FILE, JSON.stringify(next) + '\n');
}

// screens: 화면 만들기 원고 (pykaki_screens.rpy). 화면이 없는 대본이면 null (예전에 쓴 파일이 있을 때만 비운다). 바뀐 것만 쓴다
// meta: pygaki editor의 [화면] 탭이 읽는 화면 자리 (pykaki_screens.json, 개발용). 원고를 쓸 때 같이, 바뀐 것만
export async function writeScreensToFolder(screens: { code: string; has: boolean; meta?: string }) {
  const old = await readText(dir, SCREENS_FILE);
  if ((screens.has || old !== null) && old !== screens.code) await writeText(dir, SCREENS_FILE, screens.code);
  // 음성 빛 (FEATURE 34): 화면에 음성 빛이 있으면 음성 파일의 소리 크기 표도 (바뀐 것만)
  if (screens.code.includes('_PkVoiceGlow(')) await writeVoiceLevels().catch((e) => console.warn('음성 소리 크기 표를 못 썼어요', e));
  if (screens.meta === undefined) return;
  const oldMeta = await readText(dir, SCREENS_META_FILE);
  if ((screens.has || oldMeta !== null) && oldMeta !== screens.meta) await writeText(dir, SCREENS_META_FILE, screens.meta);
}
export async function writeRpyToFolder(code: string, goto?: { line: number | null }, screens?: { code: string; has: boolean; meta?: string }) {
  if (screens) await writeScreensToFolder(screens);
  // 옮겨 갈 줄을 먼저 적는다. 게임은 원고가 바뀐 것을 보고 이 파일을 읽는다
  if (goto) await writeText(dir, GOTO_FILE, JSON.stringify({ format: 'pykaki-goto', version: 1, file: 'game/' + RPY_FILE, line: goto.line, time: Date.now() }));
  await writeText(dir, RPY_FILE, code);
}

// 덮어쓰기 전 원고를 남긴다. 렌파이는.bak을 읽지 않고 배포판에도 넣지 않는다
export const backupRpy = (old: string) => writeText(dir, RPY_FILE + '.bak', old).catch((e) => console.warn('원고 백업 실패', e));

export { allowed as folderAllowed };

// ── 효과 폴더의 파일 다루기 (effectsLib.ts가 씀). 권한은 부르는 쪽이 먼저 얻는다 ──
const BACKUP_DIR = 'ui_kit_backup'; // showpy script_edit.rpy가 원고 백업을 두는 곳과 같은 폴더
const fxFolder = async (create: boolean) => {
  const uiKit = dir && (await sub(dir, 'ui_kit'));
  if (!uiKit) return null;
  return create ? uiKit.getDirectoryHandle('effects', { create: true }) : sub(uiKit, 'effects');
};
export async function readFxFile(name: string): Promise<string | null> {
  const d = await fxFolder(false);
  return d ? readText(d, name) : null;
}
// 화면 효과 플러그인 폴더(game/screen_fx)의 글 파일. 폴더가 없으면 읽기는 null, 쓰기는 오류
export async function readSfxFile(name: string): Promise<string | null> {
  const d = dir ? await sub(dir, 'screen_fx') : null;
  return d ? readText(d, name) : null;
}
export async function writeSfxFile(name: string, text: string) {
  const d = dir ? await sub(dir, 'screen_fx') : null;
  if (!d) throw new Error('이 게임에 화면 효과 플러그인(screen_fx 폴더)이 없어요');
  await writeText(d, name, text);
}
export async function writeFxFile(name: string, text: string) {
  const d = await fxFolder(true);
  if (!d) throw new Error('이 게임에 pygaki 플러그인(ui_kit)이 없어요');
  await writeText(d, name, text);
}
// 효과 파일을 지운다. 지우기 전의 글은 프로젝트 폴더의 ui_kit_backup/effects/에 남긴다 (배포판에서 빠지는 폴더).
// 웹에서 game 폴더를 바로 골랐으면 프로젝트 폴더에 못 써서 game/ui_kit_backup/effects/에 둔다. 돌려주는 값은 백업한 자리
export async function removeFxFile(name: string): Promise<string> {
  const d = await fxFolder(false);
  const text = d ? await readText(d, name) : null;
  if (text === null) throw new Error('효과 폴더에 그 파일이 없어요: ' + name);
  const root = isDesktop ? projectDir() : null;
  const base = await (root ?? dir).getDirectoryHandle(BACKUP_DIR, { create: true });
  const keep = await base.getDirectoryHandle('effects', { create: true });
  let as = name;
  if ((await readText(keep, name)) !== null) {
    const t = new Date();
    const two = (n: number) => String(n).padStart(2, '0');
    const stamp = `${t.getFullYear()}${two(t.getMonth() + 1)}${two(t.getDate())}-${two(t.getHours())}${two(t.getMinutes())}${two(t.getSeconds())}`;
    as = name.replace(/\.glsl$/i, '') + '.' + stamp + '.glsl';
  }
  await writeText(keep, as, text);
  await d.removeEntry(name);
  return (root ? '' : 'game/') + BACKUP_DIR + '/effects/' + as;
}
