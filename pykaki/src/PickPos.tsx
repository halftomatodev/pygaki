// 대본 편집에서 게임으로 가는 단추 (데스크톱 앱).
// 툴바 [현재 위치에서 실행] (runHere): 원고를 내보내고 게임을 쓰는 줄(상자면 상자의 첫 줄)로 옮긴다. 꺼져 있으면 켜서.
// [위치 옮기기]: 게임과 연결됐을 때 그 줄로 옮기고 게임 안 GUI 편집기의 대사(선택지, 이미지/영상) 탭을 연다.
// 게임 창에서 끌어서 옮기고 저장하면 지금처럼 showpy_inbox.json으로 받아 적는다 (LINK.md 3장, 9장).
import { Hint } from './Help';
import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { desktop, isDesktop } from './desktop';
import { codeBoxLineOf, codeLineOf, editingLineId, exportedBoxLineOf, exportedLineOf, exportRpyFile } from './files';
import { RPY_FILE } from './gameFolder';
import { liveSend, panelCmd, useLive } from './showpyLive';
import { useStore } from './store';

export type PickTab = 'say' | 'choice' | 'stage';
export type Where = { line: string } | { box: string };

// 마지막으로 [위치 옮기기]를 누른 줄: 저장 띠를 그 줄 아래에 띄운다
const usePicked = create<{ key: string | null }>(() => ({ key: null }));
const keyOf = (w: Where) => ('line' in w ? 'l:' + w.line : 'b:' + w.box);

// 게임과 이어져서 단추를 누를 수 있는지
export const useGameReady = () => useLive((s) => isDesktop && s.on);
export const GAME_OFF_TIP = '앱에서 [▶ 렌파이에서 실행]으로 게임을 켜고 연결하면 눌러요';

async function goto(w: Where): Promise<number | null> {
  const line = 'line' in w ? await exportedLineOf(w.line) : await exportedBoxLineOf(w.box);
  if (line == null) {
    useStore.getState().say(`원고(${RPY_FILE})를 이 대본으로 내보내지 못해서 게임을 옮기지 않았어요. 검사 카드나 Ctrl+E를 확인해 주세요`);
    return null;
  }
  liveSend({ cmd: 'goto', where: 'line', file: 'game/' + RPY_FILE, line });
  return line;
}

// 툴바 [현재 위치에서 실행] (2026-12-04 사용자, 줄마다 있던 [여기로 이동]을 대신함).
// 현재 위치 = 쓰는 줄, 없으면 고른 상자의 첫 줄 (files.ts editingLineId, 자동 내보내기의 게임 줄 따라가기와 같은 규칙).
// 게임이 켜져 있으면 내보내고 다시 불러온 뒤 그 줄로 ([설정]의 "이미 켜져 있으면"과 상관없이). 꺼져 있으면 내보내고 켠 뒤,
// 게임이 연결되면 goto를 한 번 보낸다 (플러그인은 pykaki_goto.json을 처음 켤 때는 안 읽음, LINK.md 7-1)
export const hereOf = (): Where | null => {
  const s = useStore.getState();
  const line = editingLineId();
  if (line) return { line };
  return s.selectedIds[0] && s.project.nodes.some((n) => n.id === s.selectedIds[0]) ? { box: s.selectedIds[0] } : null;
};

let waitLive: (() => void) | null = null;
export async function runHere() {
  const s = useStore.getState();
  const w = hereOf();
  if (!w) return s.say('쓰는 줄이나 고른 상자가 없어요. 상자를 고르거나 줄을 누른 뒤 눌러요');
  if (useLive.getState().on) {
    // 게임이 켜져 있어도 원고를 다시 써서 게임이 다시 불러온 뒤 그 줄로 가게 한다 (pykaki_goto.json, LINK.md 7-1).
    // goto만 보내면 게임이 아직 예전 원고를 들고 있을 때(저장 안 한 값 때문에 다시 안 불러옴) 예전 원고의 그 줄 번호로 가 버림
    const at = (code: string) => ('line' in w ? codeLineOf(code, w.line) : codeBoxLineOf(code, w.box));
    if (await exportRpyFile(true, at)) s.say('원고를 내보냈어요. 게임이 다시 불러온 뒤 지금 위치로 옮겨요');
    return;
  }
  if (!desktop?.runGame) return s.say('이 판의 앱에서는 게임을 켤 수 없어요. 렌파이 런처에서 실행해 주세요');
  await exportRpyFile(true);
  const r = await desktop.runGame(false).catch(() => 'failed' as const);
  if (r === 'no-sdk') return s.say('렌파이를 찾지 못했어요. 렌파이 런처에서 [프로젝트 실행]으로 켜 주세요');
  if (r === 'failed') return s.say('게임을 켜지 못했어요. 렌파이 런처에서 실행해 주세요');
  s.say('렌파이에서 게임을 켜는 중이에요. 연결되면 지금 위치로 옮겨요');
  // 연결될 때까지 기다린다 (2분). 다시 누르면 앞의 기다림은 버림
  waitLive?.();
  const stop = () => (clearTimeout(timer), unsub(), (waitLive = null));
  const timer = setTimeout(stop, 120000);
  const unsub = useLive.subscribe((l) => {
    if (!l.on) return;
    stop();
    // 연결 직후에는 게임이 첫 화면을 그리는 중일 수 있어 조금 뒤에
    setTimeout(() => void goto(w).then((n) => n != null && useStore.getState().say('게임을 지금 위치로 옮겼어요')), 800);
  });
  waitLive = stop;
}

