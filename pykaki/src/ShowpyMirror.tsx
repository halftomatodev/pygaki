// showpy 화면: 게임 안 편집기 패널을 통째로 옮겨 그리는 칸.
// 게임이 화면 밖에 그려 둔 패널의 위젯(버튼, 글, 막대, 입력칸, 그림, 색 견본)을 나무 모양으로 보내 주면
// 그대로 그리고, 누르면 그 자리 번호를 panel.do로 돌려보낸다. 형식은 docs/LINK.md 9장.
// 탭마다 화면을 따로 만들지 않아서, 게임 쪽 탭을 고치면 여기도 저절로 바뀐다.
import { createContext, useContext, useState } from 'react';
import { liveSend, type MirrorNode, type PanelState } from './showpyLive';
import { Thumb } from './ShowpyCustomUI';
import { pickMediaFile } from './MediaField';
import { desktop } from './desktop';
import { TagBar, useTagTarget } from './TagBar';
import { hit, keyOf } from './prefs';

const press = (n: { id: string; t?: string }) => liveSend({ cmd: 'panel.do', id: n.id, t: n.t });

// 스플래시 탭이면 글 칸 글꼴 버블에서 외곽선 색·루비를 뺀다(스플래시 글에서는 안 보임)
const SplashTab = createContext(false);

export function MirrorPanel({ panel }: { panel: PanelState }) {
  return (
    <SplashTab.Provider value={panel.tab === 'splash'}>
    <div className="sp-mirror">
      {/* 고르기 창(글꼴, 색, 그림)은 맨 위에. 닫기 전에는 게임에서 다른 것을 누를 수 없어요 */}
      {panel.popup && (
        <div className="sp-mirror-popup">
          <p className="sp-warn">고르기 창이 열려 있는 동안은 게임 화면이 눌리지 않아요. 고른 뒤 확인이나 닫기를 눌러요.</p>
          <Node n={panel.popup} />
        </div>
      )}
      {panel.body ? <Node n={panel.body} /> : <p className="tip">패널을 기다리는 중...</p>}
    </div>
    </SplashTab.Provider>
  );
}

// 게임 픽셀 → 앱 픽셀 (앱 패널 글자가 게임보다 조금 작아서)
const PX = 0.75;

function Node({ n }: { n: MirrorNode }) {
  // 들여쓰기: 세부 속성처럼 게임에서 안쪽으로 들어간 묶음
  if (n.i) return <div style={{ paddingLeft: Math.min(n.i * PX, 80) }}><Node n={{ ...n, i: undefined }} /></div>;
  switch (n.k) {
    case 'sp':
      return <span className="sp-m-sp" style={{ width: Math.min(n.w * PX, 60) }} />;
    case 'h':
      return (
        <div className="sp-m-h">
          {n.c.map((c, i) => (
            <Node key={i} n={c} />
          ))}
        </div>
      );
    case 'g':
      return (
        <div className="sp-m-g">
          {n.c.map((c, i) => (
            <Node key={i} n={c} />
          ))}
        </div>
      );
    case 'v':
      return (
        <div className="sp-m-v">
          {n.c.map((c, i) => (
            <Node key={i} n={c} />
          ))}
        </div>
      );
    case 't':
      return (
        <span className="sp-m-t" data-f={n.f} style={n.c || n.mw ? { color: n.c ? textColor(n.c) : undefined, minWidth: n.mw ? n.mw * PX : undefined, display: n.mw ? 'inline-block' : undefined, flex: n.mw ? 'none' : undefined } : undefined}>
          {n.t}
        </span>
      );
    case 'b':
      // 앱 [📂]: 탐색기로 그림·영상을 골라 game 기준 경로를 돌려보냄 (game 밖이면 복사). LINK 9장
      if (n.pick)
        return desktop?.pickFile ? (
          <button className="sp-m-b" disabled={!n.ok} title="탐색기에서 그림·영상(PNG, JPG, WebP, WebM 등)을 골라요. 게임 폴더 밖이면 game/images·movies로 복사해요" onClick={() => void pickMediaFile().then((rel) => rel && liveSend({ cmd: 'panel.do', id: n.id, t: n.t, value: rel }))}>
            📂
          </button>
        ) : null;
      return (
        <button className={'sp-m-b' + (n.on ? ' on' : '') + (n.c?.length && !n.t ? ' media' : '')} disabled={!n.ok} title={n.t} onClick={() => press(n)}>
          {n.c?.map((m, i) => <Media key={i} n={m} />)}
          {n.t && <span>{n.t}</span>}
        </button>
      );
    case 'bar':
      return <Bar n={n} />;
    case 'in':
      return <Input n={n} />;
    case 'img':
    case 'col':
      return <Media n={n} />;
  }
}

function Media({ n }: { n: MirrorNode }) {
  if (n.k === 'img')
    return (
      <span className="sp-m-img">
        <Thumb path={n.p} />
      </span>
    );
  if (n.k === 'col') return <span className="sp-m-col" style={{ background: n.v ?? 'transparent' }} title={n.v ?? '(기본)'} />;
  return null;
}

// 게임 패널 글자색은 어두운 바탕용이라, 회색(#cccccc 같은)은 앱에서는 흐린 글자로
function textColor(c: string) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c);
  if (!m) return undefined;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16));
  if (Math.abs(r - g) < 16 && Math.abs(g - b) < 16) return 'var(--muted)';
  return c;
}

