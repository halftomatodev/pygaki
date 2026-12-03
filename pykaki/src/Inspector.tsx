import { Hint } from './Help';
import { useStore } from './store';
import * as ops from './ops';
import type { BoxNode, Line, Project } from './types';
import { uid } from './util';
import { Card } from './Card';
import { LineLook } from './LineFields';
import { ShaderPanel } from './ShaderPanel';
import { VoiceCard } from './VoiceCard';
import { useLive } from './showpyLive';
import { CursorCard } from './UiPanel';
import { GameOffTip, GoHere, MoveBtn, PickBand } from './PickPos';

export type Upd = (fn: (b: BoxNode, p: Project) => void, key?: string) => void;

export function Inspector() {
  const ids = useStore((s) => s.selectedIds);
  const project = useStore((s) => s.project);
  const shaderOf = useStore((s) => s.shaderOf);
  const hudOf = useStore((s) => s.hudOf);
  if (shaderOf) return <ShaderPanel />;
  if (hudOf) return <LabelHudPanel />;
  if (!ids.length)
    return (
      <div className="insp">
        <section className="sec">
          <h3>상자 편집</h3>
          <p className="tip">상자를 골라 주세요.<Hint text="상자를 한 번 클릭하면 여기서 label, HUD, 글자 효과를 고쳐요. 대사·연출·다음 흐름은 상자를 두 번 눌러 상자 안에서. 쓰는 법은 위쪽 [도움말]" topic="대본 쓰기" /></p>
        </section>
      </div>
    );
  if (ids.length > 1) return <MultiInspector ids={ids} />;
  const b = project.nodes.find((n) => n.id === ids[0]);
  return b ? <BoxInspector b={b} /> : null;
}

function MultiInspector({ ids }: { ids: string[] }) {
  const project = useStore((s) => s.project);
  const update = useStore((s) => s.update);
  return (
    <div className="insp">
      <section className="sec">
      <h3>상자 {ids.length}개 선택<Hint text="왼쪽 상자와 정렬의 [선택 정렬]로 이 상자들만 정렬해요" topic="정리" /></h3>
      <div className="row">
        <label>label</label>
        <select
          value=""
          onChange={(e) =>
            update((p) => {
              const gid = e.target.value === '__new' ? ops.addGroup(p) : e.target.value;
              ops.setGroup(p, ids, gid);
            })
          }
        >
          <option value="">같은 label로 묶기…</option>
          {project.labels.map((g) => (
            <option key={g.id} value={g.id}>{g.title ? `${g.title} (${g.name})` : g.name}</option>
          ))}
          <option value="__new">+ 새 label로 묶기</option>
        </select>
      </div>
      <div className="row">
        <button className="danger" onClick={() => confirm(`상자 ${ids.length}개를 지울까요?`) && (update((p) => ops.deleteBoxes(p, ids)), useStore.getState().select([]))}>
          선택한 상자 삭제
        </button>
      </div>
      </section>
    </div>
  );
}

