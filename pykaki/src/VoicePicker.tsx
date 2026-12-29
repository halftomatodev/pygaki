// 대사 줄의 더빙(음성) 고르기 창 (2026-12-03 사용자). 그림 고르기 창(ImagePicker.tsx)과 같은 틀에
// 오른쪽 듣기 칸(소리 모양, 재생·멈춤, 넘겨 듣기)을 붙였다. 연결한 게임 폴더 game/audio의 소리 파일을 보여 준다.
// 위쪽 막대: 찾기 칸, 캐릭터 드롭다운(이름이 "캐릭터_"로 시작하는 파일만), [🎙 voice 폴더만] 토글, [📂 파일 고르기].
// 맨 위 두 줄은 [이름대로 잇기](이름 규칙 캐릭터_label_번호, 내레이션은 narrator_label_번호로 저절로)와 [음성 없음].
// 한 번 누르면 고르고 들려 주고, 두 번 누르거나 Enter·[넣기]로 넣는다. Space 듣기·멈춤, Esc 닫기
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { soundUrl, useGameFolder } from './gameFolder';
import { useStore } from './store';
import { desktop } from './desktop';
import { pickGameFile } from './StageCards';
import { NARRATOR, VOICE_DIR } from './voice';

const SND = /\.(ogg|opus|mp3|wav|flac)$/i;
const AUTO = '\u0000auto'; // [이름대로 잇기] 줄
const NONE = '\u0000none'; // [음성 없음] 줄
const ONLY_KEY = 'pygaki.voicePickerOnly';

