// 그림 고르기 창의 이름 바꾸기 (2026-12-04 사용자: 밖에서 가져온 그림 이름이 렌파이에 안 맞을 때가 있음).
// 렌파이 그림 이름 = 파일 이름(확장자 뺌, 소문자). 그래서 이름을 바꾸면 game/images·movies 안 파일 이름을 바꾸고,
// 그 이름(또는 파일 경로)을 쓰던 대본 줄·화면·플래그 그림도 새 이름으로 고친다.
// 게임 안 편집이 적은 그림 자리(ui_kit/stage_layout.rpy)는 건드리지 않는다
import { desktop } from './desktop';
import { fileUrl, picturePath, scanFolder, useGameFolder } from './gameFolder';
import { looksSideMask, isMaskName } from './maskVideo/detect';
import { isMovieFile, lineImage, putLineImage } from './stage';
import { useStore } from './store';
import type { Line } from './types';

// 렌파이에서 탈 없는 이름: 영어 소문자·숫자·_, 낱말은 띄어쓰기 하나로, 첫 낱말은 글자나 _로 시작
const OK = /^[a-z_][a-z0-9_]*( [a-z0-9_]+)*$/;

// 이름이 왜 안 되는지 (되면 null)
export function imageNameProblem(name: string, old: string, images: string[]): string | null {
  const n = name.trim().replace(/\s+/g, ' ');
  if (!n) return '이름을 적어 주세요';
  if (/[A-Z]/.test(n)) return '대문자는 소문자로 바꿔 주세요 (렌파이는 이름을 소문자로 읽어요)';
  if (/[^\x00-\x7f]/.test(n)) return '한글 등은 쓸 수 없어요. 영어 소문자·숫자·_로 적어 주세요';
  if (!OK.test(n)) return /^[0-9]/.test(n) ? '첫 글자는 숫자가 아닌 영어 글자로 해 주세요' : '영어 소문자·숫자·_와 띄어쓰기만 쓸 수 있어요';
  if (n !== old && images.includes(n)) return '같은 이름의 그림이 이미 있어요';
  return null;
}

// 지금 이름을 탈 없는 이름으로 고쳐 본 것 ("IMG-0012 (1)" → "img_0012_1")
export function suggestImageName(name: string): string {
  let n = name
    .toLowerCase()
    .replace(/[^a-z0-9_ ]+/g, '_')
    .split(' ')
    .map((w) => w.replace(/_+/g, '_').replace(/^_(?=.)|(?<=.)_$/g, ''))
    .filter((w) => w && w !== '_')
    .join(' ');
  if (/^[0-9]/.test(n)) n = 'img_' + n;
  return n || 'image';
}

// 파일 경로의 이름 부분만 바꾼 새 경로. 영상의 mask_, 그림의 @2 같은 뒷부분은 남긴다
function renamedPath(path: string, next: string): string {
  const at = path.lastIndexOf('/');
  const dir = path.slice(0, at + 1);
  const file = path.slice(at + 1);
  const dot = file.lastIndexOf('.');
  const base = dot > 0 ? file.slice(0, dot) : file;
  const ext = dot > 0 ? file.slice(dot) : '';
  const mask = path.startsWith('movies/') && /^mask_/i.test(base) ? 'mask_' : '';
  const tail = base.includes('@') ? base.slice(base.indexOf('@')) : '';
  return dir + mask + next + tail + ext;
}

// 대본·화면·플래그에서 old를 next로. 고친 곳 수를 돌려준다
function fixProject(p: any, old: string, next: string, paths: [string, string][], charIds: string[]): number {
  let n = 0;
  const pathMap = new Map(paths);
  const walk = (o: any) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    // 이미지 줄 (배경·보이기)
    if (typeof o.type === 'string' && typeof o.id === 'string' && 'text' in o) {
      const l = o as Line;
      if ((l.type === 'scene' || l.type === 'show') && lineImage(l) === old) {
        putLineImage(l, next, charIds);
        n++;
      } else if (l.type === 'hide' && (l.kind === 'etc' || l.kind === 'bg') && lineImage({ ...l, type: 'show' }) === old) {
        const k = l.kind;
        putLineImage(l, next, charIds);
        l.type = 'hide';
        if (k === 'bg' && !l.kind) l.kind = 'bg';
        n++;
      }
    }
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        // 그림 이름을 적는 칸(image), 파일 경로를 적는 칸(media 등)
        if (k === 'image' && v === old && !(typeof o.type === 'string' && 'text' in o)) (o[k] = next), n++;
        else if (pathMap.has(v)) (o[k] = pathMap.get(v)), n++;
      } else walk(v);
    }
  };
  walk(p);
  return n;
}

