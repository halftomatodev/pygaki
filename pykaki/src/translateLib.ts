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

// ── 번역 현황 ──

export interface TlItem {
  file: string; // game 기준 번역 파일
  line: number; // 번역 파일 안 줄 (1부터)
  src: string; // 원문 글 (따옴표 안)
  where: string; // 원문 자리 "script.rpy:10" (주석에 적힌 것)
  kind: 'say' | 'string';
}

export interface TlStats {
  sayAll: number;
  sayLeft: number;
  strAll: number; // 게임 글 (메뉴·선택지·화면 글)
  strLeft: number;
  engAll: number; // 렌파이 기본 글 (common.rpy)과 pygaki editor 글
  engLeft: number;
  left: TlItem[]; // 아직 번역 안 한 것 (렌파이 기본 글 빼고)
  files: number;
}

const quoted = (s: string) => {
  const m = s.match(/"((?:[^"\\]|\\.)*)"/);
  return m ? m[1].replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\') : s.trim();
};
const emptyStr = (s: string) => /(^|\s)""(\s|$)/.test(s.trim()) || s.trim() === '""';

// 번역 파일 하나 세기
export function countTl(text: string, file: string, st: TlStats) {
  const lines = text.split(/\r?\n/);
  // 렌파이 기본 글(common.rpy)과 pygaki editor(개발 모드 F9 화면, */editor/) 글은 플레이어가 거의 안 보니 따로 셈
  const engine = /(^|\/)common\.rpy$/.test(file) || /(^|\/)editor\//.test(file);
  let where = '';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const wm = l.match(/^\s*#\s*(\S+\.rpy[m]?:\d+)\s*$/);
    if (wm) {
      where = wm[1];
      continue;
    }
    const tm = l.match(/^translate\s+\w+\s+(\w+)\s*:\s*$/);
    if (!tm) continue;
    const id = tm[1];
    if (id === 'python' || id === 'style') continue;
    if (id === 'strings') {
      // old "…" / new "…" 쌍
      let j = i + 1;
      let old: string | null = null;
      let oldLine = 0;
      for (; j < lines.length && (/^\s/.test(lines[j]) || !lines[j].trim()); j++) {
        const s = lines[j].trim();
        const w2 = s.match(/^#\s*(\S+\.rpy[m]?:\d+)/);
        if (w2) where = w2[1];
        if (s.startsWith('old ')) (old = s.slice(4).trim()), (oldLine = j);
        else if (s.startsWith('new ') && old !== null) {
          const nu = s.slice(4).trim();
          const left = nu === old || nu === '""';
          if (engine) (st.engAll++, left && st.engLeft++);
          else {
            st.strAll++;
            if (left) st.strLeft++, st.left.push({ file, line: oldLine + 1, src: quoted(old), where, kind: 'string' });
          }
          old = null;
        }
      }
      i = j - 1;
      continue;
    }
    // 대사 블록: "# 원문 줄"과 번역 줄
    const orig: string[] = [];
    const tr: string[] = [];
    let j = i + 1;
    for (; j < lines.length && (/^\s/.test(lines[j]) || !lines[j].trim()); j++) {
      const s = lines[j].trim();
      if (!s) continue;
      if (s.startsWith('#')) orig.push(s.replace(/^#\s?/, ''));
      else tr.push(s);
    }
    const left = !tr.length || tr.some(emptyStr) || (orig.length === tr.length && orig.every((o, k) => o === tr[k]));
    if (engine) (st.engAll++, left && st.engLeft++);
    else {
      st.sayAll++;
      if (left) st.sayLeft++, st.left.push({ file, line: i + 1, src: quoted(orig[0] ?? ''), where, kind: 'say' });
    }
    i = j - 1;
  }
}

async function walk(rel: string, out: string[]) {
  for (const e of (await desktop?.list(rel)) ?? []) {
    const r = rel + '/' + e.name;
    if (e.dir) await walk(r, out);
    else if (/\.rpy$/i.test(e.name)) out.push(r);
  }
}

export async function tlStats(code: string): Promise<TlStats | null> {
  const base = 'game/tl/' + code;
  if (!(await desktop?.stat(base))?.dir) return null;
  const files: string[] = [];
  await walk(base, files);
  const st: TlStats = { sayAll: 0, sayLeft: 0, strAll: 0, strLeft: 0, engAll: 0, engLeft: 0, left: [], files: files.length };
  for (const f of files) {
    const t = await readText(f);
    if (t !== null) countTl(t, f.slice(base.length + 1), st);
  }
  return st;
}