function BoxInspector({ b }: { b: BoxNode }) {
  const project = useStore((s) => s.project);
  const update = useStore((s) => s.update);
  const upd: Upd = (fn, key) => update((p) => fn(ops.findBox(p, b.id)!, p), key);
  const g = project.labels.find((l) => l.id === b.group);
  // 글자 효과 칸: 지금 쓰는 대사 줄, 그 줄이 대사가 아니면 상자의 첫 대사 줄
  const isSay = (l: Line) => l.type === 'say' || l.type === 'narration';
  const activeLine = useStore((s) => s.activeLine);
  const lookLine = b.lines.find((l) => l.id === activeLine && isSay(l)) ?? b.lines.find(isSay);
  // 대사를 쓰는 중이면 글자 효과 카드에 "사용 중" 녹색 톤. 연출 줄과 다음 흐름은 상자 안 버블과 옆 칸에서 고친다
  const act = b.lines.find((l) => l.id === activeLine);
  const use = (id: string) => (id === 'i-look' && act && isSay(act) ? 'in-use' : '');
  const huds = (project.screens ?? []).filter((s) => s.kind === 'hud');

  return (
    <div className="insp">
      <Card id="i-box" title="상자">
      <input id="ed-title" className="title" value={b.title} placeholder="상자 제목 (예: 우산을 빌려준다)" onChange={(e) => upd((x) => void (x.title = e.target.value), 'title' + b.id)} />
      <div className="row">
        <label>label</label>
        <select
          value={b.group}
          onChange={(e) =>
            update((p) => {
              const gid = e.target.value === '__new' ? ops.addGroup(p) : e.target.value;
              ops.setGroup(p, [b.id], gid);
            })
          }
        >
          {project.labels.map((l) => (
            <option key={l.id} value={l.id}>{l.title ? `${l.title} (${l.name})` : l.name}</option>
          ))}
          <option value="__new">+ 새 label로 분리</option>
        </select>
        <span className="tip">{g?.entry === b.id ? 'label의 첫 상자' : `→ ${g?.name}.${b.id}`}</span>
      </div>
      <div className="row">
        {g?.entry !== b.id && <button onClick={() => update((p) => void (p.labels.find((l) => l.id === b.group)!.entry = b.id))}>label의 첫 상자로</button>}
        {project.project.startNode !== b.id && <button onClick={() => update((p) => void (p.project.startNode = b.id))}>시작 상자로</button>}
        <GoHere where={{ box: b.id }} />
        <button onClick={() => useStore.setState({ showTrace: b.id })} title="이 상자부터 플래그 값과 갈래를 따라가 봐요 (플래그는 처음 값부터)">▶ 따라가 보기</button>
        <button className="danger" onClick={() => (update((p) => ops.deleteBoxes(p, [b.id])), useStore.getState().select([]))}>삭제</button>
      </div>
      </Card>

      <HudCard b={b} upd={upd} huds={huds} />

      {lookLine && (
        <Card id="i-look" title="글자 효과" className={'look-panel ' + use('i-look')}>
          <LineLook l={lookLine} set={(fn, key) => upd((x) => fn(x.lines.find((l) => l.id === lookLine.id)!), key)} />
          {/* 대사 줄의 [위치 옮기기] [렌파이에서 여기로 이동] (예전 대사 카드의 줄마다 단추). 소리·속도는 상자 안 글꼴 버블 */}
          <div className="row">
            <MoveBtn where={{ line: lookLine.id }} tab="say" what="대사" />
            <GoHere where={{ line: lookLine.id }} short />
          </div>
          <PickBand where={{ line: lookLine.id }} tab="say" what="대사" />
          <GameOffTip what="대사" />
        </Card>
      )}

      <VoiceCard b={b} upd={upd} />

      <CursorCard b={b} />

    </div>
  );
}

type HudPick = '' | 'show' | 'hide';
const HUD_PICKS = [['', '그대로'], ['show', '보이기'], ['hide', '숨기기']] as const;
const HUD_WORD: Record<HudPick, string> = { '': '그대로', show: '보이기', hide: '숨기기' };

// HUD마다 [그대로 | 보이기 | 숨기기] 줄들 (상자 HUD 카드와 label HUD 칸이 같이 씀). inh: label에서 정한 것 (상자에서만)
function HudRows({ huds, state, choose, inh }: { huds: NonNullable<Project['screens']>; state: (id: string) => HudPick; choose: (id: string, v: HudPick) => void; inh?: (id: string) => HudPick }) {
  if (!huds.length)
    return (
      <div className="row">
        <span className="tip">HUD가 없어요. [화면] 탭에서 화면을 HUD로 만들어 주세요.</span>
        <button onClick={() => useLive.setState({ view: 'screens' })}>[화면] 탭으로</button>
      </div>
    );
  return (
    <>
      {huds.map((h) => {
        const v = state(h.id);
        const from = !v && inh ? inh(h.id) : '';
        return (
          <div className="row hud-row" key={h.id}>
            <label title={h.name}>
              {h.title || h.name}
              {from && (
                <small className="hud-inh">
                  label: <span>{HUD_WORD[from]}</span>
                </small>
              )}
            </label>
            <span className="seg-switch hud-seg">
              {HUD_PICKS.map(([k, t]) => (
                <button key={k} className={v === k ? 'on' : ''} onClick={() => choose(h.id, k)}>{t}</button>
              ))}
            </span>
          </div>
        );
      })}
    </>
  );
}

