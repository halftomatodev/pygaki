// 대본 편집 오른쪽 카드. 대사 소리와 속도는 상자 안 글꼴 버블(TagBar.tsx)로 옮김
// - 커서와 클릭 대기(CTC): 모든 상자(대본 전체) 또는 이 상자만 (boxUi.ts)
// 카드 맨 아래 [⚠ 모든 상자에 적용] [⚠ 전부 삭제]는 셰이더 카드도 같이 쓴다 (AllRow)
import { useEffect, useState } from 'react';
import { Card } from './Card';
import { applyAll, clearAll, dropKey, sceneSupported, scriptUiSupported, setLabel, setScriptUi, uiCount, usesScriptUi, type UiKey } from './boxUi';
import { fileUrl, useGameFolder } from './gameFolder';
import { useStore } from './store';
import type { BoxNode, Project } from './types';

type Owner = { kind: 'box' | 'label'; id: string };

const ownerOf = (p: Project, o: Owner) => (o.kind === 'box' ? p.nodes.find((n) => n.id === o.id) : p.labels.find((g) => g.id === o.id));


// 커서와 클릭 대기: [모든 상자] = 대본 전체 값(settings.ui, 원고 define custom_ui.script_ui: 게임 로고부터),
// [이 상자만] = 이 상자 값(상자 첫 줄 $ custom_ui.scene). 칸 맨 왼쪽 [없음]: 모든 상자면 지움(기본 = 없음), 이 상자만이면 이 상자는 끔('')
export function CursorCard({ b }: { b: BoxNode }) {
  const update = useStore((st) => st.update);
  const linked = useStore((st) => !!st.project.settings.renpyLink);
  const all = useStore((st) => st.project.settings.ui) ?? {};
  const mine = b.ui ?? {};
  const old = linked && !sceneSupported();
  const oldAll = linked && !scriptUiSupported();
  const setBox = (k: UiKey, v: string | undefined, key?: string) =>
    update((p) => {
      const x = p.nodes.find((n) => n.id === b.id)!;
      if (v === undefined) dropKey(x, k);
      else x.ui = { ...(x.ui ?? {}), [k]: v };
    }, key);
  const setAll = (k: UiKey, v: string | undefined, key?: string) => update((p) => setScriptUi(p, k, v), key);
  const row = (k: UiKey, label: string) => {
    const own = k in mine;
    const v = own ? mine[k] : all[k];
    const set = (nv: string | undefined, key?: string) => (own ? setBox(k, nv ?? '', key && key + b.id) : setAll(k, nv, key && key + 'all'));
    return (
      <div className="ui-row">
        <div className="row">
          <label>{label}</label>
          <div className="seg ui-seg">
            <button className={own ? '' : 'on'} title="대본의 모든 상자에 걸려요. 게임을 켠 로고 화면부터 나와요" onClick={() => own && setBox(k, undefined)}>
              모든 상자
            </button>
            <button className={own ? 'on' : ''} onClick={() => !own && setBox(k, all[k] ?? '')} title="이 상자에서만 다른 그림을 쓰거나 꺼요">
              이 상자만
            </button>
          </div>
        </div>
        <FramesField k={k} v={v} own={own} set={set} />
      </div>
    );
  };
  return (
    <Card id="i-cursor" title="커서와 클릭 대기 (CTC)" hint="[모든 상자]에서 고르면 게임을 켠 로고 화면부터 나오고, [이 상자만]은 이 상자에서만 바꿔요. 없음이면 꺼요. game/gui/ctc, gui/cursor 안의 그림 폴더를 이름 차례로 돌려요" topic="대사 소리와 속도">
      {row('ctc', '클릭 대기')}
      {row('cursor', '커서')}
      {old && <p className="tip warn-text">예전 플러그인이라 상자마다 못 바꿔요.</p>}
      {!old && oldAll && <p className="tip warn-text">예전 플러그인이라 [모든 상자]와 없음은 안 걸려요. [플러그인 올리기]로 새 판을 넣어요.</p>}
      {!linked && (b.ui || usesScriptUi(useStore.getState().project)) && <p className="tip warn-text">pygaki 플러그인 연결을 켜야 내보내요.</p>}
      <AllRow what="상자마다 정한 커서와 클릭 대기" keys={['ctc', 'cursor']} so={{ kind: 'box', id: b.id }} noApply />
    </Card>
  );
}

