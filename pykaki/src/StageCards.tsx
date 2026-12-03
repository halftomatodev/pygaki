// 상자 안 편집에서 연출 줄(배경, 보이기, 효과음, 음악)의 오른쪽 칸 아래에 붙는 파일 고르기.
// 연결한 게임 폴더의 그림·소리를 눌러서 지금 쓰는 그 줄의 값으로 넣는다(예전 오른쪽 배경/그림·영상/소리 카드를 버블로 옮김)
import { imageNameOf, movieNameOf, scanFolder, soundUrl, useGameFolder } from './gameFolder';
import { desktop } from './desktop';
import { useStore } from './store';
import type { Line } from './types';
import { GoHere, MoveBtn, PickBand } from './PickPos';

type SetLine = (fn: (x: Line) => void, key?: string) => void;

export function StagePick({ l, set }: { l: Line; set: SetLine }) {
  // 그림 고르기는 이미지 넣기 줄의 [🖼 그림 고르기] 창(ImagePicker.tsx)으로 옮김 (2026-12-03)
  if (l.type === 'scene' || l.type === 'show') return <Places l={l} />;
  if ((l.type === 'sound' || l.type === 'music') && !l.stop && l.seek === undefined) return <SoundPick l={l} set={set} />;
  return null;
}

// 보이기·배경 줄: [위치 옮기기] [여기로 이동] (게임과 연결했을 때)
function Places({ l }: { l: Line }) {
  return (
    <>
      <div className="sc-places">
        <MoveBtn where={{ line: l.id }} tab="stage" what="이미지/영상" />
        <GoHere where={{ line: l.id }} short />
      </div>
      <PickBand where={{ line: l.id }} tab="stage" what="그림" />
    </>
  );
}


// [📂 파일 고르기] (앱): 탐색기로 고른 파일의 game 기준 경로. game 밖이면 묻고 images·movies·audio로 복사한다
export async function pickGameFile(kind: 'image' | 'sound'): Promise<string | null> {
  const r = await desktop?.pickFile?.(kind).catch((e) => (alert('파일을 고르지 못했어요: ' + e.message), null));
  if (!r) return null;
  const dir = kind === 'sound' ? 'audio' : /\.webm$/i.test(r.name) ? 'movies' : 'images';
  if (r.rel) {
    if (kind === 'sound' || /^(images|movies)\//.test(r.rel)) return r.rel;
    alert(`${r.rel}은(는) images, movies 폴더 밖이라 렌파이가 그림 이름으로 못 찾아요. game/${dir} 폴더 안의 파일을 골라 주세요.`);
    return null;
  }
  if (!r.token || !confirm(`${r.name}은(는) 이 게임 폴더 밖에 있어요. game/${dir} 폴더로 복사해서 쓸까요?`)) return null;
  try {
    const rel = await desktop!.importFile!(r.token, dir);
    await scanFolder().catch(() => {});
    useStore.getState().say(`${rel}(으)로 복사했어요`);
    return rel;
  } catch (e: any) {
    alert('파일을 복사하지 못했어요: ' + e.message);
    return null;
  }
}
// game 기준 경로 → 렌파이 그림 이름 ("images/bg room.png" → "bg room")
export const imageOfPath = (rel: string) => {
  const file = rel.split('/').pop()!;
  return rel.startsWith('movies/') ? movieNameOf(file) : imageNameOf(file);
};

function PickFile({ kind, onPick }: { kind: 'image' | 'sound'; onPick: (rel: string) => void }) {
  if (!desktop?.pickFile) return null;
  return (
    <button className="sc-pickfile" onClick={() => void pickGameFile(kind).then((rel) => rel && onPick(rel))} title={kind === 'sound' ? '탐색기 창에서 소리 파일을 골라요' : '탐색기 창에서 그림·영상 파일을 골라요'}>
      📂 파일 고르기
    </button>
  );
}

function SoundPick({ l, set }: { l: Line; set: SetLine }) {
  const audio = useGameFolder((st) => st.media.audio);
  const linked = useGameFolder((st) => !!st.name);
  const put = (f: string) => set((x) => void (x.file = f));
  return (
    <div className="sc-side">
      <PickFile kind="sound" onPick={(rel) => put(rel.startsWith('audio/') ? rel.slice(6) : rel)} />
      {audio.length ? (
        <div className="sc-sounds">
          {audio.map((f) => (
            <div key={f} className={'sc-sound' + (f === l.file ? ' on' : '')}>
              <Listen file={f} />
              <button className="sc-sname" onClick={() => put(f)} title="이 소리를 넣어요">{f}</button>
            </div>
          ))}
        </div>
      ) : (
        <p className="tip">{linked ? 'audio 폴더에 소리 파일이 없어요.' : '프로젝트 연결 안 됨'}</p>
      )}
    </div>
  );
}

let playing: HTMLAudioElement | null = null;
function Listen({ file }: { file: string }) {
  const play = async () => {
    playing?.pause();
    const url = await soundUrl(file);
    if (!url) return;
    playing = new Audio(url);
    playing.play().catch(() => {});
  };
  return (
    <button className="sc-play" onClick={play} title="들어 보기">
      ▶
    </button>
  );
}
