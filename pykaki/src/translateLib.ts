// [번역] 화면의 계산: 다국어 설정 파일(game/ui_kit/language_config.rpy) 읽고 쓰기, game/tl/<언어> 번역 현황 세기.
// 설정 파일 형식과 뜻은 docs/LINK.md "번역(다국어) 설정". 번역 파일은 렌파이 방식 그대로(translate 블록, strings 블록).
import { desktop } from './desktop';

export const LANG_CONFIG = 'game/ui_kit/language_config.rpy';
export const LANG_ENGINE = 'game/ui_kit/engine/language.rpy';

export interface Lang {
  code: string; // game/tl 안 폴더 이름 (렌파이 언어 이름)
  name: string; // 그 언어로 쓴 이름 (언어 고르기 단추 글)
  font: string | null; // game 기준 글꼴 파일. null = 원본과 같음
}

export interface LangCfg {
  enabled: boolean;
  sourceName: string;
  sourceFont: string | null;
  languages: Lang[];
  splashSelect: boolean;
}

export const DEFAULT_CFG: LangCfg = { enabled: false, sourceName: '한국어', sourceFont: null, languages: [], splashSelect: true };

// 자주 쓰는 언어 (코드는 렌파이 런처가 쓰는 이름과 같게)
export const PRESETS: Lang[] = [
  { code: 'english', name: 'English', font: null },
  { code: 'japanese', name: '日本語', font: null },
  { code: 'korean', name: '한국어', font: null },
  { code: 'schinese', name: '简体中文', font: null },
  { code: 'tchinese', name: '繁體中文', font: null },
  { code: 'french', name: 'Français', font: null },
  { code: 'german', name: 'Deutsch', font: null },
  { code: 'spanish', name: 'Español', font: null },
  { code: 'portuguese', name: 'Português', font: null },
  { code: 'russian', name: 'Русский', font: null },
  { code: 'italian', name: 'Italiano', font: null },
  { code: 'vietnamese', name: 'Tiếng Việt', font: null },
  { code: 'thai', name: 'ไทย', font: null },
  { code: 'indonesian', name: 'Bahasa Indonesia', font: null },
];

export const okCode = (c: string) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(c) && c !== 'None';

// 파이썬 값 하나: "글", None, True, False
function pyValue(src: string): string | boolean | null | undefined {
  const t = src.trim();
  if (t === 'None') return null;
  if (t === 'True') return true;
  if (t === 'False') return false;
  const d = t.match(/^"((?:[^"\\]|\\.)*)"/);
  const s = d ? null : t.match(/^'((?:[^'\\]|\\.)*)'/);
  const body = d ? d[1] : s ? s[1].replace(/(^|[^\\])"/g, '$1\\"') : null;
  if (body === null) return undefined;
  try {
    return JSON.parse('"' + body.replace(/\\'/g, "'") + '"');
  } catch {
    return body;
  }
}

const py = (v: string | null | boolean) => (v === null ? 'None' : v === true ? 'True' : v === false ? 'False' : JSON.stringify(v));

// 파이썬 튜플 안 값들: ("english", "English", None)
function tupleItems(src: string): (string | null)[] {
  const out: (string | null)[] = [];
  const re = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|None/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[0] === 'None') out.push(null);
    else out.push(pyValue(m[0]) as string);
  }
  return out;
}

export function parseLangCfg(text: string): LangCfg {
  const cfg: LangCfg = { ...DEFAULT_CFG, languages: [] };
  const one = (name: string) => {
    const m = text.match(new RegExp('^define\\s+pygaki_lang\\.' + name + '\\s*=\\s*(.+)$', 'm'));
    return m ? pyValue(m[1]) : undefined;
  };
  const en = one('enabled');
  if (typeof en === 'boolean') cfg.enabled = en;
  const sn = one('source_name');
  if (typeof sn === 'string') cfg.sourceName = sn;
  const sf = one('source_font');
  if (typeof sf === 'string' || sf === null) cfg.sourceFont = sf || null;
  const ss = one('splash_select');
  if (typeof ss === 'boolean') cfg.splashSelect = ss;
  const lm = text.match(/^define\s+pygaki_lang\.languages\s*=\s*\[([\s\S]*?)^\s*\]/m) ?? text.match(/^define\s+pygaki_lang\.languages\s*=\s*\[(.*)\]\s*$/m);
  if (lm) {
    for (const row of lm[1].matchAll(/\(([^()]*)\)/g)) {
      const [code, name, font] = tupleItems(row[1]);
      if (typeof code === 'string' && okCode(code)) cfg.languages.push({ code, name: name || code, font: font || null });
    }
  }
  return cfg;
}