// 이름 바꾸기. 성공하면 null, 아니면 알릴 말
export async function renameImage(old: string, next: string): Promise<string | null> {
  const images = useGameFolder.getState().media.images;
  next = next.trim().replace(/\s+/g, ' ');
  if (next === old) return null;
  const bad = imageNameProblem(next, old, images);
  if (bad) return bad;
  if (!desktop?.renameMedia) return '앱에서만 이름을 바꿀 수 있어요';
  const path = picturePath(old);
  if (!path) return '그림 파일을 찾지 못했어요';
  const pairs: [string, string][] = [[path, renamedPath(path, next)]];
  // 짝 영상 이름_loop도 같이
  const loop = picturePath(old + '_loop');
  if (loop) {
    if (images.includes(next + '_loop')) return `같은 이름의 그림이 이미 있어요 (${next}_loop)`;
    pairs.push([loop, renamedPath(loop, next + '_loop')]);
  }
  try {
    await desktop.renameMedia(pairs);
  } catch (e: any) {
    return '이름을 바꾸지 못했어요: ' + (e?.message ?? e);
  }
  await scanFolder().catch(() => {});
  const st = useStore.getState();
  const charIds = st.project.characters.map((c) => c.id);
  let fixed = 0;
  const count = (p: any) => fixProject(structuredClone(p), old, next, pairs, charIds);
  if (count(st.project) > 0) st.update((p) => void (fixed = fixProject(p, old, next, pairs, charIds)));
  st.say(`그림 이름을 "${old}" → "${next}"(으)로 바꿨어요` + (fixed ? ` · 대본 ${fixed}곳도 고쳤어요` : ''));
  return null;
}

// 투명 영상 꼴(왼쪽 색 + 오른쪽 투명도)인데 이름이 mask_로 시작하지 않는 영상이면 물어보고 앞에 mask_를 붙인다.
// 렌파이 그림 이름은 mask_를 뺀 이름이라 그대로고, 파일 경로를 적은 칸만 새 경로로 고친다. 돌려주는 값은 (바뀌었으면 새) 경로
export async function offerMaskPrefix(rel: string): Promise<string> {
  if (!rel.startsWith('movies/') || !isMovieFile(rel) || isMaskName(rel) || !desktop?.renameMedia) return rel;
  const url = await fileUrl(rel);
  if (!url || !(await looksSideMask(url))) return rel;
  const at = rel.lastIndexOf('/');
  const next = rel.slice(0, at + 1) + 'mask_' + rel.slice(at + 1);
  const file = rel.slice(at + 1);
  if (!confirm(`${file}은(는) 왼쪽에 색, 오른쪽에 투명도를 담은 투명 영상 같아요.\n이름 앞에 mask_를 붙이면 렌파이에서 투명하게 나와요. 붙일까요?\n(→ mask_${file})`)) return rel;
  try {
    await desktop.renameMedia([[rel, next]]);
  } catch (e: any) {
    alert('이름을 바꾸지 못했어요: ' + (e?.message ?? e));
    return rel;
  }
  await scanFolder().catch(() => {});
  const st = useStore.getState();
  const charIds = st.project.characters.map((c) => c.id);
  const pairs: [string, string][] = [[rel, next]];
  let fixed = 0;
  // 그림 이름은 같으니 old·next 자리에 대본에 없을 이름을 줘서 경로만 고친다
  if (fixProject(structuredClone(st.project), '\u0000', '\u0000', pairs, charIds) > 0) st.update((p) => void (fixed = fixProject(p, '\u0000', '\u0000', pairs, charIds)));
  st.say(`이름을 mask_${file}(으)로 바꿨어요. 이제 투명하게 나와요` + (fixed ? ` · 대본 ${fixed}곳도 고쳤어요` : ''));
  return next;
}
