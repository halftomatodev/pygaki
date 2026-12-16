// [번역] 탭 2단계: 고른 언어의 번역 표 (원문 | 번역 두 칸)와 번역가용 표(CSV) 내보내기·받기.
// 번역 칸을 누르면 글 칸이 열림: Enter 줄바꿈, Ctrl+Enter·Tab = 넣고 다음 줄(Shift+Tab 앞 줄), 칸 밖 누르기 = 넣기, Esc 취소.
// 넣으면 game/tl/<코드>의 그 번역 줄 따옴표 안만 바꿔 씀(translateLib.ts writeTr). 파일이 그 사이 바뀌었으면 쓰지 않고 다시 읽음.
// 한 블록에 줄이 여러 개인 대사는 여기서 못 고침 → [파일 보기].
// 묶음 칩(대본·화면 글·스플래시·pygaki 화면·대본 밖 대사·렌파이 기본 글)으로 걸러 보고, 표 내보내기도 고른 묶음만.
// 원문 앞뒤를 감싼 태그는 칸에서 숨기고 넣을 때 다시 붙임(translateLib wrapOf), 가운데 태그·[변수]는 칩으로 흐리게.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { desktop } from './desktop';
import {
  decodeCsv, GROUP_NAME, GROUPS, innerOf, missingTags, parseCsv, planCsv, rewrap, tagParts, tlEncode, toCsv, wrapOf, writeTr,
  type CsvPlan, type TlEntry, type TlGroup,
} from './translateLib';

type Show = 'left' | 'done' | 'all';
const keyOf = (e: TlEntry) => e.file + ':' + e.kind + ':' + e.id;
const PAGE = 200;
const GROUP_TIP: Record<TlGroup, string> = {
  say: 'pygaki 대본의 대사와 선택지',
  ui: '타이틀 메뉴, 환경설정, 저장·불러오기, 도움말 같은 화면 글 (screens.rpy, options.rpy). 한꺼번에 표로 내보내 자동 번역에 맡기기 좋아요',
  splash: '스플래시(게임을 켤 때 나오는 페이지) 글',
  pygaki: '빠른 메뉴 단추처럼 pygaki 플러그인이 보여 주는 글',
  other: 'pygaki 대본이 아닌 rpy 파일의 대사. 새 프로젝트에 들어 있던 예시 대사(script.rpy)처럼 게임에서 안 나오는 것이 많아요',
  engine: '렌파이가 넣은 기본 글(common.rpy)과 개발 모드에서만 보이는 pygaki editor 글',
};
const DEFAULT_GROUPS: TlGroup[] = ['say', 'ui', 'splash', 'pygaki'];

// 글을 태그 칩과 함께 보임. 앞뒤 감싼 태그는 한 칩으로 줄임
function Rich({ src, text }: { src: string; text: string }) {
  const { text: inner, wrapped } = innerOf(src, text);
  const w = wrapped ? wrapOf(src) : { lead: '', trail: '' };
  return (
    <>
      {wrapped && w.lead && (
        <span className="tlv-tag wrap" title={`앞뒤 태그는 그대로 붙어요: ${w.lead} … ${w.trail}`}>
          {'{ }'}
        </span>
      )}
      {tagParts(inner).map((p, i) =>
        p.t === 'text' ? <span key={i}>{p.s}</span> : <span key={i} className={'tlv-tag ' + p.t} title={p.t === 'var' ? '게임이 값으로 바꿔 넣는 자리' : '렌파이 글 태그'}>{p.s}</span>,
      )}
      {wrapped && !w.lead && w.trail && (
        <span className="tlv-tag wrap" title={`끝 태그는 그대로 붙어요: ${w.trail}`}>
          {w.trail}
        </span>
      )}
    </>
  );
}