export function writeLangCfg(cfg: LangCfg): string {
  const rows = cfg.languages.map((l) => `    (${py(l.code)}, ${py(l.name)}, ${py(l.font)}),`);
  return [
    '################################################################################',
    '## pygaki — 번역(다국어) 설정',
    '##',
    '## pygaki 앱의 [번역] 탭이 이 파일을 다시 씁니다. 손으로 고쳐도 되지만,',
    '## 앱에서 저장하면 이 모양 그대로 다시 적힙니다 (주석은 이 머리말만 남음).',
    '##',
    '## 번역 글은 렌파이 방식 그대로 game/tl/<언어 코드>/ 폴더에 있습니다.',
    '## (앱 [번역] 탭의 [번역 파일 만들기]가 렌파이 SDK로 만들고, 새 글이 생기면 더합니다)',
    '################################################################################',
    '',
    '## True: 다국어 대응을 켬. 아래 목록의 언어로 바꿀 수 있게 됩니다.',
    `define pygaki_lang.enabled = ${py(cfg.enabled)}`,
    '',
    '## 원본 언어(대본을 쓴 언어)의 이름과 글꼴. 글꼴 None = gui.rpy 그대로',
    `define pygaki_lang.source_name = ${py(cfg.sourceName)}`,
    `define pygaki_lang.source_font = ${py(cfg.sourceFont)}`,
    '',
    '## 번역 언어: ( 코드(= game/tl 안 폴더 이름), 이름(그 언어로), 글꼴 ) 글꼴 None = 원본과 같음',
    '## 글꼴을 정하면 그 언어일 때 대사, 이름, 메뉴 글꼴(gui.rpy의 *_font)이 그 글꼴로 바뀝니다.',
    'define pygaki_lang.languages = [',
    ...rows,
    ']',
    '',
    '## True: 게임을 처음 켤 때 스플래시 맨 앞에 언어 고르기 페이지 (한 번 고르면 다음부터 안 나옴)',
    `define pygaki_lang.splash_select = ${py(cfg.splashSelect)}`,
    '',
  ].join('\n');
}

const dec = new TextDecoder();
async function readText(rel: string) {
  const b = await desktop?.read(rel);
  return b ? dec.decode(b) : null;
}

export async function readLangCfg(): Promise<{ cfg: LangCfg; exists: boolean; engine: boolean }> {
  const [t, eng] = await Promise.all([readText(LANG_CONFIG), desktop?.stat(LANG_ENGINE)]);
  return { cfg: t === null ? { ...DEFAULT_CFG, languages: [] } : parseLangCfg(t), exists: t !== null, engine: !!eng };
}

export async function saveLangCfg(cfg: LangCfg) {
  if (!desktop) return false;
  return desktop.write(LANG_CONFIG, writeLangCfg(cfg));
}

// game/tl 안 언어 폴더 (렌파이가 아는 언어). None 폴더는 렌파이가 쓰는 자리라 뺌
export async function tlFolders(): Promise<string[]> {
  const list = (await desktop?.list('game/tl')) ?? [];
  return list.filter((e) => e.dir && e.name !== 'None' && okCode(e.name)).map((e) => e.name);
}

// ── 번역 항목 (2단계: 앱 안 두 칸 편집기, 번역가용 표) ──
// tl 파일을 항목(대사 블록 하나, strings 블록의 old/new 한 쌍)으로 읽는다. 고칠 때는 번역 줄의 따옴표 안만 바꾸고
// 나머지(말하는 사람, 뒤 인자, 줄 끝, BOM)는 그대로 둔다. 한 블록에 줄이 여러 개인 대사는 앱에서 못 고침(line -1).

