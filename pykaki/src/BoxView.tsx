import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Handle, Position, useStore as useFlow, type NodeProps } from '@xyflow/react';
import { useStore } from './store';
import * as ops from './ops';
import type { BoxNode, BoxShader, LabelGroup, Line, MenuAsk } from './types';
import { shaderLabel } from './shader';
import { isLight, uid } from './util';
import { changeThenFocus, deleteLine } from './actions';
import { FlowMenu } from './FlowMenu';
import { StagePick } from './StageCards';
import { ExitSide } from './ExitSide';
import { DoneBubble } from './DoneBubble';
import { LineChip } from './LineChip';
import { EXTEND_HINT, TypeMenuFor } from './LineTypeMenu';
import { BoxFields, OldAttr, StageFields, InputFields } from './LineFields';
import { isStage, STAGE_ICON, stageCode } from './stage';
import { actionWords, condWords } from './flags';
import { ActionInput, CondInput } from './FlagFields';
import { hit, keyOf } from './prefs';
import { TagBar, useTagTarget } from './TagBar';
import { TagView } from './textTags';
import { useFolded } from './Card';
import { keptLine } from './exportRpy';

// 볼 때와 글을 고칠 때 상자 모양이 같다. 고칠 때는 글자 자리가 입력칸으로 바뀌고,
// 줄 종류·순서·삭제 단추는 상자 왼쪽 바깥에, 연출 입력칸은 오른쪽 바깥에 붙는다
export const BoxView = memo(function BoxView({ id, selected }: NodeProps) {
  // 지금 커서가 있는 줄이나 선택지·조건 (그 자리 왼쪽에 단추 묶음이 붙는다)
  const [active, setActive] = useState<string | null>(null);
  const project = useStore((s) => s.project);
  const editing = useStore((s) => s.inlineEdit === id);
  // 고치는 상자만 확대 배율을 따라 다시 그린다 (태그 상자의 끈적 덩어리 크기 맞추기)
  const zoom = useFlow((s) => (editing ? s.transform[2] : 1));
  const update = useStore((s) => s.update);
  const tagTarget = useTagTarget((s) => s.id);
  const b = project.nodes.find((n) => n.id === id);
  if (!b) return null;
  // 태그 상자: 이 상자에서 대사·내레이션 글 칸에 커서가 있을 때
  const tagLine = editing && tagTarget?.startsWith('in-') ? b.lines.find((l) => 'in-' + l.id === tagTarget && isSayLine(l)) : undefined;
  const g = project.labels.find((l) => l.id === b.group);
  const isEntry = g?.entry === b.id;
  const isStart = project.project.startNode === b.id;
  const tb = project.layout.direction === 'TB';
  const cls = ['box', selected && 'sel', editing && 'editing'].filter(Boolean).join(' ');
  const onEsc = (e: React.KeyboardEvent) => e.key === 'Escape' && useStore.setState({ inlineEdit: null });
  return (
    <div className={cls + (b.color ? ' own-color' : '')} style={{ '--g': b.color ?? g?.color ?? 'var(--panel)', ...(b.color && { '--own-bt': isLight(b.color) ? '#1c1c1e' : '#ffffff' }), ...(b.w && { width: b.w }) } as React.CSSProperties}>
      {editing && <FlowMenu b={b} onExit={() => setActive('exit')} />}
      {tagLine && (
        <TagBar
          targetId={'in-' + tagLine.id}
          className="tagbar-box"
          zoom={zoom}
          fold
          extra={<BoxFields l={tagLine} set={(fn, key) => update((p) => { const x = ops.findBox(p, b.id)?.lines.find((v) => v.id === tagLine.id); if (x) fn(x); }, key)} />}
        />
      )}
      <Handle type="target" id="in" position={tb ? Position.Top : Position.Left} />
      <div className="box-head">
        <span className="badge" title="렌파이 label">
          {g?.name ?? '?'}
          {!isEntry && <small>.{b.id}</small>}
        </span>
        {isStart && <span className="badge start">시작</span>}
        {editing ? (
          <input
            id={'in-title-' + b.id}
            className="nodrag box-title ed"
            value={b.title}
            placeholder="(제목 없음)"
            onKeyDown={onEsc}
            onChange={(e) => update((p) => void (ops.findBox(p, b.id)!.title = e.target.value), 'title' + b.id)}
          />
        ) : (
          <span className="box-title" data-part="title">{b.title || '(제목 없음)'}</span>
        )}
        <div className="box-tools">
          <ShaderButton kind="box" id={b.id} own={b.shader} inherited={g?.shader} />
          <HudButton b={b} />
        </div>
      </div>
      <Lines b={b} editing={editing} active={active} setActive={setActive} />
      <Exits b={b} editing={editing} tb={tb} active={active} setActive={setActive} />
      <BoxResize b={b} />
    </div>
  );
});