// 끄는 동안은 게임에서 오는 값으로 덮지 않는다
function Bar({ n }: { n: Extract<MirrorNode, { k: 'bar' }> }) {
  const [drag, setDrag] = useState<number | null>(null);
  const step = n.s && n.s > 0 ? n.s : n.r / 100;
  return (
    <input
      type="range"
      className="sp-m-bar"
      min={0}
      max={n.r}
      step={step}
      value={drag ?? n.v}
      onPointerUp={() => setDrag(null)}
      onBlur={() => setDrag(null)}
      onChange={(e) => {
        const v = parseFloat(e.target.value);
        setDrag(v);
        liveSend({ cmd: 'panel.do', id: n.id, value: v });
      }}
    />
  );
}

// 글 칸마다 넓은 칸(다섯 줄 이상)/좁은 칸을 고른 것. 이 앱에 붙는 설정이라 localStorage에 둔다
const WIDE_KEY = 'pygaki-wide-inputs';

// 게임 패널 글 칸은 줄바꿈을 \n 두 글자로 주고받는다(LINK 9장). 앱의 넓은 칸에서는 진짜 줄로 보이고 쓴다.
// 글자 그대로의 \\n(사전 칸)은 그대로 둔다
const fromGame = (s: string) => s.replace(/(?<!\\)\\n/g, '\n');
const toGame = (s: string) => s.replace(/\r?\n/g, '\\n');

// 넓은 글 칸(스플래시 글, 조작 방법 표, UI 글 등): 패널 폭 가득, 다섯 줄 이상(글이 길면 칸도 늘어남).
// 대본 편집 글 칸과 같게 Enter는 줄바꿈, Ctrl+Enter(같은 화자로 새 줄 단축키)로 끝내기, Esc 취소.
// 커서를 두면 글꼴 버블(글자 모양만)이 위에 떠서 고른 글을 렌파이 글자 태그로 감싼다
function WideInput({ n, txt, setTxt, send, wideBtn }: {
  n: Extract<MirrorNode, { k: 'in' }>;
  txt: string | null;
  setTxt: (f: string | null | ((t: string | null) => string | null)) => void;
  send: (enter: boolean) => void;
  wideBtn: React.ReactNode;
}) {
  const id = 'mi-' + n.id.replace(/[^\w-]/g, '_');
  const tagHere = useTagTarget((s) => s.id === id);
  const splash = useContext(SplashTab);
  const shown = fromGame(txt ?? n.t);
  const rows = Math.min(20, Math.max(5, shown.split('\n').length + 1));
  return (
    <div
      className="sp-m-inwrap wide"
      // 글꼴 버블 안(크기 칸, 글꼴 고르기 등)으로 포커스가 가도 아직 보내지 않는다. 이 묶음 밖으로 나갈 때 끝내기로 보냄.
      // (enter 없이 보내면 게임은 "고치는 중"으로만 들고 있어서 화면·저장에 안 들어감. Enter가 줄바꿈이라 칸 밖을 누르는 게 끝내기)
      // 안 고쳤으면 보내지 않음(같은 글을 끝내기로 보내도 게임은 편집기 글로 적음)
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        if (txt !== null && txt !== n.t) send(true);
        else setTxt(null);
      }}
    >
      <div className="sp-m-incol">
        {tagHere && <TagBar targetId={id} className="tagbar-look sp-m-tags" plain bare={splash} />}
        <textarea
          id={id}
          className="sp-m-in wide"
          rows={rows}
          value={shown}
          data-tags="1"
          onFocus={() => setTxt((t) => t ?? n.t)}
          onChange={(e) => setTxt(toGame(e.target.value))}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (hit(e.nativeEvent, 'newLine')) {
              e.preventDefault();
              if (txt !== null && txt !== n.t) send(true);
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setTxt(null);
              e.currentTarget.blur();
            }
          }}
          title={`Enter 줄바꿈, ${keyOf('newLine')}나 칸 밖을 누르면 끝내기, Esc 취소`}
        />
      </div>
      {wideBtn}
    </div>
  );
}
const loadWide = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(WIDE_KEY) || '{}') ?? {};
  } catch {
    return {};
  }
};

function Input({ n }: { n: Extract<MirrorNode, { k: 'in' }> }) {
  const [txt, setTxt] = useState<string | null>(null);
  const [wideMap, setWideMap] = useState(loadWide);
  const wide = wideMap[n.id] ?? !!n.w;
  const toggleWide = () => {
    const m = { ...loadWide(), [n.id]: !wide };
    try {
      localStorage.setItem(WIDE_KEY, JSON.stringify(m));
    } catch {
      // 못 적어도 이번에는 바뀜
    }
    setWideMap(m);
  };
  const wideBtn = (
    <button className="sp-m-wide" onClick={toggleWide} title={wide ? '한 줄 좁은 칸으로' : '패널 폭 가득, 다섯 줄 넓은 칸으로'}>
      {wide ? '좁게' : '넓게'}
    </button>
  );
  const send = (enter: boolean) => {
    if (txt !== null) liveSend({ cmd: 'panel.do', id: n.id, value: txt, enter });
    setTxt(null);
  };
  const keys = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(true);
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setTxt(null);
      e.currentTarget.blur();
    }
  };
  if (wide) return <WideInput n={n} txt={txt} setTxt={setTxt} send={send} wideBtn={wideBtn} />;
  return (
    <span className="sp-m-inwrap">
      <input
        className="sp-m-in"
        value={txt ?? n.t}
        onFocus={() => setTxt(n.t)}
        onChange={(e) => setTxt(e.target.value)}
        onBlur={() => send(false)}
        onKeyDown={keys}
      />
      {wideBtn}
    </span>
  );
}