export interface TlEntry {
  file: string; // game/tl/<코드> 기준 번역 파일
  kind: 'say' | 'string';
  id: string; // 대사: translate id, 글: old의 따옴표 안 그대로 (렌파이가 언어마다 한 번만 적음)
  where: string; // 원문 자리 "game/script.rpy:10" (주석에 적힌 것)
  src: string; // 원문 (보이는 글)
  tr: string; // 번역 (보이는 글)
  done: boolean;
  engine: boolean; // 렌파이 기본 글(common.rpy)·pygaki editor 글
  line: number; // 번역 줄 (0부터). 앱에서 못 고치면 -1
  raw: string; // 그 줄 그대로 (쓰기 전에 파일이 그대로인지 봄)
  lit: [number, number]; // 그 줄 안 번역 글의 따옴표 안 자리 [시작, 끝)
  group: TlGroup; // 묶음 (원본 파일을 읽어 정함, tlEntries)
  hint: string; // 어디에 쓰는 글인지 (쉬운 말, 없으면 ''). 표(CSV)·찾기용
  hints: string[]; // 같은 것을 조각으로 (앱 화면 번역 사전이 조각마다 맞춤)
  ctx: string; // 원본 파일의 앞뒤 줄 (툴팁)
}

// 묶음: 대본(pygaki 대본의 대사·선택지), 화면 글(screens.rpy 같은 메뉴·화면), 스플래시, pygaki 화면(빠른 메뉴 등),
// 대본 밖 대사(pygaki 대본이 아닌 rpy의 대사, 새 프로젝트의 script.rpy 같은 것), 렌파이 기본 글(common.rpy·편집 화면)
export type TlGroup = 'say' | 'ui' | 'splash' | 'pygaki' | 'other' | 'engine';
export const GROUPS: TlGroup[] = ['say', 'ui', 'splash', 'pygaki', 'other', 'engine'];
export const GROUP_NAME: Record<TlGroup, string> = {
  say: '대본',
  ui: '화면 글',
  splash: '스플래시',
  pygaki: 'pygaki 화면',
  other: '대본 밖 대사',
  engine: '렌파이 기본 글',
};

export interface TlStats {
  sayAll: number;
  sayLeft: number;
  strAll: number; // 게임 글 (메뉴·선택지·화면 글)
  strLeft: number;
  engAll: number; // 렌파이 기본 글 (common.rpy)과 pygaki editor 글
  engLeft: number;
  files: number;
}

// 렌파이 글 따옴표 안 ↔ 보이는 글. \n \" \' \\만 풀고 나머지(\% 같은 것)는 보이는 글에 그대로 둬서
// 번역하는 사람이 보고, 고치지 않은 글은 다시 써도 같은 모양이 되게 한다
export const tlDecode = (raw: string) => raw.replace(/\\(.)/g, (m, c: string) => (c === 'n' ? '\n' : c === '"' || c === "'" || c === '\\' ? c : m));
export function tlEncode(s: string) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') out += '\\"';
    else if (c === '\n') out += '\\n';
    else if (c === '\r') continue;
    // 렌파이 이스케이프(\% \{ \[ é)로 쓴 것은 그대로, 나머지 역슬래시는 글자 그대로 보이게 \\
    // (렌파이는 모르는 \x의 역슬래시를 버림)
    else if (c === '\\') out += /^[%{[]|^u[0-9a-fA-F]/.test(s.slice(i + 1, i + 3)) ? '\\' : '\\\\';
    else out += c;
  }
  return out;
}

// 줄 안의 큰따옴표 글들: 따옴표 안 자리
function literals(s: string): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '#') break;
    if (s[i] !== '"') continue;
    let j = i + 1;
    while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
    if (j >= s.length) break;
    out.push([i + 1, j]);
    i = j;
  }
  return out;
}

// 대사 줄에서 대사 글(what)의 자리: `"글"`, `e "글"`, `"이름" "글"`, 뒤에 (인자)·with 등
function sayWhat(s: string): [number, number] | null {
  const ls = literals(s);
  if (!ls.length) return null;
  if (!/^\s*([A-Za-z_][\w.]*\s+)?$/.test(s.slice(0, ls[0][0] - 1))) return null;
  if (ls.length > 1 && !s.slice(ls[0][1] + 1, ls[1][0] - 1).trim()) return ls[1];
  return ls[0];
}

const isEngineFile = (file: string) => /(^|\/)common\.rpy$/.test(file) || /(^|\/)editor\//.test(file);

