// [더빙] 화면 (데스크톱 앱만, 2026-12-03 사용자): 대본 전체의 대사 음성을 한 곳에서 보고 듣고 관리한다.
// 왼쪽: 전체 / label별 / 캐릭터별(내레이션 포함) 고르기, 아래 voice 폴더의 [안 쓰는 파일].
// 가운데: 대사 표 (번호, 화자, 대사 글, 파일, 상태, ▶ 하나만 듣기). [▶ 이어 듣기]는 보이는 차례대로 파일 있는 대사를 틀고 지금 줄을 밝힌다.
// 오른쪽: 고른 대사의 글과 듣기 칸(VoicePicker의 Player), 파일 넣기·이름 맞추기·안 쓰는 파일로 잇기·휴지통으로·대본에서 보기.
// 파일은 game/audio/voice 안만 바꾼다 (앱 main.cjs voiceTrash, voiceRename, voicePut). 지우기는 휴지통으로, 매번 묻는다.
// [번호 다시 매기기]는 이름대로 이어진 파일 이름도 새 번호로 같이 바꾼다 (voice.ts renumberRenames)
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './store';
import { scanFolder, useGameFolder } from './gameFolder';
import { desktop } from './desktop';
import { useLive } from './showpyLive';
import { Player } from './VoicePicker';
import type { BoxNode, Line, Project } from './types';
import { assignVoiceNos, isVoiced, NARRATOR, renumberRenames, VOICE_DIR, voiceFile, voiceIndex, voiceName, voiceOrder } from './voice';

const SND = /\.(ogg|opus|mp3|wav|flac)$/i;
const ALL = '\u0000all';
const UNUSED = '\u0000unused';

type Row = { l: Line; box: BoxNode; label: string; who: string; name: string; file: string | null; auto: boolean; state: 'auto' | 'chosen' | 'none' | 'missing' };

const plain = (t: string) => t.replace(/\{[^{}]*\}/g, '').replace(/\s+/g, ' ').trim();
const pad = (n?: number) => (n ? String(n).padStart(3, '0') : '—');
const fileBase = (f: string) => f.split('/').pop()!;
const inVoice = (f: string) => f.toLowerCase().startsWith(VOICE_DIR);
const gameRel = (f: string) => 'game/audio/' + f; // audio 기준 → 프로젝트 기준
const STATE_TEXT = { auto: '✓ 이어짐', chosen: '✓ 고름', none: '음성 없음', missing: '파일 없음' } as const;
const STATE_TIP = {
  auto: '이름 규칙(캐릭터_label_번호)으로 voice 폴더의 파일이 이어졌어요',
  chosen: '대사에 파일을 직접 골라 넣었어요',
  none: '이 대사는 음성 없이 나가요',
  missing: '이름 규칙에 맞는 파일이 아직 없어요',
} as const;

function rowsOf(p: Project, index: Map<string, string>): Row[] {
  const out: Row[] = [];
  for (const { label, box } of voiceOrder(p))
    for (const l of box.lines) {
      if (!isVoiced(l)) continue;
      const v = voiceFile(l, label, index);
      const who = (l.type === 'say' && l.who) || NARRATOR;
      out.push({ l, box, label, who, name: voiceName(l, label), file: v.file, auto: v.auto, state: l.voice === '' ? 'none' : !v.file ? 'missing' : v.auto ? 'auto' : 'chosen' });
    }
  return out;
}

async function rescan() {
  await scanFolder().catch(() => {});
}
const fail = (e: any) => alert('파일을 바꾸지 못했어요: ' + (e?.message ?? e));