// 상자 오른쪽 아래 크기 손잡이 (세션 81): 끌면 상자 폭이 바뀐다(긴 제목도 다 보이게). 더블클릭하면 기본 폭.
// 폭은 대본 nodes[].w (FEATURE 27), 원고와는 상관없음. 끄는 동안 바뀐 것은 되돌리기 한 번으로 묶인다(같은 key)
export const BOX_W = 250;
const BOX_W_MAX = 900;
function BoxResize({ b }: { b: BoxNode }) {
  const update = useStore((s) => s.update);
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const box = e.currentTarget.parentElement as HTMLElement;
    const zoom = box.getBoundingClientRect().width / box.offsetWidth || 1; // 캔버스 확대 비율
    const x0 = e.clientX;
    const w0 = box.offsetWidth;
    const key = 'w' + b.id + ':' + Date.now();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    document.body.classList.add('box-resizing');
    const move = (ev: PointerEvent) => {
      const w = Math.round(Math.min(BOX_W_MAX, Math.max(BOX_W, w0 + (ev.clientX - x0) / zoom)));
      update((p) => {
        const n = ops.findBox(p, b.id);
        if (!n) return;
        if (w === BOX_W) delete n.w;
        else n.w = w;
      }, key);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      document.body.classList.remove('box-resizing');
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  return (
    <div
      className="nodrag nopan box-resize"
      title="끌어서 상자 폭 바꾸기 · 더블클릭: 기본 폭"
      onPointerDown={onDown}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (b.w) update((p) => void delete ops.findBox(p, b.id)!.w);
      }}
    />
  );
}

const isSayLine = (l: Line) => l.type === 'say' || l.type === 'narration';