export function parseTl(text: string, file: string): TlEntry[] {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  const engine = isEngineFile(file);
  const out: TlEntry[] = [];
  let where = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const wm = l.match(/^\s*#\s*(\S+\.rpym?:\d+)\s*$/);
    if (wm) {
      where = wm[1];
      continue;
    }
    const tm = l.match(/^translate\s+\w+\s+(\w+)\s*:\s*$/);
    if (!tm) continue;
    const id = tm[1];
    let j = i + 1;
    const inBlock = (k: number) => k < lines.length && (/^\s/.test(lines[k]) || !lines[k].trim());
    if (id === 'python' || id === 'style') {
      while (inBlock(j)) j++;
      i = j - 1;
      continue;
    }
    if (id === 'strings') {
      let old: string | null = null;
      for (; inBlock(j); j++) {
        const s = lines[j];
        const t = s.trim();
        const w2 = t.match(/^#\s*(\S+\.rpym?:\d+)/);
        if (w2) where = w2[1];
        if (t.startsWith('old ')) {
          const lo = literals(s);
          old = lo.length ? s.slice(lo[0][0], lo[0][1]) : null;
        } else if (t.startsWith('new ') && old !== null) {
          const ln = literals(s);
          const lit: [number, number] = ln.length === 1 ? ln[0] : [0, 0];
          const nu = ln.length ? s.slice(ln[0][0], ln[0][1]) : '';
          out.push({
            file, kind: 'string', id: old, where, src: tlDecode(old), tr: tlDecode(nu),
            done: nu !== old && nu !== '', engine, line: ln.length === 1 ? j : -1, raw: s, lit,
            group: engine ? 'engine' : 'ui', hint: '', hints: [], ctx: '',
          });
          old = null;
        }
      }
      i = j - 1;
      continue;
    }
    // 대사 블록: "# 원문 줄"과 번역 줄
    const orig: string[] = [];
    const tr: number[] = [];
    for (; inBlock(j); j++) {
      const t = lines[j].trim();
      if (!t) continue;
      if (t.startsWith('#')) orig.push(t.replace(/^#\s?/, ''));
      else tr.push(j);
    }
    i = j - 1;
    const ow = orig.length === 1 ? sayWhat(orig[0]) : null;
    const src = ow ? tlDecode(orig[0].slice(ow[0], ow[1])) : orig.join('\n');
    const one = tr.length === 1 && ow ? sayWhat(lines[tr[0]]) : null;
    if (one) {
      const raw = lines[tr[0]];
      const nu = raw.slice(one[0], one[1]);
      out.push({
        file, kind: 'say', id, where, src, tr: tlDecode(nu),
        done: nu !== '' && raw.trim() !== orig[0].trim(), engine, line: tr[0], raw, lit: one,
        group: engine ? 'engine' : 'say', hint: '', hints: [], ctx: '',
      });
    } else {
      const trText = tr.map((k) => lines[k].trim());
      const done = trText.length > 0 && !trText.some((s) => /(^|\s)""(\s|$)/.test(s)) && !(orig.length === trText.length && orig.every((o, k) => o === trText[k]));
      out.push({ file, kind: 'say', id, where, src, tr: trText.join('\n'), done, engine, line: -1, raw: '', lit: [0, 0], group: engine ? 'engine' : 'say', hint: '', hints: [], ctx: '' });
    }
  }
  return out;
}

// 항목 하나의 번역을 바꾼 파일 글. 파일이 그 사이 바뀌었으면(그 줄이 읽을 때와 다르면) null
export function applyTr(text: string, e: TlEntry, tr: string): string | null {
  if (e.line < 0) return null;
  const lines = text.split('\n');
  const cur = lines[e.line];
  if (cur === undefined) return null;
  const cr = cur.endsWith('\r');
  if ((cr ? cur.slice(0, -1) : cur) !== e.raw) return null;
  lines[e.line] = e.raw.slice(0, e.lit[0]) + tlEncode(tr) + e.raw.slice(e.lit[1]) + (cr ? '\r' : '');
  return lines.join('\n');
}

const decBom = new TextDecoder('utf-8', { ignoreBOM: true }); // BOM을 글에 남겨 다시 쓸 때도 그대로
async function readTl(rel: string) {
  const b = await desktop?.read(rel);
  return b ? decBom.decode(b) : null;
}

async function walk(rel: string, out: string[]) {
  for (const e of (await desktop?.list(rel)) ?? []) {
    const r = rel + '/' + e.name;
    if (e.dir) await walk(r, out);
    else if (/\.rpy$/i.test(e.name)) out.push(r);
  }
}

// 언어 하나의 번역 항목 전부. 번역 폴더가 없으면 null
export async function tlEntries(code: string): Promise<{ entries: TlEntry[]; files: number } | null> {
  const base = 'game/tl/' + code;
  if (!(await desktop?.stat(base))?.dir) return null;
  const files: string[] = [];
  await walk(base, files);
  const entries: TlEntry[] = [];
  for (const f of files) {
    const t = await readTl(f);
    if (t !== null) entries.push(...parseTl(t, f.slice(base.length + 1)));
  }
  // 원본 rpy를 읽어 묶음·쓰는 자리 안내를 붙임 (파일마다 한 번)
  const src = new Map<string, string[] | null>();
  for (const e of entries) {
    const f = e.where.replace(/:\d+$/, '');
    if (f && !src.has(f)) {
      const t = await readTl(f);
      src.set(f, t === null ? null : t.split('\n').map((l) => l.replace(/\r$/, '')));
    }
  }
  return { entries: entries.map((e) => annotate(e, src.get(e.where.replace(/:\d+$/, '')) ?? null)), files: files.length };
}

// ── 묶음과 쓰는 자리 안내 ──

const PK_HEAD = /(pygaki|PyKaki)가 만든 파일이에요/;

// screens.rpy 화면 이름 → 쉬운 말 (렌파이 기본 화면)
const SCREEN_NAME: Record<string, string> = {
  say: '대사창', input: '글 넣기 창', choice: '선택지', quick_menu: '빠른 메뉴', navigation: '메뉴 단추 (타이틀·게임 메뉴 왼쪽)',
  main_menu: '타이틀 메뉴', game_menu: '게임 메뉴 틀', about: '버전 정보 화면', save: '저장 화면', load: '불러오기 화면',
  file_slots: '저장·불러오기 화면', preferences: '환경설정 화면', history: '대사록', help: '도움말 화면',
  keyboard_help: '도움말 › 키보드 탭', mouse_help: '도움말 › 마우스 탭', gamepad_help: '도움말 › 게임패드 탭',
  confirm: '확인 창 (예/아니요)', skip_indicator: '빨리 넘기기 표시', notify: '알림', nvl: 'NVL 화면', nvl_dialogue: 'NVL 화면', bubble: '말풍선',
};
const SPLASH_PAGE: Record<string, string> = { language: '언어 고르기', warning: '경고', controls: '조작 방법', logo: '로고' };
// options.rpy·gui.rpy 설정 이름 → 쉬운 말
const DEFINE_NAME: Record<string, string> = {
  'config.name': '게임 이름 (창 제목·타이틀)', 'gui.about': '버전 정보 화면의 소개 글', 'build.name': '배포 파일 이름',
  'config.window_title': '창 제목',
};
// pygaki 플러그인 파일 → 쉬운 말
const PK_FILE: [RegExp, string][] = [
  [/ui_kit\/engine\/quick_menu\.rpy$/, '빠른 메뉴 (대사창 아래 단추)'],
  [/ui_kit\/title_menu_config\.rpy$/, '타이틀 메뉴 단추'],
  [/ui_kit\/engine\/language\.rpy$/, '언어 고르기'],
  [/screen_fx\//, '화면 효과'],
  [/hotkeys\//, '단축키 안내'],
];

// 글 모양으로 아는 것 (번역할 때 조심할 것)
function textHints(s: string): string[] {
  const out: string[] = [];
  if (/\{#[^}]*\}/.test(s)) out.push('{#…}는 같은 글을 나누는 표시라 화면에 안 보여요. 그대로 두세요');
  if (/%[aAbBdHIMmpSyY]/.test(s)) out.push('날짜·시간 형식이에요 (%A 요일, %B 달, %d 날, %Y 해, %H:%M 시각). % 표시는 그대로 두고 순서·글만 바꿔요');
  if (/\{\}/.test(s)) out.push('{} 자리에 숫자가 들어가요');
  if (/\[[^\[\]]+\]/.test(s)) out.push('[ ] 안은 게임이 값으로 바꿔 넣어요. 그대로 두세요');
  if (/\{a=/.test(s)) out.push('{a=…}…{/a}는 누르면 열리는 링크예요');
  return out;
}

export function annotate(e: TlEntry, lines: string[] | null): TlEntry {
  const file = e.where.replace(/:\d+$/, '');
  const ln = Number(e.where.match(/:(\d+)$/)?.[1] ?? 0) - 1; // 0부터
  let at = lines && ln >= 0 && ln < lines.length ? ln : -1;
  // 렌파이는 글 자리를 그 문장의 첫 줄로 적음(define splash.pages = [ … 같은 여러 줄 문장) → 그 글이 실제로 있는 줄을 찾음
  if (lines && at >= 0 && e.kind === 'string' && !lines[at].includes('"' + e.id + '"')) {
    for (let i = at + 1; i < Math.min(lines.length, at + 600); i++) {
      if (lines[i].includes('"' + e.id + '"') && !lines[i].trim().startsWith('#')) {
        at = i;
        break;
      }
      if (i > at && /^\S/.test(lines[i]) && !/^\s*[\])}]/.test(lines[i])) break; // 다음 문장
    }
  }
  const pk = !!lines && lines.slice(0, 5).some((l) => PK_HEAD.test(l));
  let group: TlGroup = e.group;
  if (!e.engine) {
    if (/^game\/splash\//.test(file)) group = 'splash';
    else if (/^game\/(ui_kit|screen_fx|hotkeys)\//.test(file)) group = 'pygaki';
    else if (e.kind === 'say') group = pk || !lines ? 'say' : 'other';
    else group = pk ? 'say' : 'ui';
  }
  const parts: string[] = [];
  if (at >= 0 && lines) {
    // 감싼 화면·라벨·정의를 위로 찾기
    let screen = '';
    let label = '';
    let chapter = '';
    let pageId = '';
    for (let i = at; i >= 0; i--) {
      const l = lines[i];
      if (!pageId) pageId = l.match(/^\s*"id"\s*:\s*"([^"]+)"/)?.[1] ?? l.match(/^ {4}"(\w+)"\s*:\s*\{\s*$/)?.[1] ?? '';
      if (/^\S/.test(l)) {
        const sm = l.match(/^screen\s+(\w+)/);
        if (sm) { screen = sm[1]; break; }
        const lm = l.match(/^label\s+([\w.]+)\s*:\s*(?:#\s*@node:\S+\s*(.*))?$/);
        if (lm && !label) label = (lm[2] || lm[1]).trim();
        const cm = l.match(/^#\s*──\s*(.+?)\s*──/);
        if (cm && label) { chapter = cm[1]; break; }
        if (/^(init|define|default|style|transform)\b/.test(l) && !label) {
          const dm = l.match(/^define\s+([\w.]+)/);
          const name = dm?.[1] ?? '';
          if (dm && i === at) parts.push(DEFINE_NAME[name] ?? `설정 ${name}`);
          break;
        }
      }
    }
    const page = SPLASH_PAGE[pageId] ?? pageId;
    const name = screen;
    if (group === 'splash') parts.push(pageId ? `스플래시 › ${page} 페이지` : '스플래시');
    else if (screen) parts.push(SCREEN_NAME[screen] ?? `화면 ${name}`);
    else if (group === 'say' || group === 'other') {
      if (chapter || label) parts.push([chapter, label].filter(Boolean).join(' › '));
    }
    const pf = PK_FILE.find(([re]) => re.test(file));
    if (pf && !screen) parts.push(pf[1]);
    // 도움말 키 설명: 바로 위 줄이 label _("키")면 짝
    const prev = lines[at - 1] ?? '';
    const pm = prev.match(/^\s*label\s+_\("((?:[^"\\]|\\.)*)"\)/);
    if (pm && /^\s*text\s+_\(/.test(lines[at])) {
      const key = tlDecode(pm[1]);
      parts.push(`'${key}' 키 설명`);
    }
    // 스플래시 표: (키, 설명) 줄
    const tm = lines[at].match(/^\s*\(\s*(?:_\()?"((?:[^"\\]|\\.)*)"\)?\s*,\s*_\("((?:[^"\\]|\\.)*)"\)/);
    if (tm && tlDecode(tm[2]) === e.src) {
      const key = tlDecode(tm[1]);
      parts.push(`'${key}' 키 설명`);
    }
  } else if (file) {
    const pf = PK_FILE.find(([re]) => re.test(file));
    if (pf) parts.push(pf[1]);
  }
  if (group === 'other') parts.push('pygaki 대본이 아닌 파일의 대사 (새 프로젝트의 예시 대사 등, 게임에서 안 나올 수 있어요)');
  const hints = [...parts, ...textHints(e.src)];
  const hint = hints.join(' · ');
  const ctx = at >= 0 && lines ? lines.slice(Math.max(0, at - 3), at + 4).map((l, k) => (Math.max(0, at - 3) + k === at ? '▶ ' : '   ') + l.trim()).join('\n') : '';
  return { ...e, group, hint, hints, ctx };
}

export function statsOf(entries: TlEntry[], files: number): TlStats {
  const st: TlStats = { sayAll: 0, sayLeft: 0, strAll: 0, strLeft: 0, engAll: 0, engLeft: 0, files };
  for (const e of entries) {
    if (e.engine) (st.engAll++, !e.done && st.engLeft++);
    else if (e.group === 'other') continue; // 대본 밖 대사는 현황에 안 셈
    else if (e.kind === 'say') (st.sayAll++, !e.done && st.sayLeft++);
    else (st.strAll++, !e.done && st.strLeft++);
  }
  return st;
}

export async function tlStats(code: string): Promise<TlStats | null> {
  const r = await tlEntries(code);
  return r && statsOf(r.entries, r.files);
}

export type TlWrite = { ok: true; changed: number } | { ok: false; code: 'changed' | 'write'; file: string };

// 번역 여러 개를 파일마다 한 번씩 읽고 써서 넣는다. 한 파일 안에서 한 줄이라도 그 사이 바뀌었으면 그 파일은 안 씀
export async function writeTr(code: string, edits: { e: TlEntry; tr: string }[]): Promise<TlWrite> {
  const byFile = new Map<string, { e: TlEntry; tr: string }[]>();
  for (const x of edits) byFile.set(x.e.file, [...(byFile.get(x.e.file) ?? []), x]);
  let changed = 0;
  for (const [file, list] of byFile) {
    const rel = `game/tl/${code}/${file}`;
    let text = await readTl(rel);
    if (text === null) return { ok: false, code: 'changed', file };
    for (const x of list) {
      const next = applyTr(text, x.e, x.tr);
      if (next === null) return { ok: false, code: 'changed', file };
      text = next;
    }
    if (!(await desktop?.write(rel, text))) return { ok: false, code: 'write', file };
    changed += list.length;
  }
  return { ok: true, changed };
}

// ── 번역가용 표 (CSV) ──
// 열: id, kind, group, where, note, source, translation (group·note는 보기용: 묶음과 쓰는 자리 안내). 엑셀에서 바로 열리게 UTF-8 BOM, 칸 안 줄바꿈은 따옴표로 감쌈.
// 받을 때는 id로 맞추고 translation 칸만 씀(다른 칸은 보기용). 머리 줄 이름은 화면 언어와 상관없이 이 영어 이름

export const CSV_HEAD = ['id', 'kind', 'group', 'where', 'note', 'source', 'translation'];

const csvCell = (s: string) => (/[",\r\n;\t]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);

export function toCsv(entries: TlEntry[]) {
  const rows = [CSV_HEAD, ...entries.map((e) => [e.id, e.kind, GROUP_NAME[e.group], e.where || e.file, e.hint, e.src, e.done ? e.tr : ''])];
  return '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const count = (c: string) => first.split(c).length;
  const sep = [',', ';', '\t'].reduce((a, c) => (count(c) > count(a) ? c : a), ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') (cell += '"'), i++;
        else q = false;
      } else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) row.push(cell), (cell = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += c;
  }
  if (cell !== '' || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c !== ''));
}

// 엑셀이 "CSV UTF-8"이 아닌 그냥 CSV로 저장하면 한국어 윈도우에서는 EUC-KR(CP949)이 됨
export function decodeCsv(b: Uint8Array) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('euc-kr').decode(b);
  }
}

export interface CsvPlan {
  edits: { e: TlEntry; tr: string }[]; // 바뀌는 것
  same: number; // 이미 같은 번역
  blank: number; // 번역 칸이 비어 건너뜀
  missing: string[]; // 표에 있는데 지금 번역 파일에 없는 id
  locked: number; // 앱에서 못 고치는 대사(한 블록에 줄 여럿)
  bad: boolean; // 머리 줄에 id·translation 열이 없음
}

export function planCsv(rows: string[][], entries: TlEntry[]): CsvPlan {
  const plan: CsvPlan = { edits: [], same: 0, blank: 0, missing: [], locked: 0, bad: false };
  const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const ci = head.indexOf('id');
  const ct = head.indexOf('translation');
  if (ci < 0 || ct < 0) return { ...plan, bad: true };
  const byId = new Map(entries.map((e) => [e.id, e]));
  const seen = new Set<string>();
  for (const r of rows.slice(1)) {
    const id = r[ci] ?? '';
    const tr = (r[ct] ?? '').replace(/\r\n?/g, '\n');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const e = byId.get(id);
    if (!e) plan.missing.push(id);
    else if (!tr) plan.blank++;
    else if (e.line < 0) plan.locked++;
    else if (e.done && e.tr === tr) plan.same++;
    else plan.edits.push({ e, tr });
  }
  return plan;
}

// ── 태그 지키기 ──
// 원문 앞뒤를 감싼 렌파이 태그({k=…}{font=…} … {/font}, 끝의 {nw}·{w} 같은 것)는 번역 칸에서 숨기고,
// 넣을 때 원문 그대로 다시 붙인다. 글 가운데 태그와 [변수]는 칸에 그대로 두고 보기에서만 칩으로 흐리게.

const TAG_RE = /\{\{|\[\[|\{[^{}]+\}|\[[^\[\]]+\]/g;

export type TagPart = { t: 'text' | 'tag' | 'var'; s: string };
export function tagParts(s: string): TagPart[] {
  const out: TagPart[] = [];
  let last = 0;
  for (const m of s.matchAll(TAG_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: 'text', s: s.slice(last, i) });
    const v = m[0];
    out.push(v === '{{' || v === '[[' ? { t: 'text', s: v } : { t: v[0] === '[' ? 'var' : 'tag', s: v });
    last = i + v.length;
  }
  if (last < s.length) out.push({ t: 'text', s: s.slice(last) });
  return out;
}

// 원문의 앞 태그 묶음·뒤 태그 묶음. 앞은 여는 태그만({/…}는 아님), 뒤는 어떤 태그든.
// {#…}(같은 글 나누기)는 화면에 안 보이는 표시라 뒤에 두지 않고 번역하는 사람이 보게 둠
export function wrapOf(src: string): { lead: string; trail: string } {
  const leads = (src.match(/^(?:\{(?![/#{])[^{}]+\})+/)?.[0] ?? '').match(/\{[^{}]+\}/g) ?? [];
  const leadLen = leads.join('').length;
  const trails = (src.slice(leadLen).match(/(?:\{(?![#{])[^{}]+\})+$/)?.[0] ?? '').match(/\{[^{}]+\}/g) ?? [];
  const name = (t: string) => t.slice(1).match(/^\/?(\w+)/)?.[1] ?? '';
  // 짝이 글 가운데에 있는 태그({a=…}Ren'Py{/a} 같은 것)는 감싸는 태그가 아님 → 그 태그부터는 글에 둠
  for (let changed = true; changed; ) {
    changed = false;
    const mid = src.slice(leads.join('').length, src.length - trails.join('').length);
    const li = leads.findIndex((t) => mid.includes('{/' + name(t) + '}'));
    if (li >= 0) (leads.length = li), (changed = true);
    const ti = trails.findIndex((t) => t.startsWith('{/') && new RegExp('\\{' + name(t) + '[=}\\s]').test(mid));
    if (ti >= 0) trails.splice(0, ti + 1), (changed = true);
  }
  const lead = leads.join('');
  const trail = trails.join('');
  if (lead.length + trail.length >= src.length) return { lead: '', trail: '' }; // 글이 없으면 감싸지 않음
  return { lead, trail };
}

// 번역 칸에 보일 글: 번역이 원문과 같은 앞뒤 태그를 가졌으면 벗김. 아니면(번역하는 사람이 바꿈) 그대로
export function innerOf(src: string, tr: string): { text: string; wrapped: boolean } {
  const { lead, trail } = wrapOf(src);
  if ((lead || trail) && tr.startsWith(lead) && tr.endsWith(trail) && tr.length >= lead.length + trail.length)
    return { text: tr.slice(lead.length, tr.length - trail.length), wrapped: true };
  return { text: tr, wrapped: false };
}

// 칸에서 고친 글 → 파일에 넣을 번역 (벗겼던 태그를 다시 붙임)
export function rewrap(src: string, text: string, wrapped: boolean) {
  if (!wrapped || !text) return text;
  const { lead, trail } = wrapOf(src);
  return lead + text + trail;
}

// 원문 가운데에 있는데 번역에 없는 태그·[변수] (닫는 태그 이름은 /이름)
export function missingTags(src: string, tr: string): string[] {
  const names = (s: string) => tagParts(s).filter((p) => p.t !== 'text').map((p) => (p.t === 'var' ? p.s : '{' + (p.s.slice(1).match(/^\/?[#\w]+/)?.[0] ?? '') + '}'));
  const have = names(tr);
  const out: string[] = [];
  for (const n of names(src)) {
    const k = have.indexOf(n);
    if (k >= 0) have.splice(k, 1);
    else if (!out.includes(n)) out.push(n);
  }
  return out;
}