function FramesField({ k, v, own, set }: { k: UiKey; v: string | undefined; own: boolean; set: (v: string | undefined, key?: string) => void }) {
  const sets = useGameFolder((st) => st.media.frames?.[k] ?? []);
  const linked = useGameFolder((st) => !!st.name);
  const none = !v;
  return (
    <>
      <div className="ui-frames">
        <button className={none ? 'on' : ''} onClick={() => set(undefined)} title={own ? '이 상자에서는 없음' : '없음 (기본)'}>
          <i className="ui-none" />
          <span>없음</span>
        </button>
        {sets.map((f) => (
          <button key={f.dir} className={f.dir === v ? 'on' : ''} onClick={() => set(f.dir)} title={`${f.dir} (${f.n}장)`}>
            <Thumb path={f.first} />
            <span>{setLabel(k, f.dir)}</span>
          </button>
        ))}
      </div>
      {!sets.length && <p className="tip">{linked ? `game/gui/${k} 안에 그림이 없어요.` : '프로젝트 연결 안 됨'}</p>}
      <div className="row">
        <input placeholder={`그림 폴더 (예: gui/${k}/heart)`} value={v ?? ''} onChange={(e) => set(e.target.value.trim().replace(/\/+$/, '') || undefined, 'ui' + k)} />
      </div>
    </>
  );
}

function Thumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fileUrl(path).then((u) => live && setUrl(u));
    return () => void (live = false);
  }, [path]);
  return url ? <img src={url} alt="" /> : <i />;
}

// 카드 맨 아래: 이 상자·label의 값을 대본 전체에 걸기 / 대본 전체에서 지우기. 되돌리기(↶)로 돌아온다
// keys를 주면 상자의 커서·클릭 대기(모든 상자에), apply를 주면 셰이더(모든 label에)
export function AllRow({ what, keys, so, apply, clear, count, has, noApply }: {
  what: string;
  noApply?: boolean; // [모든 상자에 적용]을 빼고 [전부 삭제]만 (커서·클릭 대기는 [모든 상자]가 그 일을 함)
  keys?: UiKey[];
  so: Owner;
  apply?: (p: Project) => void;
  clear?: (p: Project) => void;
  count?: (p: Project) => number;
  has?: boolean;
}) {
  const project = useStore((s) => s.project);
  const update = useStore((s) => s.update);
  const owner = ownerOf(project, so);
  const boxUi = (o: unknown) => (so.kind === 'box' ? (o as BoxNode | undefined)?.ui : undefined);
  const n = count ? count(project) : (keys ?? []).reduce((m, k) => Math.max(m, uiCount(project, k)), 0);
  const mineHas = has ?? (keys ?? []).some((k) => !!boxUi(owner) && k in boxUi(owner)!);
  const where = keys ? '모든 상자' : '모든 label';
  const doApply = () => {
    const note = keys ? '다른 상자에 정한 값은 이 값으로 바뀌어요' : `상자마다 따로 정한 ${what}는 지워져요`;
    if (!confirm(`이 ${so.kind === 'box' ? '상자' : 'label'}의 ${what}를 ${where}에 걸까요?\n${note}. (↶ 되돌리기로 돌아와요)`)) return;
    update((p) => {
      if (apply) return apply(p);
      const vals = boxUi(ownerOf(p, so)) ?? {};
      for (const k of keys ?? []) if (vals[k] !== undefined) applyAll(p, k, vals[k]!);
    });
    useStore.getState().say(`${what}를 ${where}에 걸었어요`);
  };
  const doClear = () => {
    const ask = noApply
      ? `대본 전체(${n}곳)에서 ${what}를 지울까요?\n모든 상자 값으로 돌아가요. (↶ 되돌리기로 돌아와요)`
      : `대본 전체(${n}곳)에서 ${what}를 지울까요?\n게임 처음 값으로 돌아가요. (↶ 되돌리기로 돌아와요)`;
    if (!confirm(ask)) return;
    update((p) => {
      if (clear) return clear(p);
      for (const k of keys ?? []) clearAll(p, k);
    });
    useStore.getState().say(`대본 전체에서 ${what}를 지웠어요`);
  };
  return (
    <div className="all-row">
      {!noApply && <button disabled={!mineHas} onClick={doApply} title={mineHas ? `이 값을 대본의 ${where}에 걸어요` : '먼저 이 상자나 label에 값을 정해요'}>
        <WarnIcon /> 모든 상자에 적용
      </button>}
      <button className="danger" disabled={!n} onClick={doClear} title="대본 전체에서 이 값을 지워요">
        <WarnIcon /> 전부 삭제{n ? ` (${n})` : ''}
      </button>
    </div>
  );
}

function WarnIcon() {
  return (
    <svg className="warn-ico" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="12" r="0.9" fill="currentColor" />
    </svg>
  );
}