// 이 상자에서 HUD 보이기/숨기기 (세션 79, 상자 머리 [HUD] 단추와 짝). HUD마다 [그대로 | 보이기 | 숨기기].
// 고르면 그 HUD의 hud 줄을 모두 지우고 상자 맨 앞에 하나만 둔다. 화면을 안 고른 hud 줄(예전 것)도 이때 지운다.
// "그대로"이면 label에서 정한 것을 따른다 (FEATURE 27)
function HudCard({ b, upd, huds }: { b: BoxNode; upd: Upd; huds: NonNullable<Project['screens']> }) {
  const g = useStore((s) => s.project.labels.find((x) => x.id === b.group));
  const hl = b.lines.filter((l) => l.type === 'hud');
  const known = (l: Line) => huds.some((h) => h.id === l.screen);
  const stray = hl.filter((l) => !known(l)).length;
  const state = (id: string): HudPick => {
    const last = [...hl].reverse().find((l) => l.screen === id);
    return !last ? '' : last.stop ? 'hide' : 'show';
  };
  const inh = (id: string): HudPick => {
    const h = g?.hud?.find((x) => x.screen === id);
    return !h ? '' : h.stop ? 'hide' : 'show';
  };
  const choose = (id: string, v: HudPick) =>
    upd((x) => {
      x.lines = x.lines.filter((l) => l.type !== 'hud' || (l.screen !== id && known(l)));
      if (!v) return;
      let at = 0;
      while (x.lines[at]?.type === 'hud') at++;
      x.lines.splice(at, 0, { id: uid('l'), type: 'hud', text: '', screen: id, ...(v === 'hide' && { stop: true }) });
    });
  const clean = () => upd((x) => void (x.lines = x.lines.filter((l) => l.type !== 'hud' || known(l))));
  return (
    <Card id="i-hud" domId="card-hud" title="HUD" hint="이 상자가 시작될 때 HUD를 띄우거나 내려요 (show screen / hide screen). 그대로면 label에서 정한 것을, 그것도 없으면 앞 상자의 HUD가 이어져요" topic="HUD">
      <HudRows huds={huds} state={state} choose={choose} inh={inh} />
      {stray > 0 && (
        <div className="row">
          <span className="tip">{`HUD를 안 고른 예전 줄이 ${stray}개 있어요`}</span>
          <button onClick={clean}>지우기</button>
        </div>
      )}
    </Card>
  );
}

// label의 [♡ HUD] 단추를 누르면 오른쪽 편집 칸이 이걸로 바뀐다 (FEATURE 27). 셰이더 고르기 칸(ShaderPanel)과 같은 자리.
// 여기서 정한 것은 그 label의 상자마다 첫머리에 show/hide screen으로 나가고, 상자에서 같은 HUD를 정하면 상자 것
export function LabelHudPanel() {
  const id = useStore((s) => s.hudOf)!;
  const project = useStore((s) => s.project);
  const update = useStore((s) => s.update);
  const g = project.labels.find((x) => x.id === id);
  const close = () => useStore.setState({ hudOf: null });
  if (!g) return null;
  const huds = (project.screens ?? []).filter((s) => s.kind === 'hud');
  const nBoxes = project.nodes.filter((n) => n.group === g.id).length;
  const state = (sid: string): HudPick => {
    const h = g.hud?.find((x) => x.screen === sid);
    return !h ? '' : h.stop ? 'hide' : 'show';
  };
  const choose = (sid: string, v: HudPick) =>
    update((p) => {
      const x = p.labels.find((l) => l.id === id);
      if (!x) return;
      const list = (x.hud ?? []).filter((h) => h.screen !== sid);
      if (v) list.push({ screen: sid, ...(v === 'hide' && { stop: true }) });
      if (list.length) x.hud = list;
      else delete x.hud;
    });
  const stray = (g.hud ?? []).filter((h) => !huds.some((s) => s.id === h.screen)).length;
  const clean = () =>
    update((p) => {
      const x = p.labels.find((l) => l.id === id);
      if (!x?.hud) return;
      x.hud = x.hud.filter((h) => huds.some((s) => s.id === h.screen));
      if (!x.hud.length) delete x.hud;
    });
  return (
    <div className="insp shader-panel">
      <Card id="s-label-hud" title="HUD" hint="이 label의 상자마다 시작할 때 HUD를 띄우거나 내려요 (show screen / hide screen). 상자에서 같은 HUD를 정하면 상자 것을 따라요" topic="HUD" extra={<button onClick={close}>닫기</button>}>
        <p className="tip">{g.title ? `${g.title} (${g.name})` : g.name}{` · 상자 ${nBoxes}개`}</p>
        <HudRows huds={huds} state={state} choose={choose} />
        {stray > 0 && (
          <div className="row">
            <span className="tip">{`지운 HUD를 고른 것이 ${stray}개 있어요`}</span>
            <button onClick={clean}>지우기</button>
          </div>
        )}
      </Card>
    </div>
  );
}