// 지금 고른 줄: undefined = 이름대로, '' = 음성 없음, 그 밖 = audio 기준 파일
export function VoicePicker({ value, autoName, autoFile, who, onPick, onClose }: {
  value: string | undefined;
  autoName: string; // 이름 규칙으로 찾는 이름 (예: mina_ward_012). 번호가 없으면 ''
  autoFile: string | null; // 그 이름으로 찾은 파일
  who?: string;
  onPick(v: string | undefined): void;
  onClose(): void;
}) {
  const audio = useGameFolder((s) => s.media.audio);
  const linked = useGameFolder((s) => !!s.name);
  const chars = useStore((s) => s.project.characters);
  const sounds = useMemo(() => audio.filter((f) => SND.test(f)), [audio]);
  const hasVoiceDir = sounds.some((f) => f.toLowerCase().startsWith(VOICE_DIR));
  const [only, setOnly] = useState(() => hasVoiceDir && localStorage.getItem(ONLY_KEY) !== '0');
  const [q, setQ] = useState('');
  const [char, setChar] = useState(who && sounds.some((f) => base(f).startsWith(who.toLowerCase() + '_')) ? who : '');
  const [cur, setCur] = useState<string>(value === undefined ? AUTO : value === '' ? NONE : value);
  const search = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const player = useRef<Player>(null);

  useLayoutEffect(() => search.current?.focus(), []);
  useEffect(() => {
    try {
      localStorage.setItem(ONLY_KEY, only ? '1' : '0');
    } catch {
      /* 이번 창에서만 */
    }
  }, [only]);

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return sounds.filter((f) => {
      const low = f.toLowerCase();
      if (only && !low.startsWith(VOICE_DIR)) return false;
      if (char && !base(f).startsWith(char.toLowerCase() + '_')) return false;
      return words.every((w) => low.includes(w));
    });
  }, [sounds, q, only, char]);
  const rows = [AUTO, NONE, ...list];
  useLayoutEffect(() => {
    body.current?.querySelector(`[data-name="${CSS.escape(cur)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cur]);

  // 듣기 칸에 보일 파일: [이름대로]면 그 이름으로 찾은 파일
  const curFile = cur === AUTO ? autoFile : cur === NONE ? null : cur;
  const pick = (k: string) => {
    onPick(k === AUTO ? undefined : k === NONE ? '' : k);
    onClose();
  };
  const choose = (k: string, play: boolean) => {
    setCur(k);
    if (play) player.current?.play(k === AUTO ? autoFile : k === NONE ? null : k);
  };
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // 창은 body에 그리지만 React 이벤트는 줄·상자로 올라간다
    if (e.key === 'Escape') {
      e.preventDefault();
      return onClose();
    }
    if (e.nativeEvent.isComposing) return;
    const i = Math.max(0, rows.indexOf(cur));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const k = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))];
      choose(k, false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(cur);
    } else if (e.key === ' ' && ((e.target as HTMLElement).tagName !== 'INPUT' || !q || e.ctrlKey)) {
      // 찾기 칸이 비었거나 Ctrl+Space면 듣기 (찾는 말 사이 띄어쓰기는 그대로)
      e.preventDefault();
      player.current?.toggle(curFile);
    }
  };
  const fromFile = () =>
    void pickGameFile('sound').then((rel) => {
      if (!rel) return;
      pick(rel.replace(/^audio\//, ''));
    });

  const hasChar = (id: string) => sounds.some((f) => base(f).startsWith(id.toLowerCase() + '_'));
  const empty = !linked
    ? '프로젝트를 연결하면 game/audio 폴더의 소리가 여기 나와요.'
    : !sounds.length
      ? 'audio 폴더에 소리 파일(ogg, mp3, wav…)이 없어요.'
      : only && !hasVoiceDir
        ? 'audio/voice 폴더에 소리가 없어요. [voice 폴더만]을 끄면 다른 소리도 보여요.'
        : '찾는 소리가 없어요.';

  return createPortal(
    <div
      className="modal-bg ip-bg"
      onMouseDown={(e) => (e.stopPropagation(), e.target === e.currentTarget && onClose())}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="modal ip-modal vp-modal nodrag" role="dialog" tabIndex={-1} style={{ outline: 'none' }} aria-label="음성 고르기" onKeyDown={onKey}>
        <div className="ip-bar">
          <h3>더빙 고르기</h3>
          <input ref={search} className="ip-search" value={q} placeholder="찾기 (파일 이름)" onChange={(e) => setQ(e.target.value)} aria-label="음성 찾기" />
          <select className={'ip-who' + (char ? ' on' : '')} value={char} onChange={(e) => setChar(e.target.value)} title='캐릭터를 고르면 이름이 "캐릭터_"로 시작하는 파일만 보여요' aria-label="캐릭터">
            <option value="">모든 캐릭터</option>
            <option value={NARRATOR} disabled={!hasChar(NARRATOR)}>
              내레이션 (narrator_)
              {hasChar(NARRATOR) ? '' : ' (파일 없음)'}
            </option>
            {chars.map((c) => (
              <option key={c.id} value={c.id} disabled={!hasChar(c.id)}>
                {c.name}
                {hasChar(c.id) ? '' : ' (파일 없음)'}
              </option>
            ))}
          </select>
          <button type="button" className={'ip-toggle' + (only ? ' on' : '')} aria-pressed={only} onClick={() => setOnly(!only)} title="audio/voice 폴더의 소리만 보여요. 끄면 audio 폴더의 모든 소리">
            🎙 voice 폴더만
          </button>
          {desktop?.pickFile && (
            <button type="button" className="ip-file" onClick={fromFile} title="탐색기 창에서 소리 파일을 골라요">
              📂 파일 고르기
            </button>
          )}
          <button type="button" className="ip-x" onClick={onClose} title="닫기 (Esc)" aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="vp-main">
          <div ref={body} className="ip-body vp-list" role="listbox" aria-label="음성 파일">
            <Row k={AUTO} cur={cur} on={value === undefined} onChoose={choose} onPick={pick} label="이름대로 잇기" sub={autoName ? `${autoName} · ${autoFile ? '✓ ' + autoFile : '파일 없음'}` : '대사에 번호가 매겨지면 이름 규칙으로 이어요'} />
            <Row k={NONE} cur={cur} on={value === ''} onChoose={choose} onPick={pick} label="음성 없음" sub="이 대사에는 음성을 안 틀어요" />
            {!list.length && <p className="tip ip-empty">{empty}</p>}
            {list.length > 0 && <h4 className="ip-head">{only ? 'audio/voice' : 'audio'} <span>{list.length}</span></h4>}
            {list.map((f) => (
              <Row key={f} k={f} cur={cur} on={value === f} onChoose={choose} onPick={pick} label={base(f, true)} sub={dirOf(f)} />
            ))}
          </div>
          <Player ref={player} file={curFile} title={cur === AUTO ? '이름대로 잇기' : cur === NONE ? '음성 없음' : base(cur, true)} onPick={() => pick(cur)} picked={cur === (value === undefined ? AUTO : value === '' ? NONE : value)} />
        </div>
        <div className="ip-help">↑↓ 고르기 · 누르면 듣기 · 두 번 누르기·Enter 넣기 · Space 듣기/멈춤 · Esc 닫기{value ? ` · 지금: ${value}` : ''}</div>
      </div>
    </div>,
    document.body,
  );
}

// 파일 이름(확장자 뺌, 소문자) / 보일 이름
function base(f: string, keepCase = false) {
  const n = f.split('/').pop()!.replace(SND, '');
  return keepCase ? n : n.toLowerCase();
}
const dirOf = (f: string) => 'audio/' + f.split('/').slice(0, -1).join('/');

function Row({ k, cur, on, label, sub, onChoose, onPick }: { k: string; cur: string; on: boolean; label: string; sub: string; onChoose(k: string, play: boolean): void; onPick(k: string): void }) {
  return (
    <button
      type="button"
      role="option"
      data-name={k}
      aria-selected={k === cur}
      className={'ip-item vp-row' + (k === cur ? ' cur' : '') + (on ? ' on' : '')}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onChoose(k, true)}
      onDoubleClick={() => onPick(k)}
      title={k.startsWith('\u0000') ? label : 'audio/' + k}
    >
      <span className="vp-ico">{k === NONE ? '∅' : k === AUTO ? '⚙' : '♪'}</span>
      <span className="ip-label">{label}</span>
      <span className="ip-code vp-sub">{sub}</span>
      {on && <em className="ip-tag">지금</em>}
    </button>
  );
}

// 오른쪽 듣기 칸: 소리 모양(파형), 재생·멈춤, 누른 곳부터 듣기
// [더빙] 탭(DubView.tsx)도 같이 쓴다: onPick이 없으면 [넣기] 단추를 안 보이고, onEnded·onPlaying으로 이어 듣기
export type Player = { play(file: string | null): void; toggle(file: string | null): void; stop(): void };
const peaksCache = new Map<string, { peaks: number[]; dur: number }>();
export const Player = forwardRef<
  Player,
  { file: string | null; title: string; sub?: string; picked?: boolean; onPick?(): void; onEnded?(): void; onPlaying?(file: string | null): void; empty?: string; children?: React.ReactNode }
>(function Player({ file, title, sub, picked, onPick, onEnded, onPlaying, empty, children }, ref) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const loaded = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [missing, setMissing] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ended = useRef(onEnded);
  ended.current = onEnded;
  const told = useRef(onPlaying);
  told.current = onPlaying;
  useEffect(() => told.current?.(playing ? loaded.current : null), [playing]);

  const stop = () => {
    audio.current?.pause();
    setPlaying(false);
  };
  // 파일을 소리 칸에 올린다 (같은 파일이면 그대로)
  const load = async (f: string) => {
    if (loaded.current === f && audio.current) return audio.current;
    stop();
    const url = await soundUrl(f);
    if (!url) return null;
    const a = new Audio(url);
    a.ontimeupdate = () => setPos(a.currentTime);
    a.onloadedmetadata = () => setDur(a.duration || 0);
    a.onended = () => (setPlaying(false), setPos(0), ended.current?.());
    a.onpause = () => setPlaying(false);
    a.onplay = () => setPlaying(true);
    audio.current = a;
    loaded.current = f;
    return a;
  };
  useImperativeHandle(ref, () => ({
    play: (f) => void (f && load(f).then((a) => a && ((a.currentTime = 0), a.play().catch(() => {})))),
    toggle: (f) => {
      if (!f) return;
      if (playing && loaded.current === f) return stop();
      void load(f).then((a) => a?.play().catch(() => {}));
    },
    stop,
  }));
  useEffect(() => () => audio.current?.pause(), []);

  // 고른 파일이 바뀌면 소리 모양을 새로 그린다 (재생은 누를 때만)
  useEffect(() => {
    setPos(0);
    setPeaks(null);
    setMissing(false);
    if (loaded.current !== file) {
      audio.current?.pause();
      setPlaying(false);
      setDur(0);
    }
    if (!file) return;
    let live = true;
    const had = peaksCache.get(file);
    if (had) return void (setPeaks(had.peaks), setDur(had.dur));
    (async () => {
      const url = await soundUrl(file);
      if (!url) return live && setMissing(true);
      try {
        const buf = await (await fetch(url)).arrayBuffer();
        const ctx = new OfflineAudioContext(1, 1, 44100);
        const data = await ctx.decodeAudioData(buf);
        const ch = data.getChannelData(0);
        const n = 90;
        const step = Math.max(1, Math.floor(ch.length / n));
        const ps: number[] = [];
        for (let i = 0; i < n; i++) {
          let m = 0;
          for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 16) m = Math.max(m, Math.abs(ch[j]));
          ps.push(m);
        }
        const top = Math.max(0.01, ...ps);
        const v = { peaks: ps.map((x) => x / top), dur: data.duration };
        peaksCache.set(file, v);
        if (live) setPeaks(v.peaks), setDur(v.dur);
      } catch {
        if (live) setPeaks([]);
      }
    })();
    return () => void (live = false);
  }, [file]);

  // 소리 모양 그리기: 들은 곳까지는 진한 색
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const k = window.devicePixelRatio || 1;
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d')!;
    g.scale(k, k);
    g.clearRect(0, 0, w, h);
    const css = getComputedStyle(c);
    const on = css.getPropertyValue('--accent').trim() || '#7c5cff';
    const off = css.getPropertyValue('--line').trim() || '#ccc';
    const ps = peaks?.length ? peaks : new Array(90).fill(0.06);
    const bw = w / ps.length;
    const done = dur ? pos / dur : 0;
    ps.forEach((p, i) => {
      const bh = Math.max(2, p * (h - 6));
      g.fillStyle = (i + 0.5) / ps.length <= done ? on : off;
      g.fillRect(i * bw + 1, (h - bh) / 2, Math.max(1, bw - 2), bh);
    });
  }, [peaks, pos, dur]);

  const seek = async (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!file || !dur) return;
    const r = e.currentTarget.getBoundingClientRect();
    const a = await load(file);
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur;
    setPos(a.currentTime);
    a.play().catch(() => {});
  };
  const t = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return (
    <div className="vp-play">
      <div className="vp-title">{title}</div>
      {sub && <div className="vp-text">{sub}</div>}
      <code className="vp-path">{file ? 'audio/' + file : ' '}</code>
      <canvas ref={canvas} className={'vp-wave' + (file ? '' : ' off')} onClick={seek} title={file ? '누른 곳부터 들어요' : ''} />
      <div className="vp-time">
        {t(pos)} / {t(dur)}
      </div>
      <div className="vp-btns">
        <button type="button" className="vp-pp" disabled={!file || missing} onClick={() => file && (playing ? stop() : void load(file).then((a) => a?.play().catch(() => {})))} title="듣기·멈춤 (Space)">
          {playing ? '❚❚ 멈춤' : '▶ 듣기'}
        </button>
        {onPick && (
          <button type="button" className="primary" onClick={onPick} title="이 대사에 넣어요 (Enter)">
            {picked ? '그대로 두기' : '넣기'}
          </button>
        )}
      </div>
      {missing && <p className="tip warn-text">파일을 못 찾았어요.</p>}
      {!file && <p className="tip">{empty ?? (title === '음성 없음' ? '이 대사는 음성 없이 나가요.' : '이름 규칙에 맞는 파일이 아직 없어요. audio/voice 폴더에 그 이름으로 넣으면 저절로 이어져요.')}</p>}
      {children}
    </div>
  );
});