// 상자 아래 다음 흐름. 선택지와 조건 갈래는 대사 줄처럼 커서가 들어가면 왼쪽 바깥에 ⠿ ＋ ✕ 묶음이 붙고,
// ⠿로 끌어 순서를 바꾼다. 선은 선택지·갈래 id에 붙어 있어서 순서를 바꿔도 끊기지 않는다. "그 밖"은 늘 맨 끝
function Exits({ b, editing, tb, active, setActive }: { b: BoxNode; editing: boolean; tb: boolean } & ActiveProps) {
  const update = useStore((s) => s.update);
  const wrap = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState<number | null>(null);
  const ex = b.exit;
  const isMenu = ex.type === 'menu';
  const rows: { id: string }[] = ex.type === 'menu' ? ex.choices : ex.type === 'if' ? ex.branches : [];
  // 고칠 갈래 목록 (선택지면 choices, 조건이면 branches)
  const list = (p: Parameters<Parameters<typeof update>[0]>[0]): { id: string }[] | null => {
    const x = ops.findBox(p, b.id)!.exit;
    return x.type === 'menu' ? x.choices : x.type === 'if' ? x.branches : null;
  };
  const drag = usePtrDrag(wrap, '[data-row]', (from, to) => update((p) => void (list(p) && ops.moveIn(list(p)!, from, to))));
  const onEsc = (e: React.KeyboardEvent) => e.key === 'Escape' && useStore.setState({ inlineEdit: null });

  const ai = editing ? rows.findIndex((r) => r.id === active) : -1;

  // 다음 흐름 자리에 커서가 있으면(갈래 칸, 또는 그 자리를 누름) 오른쪽에 선택지·정답·화면 칸 (ExitSide.tsx)
  const inExit = editing && !!active && !b.lines.some((l) => l.id === active);
  const [xsTop, setXsTop] = useState<number | null>(null);

  // 단추 묶음이 지금 갈래 높이를 따라가게 (상자 안 좌표)
  useLayoutEffect(() => {
    const row = ai >= 0 ? (wrap.current?.querySelector(`[data-row="${rows[ai].id}"]`) as HTMLElement | null) : null;
    const t = row ? row.offsetTop : null;
    if (t !== top) setTop(t);
    const part = inExit && active !== 'exit' ? (wrap.current?.querySelector(`[data-part="${active}"]`) as HTMLElement | null) : null;
    const xt = !inExit ? null : part ? part.offsetTop : wrap.current ? wrap.current.offsetTop : null;
    if (xt !== xsTop) setXsTop(xt);
  });
  // 다음 흐름 자리를 누르거나 그 안 칸에 커서가 오면 그 갈래(없으면 'exit')를 지금 자리로
  const partOf = (el: EventTarget) => ((el as HTMLElement).closest?.('[data-part]') as HTMLElement | null)?.dataset.part ?? 'exit';

  const focus = (id: string) => requestAnimationFrame(() => document.getElementById('in-' + id)?.focus());
  const addAfter = (i: number) => {
    const c = isMenu ? ops.newChoice() : ops.newBranch();
    changeThenFocus(() => update((p) => void list(p)?.splice(i + 1, 0, c as never)), 'in-' + c.id);
  };
  // 하나 지우기. 커서는 앞 갈래(없으면 다음)로. 마지막 하나를 지우면 선택지·조건 분기 자체를 없애고
  // "→ 다음"으로 돌린다(그 갈래가 이어져 있던 상자로 이어짐). 커서는 상자 마지막 줄로
  const remove = (i: number) => {
    if (rows.length <= 1) {
      const last = b.lines[b.lines.length - 1];
      changeThenFocus(() => {
        setActive(null);
        update((p) => ops.setExitType(ops.findBox(p, b.id)!, 'next'));
      }, 'in-' + (last ? last.id : 'title-' + b.id));
      return;
    }
    const near = rows[i - 1] ?? rows[i + 1];
    update((p) => {
      const a = list(p);
      if (a && a.length > 1) a.splice(i, 1);
    });
    if (near) {
      setActive(near.id);
      focus(near.id);
    }
  };
  const rowProps = (id: string, i: number, cls: string) => ({
    className: cls + drag.cls(i, rows.length) + (editing && id === active ? ' active' : ''),
    'data-part': id,
    'data-row': id,
    onFocus: editing ? () => setActive(id) : undefined,
  });

  return (
    <>
      <div
        className="box-exit"
        ref={wrap}
        onFocusCapture={editing ? (e) => setActive(partOf(e.target)) : undefined}
        onMouseDown={editing ? (e) => !(e.target as HTMLElement).closest('input, select, textarea, button, .react-flow__handle') && setActive(partOf(e.target)) : undefined}
      >
        {ex.type === 'next' && (
          <>
            <div className="exit-label">→ 다음{!ex.target && <span className="todo"> (연결 안 됨)</span>}</div>
            <Handle type="source" id="next" position={tb ? Position.Bottom : Position.Right} />
          </>
        )}
        {ex.type === 'menu' && ex.ask?.text.trim() && <MenuAskView ask={ex.ask} />}
        {ex.type === 'menu' &&
          ex.choices.map((c, i) => (
            <div key={c.id} {...rowProps(c.id, i, 'choice')}>
              <span {...drag.grip(i)} className="grip pl-grip nodrag nopan">⠿</span>
              ◆{' '}
              {editing ? (
                <input
                  id={'in-' + c.id}
                  className="nodrag ed"
                  value={c.text}
                  placeholder={`선택지 ${i + 1}`}
                  onKeyDown={(e) => {
                    onEsc(e);
                    // 빈 선택지에서 BackSpace: 그 선택지를 지우고 앞 선택지로
                    if (e.key === 'Backspace' && !c.text && ex.choices.length > 1) {
                      e.preventDefault();
                      remove(i);
                    }
                  }}
                  onChange={(e) => update((p) => void ((ops.findBox(p, b.id)!.exit as any).choices[i].text = e.target.value), 'choice' + c.id)}
                />
              ) : (
                c.text || <i className="todo">(빈 선택지)</i>
              )}
              {c.media && <MediaMark files={[['평소', c.media.idle], ['올렸을 때', c.media.hover], ['확정할 때', c.media.select]]} />}
              {c.media?.link && (c.media.idle || c.media.hover || c.media.select) && <LinkMark />}
              {(c.condition || c.actions.length > 0) && <ChoiceFlags cond={c.condition} actions={c.actions} />}
              <Handle type="source" id={'c:' + c.id} position={Position.Right} />
            </div>
          ))}
        {editing && ex.type === 'menu' && (
          <button className="nodrag faint-add" onClick={() => addAfter(ex.choices.length - 1)}>
            + 선택지
          </button>
        )}
        {ex.type === 'if' && (
          <>
            {ex.branches.map((c, i) => (
              <div key={c.id} {...rowProps(c.id, i, 'choice branch')}>
                <span {...drag.grip(i)} className="grip pl-grip nodrag nopan">⠿</span>
                <span className="br-kw">{i === 0 ? '만약' : '아니고'}</span>
                {editing ? (
                  <CondInput
                    id={'in-' + c.id}
                    className="nodrag"
                    compact
                    value={c.cond}
                    placeholder="조건 (예: love >= 5)"
                    onChange={(v) =>
                      update((p) => {
                        const x = ops.findBox(p, b.id)!.exit;
                        if (x.type === 'if') x.branches[i].cond = v;
                      }, 'branch' + c.id)
                    }
                  />
                ) : (
                  <span className="br-cond" title={c.cond}>{c.cond ? condWords(c.cond) : <i className="todo">(빈 조건)</i>}</span>
                )}
                <Handle type="source" id={'b:' + c.id} position={Position.Right} />
              </div>
            ))}
            {editing && (
              <button className="nodrag faint-add" onClick={() => addAfter(ex.branches.length - 1)}>
                + 조건
              </button>
            )}
            <div className="choice branch else" data-part="else">
              <span className="br-kw">그 밖</span>
              {!ex.else && <span className="todo"> (연결 안 됨)</span>}
              <Handle type="source" id="else" position={Position.Right} />
            </div>
          </>
        )}
        {ex.type === 'call' && (
          <>
            <div className="exit-label call">
              ⤷ call{!ex.target && <span className="todo"> (대상 없음)</span>} · 복귀 후{!ex.then && ' return'}
            </div>
            <Handle type="source" id="call" className="h-call" position={tb ? Position.Bottom : Position.Right} style={tb ? { left: '30%' } : { top: '75%' }} />
            <Handle type="source" id="then" position={tb ? Position.Bottom : Position.Right} style={tb ? { left: '70%' } : { top: '90%' }} />
          </>
        )}
        {ex.type === 'screen' && <ScreenExit b={b} />}
        {ex.type === 'answer' && <AnswerExit b={b} editing={editing} />}
        {ex.type === 'return' && <div className="exit-label end">■ 끝 (return)</div>}
      </div>
      {inExit && xsTop !== null && <ExitSide b={b} active={active} top={xsTop} />}
      {ai >= 0 && top !== null && (
        <div className="side side-l side-exit nodrag" style={{ top }}>
          <span {...drag.grip(ai)}>⠿</span>
          <span className="side-kind">{isMenu ? '◆ 선택지' : '◇ 조건'}</span>
          <button className="nodrag" title={isMenu ? '아래에 새 선택지' : '아래에 새 조건'} onClick={() => addAfter(ai)}>＋</button>
          <button
            className="nodrag"
            title={rows.length > 1 ? (isMenu ? '이 선택지 지우기 (빈 칸에서 BackSpace도 돼요)' : '이 조건 지우기') : isMenu ? '선택지 없애기 (→ 다음 상자로)' : '조건 분기 없애기 (→ 다음 상자로)'}
            onClick={() => remove(ai)}
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}

// 상자와 label의 [셰이더] 아래 [♡ HUD] 버튼 (세션 79, 81). HUD 보이기/숨기기는 대사 줄이 아니라 상자나 label에서 고른다.
// [셰이더]처럼 늘 있고(흐리게, 올리면 진하게), 고른 것이 있으면 꽉 찬 하트로 칠해진다. label 것을 따르는 상자는 흐린 점선 테두리.
// 상자: 누르면 상자를 고르고 오른쪽 [HUD] 카드를 펴서 보여 준다. 데이터는 상자 맨 앞의 hud 줄(FEATURE 18).
// label: 누르면 오른쪽 칸이 그 label의 HUD 고르기로 바뀐다(LabelHudPanel). 데이터는 labels[].hud (FEATURE 27)
function HudButton({ b, label }: { b?: BoxNode; label?: LabelGroup }) {
  const screens = useStore((s) => s.project.screens);
  const g = useStore((s) => label ?? s.project.labels.find((x) => x.id === b?.group));
  const open = useStore((s) => !!label && s.hudOf === label.id);
  const huds = (screens ?? []).filter((s) => s.kind === 'hud');
  const known = (id?: string) => huds.some((h) => h.id === id);
  const picks = b ? b.lines.filter((l) => l.type === 'hud').map((l) => ({ screen: l.screen, stop: !!l.stop })) : (label?.hud ?? []).map((h) => ({ screen: h.screen as string | undefined, stop: !!h.stop }));
  const bad = picks.some((x) => !known(x.screen));
  const shown = picks.filter((x) => !x.stop && known(x.screen)).length;
  const hidden = picks.filter((x) => x.stop && known(x.screen)).length;
  const inh = !!b && !shown && !hidden && (g?.hud ?? []).some((h) => known(h.screen));
  const text = bad ? '♡ HUD ⚠' : shown || hidden ? `♥ HUD${shown ? ' ' + shown : ''}${hidden ? ' −' + hidden : ''}` : '♡ HUD';
  return (
    <button
      className={'nodrag sh-btn hud-btn' + (shown || hidden ? ' set' : inh ? ' inh' : '') + (bad ? ' bad' : '') + (open ? ' open' : '')}
      title={(bad ? 'HUD를 아직 안 고른 자리가 있어요\n' : '') + (inh ? 'label의 HUD를 따라요\n' : '') + (b ? '이 상자에서 HUD를 보일지 숨길지 골라요\n눌러서 오른쪽에서 골라요' : '이 label의 상자마다 HUD를 보일지 숨길지 골라요\n눌러서 오른쪽에서 골라요')}
      onClick={(e) => {
        e.stopPropagation();
        if (label) return useStore.getState().openLabelHud(label.id);
        if (!b) return;
        useStore.getState().select([b.id]);
        useFolded.setState({ 'i-hud': false });
        requestAnimationFrame(() => document.getElementById('card-hud')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {text}
    </button>
  );
}

// 상자와 label 오른쪽 위의 [셰이더] 버튼. 누르면 오른쪽 편집 칸이 셰이더 고르기로 바뀐다
// 정해 둔 셰이더가 있으면 켜진 색, label 것을 따르는 상자는 흐린 테두리
function ShaderButton({ kind, id, own, inherited }: { kind: 'box' | 'label'; id: string; own?: BoxShader; inherited?: BoxShader }) {
  const open = useStore((s) => s.shaderOf?.kind === kind && s.shaderOf.id === id);
  const eff = own ?? inherited ?? null;
  const title = (own ? `셰이더: ${shaderLabel(own)}` : inherited ? `셰이더: label을 따름 (${shaderLabel(inherited)})` : '셰이더: 정하지 않음') + '\n눌러서 오른쪽에서 골라요';
  return (
    <button
      className={'nodrag sh-btn' + (own ? ' set' : inherited ? ' inh' : '') + (open ? ' open' : '')}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        useStore.getState().openShader(kind, id);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {eff ? `◐ ${shaderLabel(eff)}` : '◐ 셰이더'}
    </button>
  );
}


interface ActiveProps {
  active: string | null;
  setActive: (id: string | null) => void;
}

// 글을 쓰는 줄 (완료/취소 버블이 붙음)
const TEXT_LINE = new Set<Line['type']>(['say', 'narration', 'command', 'note']);

function Lines({ b, editing, active, setActive }: { b: BoxNode; editing: boolean } & ActiveProps) {
  const update = useStore((s) => s.update);
  const upd = (fn: (x: BoxNode) => void, key?: string) => update((p) => fn(ops.findBox(p, b.id)!), key);
  const [top, setTop] = useState<number | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const drag = usePtrDrag(wrap, '[data-line]', (from, to) => upd((x) => ops.moveIn(x.lines, from, to)));

  const ai = editing ? b.lines.findIndex((l) => l.id === active) : -1;
  const al = ai >= 0 ? b.lines[ai] : null;

  // 오른쪽 글자 효과 칸이 지금 쓰는 줄을 따라가게 알린다
  useEffect(() => {
    if (editing && active && b.lines.some((l) => l.id === active)) useStore.setState({ activeLine: active });
  }, [editing, active]);

  // 단추 묶음이 지금 줄 높이를 따라 내려가게 한다 (상자 안 좌표라 확대해도 그대로)
  useLayoutEffect(() => {
    const row = al && (wrap.current?.querySelector(`[data-line="${al.id}"]`) as HTMLElement | null);
    const t = row ? row.offsetTop : null;
    if (t !== top) setTop(t);
  });

  const addAfter = (i: number, like?: Line) => {
    const nl: Line = { id: uid('l'), type: like && (like.type === 'say' || like.type === 'narration') ? like.type : 'narration', who: like?.who, text: '' };
    changeThenFocus(() => upd((x) => void x.lines.splice(i + 1, 0, nl)), 'in-' + nl.id);
  };

  const remove = (i: number) => {
    const next = b.lines[i + 1] ?? b.lines[i - 1];
    upd((x) => void x.lines.splice(i, 1));
    if (next) changeThenFocus(() => setActive(next.id), 'in-' + next.id);
  };

  const onKey = (e: React.KeyboardEvent, i: number, l: Line) => {
    if (e.key === 'Escape') useStore.setState({ inlineEdit: null });
    else if (hit(e, 'newLine')) {
      e.preventDefault();
      e.stopPropagation(); // 연출 줄(글 칸이 아님)에서는 React Flow가 Ctrl+Enter를 상자 고르기 풀기로 받아 편집이 닫힘
      addAfter(i, l);
    }
    // 빈 글 칸에서 Delete면 그 줄을 지움 (글이 있으면 원래대로 글자 지움). 글 칸이 없는 줄은 App.tsx Keys가 받음
    else if ((e.target as HTMLElement).tagName === 'TEXTAREA' && !l.text && !e.nativeEvent.isComposing && hit(e, 'deleteLine')) {
      e.preventDefault();
      deleteLine(l.id);
    }
  };

  const setLine = (i: number) => (fn: (x: Line) => void, key?: string) => upd((x) => fn(x.lines[i]), key);

  // 연출·플래그 줄의 오른쪽 칸(고르는 칸, 숫자 칸)에서도 Ctrl+Enter로 아래에 새 줄
  const onSideKey = (e: React.KeyboardEvent) => {
    if (!al || !hit(e, 'newLine')) return;
    e.preventDefault();
    e.stopPropagation(); // 위 onKey와 같은 까닭
    addAfter(ai, al);
  };

  return (
    <div className="box-lines" ref={wrap}>
      {b.lines.map((l, i) => (
        <LineRow
          key={l.id}
          l={l}
          editing={editing}
          active={editing && l.id === active}
          cls={drag.cls(i, b.lines.length)}
          grip={drag.grip(i)}
          onFocus={() => setActive(l.id)}
          onKey={(e) => onKey(e, i, l)}
          onText={(v) => upd((x) => void (x.lines[i].text = v), 'text' + l.id)}
        />
      ))}
      {!b.lines.some((l) => l.type !== 'hud') && <div className="more">대사 없음</div>}

      {editing && al && top !== null && (
        <>
          {/* 왼쪽: 손잡이와 줄 삭제만 있는 끈적한 방울 (세션 91). 손잡이를 톡 누르거나 Alt+←면 줄 종류 고르기 */}
          <div className="side-chip" style={{ top }} key="l" ref={chip}>
            <LineChip
              grip={drag.grip(ai, () => useStore.setState({ typeMenu: { line: al.id, where: 'box' } }))}
              onDelete={() => remove(ai)}
              extra={al.type === 'say' && al.attr ? <OldAttr attr={al.attr} clear={() => upd((x) => void delete x.lines[ai].attr)} /> : undefined}
            />
          </div>
          <TypeMenuFor l={al} set={setLine(ai)} where="box" anchor={chip} />
          {/* 오른쪽 칸이 있는 줄(연출·입력·플래그)은 그 칸 바깥 오른쪽에 (칸에 가려 안 보이던 것, 2026-12-03 사용자) */}
          {(TEXT_LINE.has(al.type) || isStage(al.type) || al.type === 'input' || al.type === 'flag') && (
            <DoneBubble key={al.id} top={top} far={!TEXT_LINE.has(al.type)} onDone={() => addAfter(ai, al)} onCancel={() => useStore.setState({ inlineEdit: null })} />
          )}
          {isStage(al.type) && (
            <div className="side side-r nodrag" style={{ top }} onKeyDown={onSideKey}>
              <StageFields l={al} nd="nodrag" set={setLine(ai)} />
              <StagePick l={al} set={setLine(ai)} />
            </div>
          )}
          {al.type === 'input' && (
            <div className="side side-r nodrag" style={{ top }} onKeyDown={onSideKey}>
              <InputFields l={al} nd="nodrag" set={setLine(ai)} />
            </div>
          )}
          {al.type === 'flag' && (
            <div className="side side-r nodrag" style={{ top }} onKeyDown={onSideKey}>
              <ActionInput value={al.text} onChange={(v) => upd((x) => void (x.lines[ai].text = v), 'text' + al.id)} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

// 상자 안 줄 순서 바꾸기: 손잡이(⠿)를 누른 채 끌어 놓는다. 캔버스 안이라 HTML 끌어 놓기 대신 포인터로 한다
// (React Flow의 상자 끌기·화면 이동과 겹치지 않게). 볼 때도 고칠 때도 된다
// 선택지·조건 갈래도 같은 것으로 끈다 (sel로 고를 줄을 찾는다)
function usePtrDrag(wrap: React.RefObject<HTMLDivElement>, sel: string, move: (from: number, to: number) => void) {
  const [st, setSt] = useState<{ from: number; to: number | null } | null>(null);
  // tap: 끌지 않고 톡 누르기만 했을 때 (상자 안 고치는 줄의 손잡이 → 줄 종류 고르기)
  const grip = (i: number, tap?: () => void) => ({
    className: 'grip nodrag nopan',
    title: tap ? `끌어서 순서 바꾸기 · 톡 누르면 줄 종류 (${keyOf('lineType')})` : '끌어서 순서 바꾸기',
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);
      let to: number | null = null;
      const x0 = e.clientX, y0 = e.clientY;
      let far = false;
      setSt({ from: i, to });
      const onMove = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 4) far = true;
        const rows = [...(wrap.current?.querySelectorAll<HTMLElement>(sel) ?? [])];
        let k = rows.findIndex((r) => {
          const rc = r.getBoundingClientRect();
          return ev.clientY < rc.top + rc.height / 2;
        });
        if (k < 0) k = rows.length;
        if (k !== to) setSt({ from: i, to: (to = k) });
      };
      const onUp = () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onUp);
        if (to !== null && to !== i && to !== i + 1) move(i, to);
        else if (!far && tap) tap();
        setSt(null);
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    },
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onDoubleClick: (e: React.MouseEvent) => e.stopPropagation(),
  });
  const cls = (i: number, n: number) => {
    if (!st) return '';
    const real = st.to !== null && st.to !== st.from && st.to !== st.from + 1;
    return (st.from === i ? ' dragging' : '') + (real && st.to === i ? ' drop-before' : '') + (real && st.to === n && i === n - 1 ? ' drop-after' : '');
  };
  return { grip, cls };
}

interface RowProps {
  l: Line;
  editing: boolean;
  active: boolean;
  cls: string;
  grip: object;
  onFocus: () => void;
  onKey: (e: React.KeyboardEvent) => void;
  onText: (v: string) => void;
}

// 글이 글 상자 그림에 묶여 있다는 체인 표시 (FEATURE 28)
function LinkMark() {
  return (
    <span className="link-mark" title="글이 글 상자 그림에 묶여 있어요. 그림의 크기, 회전, 옮김, 네 점 변형, 그림 효과를 글도 같이 받아요">
      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden><path d="M6.6 9.4a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.9.9M9.4 6.6a3 3 0 0 0-4.2 0L2.9 8.9a3 3 0 0 0 4.2 4.2l.9-.9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
    </span>
  );
}

// 글 뒤에 그림/영상이 깔렸다는 표시 (대사 글 상자, 선택지 뒤 그림). 마우스를 올리면 파일 이름
function MediaMark({ files }: { files: [string, string | undefined][] }) {
  const list = files.filter(([, f]) => f).map(([k, f]) => (k ? k + ': ' : '') + f);
  if (!list.length) return null;
  return (
    <span className="media-mark" data-testid="media-mark" title={'글 뒤 그림/영상\n' + list.join('\n')}>
      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden><rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="5.5" cy="6.5" r="1.4" fill="currentColor" /><path d="M2.5 12l3.8-3.6 2.6 2.4 2-1.8 2.6 2.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
    </span>
  );
}

// 줄 하나. 볼 때와 고칠 때 같은 자리에 같은 크기로 그린다
function LineRow({ l, editing, active, cls, grip, onFocus, onKey, onText }: RowProps) {
  const ch = useStore((s) => (l.type === 'say' ? s.project.characters.find((c) => c.id === l.who) : undefined));
  const tagsOn = useStore((s) => s.project.settings.allowTextTags);
  const project = useStore((s) => (l.type === 'flag' || l.type === 'input' ? s.project : null));
  const screens = useStore((s) => (l.type === 'hud' ? s.project.screens : undefined));
  // 플래그 바꾸기 줄은 글을 쓰지 않아 연출 줄처럼 그린다 (오른쪽 칸에서 고름)
  const stage = isStage(l.type) || l.type === 'flag' || l.type === 'input';
  const kind = l.type === 'flag' || l.type === 'input' ? 'pl-stage pl-flag' : stage ? 'pl-stage' : l.type === 'command' ? 'cmd' : l.type === 'note' ? 'note' : l.type === 'narration' ? 'narr' : 'say';
  const empty = l.extend ? '(앞 대사에 이어 쓸 글)' : { narration: '(빈 내레이션)', say: '(빈 대사)', command: '(빈 명령)', note: '(빈 메모)' }[l.type as 'say'];

  let body;
  if (l.type === 'input') {
    const f = project!.variables.find((v) => v.id === l.flag);
    body = <span className="pl-text">✎ 입력 {f ? <code>{f.name}</code> : <i className="todo">(플래그를 고르세요)</i>}{l.text.trim() && <> · {l.text}</>}</span>;
  } else if (l.type === 'flag')
    body = <span className="pl-text">⚑ {l.text.trim() ? <code>{actionWords(project!, l.text)}</code> : <i className="todo">(플래그를 고르세요)</i>}</span>;
  else if (stage) {
    const { code, problem } = stageCode(l, screens);
    body = (
      <span className="pl-text">
        {STAGE_ICON[l.type]} {code ? <code>{code.split('\n')[0]}</code> : <i className="todo">({problem})</i>}
        {code?.includes('\n') && (
          <span className="pl-wait" title={'다음으로: ' + code.split('\n').slice(1).join(' ')}>
            {l.wait === true ? '⏸ 클릭 기다림' : typeof l.wait === 'number' ? `⏸ ${l.wait}초` : '⏸ 다 틀고 나서'}
          </span>
        )}
      </span>
    );
  } else if (editing)
    body = (
      <textarea
        id={'in-' + l.id}
        className="nodrag nowheel pl-text ed"
        rows={1}
        value={l.text}
        placeholder={empty}
        data-tags={isSayLine(l) ? '1' : undefined}
        onKeyDown={onKey}
        onChange={(e) => onText(e.target.value)}
      />
    );
  else body = <span className="pl-text">{!l.text ? <i className="todo">{empty}</i> : isSayLine(l) && ((tagsOn && l.text.includes('{')) || l.text.includes('[')) ? <TagView text={l.text} tagsOn={tagsOn} /> : l.text}</span>;

  return (
    <div
      className={'pl ' + kind + (editing ? ' nodrag' : '') + (active ? ' active' : '') + cls}
      data-part={l.id}
      data-line={l.id}
      // HUD 줄은 상자 머리 [HUD]에서 고르므로 줄 목록에서는 숨김 (끌기 순서 번호는 그대로 맞게 DOM에는 둠)
      style={l.type === 'hud' ? { display: 'none' } : undefined}
      onFocus={editing ? onFocus : undefined}
      // 연출 줄은 글을 쓰지 않으니 줄 자체가 포커스를 받는다
      id={editing && stage ? 'in-' + l.id : undefined}
      tabIndex={editing && stage ? 0 : undefined}
      onKeyDown={editing && stage ? onKey : undefined}
    >
      <span {...grip} className="grip pl-grip nodrag nopan">⠿</span>
      {l.type === 'say' && (
        <span className={'who' + (ch ? '' : ' unknown')} style={{ '--c': ch?.color ?? '#ef4444' } as React.CSSProperties}>
          {ch?.name ?? l.who ?? '?'}
        </span>
      )}
      {l.type === 'say' && l.attr && <span className="attr">({l.attr})</span>}
      {l.type === 'narration' && l.extend && <span className="who ext" title={EXTEND_HINT}>↳ 덧붙임</span>}
      {l.type === 'note' && <span className="mark">#</span>}
      {keptLine(l) && <span className="keep-mark" title="상자 끝까지 남기기: 다음 대사가 나와도 이 글이 상자가 끝날 때까지 화면에 남아요 (글꼴 버블 [진행] 탭)">📌</span>}
      {isSayLine(l) && l.say?.box === 'media' && <MediaMark files={[['', l.say.media]]} />}
      {isSayLine(l) && l.say?.box === 'media' && l.say.media_link && <LinkMark />}
      {body}
    </div>
  );
}

// 화면 부르기 (FEATURE 17): 화면 이름과 돌려준 값마다 갈래 점, 그 밖
function ScreenExit({ b }: { b: BoxNode }) {
  const sc = useStore((s) => (b.exit.type === 'screen' ? s.project.screens?.find((x) => x.id === (b.exit as { screen: string | null }).screen) : undefined));
  if (b.exit.type !== 'screen') return null;
  const ex = b.exit;
  return (
    <>
      <div className="exit-label">▣ 화면 {sc ? <code>{sc.title || sc.name}</code> : <span className="todo">(화면 없음)</span>}</div>
      {ex.outs.map((o) => (
        <div key={o.id} className="choice branch" data-part={o.id}>
          <span className="br-kw">값</span>
          <span className="br-cond">{o.value}</span>
          <Handle type="source" id={'s:' + o.id} position={Position.Right} />
        </div>
      ))}
      <div className="choice branch else" data-part="else">
        <span className="br-kw">그 밖</span>
        {!ex.else && <span className="todo"> (연결 안 됨)</span>}
        <Handle type="source" id="else" position={Position.Right} />
      </div>
    </>
  );
}

// 정답 입력 (FEATURE 32): 묻는 글, 정답마다 갈래 점, 틀림. 쓰는 중이면 묻는 글과 정답 글을 바로 고침 (플래그·정확히는 상자 오른쪽 칸 ExitSide)
function AnswerExit({ b, editing }: { b: BoxNode; editing: boolean }) {
  const update = useStore((s) => s.update);
  const vars = useStore((s) => s.project.variables);
  if (b.exit.type !== 'answer') return null;
  const ex = b.exit;
  const put = (fn: (x: Extract<BoxNode['exit'], { type: 'answer' }>) => void, key: string) =>
    update((p) => {
      const x = ops.findBox(p, b.id)!.exit;
      if (x.type === 'answer') fn(x);
    }, key);
  const onEsc = (e: React.KeyboardEvent) => e.key === 'Escape' && useStore.setState({ inlineEdit: null });
  const keep = vars.find((f) => f.id === ex.keep);
  return (
    <>
      <div className="exit-label answer-ask" data-part="ask">
        ✎{' '}
        {editing ? (
          <input id={'in-ask-' + b.id} className="nodrag ed" value={ex.ask} placeholder="묻는 글 (예: 범인의 이름은?)" onKeyDown={onEsc} onChange={(e) => put((x) => void (x.ask = e.target.value), 'ask' + b.id)} />
        ) : (
          ex.ask || <i className="todo">(묻는 글 없음)</i>
        )}
        {keep && <span className="ch-act" title="친 값을 이 플래그에 넣어요">⚑ {keep.name}</span>}
      </div>
      {ex.cases.map((c, i) => {
        const f = vars.find((v) => v.id === c.flag);
        return (
          <div key={c.id} className="choice branch" data-part={c.id}>
            <span className="br-kw">정답</span>
            {editing ? (
              <input
                id={'in-' + c.id}
                className="nodrag ed"
                value={c.text}
                placeholder="철수 / 김철수"
                onKeyDown={onEsc}
                onChange={(e) => put((x) => void (x.cases[i].text = e.target.value), 'answer' + c.id)}
              />
            ) : (
              <span className="br-cond" title={c.text}>{c.text || (!f && <i className="todo">(빈 정답)</i>)}</span>
            )}
            {f && <span className="ch-cond" title="이 플래그의 값도 정답">[{f.name}]</span>}
            <Handle type="source" id={'a:' + c.id} position={Position.Right} />
          </div>
        );
      })}
      {editing && (
        <button className="nodrag faint-add" onClick={() => put((x) => void x.cases.push(ops.newAnswer()), 'add' + b.id)}>
          + 정답
        </button>
      )}
      {ex.retry && (
        <div className="exit-label answer-retry-view" data-part="retry" title={ex.retry.hints.filter((h) => h.trim()).join(' / ') || undefined}>
          ↻ 틀리면 다시 묻기 · {ex.retry.tries > 0 ? `기회 ${ex.retry.tries}번` : '맞힐 때까지'}
          {ex.retry.hints.some((h) => h.trim()) && ` · 힌트 ${ex.retry.hints.filter((h) => h.trim()).length}`}
        </div>
      )}
      {!(ex.retry && ex.retry.tries <= 0) && (
        <div className="choice branch else" data-part="else">
          <span className="br-kw">틀림</span>
          {!ex.else && <span className="todo"> (연결 안 됨)</span>}
          <Handle type="source" id="else" position={Position.Right} />
        </div>
      )}
    </>
  );
}

// 상자 안 선택지 위 질문 대사 (상자 오른쪽 칸 ExitSide에서 고침)
function MenuAskView({ ask }: { ask: MenuAsk }) {
  const ch = useStore((s) => s.project.characters.find((c) => c.id === ask.who));
  return (
    <div className="menu-ask-view" title="선택지 질문 대사 (선택지 칸에 커서를 두면 상자 오른쪽에서 고쳐요)">
      {ask.who && <span className={'who' + (ch ? '' : ' unknown')} style={{ '--c': ch?.color ?? '#ef4444' } as React.CSSProperties}>{ch?.name ?? ask.who}</span>}
      <span className="pl-text">{ask.text}</span>
    </div>
  );
}

// 상자 안 선택지의 플래그 표시: 보이는 조건과 고르면 바꾸기
function ChoiceFlags({ cond, actions }: { cond: string | null; actions: string[] }) {
  const project = useStore((s) => s.project);
  return (
    <span className="ch-flags">
      {cond && <span className="ch-cond" title={'이 조건일 때만 보여요: ' + cond}>if {condWords(cond)}</span>}
      {actions.filter((a) => a.trim()).map((a, i) => (
        <span key={i} className="ch-act" title="고르면 바뀌어요">⚑ {actionWords(project, a)}</span>
      ))}
    </span>
  );
}

export function GroupFrame({ data }: NodeProps) {
  const g = useStore((s) => s.project.labels.find((l) => l.id === (data as any).groupId));
  if (!g) return null;
  // label 배경은 label 색 그대로 칠한다. 제목 글자는 배경 밝기에 맞춰 검정/흰색
  return (
    <div className="frame" style={{ '--g': g.color, '--gt': isLight(g.color) ? '#1c1c1e' : '#ffffff' } as React.CSSProperties}>
      <span title="클릭: 이 label의 상자 모두 선택">
        {g.title ? `${g.title} · ` : ''}
        <code>{g.name}</code>
      </span>
      <div className="box-tools">
        <ShaderButton kind="label" id={g.id} own={g.shader} />
        <HudButton label={g} />
      </div>
    </div>
  );
}