export function DubView() {
  const project = useStore((s) => s.project);
  const update = useStore((s) => s.update);
  const say = useStore((s) => s.say);
  const audio = useGameFolder((s) => s.media.audio);
  const linked = useGameFolder((s) => !!s.name);
  const on = !!project.settings.voice;
  const index = useMemo(() => voiceIndex(audio), [audio]);
  const rows = useMemo(() => (on ? rowsOf(project, index) : []), [project, index, on]);
  const charName = (id: string) => (id === NARRATOR ? '내레이션' : project.characters.find((c) => c.id === id)?.name ?? id);

  // 어느 것을 볼지: 전체, label 이름("l:…"), 캐릭터("c:…"), 안 쓰는 파일
  const [pick, setPick] = useState(ALL);
  const [q, setQ] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [cur, setCur] = useState<string | null>(null); // 고른 대사 줄 id
  const [curFile, setCurFile] = useState<string | null>(null); // [안 쓰는 파일]에서 고른 파일
  const [chain, setChain] = useState(false); // 이어 듣기 중
  const [playingFile, setPlayingFile] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const player = useRef<Player>(null);
  const body = useRef<HTMLDivElement>(null);

  const labels = useMemo(() => {
    const m = new Map<string, { n: number; have: number }>();
    for (const r of rows) {
      const x = m.get(r.label) ?? { n: 0, have: 0 };
      x.n++;
      if (r.file || r.state === 'none') x.have++;
      m.set(r.label, x);
    }
    return [...m];
  }, [rows]);
  const whos = useMemo(() => {
    const m = new Map<string, { n: number; have: number }>();
    for (const r of rows) {
      const x = m.get(r.who) ?? { n: 0, have: 0 };
      x.n++;
      if (r.file || r.state === 'none') x.have++;
      m.set(r.who, x);
    }
    return [...m];
  }, [rows]);
  const used = useMemo(() => new Set(rows.map((r) => r.file).filter(Boolean) as string[]), [rows]);
  const unused = useMemo(() => audio.filter((f) => inVoice(f) && SND.test(f) && !used.has(f)), [audio, used]);

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return rows.filter((r) => {
      if (pick.startsWith('l:') && r.label !== pick.slice(2)) return false;
      if (pick.startsWith('c:') && r.who !== pick.slice(2)) return false;
      if (onlyMissing && r.state !== 'missing') return false;
      const hay = (r.name + ' ' + r.l.text + ' ' + (r.file ?? '') + ' ' + charName(r.who)).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, pick, q, onlyMissing]);
  const showUnused = pick === UNUSED;
  const row = rows.find((r) => r.l.id === cur) ?? null;

  // 보는 목록이 바뀌면 이어 듣기를 멈추고, 고른 줄이 없으면 첫 줄
  useEffect(() => {
    setChain(false);
    player.current?.stop();
  }, [pick, onlyMissing]);
  useEffect(() => {
    if (!showUnused && (!cur || !list.some((r) => r.l.id === cur))) setCur(list[0]?.l.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, showUnused]);
  useEffect(() => setChecked((c) => new Set([...c].filter((f) => unused.includes(f)))), [unused]);
  useLayoutEffect(() => {
    const k = showUnused ? curFile : cur;
    if (k) body.current?.querySelector(`[data-k="${CSS.escape(k)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cur, curFile, showUnused]);

  // 하나만 듣기: 그 줄을 고르고 틀고, 같은 줄이 나오는 중이면 멈춘다
  const playOne = (r: Row) => {
    setChain(false);
    setCur(r.l.id);
    if (r.file) player.current?.toggle(r.file);
  };
  const playFile = (f: string) => {
    setChain(false);
    setCurFile(f);
    player.current?.toggle(f);
  };
  // 이어 듣기: 지금 줄(없으면 첫 줄)부터 파일 있는 대사를 차례로
  const startChain = () => {
    const i = Math.max(0, list.findIndex((r) => r.l.id === cur));
    const first = list.slice(i).find((r) => r.file);
    if (!first) return say('이 목록에는 들을 음성 파일이 없어요');
    setCur(first.l.id);
    setChain(true);
    player.current?.play(first.file);
  };
  const stopChain = () => {
    setChain(false);
    player.current?.stop();
  };
  const onEnded = () => {
    if (!chain) return;
    const i = list.findIndex((r) => r.l.id === cur);
    const next = list.slice(i + 1).find((r) => r.file);
    if (!next) return void (setChain(false), say('이어 듣기를 끝까지 들었어요'));
    setCur(next.l.id);
    player.current?.play(next.file);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      if (showUnused) {
        const i = curFile ? unused.indexOf(curFile) : -1;
        const f = unused[Math.max(0, Math.min(unused.length - 1, i + d))];
        if (f) setCurFile(f);
      } else {
        const i = list.findIndex((r) => r.l.id === cur);
        const r = list[Math.max(0, Math.min(list.length - 1, i + d))];
        if (r) (setChain(false), player.current?.stop(), setCur(r.l.id));
      }
    } else if (e.key === ' ') {
      e.preventDefault();
      if (chain) return stopChain();
      const f = showUnused ? curFile : row?.file;
      if (f) player.current?.toggle(f);
    } else if (e.key === 'Escape' && chain) stopChain();
  };

  // 대본 편집으로 가서 그 줄
  const goScript = (r: Row) => {
    player.current?.stop();
    useLive.setState({ view: 'script' });
    const st = useStore.getState();
    st.select([r.box.id]);
    useStore.setState({ focusLineId: r.l.id, activeLine: r.l.id });
    st.focusNodes([r.box.id]);
  };

  // 이 대사의 규칙 이름 자리에 이미 있는 파일 (다른 확장자·하위 폴더 포함)
  const ruleTaken = (r: Row) => index.get(r.name) ?? null;
  const ruleRel = (r: Row, ext: string) => `game/audio/${VOICE_DIR}${r.name}${ext.toLowerCase()}`;
  const setLineVoice = (id: string, v: string | undefined) =>
    update((p) => {
      for (const n of p.nodes) for (const l of n.lines) if (l.id === id) v === undefined ? delete l.voice : (l.voice = v);
    });

  // 파일 넣기: 고른 소리를 이 대사의 규칙 이름으로 voice 폴더에 넣는다. voice 폴더 안 파일이면 옮기고(이름 바꾸기), 밖이면 복사
  const putFile = async (r: Row) => {
    if (!desktop?.pickFile || !desktop.voicePut || !desktop.voiceRename || !desktop.voiceTrash) return;
    if (!r.name) return say('이 대사에는 아직 번호가 없어요');
    const got = await desktop.pickFile('sound').catch((e) => (fail(e), null));
    if (!got) return;
    const ext = (got.name.match(SND)?.[0] ?? '.ogg').toLowerCase();
    const src = got.rel ? got.rel.replace(/^audio\//, '') : null; // audio 기준
    const dest = ruleRel(r, ext);
    const old = ruleTaken(r);
    if (src && old && src.toLowerCase() === old.toLowerCase() && gameRel(src).toLowerCase() === dest.toLowerCase()) return say('이미 이 대사에 이어진 파일이에요');
    if (old && !confirm(`이 대사에는 이미 ${fileBase(old)} 파일이 이어져 있어요.\n그 파일을 휴지통으로 보내고 ${got.name}(으)로 바꿀까요?`)) return;
    try {
      if (old) await desktop.voiceTrash([gameRel(old)]);
      if (src && inVoice(src) && got.rel!.startsWith('audio/')) await desktop.voiceRename([[gameRel(src), dest]]);
      else await desktop.voicePut(got.token ? { token: got.token } : { rel: got.rel! }, dest);
    } catch (e) {
      return fail(e);
    }
    if (r.l.voice !== undefined) setLineVoice(r.l.id, undefined);
    await rescan();
    say(`${got.name} → audio/voice/${r.name}${ext}`);
  };

  // 직접 고른 voice 폴더 파일을 규칙 이름으로 바꾸고 이름대로 잇기
  const toRuleName = async (r: Row) => {
    if (!r.file || !desktop?.voiceRename) return;
    const ext = r.file.match(SND)![0];
    const old = ruleTaken(r);
    if (old && old !== r.file) return alert(`규칙 이름 자리에 이미 ${fileBase(old)} 파일이 있어요. 그 파일을 먼저 지우거나 이름을 바꿔 주세요.`);
    try {
      await desktop.voiceRename([[gameRel(r.file), ruleRel(r, ext)]]);
    } catch (e) {
      return fail(e);
    }
    setLineVoice(r.l.id, undefined);
    await rescan();
    say(`audio/voice/${r.name}${ext.toLowerCase()}(으)로 이름을 바꿨어요`);
  };

  // 안 쓰는 파일을 이 대사에 잇기: 규칙 이름으로 바꾼다
  const linkUnused = async (r: Row, f: string) => {
    if (!desktop?.voiceRename || !desktop.voiceTrash) return;
    const old = ruleTaken(r);
    if (old && !confirm(`이 대사에는 이미 ${fileBase(old)} 파일이 이어져 있어요.\n그 파일을 휴지통으로 보내고 ${fileBase(f)}(으)로 바꿀까요?`)) return;
    const ext = f.match(SND)![0];
    try {
      if (old) await desktop.voiceTrash([gameRel(old)]);
      await desktop.voiceRename([[gameRel(f), ruleRel(r, ext)]]);
    } catch (e) {
      return fail(e);
    }
    if (r.l.voice !== undefined) setLineVoice(r.l.id, undefined);
    await rescan();
    say(`${fileBase(f)} → audio/voice/${r.name}${ext.toLowerCase()}`);
  };

  // 휴지통으로 (voice 폴더 안 파일만)
  const trash = async (files: string[], why: string) => {
    if (!desktop?.voiceTrash || !files.length) return;
    const names = files.map(fileBase);
    const shown = names.slice(0, 12).join('\n') + (names.length > 12 ? `\n… ${names.length - 12}개 더` : '');
    if (!confirm(`${why}\n\n${shown}\n\n윈도우 휴지통으로 보내요. 휴지통에서 되살릴 수 있어요.`)) return;
    player.current?.stop();
    try {
      await desktop.voiceTrash(files.map(gameRel));
    } catch (e) {
      return fail(e);
    }
    update((p) => {
      for (const n of p.nodes) for (const l of n.lines) if (l.voice && files.includes(l.voice)) delete l.voice;
    });
    await rescan();
    say(`${files.length}개를 휴지통으로 보냈어요`);
  };
  const trashLine = (r: Row) => r.file && trash([r.file], `이 대사(${r.name || '번호 없음'})에 이어진 파일을 지울까요?`);

  // 번호 다시 매기기 + 이어진 파일 이름도 같이
  const renumber = async () => {
    const pairs = renumberRenames(project, index);
    const shown = pairs.slice(0, 12).map(([a, b]) => `${fileBase(a)} → ${fileBase(b)}`).join('\n');
    const msg =
      '음성 번호를 label마다 1부터 다시 매길까요?' +
      (pairs.length ? `\n\n이어진 파일 ${pairs.length}개의 이름도 새 번호로 같이 바꿔요:\n${shown}${pairs.length > 12 ? `\n… ${pairs.length - 12}개 더` : ''}` : '\n\n이름을 바꿀 파일은 없어요.') +
      '\n\n직접 고른 파일은 그대로예요.';
    if (!confirm(msg)) return;
    if (pairs.length) {
      if (!desktop?.voiceRename) return;
      const outside = pairs.find(([a]) => !inVoice(a));
      if (outside) return alert(`voice 폴더 밖 파일은 이름을 바꿀 수 없어요: ${outside[0]}`);
      try {
        await desktop.voiceRename(pairs.map(([a, b]) => [gameRel(a), gameRel(b)]));
      } catch (e) {
        return fail(e);
      }
    }
    update((p) => assignVoiceNos(p, true));
    await rescan();
    say(pairs.length ? `번호를 다시 매기고 파일 ${pairs.length}개 이름을 바꿨어요` : '번호를 다시 매겼어요');
  };

  if (!linked)
    return (
      <div className="sp-view dub dub-empty">
        <p className="tip">렌파이 프로젝트를 연결하면 game/audio/voice 폴더의 음성을 여기서 보고 들어요.</p>
      </div>
    );
  if (!on)
    return (
      <div className="sp-view dub dub-empty">
        <div className="dub-intro">
          <h3>더빙</h3>
          <p>대사·내레이션마다 음성 파일을 이어요. 켜면 대사마다 label 안 번호가 붙고, 파일 이름이 <code>캐릭터_label_번호</code>(예: mina_ward_012.ogg, 내레이션은 narrator_ward_013.ogg)면 game/audio/voice에 넣기만 해도 저절로 이어져요.</p>
          <button className="primary" onClick={() => update((p) => void (p.settings.voice = true))}>
            음성 쓰기 켜기
          </button>
        </div>
      </div>
    );

  const total = rows.length;
  const have = rows.filter((r) => r.file || r.state === 'none').length;
  const navItem = (k: string, title: React.ReactNode, n: number, h?: number) => (
    <button key={k} className={'sp-nav-item dub-nav' + (pick === k ? ' on' : '')} onClick={() => setPick(k)}>
      <span className="fdv-title">{title}</span>
      <span className={'dub-count' + (h !== undefined && h >= n ? ' full' : '')}>{h === undefined ? n : `${h}/${n}`}</span>
    </button>
  );
  const unusedFile = curFile && unused.includes(curFile) ? curFile : null;

  return (
    <div className="sp-view dub" onKeyDown={onKey} tabIndex={-1}>
      <nav className="sp-nav dub-side" aria-label="더빙 고르기">
        {navItem(ALL, '전체', total, have)}
        <h4 className="dub-head">label</h4>
        {labels.map(([name, x]) => navItem('l:' + name, name, x.n, x.have))}
        <h4 className="dub-head">캐릭터</h4>
        {whos.map(([id, x]) => navItem('c:' + id, charName(id), x.n, x.have))}
        <h4 className="dub-head">voice 폴더</h4>
        {navItem(UNUSED, '안 쓰는 파일', unused.length)}
        <button className="sp-nav-item dub-nav" onClick={() => void desktop?.openFolder('game/audio/voice', true)} title="game/audio/voice 폴더를 탐색기로 열어요 (없으면 만들어요)">
          <span className="fdv-title">📂 폴더 열기</span>
        </button>
      </nav>

      <div className="dub-main">
        {showUnused ? (
          <>
            <div className="dub-bar">
              <strong>안 쓰는 파일</strong>
              <span className="tip">voice 폴더에 있지만 어느 대사에도 이어지지 않은 파일이에요. 이름이 규칙과 다르거나 번호가 바뀐 파일일 수 있어요.</span>
              <span className="grow" />
              <button disabled={!checked.size} onClick={() => void trash([...checked], `안 쓰는 파일 ${checked.size}개를 지울까요?`)}>
                {`🗑 고른 ${checked.size}개 지우기`}
              </button>
            </div>
            <div ref={body} className="dub-table" role="listbox" aria-label="안 쓰는 파일">
              {!unused.length && <p className="tip dub-none">안 쓰는 파일이 없어요.</p>}
              {unused.map((f) => (
                <div key={f} data-k={f} className={'dub-row dub-file' + (f === curFile ? ' cur' : '')} onClick={() => setCurFile(f)}>
                  <input type="checkbox" checked={checked.has(f)} onClick={(e) => e.stopPropagation()} onChange={(e) => setChecked((c) => { const n = new Set(c); e.target.checked ? n.add(f) : n.delete(f); return n; })} aria-label="고르기" />
                  <button className="dub-play" title="듣기·멈춤" onClick={(e) => (e.stopPropagation(), playFile(f))}>
                    {playingFile === f ? '❚❚' : '▶'}
                  </button>
                  <code className="dub-fname">{fileBase(f)}</code>
                  <span className="tip">audio/{f.split('/').slice(0, -1).join('/')}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="dub-bar">
              <input className="dub-search" value={q} placeholder="찾기 (대사 글, 이름, 파일)" onChange={(e) => setQ(e.target.value)} aria-label="대사 찾기" />
              <button className={'ip-toggle' + (onlyMissing ? ' on' : '')} aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)} title="음성 파일이 아직 없는 대사만 보여요">
                파일 없는 것만
              </button>
              {chain ? (
                <button className="primary" onClick={stopChain} title="이어 듣기 멈춤 (Space, Esc)">
                  ■ 멈춤
                </button>
              ) : (
                <button className="primary" onClick={startChain} disabled={!list.some((r) => r.file)} title="고른 대사부터 보이는 차례대로, 파일 있는 대사를 이어서 들어요">
                  ▶ 이어 듣기
                </button>
              )}
              <span className="grow" />
              <button onClick={() => void renumber()} title="label마다 1부터 번호를 다시 매기고, 이름대로 이어진 파일 이름도 같이 바꿔요">
                번호 다시 매기기
              </button>
              <button onClick={() => confirm('음성 쓰기를 끌까요? 번호와 고른 파일은 남고, 원고의 voice 줄만 빠져요.') && update((p) => void delete p.settings.voice)}>끄기</button>
            </div>
            <div className="dub-row dub-headrow" aria-hidden="true">
              <span />
              <span className="dub-no">번호</span>
              <span className="dub-who">화자</span>
              <span className="dub-text">대사</span>
              <span className="dub-fname">파일</span>
              <span className="dub-state">상태</span>
            </div>
            <div ref={body} className="dub-table" role="listbox" aria-label="대사">
              {!list.length && <p className="tip dub-none">{total ? '보이는 대사가 없어요.' : '대본에 대사가 없어요.'}</p>}
              {list.map((r) => (
                <div
                  key={r.l.id}
                  data-k={r.l.id}
                  role="option"
                  aria-selected={r.l.id === cur}
                  className={'dub-row' + (r.l.id === cur ? ' cur' : '') + (chain && r.l.id === cur ? ' live' : '')}
                  onClick={() => (chain && stopChain(), setCur(r.l.id))}
                  onDoubleClick={() => goScript(r)}
                  title="두 번 누르면 대본에서 이 대사로 가요"
                >
                  <button className="dub-play" disabled={!r.file} title={r.file ? '이 대사 하나만 듣기·멈춤' : '파일 없음'} onClick={(e) => (e.stopPropagation(), playOne(r))}>
                    {r.file && playingFile === r.file && r.l.id === cur ? '❚❚' : '▶'}
                  </button>
                  <span className="dub-no">{pad(r.l.vno)}</span>
                  <span className="dub-who">{charName(r.who)}</span>
                  <span className="dub-text">{plain(r.l.text) || <em className="tip">(빈 대사)</em>}</span>
                  <code className="dub-fname" title={r.file ? 'audio/' + r.file : r.name}>
                    {r.file ? fileBase(r.file) : r.name}
                  </code>
                  <span className={'dub-state ' + r.state} title={STATE_TIP[r.state]}>
                    {STATE_TEXT[r.state]}
                  </span>
                </div>
              ))}
            </div>
            <div className="ip-help">↑↓ 대사 고르기 · Space 듣기/멈춤 · ▶ 하나만 듣기 · 두 번 누르기 대본에서 보기</div>
          </>
        )}
      </div>

      {showUnused ? (
        <Player ref={player} file={unusedFile} title={unusedFile ? fileBase(unusedFile) : '파일을 골라요'} onPlaying={setPlayingFile} empty="가운데 목록에서 파일을 고르면 들어 볼 수 있어요.">
          {unusedFile && (
            <div className="dub-acts">
              <button onClick={() => void trash([unusedFile], '이 파일을 지울까요?')}>🗑 휴지통으로</button>
              <button onClick={() => void desktop?.showFile?.(gameRel(unusedFile))}>탐색기에서 보기</button>
            </div>
          )}
        </Player>
      ) : (
        <Player
          ref={player}
          file={row?.file ?? null}
          title={row ? `${charName(row.who)} · ${row.label} ${pad(row.l.vno)}` : '대사를 골라요'}
          sub={row ? plain(row.l.text) : undefined}
          onEnded={onEnded}
          onPlaying={setPlayingFile}
          empty={!row ? '가운데 표에서 대사를 고르면 여기서 들어요.' : row.state === 'none' ? '이 대사는 음성 없이 나가요.' : `${row.name} 이름의 파일이 아직 없어요. [파일 넣기]로 넣거나, audio/voice 폴더에 그 이름으로 넣으면 저절로 이어져요.`}
        >
          {row && (
            <div className="dub-acts">
              <div className="dub-rule">
                규칙 이름 <code>{row.name || '(번호 없음)'}</code>
                {row.state === 'chosen' && <span className="tip"> · 직접 고른 파일</span>}
              </div>
              {desktop?.pickFile && (
                <button onClick={() => void putFile(row)} title="탐색기에서 소리 파일을 골라 이 대사의 규칙 이름으로 voice 폴더에 넣어요">
                  📂 파일 넣기
                </button>
              )}
              {row.state === 'chosen' && row.file && inVoice(row.file) && (
                <button onClick={() => void toRuleName(row)} title="직접 고른 파일 이름을 규칙 이름으로 바꾸고 이름대로 이어요">
                  이름 규칙으로 바꾸기
                </button>
              )}
              {row.state !== 'none' && unused.length > 0 && (
                <select value="" onChange={(e) => e.target.value && void linkUnused(row, e.target.value)} title="안 쓰는 파일을 이 대사의 규칙 이름으로 바꿔서 이어요" aria-label="안 쓰는 파일로 잇기">
                  <option value="">안 쓰는 파일로 잇기…</option>
                  {unused.map((f) => (
                    <option key={f} value={f}>
                      {fileBase(f)}
                    </option>
                  ))}
                </select>
              )}
              {row.file && (
                <button disabled={!inVoice(row.file)} onClick={() => void trashLine(row)} title={inVoice(row.file) ? '이 파일을 휴지통으로 보내요' : 'voice 폴더 밖 파일은 여기서 못 지워요'}>
                  🗑 휴지통으로
                </button>
              )}
              <button onClick={() => (row.state === 'none' ? setLineVoice(row.l.id, undefined) : setLineVoice(row.l.id, ''))} title={row.state === 'none' ? '다시 이름 규칙으로 음성을 이어요' : '이 대사에는 음성을 안 틀어요'}>
                {row.state === 'none' ? '음성 다시 쓰기' : '음성 없음으로'}
              </button>
              <button onClick={() => goScript(row)}>대본에서 보기</button>
            </div>
          )}
        </Player>
      )}
    </div>
  );
}
