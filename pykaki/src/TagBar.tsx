// 태그 상자: 대사·내레이션 글 칸에 커서가 있으면 뜨는 작은 창. 고른 글을 렌파이 텍스트 태그로 감싸거나 진행 태그(멈춤, 지우고 이어서)를 넣는다
// 상자 안 편집에서는 상자 오른쪽 위 바깥에, 오른쪽 편집 탭에서는 글자 효과 칸 위쪽에 붙는다
import { AngleDial } from './AngleDial';
import { createContext, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { create } from 'zustand';
import { useStore } from './store';
import type { Flag, Line, SayStyle } from './types';
import { fileUrl, soundUrl, useGameFolder } from './gameFolder';
import { hit, keyOf } from './prefs';
import { EFFECTS, lineCps, effectKnobs, R86_TIP, knobNum, knobText, formatEffect, parseEffect, outlineEffect, SHADOW_ALPHA, SHADOW_DEF } from './stage';
import { shaderEffect } from './fx/textShaders';
import { RUBY_NOTE, insertRuby, insertTag, removeTag, retag, rubyAt, setRubyStyle, setTagValue, stepSize, tagsAt, toggleTag, type Edit } from './tagEdit';
import { TagDemo, type Tip } from './TagDemo';
import { Liquid } from 'liquid-gooey';
import { GLASS_GOO, GlassOne, NO_ARC, arcRow, useArc, useReveal, type Arc } from './GooGlass';
import { GooPill } from './GooPill';
import { VoicePicker } from './VoicePicker';
import { isVoiced, NARRATOR, voiceFile, voiceIndex, voiceName } from './voice';

// 지금 태그를 넣을 글 칸(textarea id). 태그 상자 안으로 포커스가 옮겨 가도 그대로 둔다
export const useTagTarget = create<{ id: string | null }>(() => ({ id: null }));
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLTextAreaElement && t.dataset.tags) useTagTarget.setState({ id: t.id });
    // 대사·흐름 버블의 키 칸으로 커서가 가도 글꼴 버블은 그대로 둔다 (세션 94, 세 버블을 같이 열기)
    else if (!t.closest?.('.tagbar, .lt-menu, .side-flow, .ip-bg')) useTagTarget.setState({ id: null });
  });
  document.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as HTMLElement | null;
    const from = e.target as HTMLElement;
    // 창 밖으로 나갈 때는 그대로 두고(돌아오면 다시 포커스), 빈 곳을 눌러 포커스가 사라지면 닫는다
    if (!to && document.hasFocus() && (from.dataset?.tags || from.closest?.('.tagbar'))) setTimeout(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a === document.body) useTagTarget.setState({ id: null });
    });
  });
}

// React가 글 칸을 다시 그리게 진짜 입력처럼 값을 넣는다 (React onChange → 실행 취소도 그대로)
const valueSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
function applyTo(el: HTMLTextAreaElement, r: { text: string; s: number; e: number }) {
  if (r.text !== el.value) {
    valueSetter.call(el, r.text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  el.focus();
  el.setSelectionRange(r.s, r.e);
  requestAnimationFrame(() => el.setSelectionRange(r.s, r.e));
}

// ── 색 팔레트 ──
const HUES = ['빨강', '주황', '노랑', '초록', '하늘', '파랑', '보라', '분홍'];
const PALETTE: string[][] = [
  ['#fca5a5', '#fdba74', '#fde047', '#86efac', '#7dd3fc', '#93c5fd', '#c4b5fd', '#f9a8d4'],
  ['#ef4444', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#3b82f6', '#8b5cf6', '#ec4899'],
  ['#b91c1c', '#c2410c', '#a16207', '#15803d', '#0369a1', '#1d4ed8', '#6d28d9', '#be185d'],
  ['#ffffff', '#e5e5e5', '#bfbfbf', '#999999', '#737373', '#4d4d4d', '#262626', '#000000'],
];
const ROW_NAMES = ['밝은', '', '어두운'];
const RECENT_KEY = 'pykaki-recent-colors';
const readRecent = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
};
const saveRecent = (c: string) => {
  const v = [c, ...readRecent().filter((x) => x !== c)].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(v));
  } catch {
    /* 이번 창에서만 */
  }
};
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SIZE = /^[+\-*]?\d+(?:\.\d+)?$/;
const KNOBS_KEY = 'pykaki-tag-knobs';
const readKnobs = () => {
  try {
    return localStorage.getItem(KNOBS_KEY) === '1';
  } catch {
    return false;
  }
};

// 색 칸: 고르는 동안에는 값만 보여 주고, 색 창을 닫을 때(change) 한 번만 글에 넣는다
function ColorKnob({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => (setV(null), pick.current(el.value));
    el.addEventListener('change', on);
    return () => el.removeEventListener('change', on);
  }, []);
  return <input ref={ref} type="color" value={v ?? value} onChange={(e) => setV(e.target.value)} />;
}

interface Swatch { c: string; title: string }

