// 상자 안 편집에서 다음 흐름(선택지, 정답 입력, 화면 부르기) 오른쪽에 붙는 칸.
// 예전 오른쪽 [다음 흐름] 카드에만 있던 것: 선택지 질문 대사, 선택지의 플래그(보이는 조건, 고르면 바꾸기)와 글 뒤 그림,
// 정답 입력의 다시 묻기·친 값·정확히·글자 수와 정답마다 플래그, 부를 화면. 이어지는 곳은 캔버스에서 선을 끌어 붙인다
import { useState } from 'react';
import { Hint } from './Help';
import { useStore } from './store';
import * as ops from './ops';
import type { BoxNode, Choice, ChoiceMedia, Project } from './types';
import { MediaField, MediaGroupFields, MediaPlace } from './MediaField';
import { choiceMaskByName, choiceMovies } from './stage';
import { syncOuts } from './screens';
import { useLive } from './showpyLive';
import { useGameFolder } from './gameFolder';
import { useScreenSel } from './ScreensView';
import { ActionInput, CondInput, firstAction } from './FlagFields';
import { MoveBtn, PickBand } from './PickPos';

type Upd = (fn: (b: BoxNode, p: Project) => void, key?: string) => void;

// active: 지금 커서가 있는 갈래 id(선택지, 정답) 또는 'exit'(다음 흐름 자리를 누름), 'ask'(묻는 글)
export function ExitSide({ b, active, top }: { b: BoxNode; active: string | null; top: number }) {
  const update = useStore((s) => s.update);
  const upd: Upd = (fn, key) => update((p) => fn(ops.findBox(p, b.id)!, p), key);
  const linkedOn = useStore((s) => !!s.project.settings.renpyLink);
  const e = b.exit;
  let body: React.ReactNode = null;
  if (e.type === 'menu') {
    const i = e.choices.findIndex((c) => c.id === active);
    const last = b.lines[b.lines.length - 1]?.id;
    body = (
      <>
        <div className="xs-h">◆ 선택지</div>
        <MenuAskRow b={b} upd={upd} />
        {i >= 0 && <ChoiceExtras key={e.choices[i].id} c={e.choices[i]} i={i} upd={upd} />}
        {/* 게임은 이 상자의 마지막 줄로 가요. 한 번 넘기면 선택지가 나와요 */}
        {linkedOn && last && (
          <>
            <div className="row">
              <MoveBtn where={{ line: last }} tab="choice" what="선택지" />
            </div>
            <PickBand where={{ line: last }} tab="choice" what="선택지" />
          </>
        )}
      </>
    );
  } else if (e.type === 'answer') body = <AnswerExtras b={b} upd={upd} active={active} />;
  else if (e.type === 'screen') body = <ScreenPick b={b} upd={upd} />;
  if (!body) return null;
  return (
    <div className="side side-r side-xs nodrag" style={{ top }}>
      {body}
    </div>
  );
}