export function TranslateTable({ code, entries, reload }: { code: string; entries: TlEntry[]; reload: (next?: TlEntry[]) => void }) {
  const [show, setShow] = useState<Show>('left');
  const [groups, setGroups] = useState<Set<TlGroup>>(new Set(DEFAULT_GROUPS));
  const [wrapped, setWrapped] = useState(false); // 지금 칸이 앞뒤 태그를 벗긴 글인지
  const [file, setFile] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [edit, setEdit] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [stick, setStick] = useState<Set<string>>(new Set()); // 이번에 고친 줄은 걸러 보기를 바꿀 때까지 남김
  const [note, setNote] = useState<{ ok: boolean; text: string; path?: string } | null>(null);
  const [plan, setPlan] = useState<CsvPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setStick(new Set());
    setLimit(PAGE);
  }, [show, groups, file, code]);
  useEffect(() => {
    setEdit(null);
    setPlan(null);
    setNote(null);
  }, [code]);

  const inGroup = (e: TlEntry) => groups.has(e.group);
  const files = useMemo(() => [...new Set(entries.filter(inGroup).map((e) => e.file))].sort(), [entries, groups]);
  const groupCount = useMemo(() => {
    const c = Object.fromEntries(GROUPS.map((g) => [g, { all: 0, left: 0 }])) as Record<TlGroup, { all: number; left: number }>;
    for (const e of entries) c[e.group].all++, !e.done && c[e.group].left++;
    return c;
  }, [entries]);
  const rows = useMemo(() => {
    const lq = q.toLowerCase();
    return entries.filter(
      (e) =>
        inGroup(e) &&
        (!file || e.file === file) &&
        (show === 'all' || stick.has(keyOf(e)) || (show === 'left' ? !e.done : e.done)) &&
        (!lq || [e.src, e.tr, e.where, e.hint].some((x) => x.toLowerCase().includes(lq))),
    );
  }, [entries, groups, file, show, q, stick]);
  const counts = useMemo(() => {
    const vis = entries.filter((e) => inGroup(e) && (!file || e.file === file));
    return { all: vis.length, done: vis.filter((e) => e.done).length };
  }, [entries, groups, file]);
  const toggleGroup = (g: TlGroup) =>
    setGroups((s) => {
      const n = new Set(s);
      if (n.has(g)) n.delete(g);
      else n.add(g);
      return n;
    });

  const open = (e: TlEntry) => {
    if (e.line < 0) return;
    const r = innerOf(e.src, e.tr);
    setEdit(keyOf(e));
    setWrapped(r.wrapped);
    setDraft(r.text);
  };
  useEffect(() => {
    const a = area.current;
    if (!a) return;
    a.focus();
    a.select();
  }, [edit]);

  // 넣기: 바뀌었으면 파일에 쓰고 항목을 고친 값으로 바꿈
  const commit = async (e: TlEntry, text: string) => {
    if (text === e.tr) return true;
    const r = await writeTr(code, [{ e, tr: text }]);
    if (!r.ok) {
      alert(r.code === 'changed' ? `game/tl/${code}/${r.file} 파일이 그 사이 바뀌었어요. 다시 읽을게요. 고친 글을 다시 넣어 주세요.` : `game/tl/${code}/${r.file} 파일을 쓰지 못했어요.`);
      reload();
      return false;
    }
    const k = keyOf(e);
    setStick((s) => new Set(s).add(k));
    reload(entries.map((x) => (keyOf(x) === k ? patched(x, text) : x)));
    return true;
  };
  const finish = async (e: TlEntry, move: 0 | 1 | -1) => {
    const text = rewrap(e.src, draft.replace(/\r/g, ''), wrapped);
    setEdit(null);
    if (!(await commit(e, text))) return;
    if (!move) return;
    const i = rows.findIndex((x) => keyOf(x) === keyOf(e));
    for (let j = i + move; j >= 0 && j < rows.length; j += move) if (rows[j].line >= 0) return open(rows[j]);
  };

  // ── 표 내보내기·받기 ──
  const exportCsv = async () => {
    if (!desktop?.saveFile) return alert('이 앱 판에서는 표를 내보낼 수 없어요.');
    const pick = (e: TlEntry) => inGroup(e) && (!file || e.file === file);
    const list = entries.filter((e) => pick(e) && e.line >= 0);
    const locked = entries.filter((e) => pick(e) && e.line < 0).length;
    if (!list.length) return alert('내보낼 줄이 없어요. 위 묶음을 골라 주세요.');
    const r = await desktop.saveFile('', `${code}_translation.csv`, 'csv', new TextEncoder().encode(toCsv(list)));
    if (!r) return;
    setNote({ ok: true, text: `표로 내보냈어요: ${list.length}줄` + (locked ? ` (한 블록에 줄이 여러 개인 대사 ${locked}개는 뺐어요)` : ''), path: r.path });
  };
  const importCsv = async () => {
    if (!desktop?.pickFile) return alert('이 앱 판에서는 표를 받을 수 없어요.');
    const p = await desktop.pickFile('csv');
    if (!p) return;
    const bytes = p.token ? await desktop.readPicked?.(p.token) : p.rel ? await desktop.read('game/' + p.rel) : null;
    if (!bytes) return alert('표 파일을 읽지 못했어요.');
    setNote(null);
    setPlan(planCsv(parseCsv(decodeCsv(bytes)), entries));
  };
  const applyPlan = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const r = await writeTr(code, plan.edits);
      if (!r.ok) {
        alert(r.code === 'changed' ? `game/tl/${code}/${r.file} 파일이 그 사이 바뀌었어요. 다시 읽을게요. 표를 다시 받아 주세요.` : `game/tl/${code}/${r.file} 파일을 쓰지 못했어요.`);
        setNote({ ok: false, text: `표를 넣다가 멈췄어요. 앞 파일들은 넣었어요.` });
      } else setNote({ ok: true, text: `표에서 번역 ${r.changed}개를 넣었어요.` });
    } finally {
      setBusy(false);
      setPlan(null);
      reload();
    }
  };

  const shown = rows.slice(0, limit);
  return (
    <section className="tlv-card tlv-left">
      <div className="tlv-row">
        <h3 className="grow">번역 표</h3>
        <button onClick={() => void exportCsv()} title="번역가에게 보낼 표(CSV, 엑셀로 열림)를 만들어요. 아래에서 고른 묶음·파일의 줄만 담아요. translation 칸만 채워서 돌려받으면 돼요">⤓ 표로 내보내기</button>
        <button onClick={() => void importCsv()} title="번역가가 채운 표(CSV)를 받아 번역 파일에 넣어요. 넣기 전에 무엇이 바뀌는지 먼저 보여요">⤒ 표 받기</button>
      </div>
      {plan && (
        <div className="tlv-plan">
          {plan.bad ? (
            <p className="tlv-alert">이 파일에는 id, translation 열이 없어요. [표로 내보내기]로 만든 표를 채워서 받아 주세요.</p>
          ) : (
            <>
              <p>{`번역 파일에 넣을 것 ${plan.edits.length}개`}</p>
              <p className="tip">
                {[
                  plan.same ? `이미 같은 번역 ${plan.same}개` : '',
                  plan.blank ? `번역 칸이 빈 줄 ${plan.blank}개 건너뜀` : '',
                  plan.locked ? `여기서 못 고치는 대사 ${plan.locked}개 건너뜀` : '',
                  plan.missing.length ? `지금 번역 파일에 없는 줄 ${plan.missing.length}개 (대사를 고쳤거나 지웠으면 생겨요)` : '',
                ].filter(Boolean).join(' · ') || '건너뛴 줄은 없어요.'}
              </p>
            </>
          )}
          <div className="tlv-row">
            <span className="grow" />
            <button onClick={() => setPlan(null)}>취소</button>
            {!plan.bad && (
              <button className="primary" disabled={busy || !plan.edits.length} onClick={() => void applyPlan()}>
                {busy ? '넣는 중…' : '넣기'}
              </button>
            )}
          </div>
        </div>
      )}
      {note && (
        <p className={'tlv-note' + (note.ok ? '' : ' bad')}>
          {note.text}
          {note.path && (
            <button className="tlv-link" onClick={() => void desktop?.showSaved?.(note.path!)}>
              탐색기에서 보기
            </button>
          )}
        </p>
      )}
      <div className="tlv-row">
        <div className="seg-switch hud-seg" role="tablist" aria-label="걸러 보기">
          {(
            [
              ['left', `안 한 것 ${counts.all - counts.done}`],
              ['done', `한 것 ${counts.done}`],
              ['all', `전부 ${counts.all}`],
            ] as [Show, string][]
          ).map(([k, t]) => (
            <button key={k} role="tab" aria-selected={show === k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>
              {t}
            </button>
          ))}
        </div>
        <select value={file} onChange={(e) => setFile(e.target.value)} aria-label="파일" title="이 번역 파일의 글만 보기">
          <option value="">모든 파일</option>
          {files.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <span className="grow" />
        <input className="dub-search" value={q} placeholder="찾기 (원문, 번역, 자리)" onChange={(e) => setQ(e.target.value)} aria-label="찾기" />
      </div>
      <div className="tlv-groups" role="group" aria-label="묶음">
        {GROUPS.filter((g) => groupCount[g].all).map((g) => (
          <button key={g} className={'tlv-chip' + (groups.has(g) ? ' on' : '')} aria-pressed={groups.has(g)} onClick={() => toggleGroup(g)} title={GROUP_TIP[g]}>
            {GROUP_NAME[g]}
            <span className="tlv-chip-n">{groupCount[g].left ? `${groupCount[g].left}/${groupCount[g].all}` : `${groupCount[g].all} ✓`}</span>
          </button>
        ))}
      </div>
      {!rows.length ? (
        <p className="tip">{show === 'left' && !q ? '모두 번역했어요.' : '보일 글이 없어요.'}</p>
      ) : (
        <div className="tlv-grid" role="table">
          <div className="tlv-grid-head" role="row">
            <span />
            <span>원문</span>
            <span>번역</span>
          </div>
          {shown.map((e) => {
            const k = keyOf(e);
            return (
              <div key={k} className={'tlv-tr' + (e.done ? ' done' : '') + (edit === k ? ' editing' : '')} role="row">
                <span className={'tlv-kind ' + e.kind}>{e.kind === 'say' ? '대사' : '글'}</span>
                <div className="tlv-cell" role="cell" title={e.ctx ? `${e.where}\n${e.ctx}` : undefined}>
                  <div className="tlv-text" data-no-tr>
                    {e.src ? <Rich src={e.src} text={e.src} /> : <em className="tip">(빈 글)</em>}
                  </div>
                  {e.hints.length > 0 && (
                    <span className="tlv-hint">
                      {e.hints.map((h, i) => (
                        <Fragment key={i}>
                          {i > 0 && ' · '}
                          <span>{h}</span>
                        </Fragment>
                      ))}
                    </span>
                  )}
                  <code className="tlv-where" data-no-tr title={`번역 파일 game/tl/${code}/${e.file}`}>
                    {e.where || e.file}
                  </code>
                </div>
                <div className="tlv-cell" role="cell">
                  {edit === k ? (
                    <textarea
                      ref={area}
                      className="tlv-input"
                      value={draft}
                      rows={Math.min(8, Math.max(2, draft.split('\n').length))}
                      onChange={(ev) => setDraft(ev.target.value)}
                      onBlur={() => void finish(e, 0)}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Escape') ev.preventDefault(), ev.stopPropagation(), setEdit(null);
                        else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) ev.preventDefault(), void finish(e, 1);
                        else if (ev.key === 'Tab') ev.preventDefault(), void finish(e, ev.shiftKey ? -1 : 1);
                      }}
                      aria-label="번역"
                    />
                  ) : e.line < 0 ? (
                    <div className="tlv-locked">
                      <div className="tlv-text" data-no-tr>
                        {e.tr}
                      </div>
                      <button className="tlv-link" onClick={() => void desktop?.showFile?.(`game/tl/${code}/${e.file}`)} title="한 블록에 줄이 여러 개인 대사라 여기서는 못 고쳐요. 번역 파일을 탐색기에서 보여요">
                        파일 보기
                      </button>
                    </div>
                  ) : (
                    <button className="tlv-text tlv-tr-btn" data-no-tr onClick={() => open(e)} title="눌러서 번역 쓰기">
                      {e.done ? e.tr ? <Rich src={e.src} text={e.tr} /> : ' ' : <span className="tlv-ph">{e.tr && e.tr !== e.src ? e.tr : '번역 쓰기…'}</span>}
                    </button>
                  )}
                  {edit === k && wrapped && <span className="tlv-hint">{'앞뒤 태그는 넣을 때 원문 그대로 붙어요'}</span>}
                  {edit !== k && e.done && e.line >= 0 && (() => {
                    const tags = missingTags(e.src, e.tr).join(' ');
                    return tags ? <span className="tlv-warn">{`원문의 ${tags}가 번역에 없어요`}</span> : null;
                  })()}
                </div>
              </div>
            );
          })}
          {rows.length > limit && (
            <button className="tlv-more" onClick={() => setLimit((n) => n + PAGE)}>
              {`${rows.length - limit}개 더 보기`}
            </button>
          )}
        </div>
      )}
      <p className="tip">{'번역 칸을 누르면 써요. Enter 줄바꿈, Ctrl+Enter나 Tab은 넣고 다음 줄, 칸 밖을 누르면 넣기, Esc는 취소예요. 앞뒤를 감싼 태그는 알아서 붙고, 가운데 {태그}와 [변수]는 원문 그대로 남겨 주세요. 원문에 마우스를 올리면 그 글이 있는 파일의 앞뒤 줄이 보여요.'}</p>
    </section>
  );
}

// 파일에 쓴 뒤의 항목 (다시 읽지 않고). translateLib.applyTr와 같은 자리 계산
function patched(e: TlEntry, tr: string): TlEntry {
  const enc = tlEncode(tr);
  const raw = e.raw.slice(0, e.lit[0]) + enc + e.raw.slice(e.lit[1]);
  return { ...e, tr, raw, lit: [e.lit[0], e.lit[0] + enc.length], done: tr !== '' && tr !== e.src };
}