function Palette({ current, onPick, onRemove, onClose }: { current?: string; onPick: (c: string) => void; onRemove: () => void; onClose: () => void }) {
  const chars = useStore((s) => s.project.characters);
  const look = useGameFolder((f) => (f.name ? f.look.textColor : null));
  const [hex, setHex] = useState(current ?? '');
  const grid = useRef<HTMLDivElement>(null);

  const own: Swatch[] = [];
  const seen = new Set<string>();
  const addOwn = (c: string | undefined | null, title: string) => {
    if (!c || !HEX.test(c) || seen.has(c.toLowerCase())) return;
    seen.add(c.toLowerCase());
    own.push({ c, title });
  };
  addOwn(look, '대사창 기본 글자 색 (gui.rpy)');
  for (const ch of chars) addOwn(ch.color, `${ch.name} 이름 색`);
  const rows: { name: string; items: Swatch[] }[] = [
    { name: '기본', items: PALETTE.flat().map((c, i) => ({ c, title: i >= 24 ? '회색 ' + c : `${ROW_NAMES[Math.floor(i / 8)]} ${HUES[i % 8]} `.trim() + ' ' + c })) },
    ...(own.length ? [{ name: '이 프로젝트', items: own.slice(0, 8) }] : []),
    ...(readRecent().length ? [{ name: '최근', items: readRecent().map((c) => ({ c, title: '최근에 쓴 색 ' + c })) }] : []),
  ];
  const flat = rows.flatMap((r) => r.items);
  const [cur, setCur] = useState(() => Math.max(0, flat.findIndex((x) => x.c.toLowerCase() === current?.toLowerCase())));

  useEffect(() => grid.current?.focus(), []);

  // 칸 옮기기: 기본 팔레트는 8칸씩 줄, 아래 줄들도 8칸씩
  const onKey = (e: React.KeyboardEvent) => {
    const n = flat.length;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (mv) {
      e.preventDefault();
      setCur((c) => Math.min(n - 1, Math.max(0, c + mv)));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flat[cur]) onPick(flat[cur].c);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  let k = 0;
  return (
    <div className="tb-palette">
      <div className="tb-grid" ref={grid} tabIndex={0} onKeyDown={onKey} title="←↑→↓로 옮기고 Enter로 골라요. Esc는 닫기">
        {rows.map((r) => (
          <div key={r.name} className="tb-prow">
            <span className="tb-pname">{r.name}</span>
            <div className="tb-swatches">
              {r.items.map((s) => {
                const i = k++;
                return (
                  <button
                    key={r.name + s.c}
                    tabIndex={-1}
                    className={'tb-sw' + (i === cur ? ' cur' : '') + (s.c.toLowerCase() === current?.toLowerCase() ? ' on' : '')}
                    style={{ background: s.c }}
                    title={s.title}
                    onMouseEnter={() => setCur(i)}
                    onClick={() => onPick(s.c)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="tb-prow tb-hexrow">
        <input
          className="tb-hex"
          value={hex}
          placeholder="#rrggbb"
          spellCheck={false}
          onChange={(e) => setHex(e.target.value.trim())}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && HEX.test(hex)) (e.preventDefault(), onPick(hex));
            else if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), onClose());
          }}
        />
        <label className="tb-pick" title="직접 고르기">
          <input type="color" value={HEX.test(hex) && hex.length === 7 ? hex : '#ffffff'} onChange={(e) => setHex(e.target.value)} />
          직접 고르기
        </label>
        <button disabled={!HEX.test(hex)} onClick={() => onPick(hex)}>적용</button>
        {current !== undefined && <button onClick={onRemove}>색 빼기</button>}
      </div>
    </div>
  );
}

// 막대 + 숫자 칸: 끄는 동안 값만 보여 주고, 놓을 때(또는 숫자 칸에서 Enter) 한 번만 글에 넣는다 (실행 취소가 한 번으로 묶이게)
// stops가 있으면 막대는 그 값들 사이를 칸칸이 옮긴다 (속도처럼 1 둘레를 촘촘히). 숫자 칸에는 그 사이 값도 적을 수 있다
const fmt = (x: number) => String(Math.round(x * 100) / 100);
function Slide({ cur, def, min, max, step = 1, stops, pre, unit, title, onCommit, onLive }: {
  cur?: number; def: number; min: number; max: number; step?: number; stops?: number[]; pre?: string; unit?: string; title: string;
  onCommit(v: number): void; onLive?(v: number | null): void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [typing, setTypingState] = useState<string | null>(null);
  // 적는 중인 값은 ref에도 둔다: Enter로 넣은 바로 뒤 다시 그리기 전에 blur가 오면 옛 값으로 한 번 더 넣었다(smoke 속도 태그)
  const typingRef = useRef<string | null>(null);
  const setTyping = (x: string | null) => ((typingRef.current = x), setTypingState(x));
  // 놓을 때(keyup·pointerup) 넣고 나면 글 칸으로 포커스가 옮겨 가며 blur가 또 온다. 그때는 이미 넣었으니 ref로 한 번만
  const dragRef = useRef<number | null>(null);
  const v = drag ?? cur ?? def;
  const idx = (x: number) => stops!.reduce((b, s, i) => (Math.abs(s - x) < Math.abs(stops![b] - x) ? i : b), 0);
  const live = (x: number | null) => ((dragRef.current = x), setDrag(x), onLive?.(x));
  const commit = () => {
    const x = dragRef.current;
    if (x === null) return;
    live(null);
    onCommit(x);
  };
  const typed = () => {
    const t = typingRef.current;
    const x = Number((t ?? '').trim().replace(/^[*×x]/, ''));
    setTyping(null);
    if (t?.trim() && Number.isFinite(x)) onCommit(Math.min(max, Math.max(min, x)));
  };
  return (
    <>
      <input
        className="tb-range"
        type="range"
        title={title}
        min={stops ? 0 : min}
        max={stops ? stops.length - 1 : max}
        step={stops ? 1 : step}
        value={stops ? idx(v) : v}
        onChange={(e) => {
          const n = Number(e.target.value);
          live(stops ? stops[n] : n);
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      {pre && <span className="tb-unit">{pre}</span>}
      <input
        className={'tb-num' + (cur !== undefined ? ' on' : '')}
        value={typing ?? fmt(v)}
        title={title + '  (숫자를 적고 Enter)'}
        onFocus={(e) => (setTyping(fmt(v)), e.target.select())}
        onChange={(e) => setTyping(e.target.value)}
        onBlur={() => {
          // Tab·다른 곳 누르기도 적은 값을 넣음 (Esc만 취소). 바뀐 게 없으면 그대로
          const t = typingRef.current;
          if (t !== null && t.trim() !== fmt(v)) typed();
          else setTyping(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.preventDefault(), typed());
          // Esc: 적던 값을 버리고 원래 값으로 (포커스는 그대로. 빼면 BODY로 빠져 버블째 닫힘). 고칠 게 없으면 버블이 Esc를 받음
          else if (e.key === 'Escape' && typingRef.current !== null && typingRef.current.trim() !== fmt(v)) {
            e.preventDefault();
            e.stopPropagation();
            const t = e.currentTarget;
            setTyping(fmt(v));
            requestAnimationFrame(() => t.select());
          }
        }}
      />
      {unit && <span className="tb-unit">{unit}</span>}
    </>
  );
}

// 툴팁: 이름, 넣는 태그, 설명, 견본 글 (TagDemo가 한 글자씩 돌려 보여 줌)
const TIPS: Record<string, Tip> = {
  w: { label: '클릭 대기', code: '{w}', desc: '여기서 클릭할 때까지 기다렸다가 이어서 나와요', demo: '여기서 멈추고{w} 클릭하면 이어져요' },
  w05: { label: '잠깐', code: '{w=0.5}', desc: '여기서 0.5초 쉬었다가 저절로 이어서 나와요. 숫자는 바꿀 수 있어요', demo: '잠깐 쉬었다가{w=0.8} 저절로 이어져요' },
  p: { label: '줄 바꾸며 대기', code: '{p}', desc: '클릭할 때까지 기다리고, 줄을 바꿔서 이어 나와요', demo: '첫 줄이 나오고{p}줄을 바꿔 이어져요' },
  nw: { label: '자동 넘김', code: '{nw}', desc: '글이 다 나오면 클릭 없이 다음 줄로 넘어가요. 글 끝에 넣어요', demo: '다 나오면 기다리지 않고{nw}', next: '다음 줄이 바로 나와요' },
  clear: { label: '지우고 이어서', code: '{clear}', desc: '여기까지 나오면 클릭을 기다리고, 앞 글은 자리는 둔 채 안 보이게 한 뒤 이어서 말해요. 대본에 쓴 줄바꿈·빈칸 그대로 다음 글이 원래 자리(둘째 줄, 셋째 줄 …)에 나와요. 원고에는 같은 화자의 대사 여러 줄로 나눠 내보내요(앞 글은 투명하게 다시 넣음)', demo: '첫 줄이 나오고{clear}\n둘째 줄은 제자리에 나와요' },
  fast: { label: '여기까지 한 번에', code: '{fast}', desc: '이 앞의 글은 한 번에 보이고, 뒤의 글부터 한 글자씩 나와요', demo: '앞은 한 번에 보이고{fast} 여기부터 한 글자씩' },
  vertical: { label: '세로 쓰기', code: 'what_vertical=True', desc: '이 대사 전체를 위에서 아래로 세로로 써요. 줄은 오른쪽에서 왼쪽으로 늘어나요. 게임에서는 pygaki 플러그인이 대사창을 화면 높이로 늘려 세로 줄이 길게 나오게 해요 (대본 편집기 화면에서는 가로로 보여요)' },
  ruby: {
    label: '루비',
    code: '{rb}글{/rb}{rt}읽는 법{/rt}',
    desc: '고른 글 위에 작은 글(읽는 법)을 올려요. 고른 글이 없으면 바로 앞 글자 위에. 루비 글에 커서를 두면 [루비 글] 줄에서 크기와 색을 그 자리에서 정해요. 자리는 pygaki 플러그인이 본문 바로 위로 맞춰요 (견본은 작은 글로만)',
    demo: '{rb}夢{/rb}{rt}꿈{/rt}을 꿨어요',
  },
};
// 속도 막대: 1초에 몇 글자 {cps=N}
const CPS_STOPS = [3, 5, 7, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150];
const RUBY_SIZE_DEF = 14;
const DEMO_BASE = 14; // 견본 글의 보통 속도 (TagDemo DEMO_CPS와 같음)
// 줄 전체 속도(SayStyle.cps) 막대: 0은 한 번에
const LINE_STOPS = [0, ...CPS_STOPS];

// 대사 소리와 줄 속도 (SayStyle.sound, cps): 예전 오른쪽 "대사 소리와 속도" 카드를 글꼴 버블로 합침.
// 글을 고르지 않으면 속도 막대는 줄 전체에, 고르면(또는 {cps} 태그 안이면) 그 글에만 {cps=N}
type SayKey = 'cps' | 'sound' | 'outline' | 'outline_color' | 'shadow' | 'shadow_color' | 'shadow_alpha';
const isSay = (l: Line) => l.type === 'say' || l.type === 'narration';
function putSay(x: Line, k: SayKey, v: SayStyle[SayKey] | undefined) {
  const say: SayStyle = { ...(x.say ?? {}) };
  if (v === undefined) delete say[k];
  else (say as Record<string, unknown>)[k] = v;
  if (Object.keys(say).length) x.say = say;
  else delete x.say;
}

// ── 태그 상자 ──
// 묶음마다 카드 한 장. 카드 안 줄마다 소제목 버블(색은 카드마다 다름)
// extra: 태그 말고 줄 전체에 거는 칸(상자 안 편집의 글 상자 칸). 접어도 늘 보인다
// 카드들은 줄 종류 고르기(LineTypeMenu)와 같은 끈적한 덩어리(liquid-gooey)로 붙는다(세션 92).
// zoom: 캔버스 확대 배율. 끈적 그림 층은 화면 크기로 재므로 캔버스 안에서는 1/zoom으로 되돌려 맞춘다
// fold: 상자 안 편집의 글꼴 버블(세션 94 이름). 처음에는 보라 방울 [⋯]로 접혀 있고, 누르거나 단축키(기본 Alt+↑)로 펼치면 모두 한 덩어리로 보인다(세션 93). Esc로 다시 접힘
// plain: 대사가 아닌 글(앱 [GUI 편집]의 스플래시·UI 글 칸). 글자 모양 태그만 보이고, 대사에만 되는 것(효과·진행·속도·더빙·장평·플래그 값)은 숨긴다.
// bare: 외곽선 색·루비도 숨김. 스플래시 글 칸에서만(써 보니 안 보임, 사용자가 스플래시에서만 빼라고 함 2026-12-16)
// 그 글은 렌파이 글로 그대로 그려져 태그가 늘 켜진 것과 같아서 대본 설정 [텍스트 태그]와 상관없다
export function TagBar({ targetId, className = '', extra, zoom = 1, fold = false, plain = false, bare = false }: { targetId: string; className?: string; extra?: React.ReactNode; zoom?: number; fold?: boolean; plain?: boolean; bare?: boolean }) {
  const tagsOn = useStore((s) => s.project.settings.allowTextTags) || plain;
  const opened = useStore((s) => s.tagBox);
  const root = useRef<HTMLDivElement>(null);
  const arc = useArc(root, () => (fold ? (root.current?.closest('.box') as HTMLElement | null) : null), 'right');
  const out = useReveal(!fold || opened);
  const arcCtx = { arc, out };
  // 세션 106: 상자가 화면 위쪽에 있거나 확대하면 펼친 글꼴 버블 윗줄이 창 위로 넘쳐 툴바 밑에 가려졌다 → 펼쳐 있는 동안
  // 매 프레임 윗변을 재서 툴바 아래(집중 모드면 캔버스 위 끝)보다 위면 그만큼 내린다. 캔버스 확대·이동도 따라감.
  // 내린 값은 root 안 px(캔버스 배율 전)로 translate에 바로 넣는다(다시 그리지 않음, 줄의 y는 안 바뀌어 호 재기와 돌지 않음)
  useEffect(() => {
    const r = root.current;
    if (!fold || !opened || !r) return;
    let shift = 0;
    // 2026-12-19: 오른쪽 칸(.right-panel 카드)이 버블 오른쪽 끝을 가렸다 → 겹치는 동안 캔버스를 칸 위로 올린다(.canvas.tb-up).
    // 왼쪽으로 밀면 고치는 대사 줄을 가려서 안 밂
    const cv = r.closest('.canvas') as HTMLElement | null;
    let up = false;
    let id = 0;
    const tick = () => {
      const rr = r.getBoundingClientRect();
      const z = rr.height / (r.offsetHeight || 1) || 1;
      const bar = document.querySelector('.toolbar')?.getBoundingClientRect();
      const lim = (bar && bar.height > 0 ? bar.bottom : (document.querySelector('.canvas')?.getBoundingClientRect().top ?? 0)) + 8;
      const want = Math.max(0, (lim - (rr.top - shift * z)) / z);
      if (Math.abs(want - shift) > 0.5) {
        shift = want;
        r.style.translate = shift ? `0 ${shift}px` : '';
      }
      // 오른쪽 칸 안의 카드 하나라도 버블과 실제로 겹칠 때만 (칸 자체는 넓고 비어 있는 곳이 많음)
      const over = [...document.querySelectorAll('.right-scroll > *, .right-scroll > .insp > *')].some((c) => {
        const k = c.getBoundingClientRect();
        return k.width > 0 && k.left < rr.right && k.right > rr.left && k.top < rr.bottom && k.bottom > rr.top;
      });
      if (over !== up && cv) cv.classList.toggle('tb-up', (up = over));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      r.style.translate = '';
      cv?.classList.remove('tb-up');
    };
  }, [fold, opened]);
  const flags = useStore((s) => s.project.variables);
  const update = useStore((s) => s.update);
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const [palette, setPalette] = useState<false | 'color' | 'outlinecolor' | 'rubycolor' | 'lineoutline' | 'shadowcolor'>(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null); // 크기 칸에 치는 중인 값
  const [knobsOpen, setKnobsOpen] = useState(readKnobs); // 고른 글에만 효과의 [세부 값]
  const [knob, setKnob] = useState<{ i: number; key: string; v: string } | null>(null); // 세부 값 막대를 끄는 중인 값
  const knobRef = useRef(knob); // 놓은 뒤 blur가 또 와도 한 번만 넣게
  knobRef.current = knob;
  const [tip, setTip] = useState<string | null>(null); // 툴팁을 띄운 단추
  const [liveV, setLiveV] = useState<{ cps?: number; linecps?: number; alpha?: number; k?: number; hscale?: number; ruby?: number }>({}); // 막대를 끄는 중인 값 (툴팁 견본에 바로)
  const tipTimer = useRef<ReturnType<typeof setTimeout>>();
  const media = useGameFolder((f) => f.media);
  const labels = useStore((s) => s.project.labels);
  const voiceOn = useStore((s) => !!s.project.settings.voice);
  const [voicePick, setVoicePick] = useState(false); // 더빙 고르기 창
  const linked = useGameFolder((f) => !!f.name);
  useGameFolder((f) => f.fxSeq); // 효과 목록이 바뀌면 다시 그린다
  const el = () => document.getElementById(targetId) as HTMLTextAreaElement | null;
  // 이 글 칸의 줄 (in-줄id: 상자 안, ed-줄id: 오른쪽 글자 효과 칸)
  const lineId = targetId.replace(/^(in|ed)-/, '');
  const sayBox = useStore((s) => s.project.nodes.find((n) => n.lines.some((x) => x.id === lineId)));
  const sayLine = sayBox?.lines.find((x) => x.id === lineId);
  const setLine = (fn: (x: Line) => void, key?: string) =>
    update((p) => {
      for (const n of p.nodes) {
        const x = n.lines.find((v) => v.id === lineId);
        if (x) return void fn(x);
      }
    }, key);

  // 커서가 움직이면 단추 켜짐을 다시 본다
  useEffect(() => {
    const on = () => document.activeElement?.id === targetId && redraw();
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, [targetId]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => () => clearTimeout(tipTimer.current), []);

  const run = (fn: (text: string, s: number, e: number) => Edit) => {
    const t = el();
    if (!t) return;
    const r = fn(t.value, t.selectionStart, t.selectionEnd);
    if ('error' in r) return setMsg(r.error), t.focus();
    setMsg(null);
    applyTo(t, r);
    redraw();
  };

  // Ctrl+B, I, U (바꿀 수 있음)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.id !== targetId || !tagsOn) return;
      const name = hit(e, 'tagBold') ? 'b' : hit(e, 'tagItalic') ? 'i' : hit(e, 'tagUnderline') ? 'u' : null;
      if (!name) return;
      e.preventDefault();
      e.stopPropagation();
      run((t, s, en) => toggleTag(t, s, en, name));
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [targetId, tagsOn]);

  // 단추를 눌러도 글 칸의 포커스와 고른 곳이 그대로 남게 (입력 칸만 빼고)
  const keep = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    if (!t.closest('input, select, .tb-grid')) e.preventDefault();
  };

  const cls = 'tagbar nodrag nowheel ' + className;
  const goo = { '--lg-unscale': 1 / zoom } as React.CSSProperties;
  if (fold && !opened)
    return (
      <div className={cls + ' tb-folded'} ref={root}>
        <GooPill color="purple" label="↑" tip={`글자 스타일 고치기 · ${keyOf('tagBox')}`} onOpen={() => useStore.setState({ tagBox: true })} />
      </div>
    );
  const extraCard = extra && (
    <TbCard k="extra" className="tb-extra" hue={45}>
      <div className="tb-row">
        <span className="tb-chip">글 상자</span>
        {extra}
      </div>
    </TbCard>
  );
  // 툴팁: 잠깐 올려 두면 뜨고, 벗어나면 닫는다
  const tipOn = (key: string) => ({
    onPointerEnter: () => {
      clearTimeout(tipTimer.current);
      tipTimer.current = setTimeout(() => setTip(key), 350);
    },
    onPointerLeave: () => {
      clearTimeout(tipTimer.current);
      setTip(null);
    },
  });
  const live = (name: 'cps' | 'linecps' | 'alpha' | 'k' | 'hscale' | 'ruby') => (v: number | null) => setLiveV((o) => ({ ...o, [name]: v ?? undefined }));
  // 대사 소리 줄, 줄 전체 속도 줄 (대사·내레이션 줄에서만)
  const say = sayLine && isSay(sayLine) ? sayLine.say ?? {} : null;
  const sayLines = sayBox?.lines.filter(isSay) ?? [];
  const autoCps = say ? lineCps(say, sayLine!.text) : undefined;
  const listen = async (v: string) => {
    const url = (await fileUrl(v)) ?? (await soundUrl(v));
    if (url) new Audio(url).play().catch(() => {});
  };
  const audio = media.audio.map((f) => 'audio/' + f);
  // 더빙 (음성, FEATURE 16): 예전 오른쪽 [음성] 카드의 줄마다 고르기를 글꼴 버블로 옮김 (2026-12-03).
  // 캐릭터 대사·내레이션 모두(FEATURE 40). 처음 고르면 음성 쓰기(settings.voice)를 켠다
  const voiced = !!sayLine && isVoiced(sayLine);
  const vLabel = sayBox ? labels.find((g) => g.id === sayBox.group)?.name ?? '' : '';
  const vIndex = voiceIndex(media.audio);
  const vName = voiced && voiceOn ? voiceName(sayLine!, vLabel) : '';
  const vFile = voiced ? voiceFile(sayLine!, vLabel, vIndex) : { file: null, auto: true };
  const putVoice = (v: string | undefined) => {
    update((p) => {
      if (!p.settings.voice) p.settings.voice = true;
      for (const n of p.nodes) {
        const x = n.lines.find((y) => y.id === lineId);
        if (!x) continue;
        if (v === undefined) delete x.voice;
        else x.voice = v;
      }
    });
    if (!voiceOn) useStore.getState().say('음성 쓰기를 켰어요 (대본 전체). 끄기는 오른쪽 [음성] 카드에서');
  };
  const dubRow = say && (
    <div className="tb-row">
      <span className="tb-chip">더빙</span>
      {voiced && (
        <>
          <button className={'tb-btn vp-open' + (vFile.file ? ' on' : '')} title="음성 파일을 골라요 (듣기 칸이 있는 창)" onClick={() => setVoicePick(true)}>
            🎙 {sayLine!.voice === '' ? '음성 없음' : vFile.file ? vFile.file.split('/').pop() : voiceOn ? '음성 고르기' : '음성 넣기'}
          </button>
          {vFile.file && (
            <button className="tb-btn" title="들어 보기" onClick={() => void listen(vFile.file!)}>▶</button>
          )}
          {voiceOn && sayLine!.voice === undefined && <span className="tb-hint" title="이름 규칙 캐릭터_label_번호 (내레이션은 narrator_label_번호). audio/voice 폴더에 이 이름으로 넣으면 저절로 이어져요">{vFile.file ? '이름대로 ✓' : vName ? `이름대로: ${vName}` : ''}</span>}
          {sayLine!.voice !== undefined && (
            <button className="tb-btn" title="고른 파일을 빼고 이름 규칙(캐릭터_label_번호, 내레이션은 narrator_label_번호)으로 이어요" onClick={() => putVoice(undefined)}>이름대로</button>
          )}
        </>
      )}
      {voicePick && voiced && (
        <VoicePicker
          value={sayLine!.voice}
          autoName={voiceName(sayLine!, vLabel)}
          autoFile={voiceIndex(media.audio).get(voiceName(sayLine!, vLabel)) ?? null}
          who={sayLine!.type === 'say' ? sayLine!.who : NARRATOR}
          onPick={putVoice}
          onClose={() => (setVoicePick(false), setTimeout(() => el()?.focus(), 0))}
        />
      )}
    </div>
  );
  const soundRow = say && (
    <>
    <div className="tb-row">
      <span className="tb-chip">대사 효과음</span>
      <button className={'tb-btn' + ('sound' in say ? '' : ' on')} title="모든 대사가 같이 쓰는 소리를 따라요 (캐릭터 → 게임 처음 값)" onClick={() => 'sound' in say && setLine((x) => putSay(x, 'sound', undefined))}>모든 대사</button>
      <button className={'tb-btn' + ('sound' in say ? ' on' : '')} title="이 대사에만 소리를 정해요" onClick={() => !('sound' in say) && setLine((x) => putSay(x, 'sound', ''))}>이 대사만</button>
      {'sound' in say ? (
        <>
          <select className={'tb-sel' + (say.sound ? ' on' : '')} value={say.sound ?? ''} title="이 대사가 나올 때 글자마다 낼 소리" onChange={(e) => setLine((x) => putSay(x, 'sound', e.target.value))}>
            <option value="">끔 (소리 없음)</option>
            {audio.map((f) => <option key={f} value={f}>{f}</option>)}
            {say.sound && !audio.includes(say.sound) && <option value={say.sound}>{say.sound}</option>}
          </select>
          <button className="tb-btn" disabled={!say.sound} title="들어 보기" onClick={() => say.sound && listen(say.sound)}>▶</button>
        </>
      ) : (
        <span className="tb-hint">캐릭터 → 게임 처음 값</span>
      )}
      {!linked && 'sound' in say && <span className="tb-hint warn-text">pygaki 플러그인 연결을 켜야 내보내요</span>}
    </div>
    {dubRow}
    </>
  );
  // 이 줄의 속도와 소리를 이 상자의 다른 대사·내레이션 줄에도 (이 줄에 없는 값은 그 줄들에서도 지움)
  const toAll = () => {
    if (!say || !sayBox) return;
    const boxId = sayBox.id;
    update((p) => {
      const n = p.nodes.find((x) => x.id === boxId);
      for (const y of n?.lines ?? []) if (isSay(y)) for (const k of ['cps', 'sound'] as SayKey[]) putSay(y, k, say[k]);
    });
    useStore.getState().say('이 대사의 속도와 소리를 이 상자의 모든 대사에 걸었어요');
  };
  const allBtn = say && sayLines.length > 1 && (
    <button className="tb-btn" title="이 대사의 속도와 소리를 이 상자의 다른 대사·내레이션 줄에도 똑같이 걸어요 (↶ 되돌리기로 돌아와요)" onClick={toAll}>
      {`상자의 모든 대사에 (${sayLines.length})`}
    </button>
  );
  const lineSpeed = say && (
    <>
      <span className="tb-slide" {...tipOn('linecps')}>
        <Slide
          key="line"
          cur={say.cps}
          def={autoCps ?? 30}
          min={0}
          max={300}
          stops={LINE_STOPS}
          pre="1초에"
          unit="글자"
          title="이 대사 전체가 1초에 몇 글자로 나올지 (0은 한 번에)"
          onLive={live('linecps')}
          onCommit={(v) => setLine((x) => putSay(x, 'cps', Math.round(v)), 'saycps' + lineId)}
        />
      </span>
      {(liveV.linecps ?? say.cps) === 0 && <span className="tb-hint">한 번에</span>}
      {'cps' in say ? (
        <button className="tb-btn" title="이 대사의 속도를 빼고 캐릭터 → 게임 처음 값을 따라요" onClick={() => setLine((x) => putSay(x, 'cps', undefined))}>보통</button>
      ) : (
        <span className="tb-hint">{autoCps !== undefined ? '등장 효과의 기본값' : '게임 설정'}</span>
      )}
    </>
  );
  const onceTip = say && say.cps === 0 && say.effect && <div className="tb-row"><span className="tb-hint">한 번에 나오고, 등장 효과는 모든 글자에 같이 걸려요. 빠르기는 효과의 "걸리는 시간"으로 정해요.</span></div>;
  if (!tagsOn)
    return (
      <div className={cls + (fold ? ' tb-open' : '')} onMouseDown={keep} ref={root}>
        <ArcCtx.Provider value={arcCtx}>
        <Liquid className="tb-liquid" {...GLASS_GOO} style={goo}>
        {/* 바탕 한 장. 펼칠 때 접힌 보라 방울 자리(왼쪽 아래)에서 부풀어 나온다 */}
        <GlassOne arc={arc} out={out} side="right" from={fold ? 'bl' : undefined} className="tb-one">
        <TbCard k="off" className="tb-off">
          텍스트 태그가 꺼져 있어요. <code>{'{'}</code>가 글자 그대로 나가요.
          <button className="primary" onClick={() => update((p) => void (p.settings.allowTextTags = true))}>켜기</button>
        </TbCard>
        {flags.length > 0 && (
          <TbCard k="flag" hue={28}>
            <div className="tb-row">
              <FlagValuePick flags={flags} onPick={(n) => run((x, s, e) => insertTag(x, s, e, `[${n}]`))} />
            </div>
          </TbCard>
        )}
        {say && (
          <TbCard k="speed" hue={150}>
            {soundRow}
            <div className="tb-row">
              <span className="tb-chip">속도</span>
              {lineSpeed}
              {allBtn}
            </div>
            {onceTip}
          </TbCard>
        )}
        {extraCard}
        </GlassOne>
        </Liquid>
        </ArcCtx.Provider>
      </div>
    );

  const t = el();
  const at = t ? tagsAt(t.value, t.selectionStart, t.selectionEnd) : new Map<string, string>();
  const color = at.get('color');
  const curSize = at.get('size');
  const tog = (name: string, label: React.ReactNode, title: string) => (
    <button className={'tb-btn tb-' + name + (at.has(name) ? ' on' : '')} title={title} onClick={() => run((x, s, e) => toggleTag(x, s, e, name))}>
      {label}
    </button>
  );
  const ins = (tag: string, key: string, pick?: string) => (
    <button className="tb-btn tb-ins" aria-label={TIPS[key].label + '  ' + tag} {...tipOn(key)} onClick={() => run((x, s, e) => insertTag(x, s, e, tag, pick))}>
      {TIPS[key].label}
    </button>
  );
  // 값을 넣거나, 기본값이면 태그를 뺀다
  const putOrDrop = (name: string, what: string, v: string | null) =>
    run((x, s, e) => (v !== null ? setTagValue(x, s, e, name, v) : tagsAt(x, s, e).has(name) ? removeTag(x, s, e, name, what) : { text: x, s, e }));
  const applySize = () => {
    const v = (size ?? '').trim();
    setSize(null);
    if (!v) return el()?.focus();
    if (!SIZE.test(v)) return setMsg('크기는 30, +10, -10, *1.5 처럼 적어요'), el()?.focus();
    run((x, s, e) => setTagValue(x, s, e, 'size', v));
  };
  const pickColor = (c: string) => {
    const name = palette || 'color';
    saveRecent(c);
    setPalette(false);
    // 고르기 창(격자)에 있던 포커스를 글 칸으로 돌려놓는다. 안 그러면 창이 사라지며 포커스가 빠져 버블째 닫힘
    el()?.focus();
    if (name === 'rubycolor') return run((x, s, e) => setRubyStyle(x, s, e, 'color', c));
    // 이 대사 전체의 외곽선·그림자 색 (FEATURE 54). 태그가 아니라 줄 값
    if (name === 'lineoutline') return setLine((x) => putSay(x, 'outline_color', c));
    if (name === 'shadowcolor') return setLine((x) => putSay(x, 'shadow_color', c));
    run((x, s, e) => setTagValue(x, s, e, name, c));
  };
  const outline = at.get('outlinecolor');
  const fxOutl = !!say && outlineEffect(say.effect); // 외곽선 겹을 쓰는 효과면 이 대사의 외곽선·그림자를 못 씀 (FEATURE 54)
  const curFont = at.get('font');
  const curFx = at.get('shader');
  // 고른 글에만 거는 효과: 켜 둔 글자 효과 가운데 외곽선 겹을 쓰는 것(색 잔상 등)은 뺀다. 외곽선은 줄 전체에 걸려서 일부에만 넣을 수 없다
  const partFx = EFFECTS.filter(([n]) => n && !shaderEffect(n)?.outlines.length);
  // 태그 안 효과의 세부 값: {shader=wave:u__amplitude=8}. 막대는 끄는 동안 값만 보여 주고 놓을 때 한 번만 글에 넣는다
  const fxParts = curFx ? parseEffect(curFx) : [];
  const fxSel = fxParts.length === 1 ? fxParts[0].name : curFx; // 목록에는 값을 뗀 이름으로 보인다
  const fxKnobs = fxParts.map((p) => effectKnobs(p.name));
  const fxChanged = fxParts.reduce((n, p) => n + p.args.filter(([k]) => k).length, 0);
  const putKnob = (i: number, key: string, v: string | undefined) => {
    setKnob(null);
    run((x, s, e) => {
      const parts = parseEffect(tagsAt(x, s, e).get('shader'));
      if (!parts[i]) return { error: '효과 태그 안에 있지 않아요' };
      parts[i].args = parts[i].args.filter(([k]) => k !== key);
      if (v !== undefined) parts[i].args.push([key, v]);
      return retag(x, s, e, 'shader', formatEffect(parts) ?? '', '효과');
    });
  };
  const applyKnob = () => {
    const k = knobRef.current;
    if (!k) return;
    knobRef.current = null;
    putKnob(k.i, k.key, k.v);
  };
  const toggleKnobs = () => {
    try {
      localStorage.setItem(KNOBS_KEY, knobsOpen ? '0' : '1');
    } catch {
      /* 이번 창에서만 */
    }
    setKnobsOpen(!knobsOpen);
  };
  // 속도 {cps=N}: 1초에 N글자 (대사 칸의 텍스트 속도와 같은 단위). 예전 {cps=*배}는 그 배율을 따로 알려 준다
  const cpsTag = at.get('cps');
  // 글을 골랐거나 {cps} 태그 안이면 고른 글에만, 아니면 줄 전체 속도
  const partSpeed = !!t && (t.selectionStart !== t.selectionEnd || cpsTag !== undefined);
  const cpsMul = cpsTag?.startsWith('*') ? cpsTag.slice(1) : undefined;
  const cpsFixed = cpsTag !== undefined && !cpsTag.startsWith('*') && Number(cpsTag) >= 0 ? Number(cpsTag) : undefined;
  const ruby = t ? rubyAt(t.value, t.selectionStart, t.selectionEnd) : null;
  const rubySize = ruby?.size !== undefined && /^\d+$/.test(ruby.size) ? Number(ruby.size) : undefined;
  const curAlpha = at.has('alpha') ? Number(at.get('alpha')) : NaN;
  const alphaV = curAlpha >= 0 && curAlpha <= 1 ? curAlpha : undefined;
  const curK = at.has('k') ? Number(at.get('k')) : NaN;
  const kV = Number.isFinite(curK) ? curK : undefined;
  const curH = at.has('hscale') ? Number(at.get('hscale')) : NaN;
  const hV = curH > 0 ? curH : undefined;
  // 막대 툴팁은 지금 값(끄는 중이면 그 값)으로 견본을 돌린다
  const cpsNow = liveV.cps ?? cpsFixed ?? DEMO_BASE;
  const lineNow = liveV.linecps ?? say?.cps ?? autoCps ?? 30;
  const alphaNow = liveV.alpha ?? alphaV ?? 1;
  const kNow = liveV.k ?? kV ?? 0;
  const hNow = liveV.hscale ?? hV ?? 1;
  const slideTips: Record<string, Tip> = {
    cps: { label: '속도', code: `{cps=${fmt(cpsNow)}}`, desc: `고른 글만 1초에 ${fmt(cpsNow)}글자로 나와요. 대사 칸의 텍스트 속도와 같은 단위예요. [보통]을 누르면 태그를 빼요`, demo: `1초에 ${DEMO_BASE}글자로 나오다가 {cps=${cpsNow}}이 부분은 ${fmt(cpsNow)}글자{/cps} 다시 보통` },
    linecps: { label: '이 대사 속도', code: '', desc: `이 대사 전체가 1초에 ${fmt(lineNow)}글자로 나와요${lineNow === 0 ? ' (한 번에)' : ''}. 글을 고르고 움직이면 고른 글에만 {cps=N}을 걸어요. [보통]을 누르면 캐릭터 → 게임 처음 값을 따라요`, demo: lineNow === 0 ? '{fast}이 대사가 한 번에 나와요' : `{cps=${lineNow}}이 대사가 1초에 ${fmt(lineNow)}글자로 나와요{/cps}` },
    alpha: { label: '투명도', code: `{alpha=${fmt(alphaNow)}}`, desc: '고른 글을 흐리게 해요. 왼쪽으로 갈수록 흐려요. 1에 놓으면 태그를 빼요', demo: `보통 글 {alpha=${alphaNow}}흐리게 한 글{/alpha} 보통 글` },
    k: { label: '자간', code: `{k=${fmt(kNow)}}`, desc: '고른 글의 글자 사이를 그만큼(픽셀) 넓혀요. 음수는 좁게. 0에 놓으면 태그를 빼요', demo: `보통 글 {k=${kNow}}자간을 바꾼 글{/k}` },
    hscale: { label: '장평', code: `{hscale=${fmt(hNow)}}`, desc: '고른 글의 글자 너비를 그 배율로 바꿔요. 높이는 그대로예요. 1보다 작으면 좁게, 크면 넓게. 1에 놓으면 태그를 빼요. 대사 글에서만 돼요(pygaki 플러그인)', demo: `보통 글 {hscale=${hNow}}장평을 바꾼 글{/hscale}` },
  };
  const tipInfo = tip ? TIPS[tip] ?? slideTips[tip] : null;

  const palCard = () => palette && (
        <TbCard k="palette" hue={palette === 'color' ? 215 : palette === 'rubycolor' ? 330 : 268}>
          <Palette
            key={palette}
            current={palette === 'color' ? color : palette === 'rubycolor' ? ruby?.color : palette === 'lineoutline' ? say?.outline_color : palette === 'shadowcolor' ? say?.shadow_color : outline}
            onPick={pickColor}
            onRemove={() => {
              const name = palette || 'color';
              setPalette(false);
              el()?.focus();
              if (name === 'rubycolor') return run((x, s, e) => setRubyStyle(x, s, e, 'color', null));
              if (name === 'lineoutline') return setLine((x) => putSay(x, 'outline_color', undefined));
              if (name === 'shadowcolor') return setLine((x) => putSay(x, 'shadow_color', undefined));
              run((x, s, e) => removeTag(x, s, e, name, name === 'color' ? '색' : '외곽선 색'));
            }}
            onClose={() => (setPalette(false), el()?.focus())}
          />
        </TbCard>
  );
  return (
    <div className={cls + (fold ? ' tb-open' : '')} onMouseDown={keep} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setPalette(false), fold && !palette && useStore.setState({ tagBox: false }), el()?.focus())} ref={root}>
      <ArcCtx.Provider value={arcCtx}>
      <Liquid className="tb-liquid" {...GLASS_GOO} style={goo}>
        {/* 바탕 한 장. 펼칠 때 접힌 보라 방울 자리(왼쪽 아래)에서 부풀어 나온다 */}
        <GlassOne arc={arc} out={out} side="right" from={fold ? 'bl' : undefined} className="tb-one">
      <TbCard k="glyph" hue={215}>
        <div className="tb-row">
          <span className="tb-chip">글자</span>
          {tog('b', 'B', `굵게 {b}  ${keyOf('tagBold')}`)}
          {tog('i', 'I', `기울임 {i}  ${keyOf('tagItalic')}`)}
          {tog('u', 'U', `밑줄 {u}  ${keyOf('tagUnderline')}`)}
          {tog('s', 'S', '취소선 {s}')}
          <span className="tb-sep" />
          <button className="tb-btn" title="작게 (크기 -10)" onClick={() => run((x, s, e) => stepSize(x, s, e, -10))}>가−</button>
          <input
            className={'tb-size' + (curSize !== undefined ? ' on' : '')}
            value={size ?? curSize ?? ''}
            placeholder="크기"
            title="크기 {size=}: 30은 그 크기, +10은 더 크게, -10은 더 작게, *1.5는 1.5배. Enter로 적용"
            onFocus={() => setSize(curSize ?? '')}
            onChange={(e) => setSize(e.target.value)}
            onBlur={() => setSize(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.preventDefault(), applySize());
            }}
          />
          <button className="tb-btn" title="크게 (크기 +10)" onClick={() => run((x, s, e) => stepSize(x, s, e, 10))}>가+</button>
          <span className="tb-sep" />
          <button className={'tb-btn tb-color' + (palette === 'color' ? ' on' : '')} title="글자 색 {color=}" onClick={() => setPalette((v) => (v === 'color' ? false : 'color'))}>
            <span className="tb-dot" style={{ background: color ?? 'conic-gradient(#ef4444, #eab308, #22c55e, #0ea5e9, #8b5cf6, #ef4444)' }} />색
          </button>
        </div>
      </TbCard>
      {palette === 'color' && palCard()}
          <TbCard k="font" hue={330}>
            <div className="tb-row">
              <span className="tb-chip">글꼴</span>
              {linked && media.fonts.length ? (
                <select
                  className={'tb-sel' + (curFont !== undefined ? ' on' : '')}
                  value={curFont ?? ''}
                  title="고른 글만 다른 글꼴로 {font=}"
                  onChange={(e) => {
                    const v = e.target.value;
                    run((x, s, en) => (v ? setTagValue(x, s, en, 'font', v) : removeTag(x, s, en, 'font', '글꼴')));
                  }}
                >
                  <option value="">{curFont !== undefined ? '글꼴 태그 빼기' : '글꼴 고르기'}</option>
                  {curFont !== undefined && !media.fonts.includes(curFont) && <option value={curFont}>{curFont} (폴더에 없음)</option>}
                  {media.fonts.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              ) : (
                <span className="tb-hint">{linked ? 'game 폴더나 game/fonts에 글꼴 파일(.ttf, .otf)이 없어요' : '게임 폴더를 연결하면 그 안의 글꼴을 골라요'}</span>
              )}
            </div>
          </TbCard>
          <TbCard k="alpha" hue={268}>
            <div className="tb-row" {...tipOn('alpha')}>
              <span className="tb-chip">투명도</span>
              <Slide cur={alphaV} def={1} min={0} max={1} step={0.05} title="고른 글의 투명도 {alpha=}" onLive={live('alpha')} onCommit={(v) => putOrDrop('alpha', '투명도', v >= 1 ? null : fmt(v))} />
            </div>
            <div className="tb-row" {...tipOn('k')}>
              <span className="tb-chip">자간</span>
              <Slide cur={kV} def={0} min={-10} max={30} step={0.5} unit="px" title="고른 글의 자간 {k=}" onLive={live('k')} onCommit={(v) => putOrDrop('k', '자간', v === 0 ? null : fmt(v))} />
            </div>
            {!plain && <div className="tb-row" {...tipOn('hscale')}>
              <span className="tb-chip">장평</span>
              <Slide cur={hV} def={1} min={0.5} max={2} step={0.05} unit="배" title="고른 글의 장평 {hscale=}" onLive={live('hscale')} onCommit={(v) => putOrDrop('hscale', '장평', v === 1 ? null : fmt(v))} />
            </div>}
            {!bare && say && !fxOutl && (
              <div className="tb-row">
                <span className="tb-chip">외곽선</span>
                <Slide cur={say.outline} def={0} min={0} max={12} unit="px" title="이 대사 전체의 외곽선 굵기. 0이면 외곽선 없음. [게임대로]를 누르면 게임 글자 스타일을 따라요" onCommit={(v) => setLine((x) => putSay(x, 'outline', Math.round(v)))} />
                <button className={'tb-btn tb-color' + (palette === 'lineoutline' ? ' on' : '')} title="이 대사 전체의 외곽선 색" onClick={() => setPalette((v) => (v === 'lineoutline' ? false : 'lineoutline'))}>
                  <span className="tb-dot tb-ring" style={{ borderColor: say.outline_color ?? '#000000' }} />색
                </button>
                {(say.outline !== undefined || say.outline_color !== undefined) && (
                  <button className="tb-btn" title="이 대사의 외곽선 굵기·색을 빼고 게임 글자 스타일대로" onClick={() => setLine((x) => (putSay(x, 'outline', undefined), putSay(x, 'outline_color', undefined)))}>게임대로</button>
                )}
              </div>
            )}
            {!bare && <div className="tb-row">
              <span className="tb-chip">{say ? '고른 글' : '외곽선'}</span>
              <button
                className={'tb-btn tb-color' + (palette === 'outlinecolor' ? ' on' : '')}
                title="고른 글의 외곽선 색 {outlinecolor=}: 외곽선(이 대사의 굵기나 글자 스타일의 외곽선)이 있을 때만 게임에서 보여요. 그림자 색도 같이 바뀌어요"
                onClick={() => setPalette((v) => (v === 'outlinecolor' ? false : 'outlinecolor'))}
              >
                <span className="tb-dot tb-ring" style={{ borderColor: outline ?? 'var(--muted)' }} />외곽선 색
              </button>
            </div>}
            {say && !bare && fxOutl && (
              <div className="tb-row">
                <span className="tb-chip">그림자</span>
                <span className="tb-hint">이 대사의 글자 효과가 외곽선 겹을 써서 외곽선 굵기·그림자는 못 바꿔요</span>
              </div>
            )}
            {say && !bare && !fxOutl && (
              <div className="tb-row">
                <span className="tb-chip">그림자</span>
                <button
                  className={'tb-btn' + (say.shadow ? ' on' : '')}
                  aria-pressed={!!say.shadow}
                  title="이 대사 전체의 글자 뒤에 그림자를 깔아요. 외곽선 굵기만큼 그림자도 두꺼워져요"
                  onClick={() => setLine((x) => {
                    if (x.say?.shadow) for (const k of ['shadow', 'shadow_color', 'shadow_alpha'] as const) putSay(x, k, undefined);
                    else putSay(x, 'shadow', [...SHADOW_DEF]);
                  })}
                >
                  {say.shadow ? '켜짐' : '켜기'}
                </button>
                {say.shadow && (
                  <button className={'tb-btn tb-color' + (palette === 'shadowcolor' ? ' on' : '')} title="그림자 색" onClick={() => setPalette((v) => (v === 'shadowcolor' ? false : 'shadowcolor'))}>
                    <span className="tb-dot" style={{ background: say.shadow_color ?? '#000000' }} />색
                  </button>
                )}
              </div>
            )}
            {say && !bare && !fxOutl && say.shadow && (
              <>
                <div className="tb-row">
                  <span className="tb-chip">불투명도</span>
                  <Slide cur={say.shadow_alpha} def={SHADOW_ALPHA} min={0} max={1} step={0.05} title="그림자 불투명도 (0 안 보임 ~ 1 진하게)" onCommit={(v) => setLine((x) => putSay(x, 'shadow_alpha', Math.abs(v - SHADOW_ALPHA) < 0.001 ? undefined : Math.round(v * 100) / 100))} />
                </div>
                <div className="tb-row">
                  <span className="tb-chip">가로</span>
                  <Slide cur={say.shadow[0]} def={SHADOW_DEF[0]} min={-20} max={20} unit="px" title="그림자 가로 거리 (오른쪽이 +)" onCommit={(v) => setLine((x) => putSay(x, 'shadow', [Math.round(v), x.say?.shadow?.[1] ?? SHADOW_DEF[1]]))} />
                </div>
                <div className="tb-row">
                  <span className="tb-chip">세로</span>
                  <Slide cur={say.shadow[1]} def={SHADOW_DEF[1]} min={-20} max={20} unit="px" title="그림자 세로 거리 (아래가 +)" onCommit={(v) => setLine((x) => putSay(x, 'shadow', [x.say?.shadow?.[0] ?? SHADOW_DEF[0], Math.round(v)]))} />
                </div>
              </>
            )}
          </TbCard>
      {(palette === 'lineoutline' || palette === 'shadowcolor') && palCard()}
      {palette === 'outlinecolor' && palCard()}
          {!plain && <TbCard k="fx" hue={330}>
            <div className="tb-row">
              <span className="tb-chip">효과</span>
              <select
                className={'tb-sel' + (curFx !== undefined ? ' on' : '')}
                value={fxSel ?? ''}
                title="고른 글에만 등장 효과 {shader=}: 줄의 다른 글자는 줄의 효과(없으면 한 글자씩 나오기)로 나와요. 효과를 고르면 [세부 값]에서 막대로 고쳐요"
                onChange={(e) => {
                  const v = e.target.value;
                  run((x, s, en) => (v ? setTagValue(x, s, en, 'shader', v) : removeTag(x, s, en, 'shader', '효과')));
                }}
              >
                <option value="">{curFx !== undefined ? '효과 태그 빼기' : '고른 글에만 효과'}</option>
                {fxSel !== undefined && !partFx.some(([n]) => n === fxSel) && <option value={fxSel}>{fxSel}</option>}
                {partFx.map(([n, label]) => <option key={n} value={n}>{label}</option>)}
              </select>
              {fxKnobs.some((k) => k.length > 0) && (
                <button className={'tb-btn tb-knobs-btn' + (knobsOpen ? ' on' : '')} title="이 태그 효과의 세부 값을 막대로 고쳐요 ({shader=이름:u__값=3})" onClick={toggleKnobs}>
                  세부 값{fxChanged ? ` (${fxChanged})` : ''}
                </button>
              )}
            </div>
            {knobsOpen && fxParts.map((p, i) => fxKnobs[i].length > 0 && (
              <div className="fx-knobs tb-knobs" key={i + p.name}>
                {fxParts.length > 1 && <span className="tb-hint">{EFFECTS.find(([n]) => n === p.name)?.[1] ?? p.name}</span>}
                {fxKnobs[i].map((k) => {
                  const set = p.args.find(([key]) => key === k.key)?.[1];
                  const drag = knob && knob.i === i && knob.key === k.key ? knob.v : undefined;
                  const v = drag ?? set ?? k.def;
                  return (
                    <label key={k.key} className={set !== undefined ? 'set' : ''}>
                      <span className="fx-kn" title={k.label + ' · ' + k.key}>{k.label}</span>{k.r86 && <span className="fx-86" title={R86_TIP}>8.6</span>}
                      {k.kind === 'color' ? (
                        <ColorKnob value={v.slice(0, 7)} onPick={(c) => putKnob(i, k.key, c)} />
                      ) : k.toggle ? (
                        <input type="checkbox" checked={knobNum(v) !== 0} onChange={(e) => putKnob(i, k.key, e.target.checked ? '1.0' : undefined)} />
                      ) : (
                        <>
                          {k.dial ? (
                            <AngleDial value={knobNum(v)} dir={k.dial} title={k.label} onChange={(n) => setKnob({ i, key: k.key, v: knobText(k, n) })} onCommit={applyKnob} />
                          ) : (
                            <input
                              type="range"
                              min={k.min}
                              max={k.max}
                              step={k.step}
                              value={knobNum(v)}
                              data-knob={k.key}
                              onChange={(e) => setKnob({ i, key: k.key, v: knobText(k, Number(e.target.value)) })}
                              onPointerUp={applyKnob}
                              onKeyUp={applyKnob}
                              onBlur={applyKnob}
                            />
                          )}
                          <span className="fx-kv">{knobNum(v)}</span>
                        </>
                      )}
                      <button className="fx-x" style={{ visibility: set !== undefined ? 'visible' : 'hidden' }} title="기본값으로" onClick={(e) => (e.preventDefault(), putKnob(i, k.key, undefined))}>↺</button>
                    </label>
                  );
                })}
              </div>
            ))}
          </TbCard>}
      {!plain && <>
      <TbCard k="prog" hue={28}>
        <div className="tb-row">
          <span className="tb-chip">진행</span>
          {ins('{w}', 'w')}
          {ins('{w=0.5}', 'w05', '0.5')}
          {ins('{p}', 'p')}
          {ins('{nw}', 'nw')}
          {ins('{fast}', 'fast')}
          {ins('{clear}', 'clear')}
          {say && sayLine && !(sayLine.type === 'narration' && sayLine.extend) && (
            <>
              <span className="tb-sep" />
              <button
                className={'tb-btn' + (sayLine.keep ? ' on' : '')}
                aria-pressed={!!sayLine.keep}
                title="이 대사를 상자가 끝날 때까지 화면에 남겨요. 다음 대사가 나와도 그 자리에 등장 효과의 끝 모습 그대로 있어요 (원고 retain=True)"
                onClick={() => setLine((x) => (x.keep ? delete x.keep : (x.keep = true)))}
              >
                📌 상자 끝까지
              </button>
            </>
          )}
          {flags.length > 0 && (
            <>
              <span className="tb-sep" />
              <FlagValuePick flags={flags} onPick={(n) => run((x, s, e) => insertTag(x, s, e, `[${n}]`))} />
            </>
          )}
        </div>
      </TbCard>
      <TbCard k="speed" hue={150}>
        {soundRow}
        {lineSpeed && !partSpeed ? (
          <div className="tb-row">
            <span className="tb-chip">속도</span>
            {lineSpeed}
            {allBtn}
            <span className="tb-hint" title="글을 고르고 막대를 움직이면 고른 글에만 {cps=N} 태그를 걸어요">이 대사 전체</span>
          </div>
        ) : (
        <div className="tb-row">
          <span className="tb-chip">속도</span>
          <span className="tb-slide" {...tipOn('cps')}>
            <Slide
              key="part"
              cur={cpsFixed}
              def={20}
              min={1}
              max={300}
              stops={CPS_STOPS}
              pre="1초에"
              unit="글자"
              title="고른 글만 1초에 몇 글자로 나올지 {cps=N}"
              onLive={live('cps')}
              onCommit={(v) => putOrDrop('cps', '속도', String(Math.round(v)))}
            />
          </span>
          {cpsMul !== undefined && <span className="tb-hint" title="예전 배율 태그 {cps=*배}. 막대를 움직이면 1초에 몇 글자로 바뀌어요">보통의 {cpsMul}배</span>}
          {at.has('cps') && <button className="tb-btn" title="속도 태그 빼기" onClick={() => run((x, s, e) => removeTag(x, s, e, 'cps', '속도'))}>보통</button>}
          {lineSpeed && <span className="tb-hint" title="글을 고르지 않으면 막대가 이 대사 전체 속도를 정해요">고른 글만</span>}
        </div>
        )}
        {onceTip}
      </TbCard>
      </>}
          {!bare && <TbCard k="insert" hue={188}>
            <div className="tb-row">
              <span className="tb-chip">특수</span>
              <button className="tb-btn tb-ins" aria-label="루비" {...tipOn('ruby')} onClick={() => (run((x, s, e) => insertRuby(x, s, e, '읽는 법')), setMsg(RUBY_NOTE))}>루비</button>
              {say && (
                <button
                  className={'tb-btn' + (say.vertical ? ' on' : '')}
                  aria-pressed={!!say.vertical}
                  {...tipOn('vertical')}
                  onClick={() => setLine((x) => {
                    const v: SayStyle = { ...(x.say ?? {}) };
                    if (v.vertical) delete v.vertical;
                    else v.vertical = true;
                    if (Object.keys(v).length) x.say = v;
                    else delete x.say;
                  })}
                >
                  세로 쓰기
                </button>
              )}
            </div>
          </TbCard>}
      {ruby && !bare && (
        <TbCard k="ruby" hue={330}>
          <div className="tb-row">
            <span className="tb-chip">루비 글</span>
            <span className="tb-slide">
              <Slide
                cur={rubySize}
                def={RUBY_SIZE_DEF}
                min={6}
                max={60}
                unit="크기"
                title="루비 글 크기 {rt}{size=N}…{/rt}. 비워 두면 본문의 절반"
                onLive={live('ruby')}
                onCommit={(v) => run((x, s, e) => setRubyStyle(x, s, e, 'size', String(Math.round(v))))}
              />
            </span>
            <button className={'tb-btn tb-color' + (palette === 'rubycolor' ? ' on' : '')} title="루비 글 색 {rt}{color=}…{/rt}" onClick={() => setPalette((v) => (v === 'rubycolor' ? false : 'rubycolor'))}>
              <span className="tb-dot" style={{ background: ruby.color ?? 'conic-gradient(#ef4444, #eab308, #22c55e, #0ea5e9, #8b5cf6, #ef4444)' }} />색
            </button>
            {(ruby.size !== undefined || ruby.color !== undefined) && (
              <button className="tb-btn" title="루비 글의 크기·색을 빼고 기본으로 (본문의 절반 크기)" onClick={() => run((x, s, e) => {
                const r = setRubyStyle(x, s, e, 'size', null);
                return 'error' in r ? r : setRubyStyle(r.text, r.s, r.e, 'color', null);
              })}>기본</button>
            )}
          </div>
        </TbCard>
      )}
      {palette === 'rubycolor' && palCard()}
      {extraCard}
      {msg && <TbCard k="msg" className="tb-msg">{msg}</TbCard>}
      </GlassOne>
      </Liquid>
      </ArcCtx.Provider>
      {tipInfo && (
        <div className="tb-tip">
          <div className="tb-tip-head">
            <b>{tipInfo.label}</b>
            {tipInfo.code && <code>{tipInfo.code}</code>}
          </div>
          <div className="tb-tip-desc">{tipInfo.desc}</div>
          {tipInfo.demo && <TagDemo text={tipInfo.demo} next={tipInfo.next} />}
        </div>
      )}
    </div>
  );
}

// 대사에 플래그 값 넣기 [이름]: 게임에서 그때 값이 보임 (글은 처음 값, 켜짐/꺼짐은 True/False)
function FlagValuePick({ flags, onPick }: { flags: Flag[]; onPick: (name: string) => void }) {
  return (
    <select
      className="tb-sel tb-sel-s"
      value=""
      title="플래그 값 [이름]: 커서 자리에 넣으면 게임에서 그때의 값이 보여요 (예: 호감도 [love])"
      onChange={(e) => e.target.value && onPick(e.target.value)}
    >
      <option value="">플래그 값</option>
      {flags.map((f) => <option key={f.id} value={f.name}>{f.name}{f.note ? ` (${f.note})` : ''}</option>)}
    </select>
  );
}

// 묶음 한 칸. 세션 93부터 칸마다 덩어리를 따로 두지 않고 한 장(TbOne)에 모아, 폭이 달라 생기던 요철 없이 둥근 덩어리 하나가 된다
function TbCard({ k, className = '', children }: { k: string; hue?: number; className?: string; children: React.ReactNode }) {
  const a = useContext(ArcCtx);
  return (
    <div className={'tb-sec ' + className} data-arc={k} style={arcRow(a.arc, k)}>
      {children}
    </div>
  );
}
const ArcCtx = createContext<{ arc: Arc; out: boolean }>({ arc: NO_ARC, out: true });