// 선택지 위 질문 대사 (FEATURE 15): 화자와 글. 글을 비우면 질문 없이 선택지만 나와요
function MenuAskRow({ b, upd }: { b: BoxNode; upd: Upd }) {
  const chars = useStore((s) => s.project.characters);
  const ask = b.exit.type === 'menu' ? b.exit.ask : undefined;
  const put = (fn: (a: { who: string | null; text: string }) => void, key?: string) =>
    upd((x) => {
      if (x.exit.type !== 'menu') return;
      const a = { who: x.exit.ask?.who ?? null, text: x.exit.ask?.text ?? '' };
      fn(a);
      if (a.text || a.who) x.exit.ask = a;
      else delete x.exit.ask;
    }, key);
  return (
    <div className="xs-block">
      <div className="xs-kw">
        질문 대사
        <Hint text="선택지가 나오는 동안 대사창에 남는 질문이에요 (예: 우산을 빌려줄까?). 렌파이 menu: 바로 아래 대사 줄로 내보내요. 비우면 없어요" topic="흐름 잇기" />
      </div>
      <div className="choice-ed menu-ask">
        <select title="질문하는 사람" value={ask?.who ?? ''} onChange={(ev) => put((a) => void (a.who = ev.target.value || null))}>
          <option value="">내레이션</option>
          {chars.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          {ask?.who && !chars.some((c) => c.id === ask.who) && <option value={ask.who}>? {ask.who}</option>}
        </select>
        <input id={'in-menuask-' + b.id} value={ask?.text ?? ''} placeholder="질문 (비우면 없음)" onChange={(ev) => put((a) => void (a.text = ev.target.value), 'ask' + b.id)} />
      </div>
    </div>
  );
}

// 커서가 있는 선택지 하나의 플래그(보이는 조건, 고르면 바꾸기)와 글 뒤 그림 (FEATURE 14)
function ChoiceExtras({ c, i, upd }: { c: Choice; i: number; upd: Upd }) {
  const flags = useStore((s) => s.project.variables);
  const has = !!c.condition || c.actions.length > 0;
  const m = c.media ?? {};
  const oldGroup = useGameFolder((f) => f.mediaGroup === false);
  const hasMedia = !!(m.idle || m.hover || m.select);
  const [open, setOpen] = useState(has);
  const [openMedia, setOpenMedia] = useState(hasMedia);
  const setC = (fn: (x: Choice) => void, key?: string) => upd((x) => void (x.exit.type === 'menu' && x.exit.choices[i] && fn(x.exit.choices[i])), key);
  // 뒤 그림 값 하나 바꾸기. 다 비면 media를 지움
  const putM = (k: keyof ChoiceMedia, v: ChoiceMedia[keyof ChoiceMedia] | undefined, key?: string) =>
    setC((x) => {
      const nm: ChoiceMedia = { ...(x.media ?? {}) };
      if (v === undefined || v === '') delete nm[k];
      else (nm as Record<string, unknown>)[k] = v;
      if (k === 'fit') delete nm.zoom; // 글에 맞춤과 그림 크기 그대로는 배율 뜻이 달라서
      if (Object.keys(nm).length) x.media = nm;
      else delete x.media;
    }, key);
  return (
    <div className="xs-block">
      <div className="xs-kw">{`선택지 ${i + 1}`}{c.text ? ` · ${c.text}` : ''}</div>
      <div className="xs-tabs">
        <button className={'flag-btn' + (has ? ' on' : '') + (open ? ' open' : '')} onClick={() => setOpen(!open)} title="플래그: 보이는 조건, 고르면 바꾸기">⚑ 플래그</button>
        <button className={'flag-btn' + (hasMedia ? ' on' : '') + (openMedia ? ' open' : '')} onClick={() => setOpenMedia(!openMedia)} title="글 뒤 그림/영상: 평소, 마우스를 올렸을 때, 고르고 확정할 때 (pygaki 플러그인 연결을 켜야 내보내요)">🖼 글 뒤 그림</button>
      </div>
      {open && (
        <div className="choice-flags xs-flags">
          <div className="cf-row">
            <span className="cf-kw">보이는 조건</span>
          </div>
          <CondInput value={c.condition ?? ''} placeholder="비우면 늘 보여요 (예: love >= 5)" onChange={(v) => setC((x) => void (x.condition = v.trim() ? v : null), 'ccond' + c.id)} />
          {c.actions.map((a, k) => (
            <div className="cf-row" key={k}>
              <span className="cf-kw">{k === 0 ? '고르면' : ''}</span>
              <ActionInput value={a} onChange={(v) => setC((x) => void (x.actions[k] = v), 'cact' + c.id + k)} />
              <button className="x" title="빼기" onClick={() => setC((x) => void x.actions.splice(k, 1))}>✕</button>
            </div>
          ))}
          <div className="cf-row">
            <span className="cf-kw">{c.actions.length ? '' : '고르면'}</span>
            <button onClick={() => setC((x) => void x.actions.push(firstAction(flags)))}>+ 플래그 바꾸기</button>
          </div>
        </div>
      )}
      {openMedia && (
        <div className="choice-flags">
          <div className="cf-row media-row">
            <span className="cf-kw">평소</span>
            <MediaField value={m.idle} placeholder="글 뒤 그림·영상" title="평소 선택지 글 뒤에 깔 그림이나 영상. 그림을 쓰면 기본 버튼 배경이 없어져요" onChange={(v) => putM('idle', v, 'cmi' + c.id)} />
          </div>
          <div className="cf-row media-row">
            <span className="cf-kw">올렸을 때</span>
            <MediaField value={m.hover} placeholder="비우면 평소 그대로" title="마우스를 올렸을 때(키보드로 골랐을 때) 글 뒤 그림이나 영상" onChange={(v) => putM('hover', v, 'cmh' + c.id)} />
          </div>
          <div className="cf-row media-row">
            <span className="cf-kw">확정할 때</span>
            <MediaField value={m.select} placeholder="비우면 바로 넘어가요" title="눌러서 고르면 이 그림을 잠깐 보여 준 뒤 넘어가요" onChange={(v) => putM('select', v, 'cms' + c.id)} />
          </div>
          {m.select && (
            <div className="cf-row media-row">
              <span className="cf-kw" />
              <input type="number" className="sf-num" min={0} max={10} step={0.1} title="확정 그림을 보여 주는 초 (기본 0.5)" placeholder="0.5" value={m.time ?? ''}
                onChange={(e) => { const n = Math.round(Number(e.target.value) * 10) / 10; putM('time', e.target.value === '' || !(n >= 0) ? undefined : Math.min(n, 10), 'cmt' + c.id); }} />
              <span className="sf-hint" title="확정 그림을 보여 주는 초 (기본 0.5)">초 보여 줌</span>
            </div>
          )}
          {choiceMovies(m).length > 0 && (
            <div className="cf-row media-row">
              <span className="cf-kw" />
              <label className="sf-check" title="왼쪽에 색, 오른쪽에 투명도(흰색이 보이는 곳)를 담은 영상이에요. 세 영상에 같이 써요. 영상 이름이 다 mask_로 시작하면 저절로 켜져요. 투명 webm은 [🎞]로 바꿔요">
                <input
                  type="checkbox"
                  checked={m.mask ?? choiceMaskByName(m)}
                  // 이름으로 정해지는 값과 같으면 적지 않는다
                  onChange={(e) => putM('mask', e.target.checked === choiceMaskByName(m) ? undefined : e.target.checked)}
                />
                투명 영상
              </label>
            </div>
          )}
          <div className="cf-row media-row">
            <span className="cf-kw">크기</span>
            <select value={m.fit ?? ''} onChange={(e) => putM('fit', e.target.value === 'image' ? 'image' : undefined)}>
              <option value="">글에 맞춤</option>
              <option value="image">그림 크기 그대로</option>
            </select>
          </div>
          <MediaPlace m={m} onClear={() => setC((x) => {
            if (!x.media) return;
            const nm: ChoiceMedia = { ...x.media };
            for (const k of ['x', 'y', 'zoom', 'angle'] as const) delete nm[k];
            x.media = nm;
          })} />
          <MediaGroupFields g={m} place={m} old={oldGroup} onChange={(fn, key) => setC((x) => {
            if (!x.media) return;
            const nm: ChoiceMedia = { ...x.media };
            fn(nm);
            x.media = nm;
          }, key && key + c.id)} />
        </div>
      )}
    </div>
  );
}

// 화면 부르기 (FEATURE 17): 부를 화면. 돌려준 값마다 갈래가 생기고, 갈 곳은 선을 끌어 붙인다
function ScreenPick({ b, upd }: { b: BoxNode; upd: Upd }) {
  const screens = useStore((s) => s.project.screens ?? []);
  if (b.exit.type !== 'screen') return null;
  const e = b.exit;
  return (
    <>
      <div className="xs-h">
        ▣ 화면 부르기
        <Hint text="[화면] 탭에서 만든 화면을 띄우고, 누른 버튼의 값에 따라 갈래가 나뉘어요. 갈래는 화면의 버튼 값을 따라 저절로 생기고, 갈 곳은 선을 끌어 붙여요" topic="화면 만들기" />
      </div>
      <div className="row">
        <select id={'in-screen-' + b.id} className={e.screen ? '' : 'invalid'} value={e.screen ?? ''} onChange={(ev) => upd((x, p) => {
          if (x.exit.type !== 'screen') return;
          x.exit.screen = ev.target.value || null;
          syncOuts(p, x);
        })}>
          <option value="">화면 고르기…</option>
          {/* HUD는 부르는 화면이 아니라 📟 HUD 줄로 띄운다 (FEATURE 18). 예전에 고른 것만 보여 준다 */}
          {screens.filter((s) => s.kind !== 'hud' || s.id === e.screen).map((s) => (
            <option key={s.id} value={s.id}>{s.title || s.name}{s.kind === 'hud' ? ' (HUD)' : ''}</option>
          ))}
        </select>
        <button onClick={() => (useLive.setState({ view: 'screens' }), useScreenSel.setState({ id: e.screen }))} title="[화면] 탭에서 이 화면을 고쳐요">화면 고치기</button>
      </div>
      {!screens.length && <p className="tip">아직 화면이 없어요. 위쪽 [화면] 탭에서 만들어요.</p>}
    </>
  );
}

// 정답 입력 (FEATURE 32): 묻는 글과 정답 글은 상자 안에서 바로 쓰고, 여기서는 정답마다 플래그, 다시 묻기, 친 값, 정확히, 글자 수
function AnswerExtras({ b, upd, active }: { b: BoxNode; upd: Upd; active: string | null }) {
  const vars = useStore((s) => s.project.variables);
  const chars = useStore((s) => s.project.characters);
  if (b.exit.type !== 'answer') return null;
  const e = b.exit;
  const typable = vars.filter((f) => f.kind === 'str' || f.kind === 'int');
  const put = (fn: (x: Extract<BoxNode['exit'], { type: 'answer' }>) => void, key?: string) => upd((x) => void (x.exit.type === 'answer' && fn(x.exit)), key);
  const flagSel = (value: string | undefined, onChange: (v: string | undefined) => void, none: string, title: string) => (
    <select title={title} value={value ?? ''} onChange={(ev) => onChange(ev.target.value || undefined)}>
      <option value="">{none}</option>
      {typable.map((f) => (
        <option key={f.id} value={f.id}>{f.name}{f.note ? ` (${f.note})` : ''}</option>
      ))}
      {value && !typable.some((f) => f.id === value) && <option value={value}>? 없는 플래그</option>}
    </select>
  );
  const ci = e.cases.findIndex((c) => c.id === active);
  return (
    <>
      <div className="xs-h">✎ 정답 입력</div>
      {ci >= 0 && (
        <div className="xs-block">
          <div className="xs-kw">{`정답 ${ci + 1}`}{e.cases[ci].text ? ` · ${e.cases[ci].text}` : ''}</div>
          <div className="row">
            {flagSel(e.cases[ci].flag, (v) => put((x) => void (v ? (x.cases[ci].flag = v) : delete x.cases[ci].flag)), '플래그 값도 정답: 없음', '이 플래그의 값도 정답이에요 (게임마다 바뀌는 답, 예: 이번 판의 범인)')}
          </div>
        </div>
      )}
      <div className="row">
        <label className="pick">
          <input type="checkbox" checked={!!e.retry} onChange={(ev) => put((x) => void (ev.target.checked ? (x.retry = { tries: 3, hints: [''], who: null }) : delete x.retry))} /> 틀리면 다시 묻기
        </label>
        <Hint text="틀리면 이 자리에서 다시 물어요. 정한 기회를 다 쓰면 틀림 상자로 가고, 틀릴 때마다 힌트를 보여 줄 수 있어요" topic="흐름 잇기" />
      </div>
      {e.retry && (
        <div className="answer-retry">
          <div className="row">
            <label>기회</label>
            <input type="number" min={0} max={99} style={{ width: 50 }} value={e.retry.tries} onChange={(ev) => put((x) => void (x.retry && (x.retry.tries = Math.max(0, Math.round(Number(ev.target.value) || 0)))), 'atries' + b.id)} />
            <span className="tip">{e.retry.tries > 0 ? `번 틀리면 틀림으로` : '맞힐 때까지 물어요'}</span>
          </div>
          <div className="row">
            <label>힌트</label>
            <select title="힌트를 말하는 사람" value={e.retry.who ?? ''} onChange={(ev) => put((x) => void (x.retry && (x.retry.who = ev.target.value || null)))}>
              <option value="">내레이션</option>
              {chars.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {e.retry.who && !chars.some((c) => c.id === e.retry!.who) && <option value={e.retry.who}>? {e.retry.who}</option>}
            </select>
          </div>
          {e.retry.hints.map((h, i) => (
            <div className="choice-ed" key={i}>
              <span className="tip retry-n" title={`${i + 1}번째로 틀리면 보여요`}>{i + 1}번</span>
              <input id={`in-hint-${b.id}-${i}`} className="grow" value={h} placeholder={i === 0 ? '첫 글자는 ㄱ이야' : '힌트 (비우면 없음)'} onChange={(ev) => put((x) => void (x.retry && (x.retry.hints[i] = ev.target.value)), `ahint${b.id}-${i}`)} />
              <button onClick={() => put((x) => void x.retry?.hints.splice(i, 1))}>✕</button>
            </div>
          ))}
          <button onClick={() => put((x) => void x.retry?.hints.push(''))}>+ 힌트 추가</button>
          <p className="tip">힌트가 모자라면 마지막 힌트를 다시 보여요.{e.retry.tries > 0 ? ' 마지막 기회를 놓치면 힌트 없이 틀림으로 가요.' : ''}</p>
        </div>
      )}
      <div className="row">
        <label>친 값<Hint text="플레이어가 친 글을 이 플래그에 넣어요. 대사에서 [이름]으로 보여 줄 수 있어요 (숫자 플래그는 숫자만)" topic="흐름 잇기" /></label>
        {flagSel(e.keep, (v) => put((x) => void (v ? (x.keep = v) : delete x.keep)), '남기지 않음', '친 값을 넣을 플래그')}
      </div>
      <div className="row">
        <label className="pick">
          <input type="checkbox" checked={!!e.exact} onChange={(ev) => put((x) => void (ev.target.checked ? (x.exact = true) : delete x.exact))} /> 띄어쓰기·대소문자까지 똑같아야 정답
        </label>
      </div>
      <div className="row">
        <label className="pick">최대 글자 수</label>
        <input type="number" min={1} max={200} style={{ width: 60 }} value={e.length ?? ''} placeholder="없음" onChange={(ev) => put((x) => { const n = Math.round(Number(ev.target.value)); if (n > 0) x.length = n; else delete x.length; }, 'alen' + b.id)} />
      </div>
      {!e.exact && <p className="tip">"김 철수", "KIM"처럼 띄어쓰기·대소문자가 달라도 맞다고 봐요.</p>}
    </>
  );
}