export async function pickInGame(w: Where, tab: PickTab) {
  const line = await goto(w);
  if (line == null) return;
  usePicked.setState({ key: keyOf(w) });
  liveSend(panelCmd(useLive.getState().gamePanel));
  // 게임이 그 줄로 간 뒤에 탭을 연다 (그 화면에서만 쓸 수 있는 탭이라).
  // 이미지/영상 탭은 그 줄을 골라 달라고 줄 번호도 보낸다 (. 예전 판은 line을 모르고 그냥 연다)
  const extra = tab === 'stage' ? { file: RPY_FILE, line } : {};
  setTimeout(() => liveSend({ cmd: 'editor', open: true, tab, ...extra }), 700);
}

// [위치 옮기기]. 연결 안 됐으면 숨긴다
export function MoveBtn({ where, tab, what }: { where: Where; tab: PickTab; what: string }) {
  const ready = useGameReady();
  const linked = useStore((s) => !!s.project.settings.renpyLink); // 받아 적기는 플러그인 연결을 켠 원고만
  if (!ready || !linked) return null;
  return (
    <button className="move-pos" onClick={() => pickInGame(where, tab)} title={`게임을 이 줄로 옮기고 게임 안 pygaki editor의 ${what} 탭을 열어요. 게임 창에서 끌어서 정해요`}>
      위치 옮기기
    </button>
  );
}

// [위치 옮기기]를 누른 줄 아래에 뜨는 [저장] [끝내기]. 할 일 안내는 단추에 마우스를 올리면 나옴
export function PickBand({ where, tab, what }: { where: Where; tab: PickTab; what: string }) {
  const st = useLive((s) => (s.on ? s.st : null));
  const mine = usePicked((p) => p.key === keyOf(where));
  if (!mine || !st?.editor.open || st.editor.tab !== tab) return null;
  const n = st.editor.pending;
  return (
    <div className="pick-pos">
      <button className="primary" disabled={!n} onClick={() => liveSend({ cmd: 'save' })} title={`게임 창에서 ${what}를 끌어 옮기고 저장해요`}>
        저장{n ? ` (${n})` : ''}
      </button>
      <button onClick={() => liveSend({ cmd: 'editor', open: false })} title="게임 창의 편집 화면을 닫아요">끝내기</button>
    </div>
  );
}

// 줄에 마우스를 올리면 카드 왼쪽 바깥에 작게 튀어나오는 단추 묶음 ([위치 옮기기]).
// 줄 안에 두면 화자 이름이 잘려서 밖으로 뺀다. 칸이 스크롤로 잘리지 않게 body에 붙인다
export function useSidePop() {
  const ready = useGameReady();
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const timer = useRef<number>();
  const enter = () => (clearTimeout(timer.current), setOn(true));
  const leave = () => (timer.current = window.setTimeout(() => setOn(false), 180));
  const Pop = ({ children }: { children: ReactNode }) => {
    if (!ready || !on || !ref.current) return null;
    const r = ref.current.getBoundingClientRect();
    return createPortal(
      <div className="side-pop" style={{ top: r.top + 2, left: r.left }} onMouseEnter={enter} onMouseLeave={leave}>
        {children}
      </div>,
      document.body,
    );
  };
  return { ref, rowProps: { onMouseEnter: enter, onMouseLeave: leave }, Pop };
}

// 연결 안 됐을 때 카드 아래에 한 줄
export function GameOffTip({ what }: { what: string }) {
  const ready = useGameReady();
  if (ready || !isDesktop) return null;
  return <p className="tip">게임 연결 안 됨<Hint text={`게임과 연결하면 ${what} 줄마다 [위치 옮기기]가 생겨요. 게임을 이 줄로 옮기려면 툴바 [현재 위치에서 실행]`} topic="현재 위치에서 실행" /></p>;
}
