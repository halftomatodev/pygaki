// GUI 편집의 메뉴 값 (2026-12): ESC 메뉴·퀵메뉴 항목 켜고 끄기, 게임 없이 타이틀 메뉴 고치기.
// 게임과 붙어 있으면 실시간 상태의 menus를 보고 menus.patch로 보낸다(저장은 다른 값처럼 [저장]).
// 게임이 꺼져 있으면 게임이 적어 둔 사본(game/pykaki_menus.json)을 보고, 고친 값은 game/pykaki_menus_pending.json에
// 모아 둔다. 게임이 개발 모드로 켜지면 그 값을 받아 저장하고 파일을 지운다. 형식은 docs/LINK.md 15장.
import { useEffect } from 'react';
import { create } from 'zustand';
import { desktop } from './desktop';
import { liveSend, useLive, type MenuPatchPart, type MenusPatch, type MenusSnapshot, type TitleItem } from './showpyLive';
import { useStore } from './store';

const SNAP = 'game/pykaki_menus.json';
const PEND = 'game/pykaki_menus_pending.json';

interface MF {
  snap: MenusSnapshot | null;
  pending: MenusPatch;
  loaded: boolean;
}
const useMenusFile = create<MF>(() => ({ snap: null, pending: {}, loaded: false }));

async function readJson(rel: string) {
  const b = await desktop?.read(rel).catch(() => null);
  if (!b) return null;
  try {
    return JSON.parse(new TextDecoder().decode(b));
  } catch {
    return null;
  }
}

async function loadMenus() {
  const [snap, pend] = await Promise.all([readJson(SNAP), readJson(PEND)]);
  useMenusFile.setState({ snap: snap && typeof snap === 'object' ? snap : null, pending: pend && typeof pend === 'object' ? pend : {}, loaded: true });
}

// GUI 편집 화면이 떠 있는 동안 사본과 기다리는 값을 읽고, 바뀌면 다시 읽는다
export function useMenusWatch() {
  useEffect(() => {
    if (!desktop) return;
    void loadMenus();
    return desktop.onChange((rel) => {
      if (rel === SNAP || rel === PEND) void loadMenus();
    });
  }, []);
}

// ── 고친 값 합치기 ──

function mergeObj(a: Record<string, Record<string, unknown>> = {}, b: Record<string, Record<string, unknown>> = {}) {
  const rv = { ...a };
  for (const [k, v] of Object.entries(b)) rv[k] = { ...rv[k], ...v };
  return rv;
}

function mergePart(a: MenuPatchPart = {}, b: MenuPatchPart = {}): MenuPatchPart {
  const rv: MenuPatchPart = { ...a };
  if (b.items) rv.items = mergeObj(a.items, b.items);
  if (b.labels) rv.labels = mergeObj(a.labels, b.labels);
  if ('background' in b) rv.background = b.background ?? null;
  return rv;
}

export function mergePatch(a: MenusPatch, b: MenusPatch): MenusPatch {
  const rv: MenusPatch = { ...a };
  if (b.title) rv.title = mergePart(a.title, b.title);
  if (b.pause) rv.pause = mergePart(a.pause, b.pause);
  if (b.common) rv.common = { ...a.common, ...b.common };
  if (b.quick) {
    const q = { ...a.quick };
    if (b.quick.on !== undefined) q.on = b.quick.on;
    if (b.quick.items) q.items = { ...a.quick?.items, ...b.quick.items };
    rv.quick = q;
  }
  return rv;
}

// 고친 값 수 (기다리는 값 안내용)
export function patchCount(p: MenusPatch) {
  let n = 0;
  for (const part of [p.title, p.pause]) {
    if (!part) continue;
    for (const d of Object.values(part.items ?? {})) n += Object.keys(d).length;
    for (const d of Object.values(part.labels ?? {})) n += Object.keys(d).length;
    if ('background' in part) n++;
  }
  n += Object.keys(p.common ?? {}).length;
  if (p.quick?.on !== undefined) n++;
  n += Object.keys(p.quick?.items ?? {}).length;
  return n;
}

// 항목 하나에 고친 값을 얹음 (사본 보기용. 지운 값(null)은 설정 파일 값을 몰라서 그대로 둠)
function applyItem(it: TitleItem, d: Record<string, unknown> | undefined): TitleItem {
  if (!d) return it;
  const rv: any = { ...it, hover: { ...it.hover }, edited: true };
  for (const [k, v] of Object.entries(d)) {
    if (v === null || v === undefined) continue;
    if (k === 'hover_offset') rv.hover.offset = v;
    else if (k.startsWith('hover_')) rv.hover[k.slice(6)] = v;
    else rv[k] = v;
  }
  return rv;
}

function applyPatch(m: MenusSnapshot, p: MenusPatch): MenusSnapshot {
  const rv: MenusSnapshot = { ...m };
  for (const menu of ['title', 'pause'] as const) {
    const mm = m[menu];
    const part = p[menu];
    if (!mm || !part) continue;
    rv[menu] = {
      ...mm,
      items: mm.items.map((it) => applyItem(it, it.kind === 'label' ? part.labels?.[it.id] : part.items?.[it.id])),
      background: 'background' in part ? part.background ?? null : mm.background,
    };
  }
  if (p.common) {
    rv.common = { ...m.common };
    for (const [k, v] of Object.entries(p.common)) if (v !== null) rv.common[k] = v;
  }
  if (m.quick && p.quick) {
    rv.quick = {
      on: p.quick.on ?? m.quick.on,
      items: m.quick.items.map((it) => (p.quick?.items?.[it.id] ? { ...it, hidden: p.quick.items[it.id].hidden } : it)),
    };
  }
  return rv;
}

// 지금 볼 메뉴 값. live: 게임과 붙어 있고 게임이 menus를 앎
export function useMenus(): { m: MenusSnapshot | null; live: boolean; oldGame: boolean; loaded: boolean; pending: number } {
  const on = useLive((s) => s.on);
  const st = useLive((s) => s.st);
  const { snap, pending, loaded } = useMenusFile();
  if (on && st) return { m: st.menus ?? null, live: st.menus !== undefined, oldGame: st.menus === undefined, loaded: true, pending: 0 };
  return { m: snap ? applyPatch(snap, pending) : null, live: false, oldGame: false, loaded, pending: patchCount(pending) };
}

export async function patchMenus(p: MenusPatch) {
  const { on, st } = useLive.getState();
  if (on && st?.menus !== undefined) return liveSend({ cmd: 'menus.patch', patch: p });
  if (!desktop) return;
  const next = mergePatch(useMenusFile.getState().pending, p);
  useMenusFile.setState({ pending: next });
  if (!(await desktop.write(PEND, JSON.stringify(next, null, 1)))) useStore.getState().say('고친 값을 game 폴더에 적지 못했어요');
}

async function discardPending() {
  if (!desktop || !confirm('게임 없이 고친 메뉴 값을 버릴까요?')) return;
  useMenusFile.setState({ pending: {} });
  await desktop.write(PEND, '{}');
}

async function runGame() {
  const s = useStore.getState();
  if (!desktop?.runGame) return s.say('이 판의 앱에서는 게임을 켤 수 없어요. 렌파이 런처에서 실행해 주세요');
  const r = await desktop.runGame(false).catch(() => 'failed' as const);
  s.say(
    r === 'started' ? '렌파이에서 게임을 켜는 중이에요. 켜지면 고친 메뉴 값을 저장해요'
    : r === 'running' ? '게임이 이미 켜져 있어요'
    : r === 'no-sdk' ? '렌파이를 찾지 못했어요. 렌파이 런처에서 [프로젝트 실행]으로 켜 주세요'
    : '게임을 켜지 못했어요. 렌파이 런처에서 실행해 주세요',
  );
}

// 게임이 꺼져 있을 때: 고친 값이 기다리는지, 사본이 없으면 게임을 한 번 켜 달라고
export function MenusOfflineBar() {
  const { m, live, loaded, pending } = useMenus();
  const on = useLive((s) => s.on);
  if (live || on) return null;
  if (!loaded) return <p className="tip">메뉴 값을 읽는 중...</p>;
  if (!m)
    return (
      <div className="sp-menus-bar">
        <p>게임을 개발 모드로 한 번 켜면 메뉴 값을 읽어 와요. 그 뒤로는 게임을 끈 채로 고칠 수 있어요.</p>
        <button className="primary" onClick={runGame}>▶ 게임 켜기</button>
      </div>
    );
  return (
    <div className="sp-menus-bar">
      {pending > 0 ? (
        <>
          <p>{`게임 없이 고친 값 ${pending}개가 기다려요. 게임을 개발 모드로 켜면 저절로 저장돼요.`}</p>
          <div className="sp-row">
            <button className="primary" onClick={runGame}>▶ 게임 켜서 저장</button>
            <button onClick={discardPending}>고친 값 버리기</button>
          </div>
        </>
      ) : (
        <p className="tip">게임이 꺼져 있어요. 마지막으로 게임에서 저장한 값을 보고 고쳐요.</p>
      )}
    </div>
  );
}

function Switch({ on, label, onSet }: { on: boolean; label: string; onSet: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'sp-sw' + (on ? ' on' : '')} onClick={() => onSet(!on)}>
      <i />
    </button>
  );
}

// ESC 메뉴·퀵메뉴 카드: 항목마다 켜고 끄기. 모양과 자리는 게임 안 pygaki editor(F9)
export function MenuToggles({ which }: { which: 'pause' | 'quick' }) {
  const { m, live, oldGame } = useMenus();
  const st = useLive((s) => s.st);

  if (oldGame) return <p className="sp-warn">게임의 pygaki 플러그인이 예전 판이라 여기서 켜고 끌 수 없어요. 런처의 [플러그인 올리기] 뒤에 돼요.</p>;
  if (!m) return null;

  const editInGame =
    live && st ? (
      <p className="tip">
        모양과 자리는 게임 안 pygaki editor(F9)에서 고쳐요.{' '}
        {which === 'pause' ? (
          !st.where.main_menu && !st.where.menu ? (
            <button onClick={() => (liveSend({ cmd: 'goto', where: 'pause' }), liveSend({ cmd: 'editor', open: true, tab: 'title' }))}>게임에서 ESC 메뉴 열기</button>
          ) : null
        ) : (
          <button onClick={() => liveSend({ cmd: 'editor', open: true, tab: 'quick' })}>게임에서 퀵메뉴 고치기</button>
        )}
      </p>
    ) : (
      <p className="tip">모양과 자리는 게임 안 pygaki editor(F9)에서 고쳐요.</p>
    );

  if (which === 'pause') {
    if (!m.pause) return <p className="sp-warn">이 게임은 ESC 메뉴를 렌파이 기본 화면으로 써요(title_menu_config.rpy의 tmenu.pause = False).</p>;
    const items = m.pause.items.filter((it) => it.kind !== 'label');
    return (
      <div className="sp-menus">
        <p className="tip">끈 항목은 게임 중 ESC 메뉴에서 빠져요.</p>
        <ul className="sp-tg-list">
          {items.map((it) => (
            <li key={it.id} className={it.hidden ? 'off' : ''}>
              <span>{it.text || it.id}</span>
              {it.edited && <b className="dirty" title="저장 안 한 변경"> ●</b>}
              <Switch on={!it.hidden} label={it.text || it.id} onSet={(v) => void patchMenus({ pause: { items: { [it.id]: { hidden: !v } } } })} />
            </li>
          ))}
        </ul>
        {editInGame}
      </div>
    );
  }

  if (!m.quick) return <p className="sp-warn">이 게임에는 퀵메뉴 기능(qmenu)이 없어요.</p>;
  return (
    <div className="sp-menus">
      <ul className="sp-tg-list">
        <li className={'strong' + (m.quick.on ? '' : ' off')}>
          <span>퀵메뉴 보이기</span>
          <Switch on={m.quick.on} label="퀵메뉴 보이기" onSet={(v) => void patchMenus({ quick: { on: v } })} />
        </li>
      </ul>
      <p className="tip">끄면 새 게임을 시작할 때 퀵메뉴가 안 보여요. 게임 중에 $ quick_menu = True로 켤 수 있어요.</p>
      <ul className={'sp-tg-list' + (m.quick.on ? '' : ' dim')}>
        {m.quick.items.map((it) => (
          <li key={it.id} className={it.hidden ? 'off' : ''}>
            <span>{it.text || it.id}</span>
            <Switch on={!it.hidden} label={it.text || it.id} onSet={(v) => void patchMenus({ quick: { items: { [it.id]: { hidden: !v } } } })} />
          </li>
        ))}
      </ul>
      {editInGame}
    </div>
  );
}

// 타이틀 메뉴 항목 켜고 끄기 (2026-12, ESC 메뉴 토글과 같음). 끈 항목은 편집 중엔 흐리게 남고, 게임 타이틀에서는 빠짐
export function TitleToggles() {
  const { m, oldGame } = useMenus();
  if (oldGame || !m?.title) return null;
  const items = m.title.items.filter((it) => it.kind !== 'label');
  return (
    <div className="sp-menus">
      <ul className="sp-tg-list">
        {items.map((it) => (
          <li key={it.id} className={it.hidden ? 'off' : ''}>
            <span>{it.text || it.id}</span>
            <Switch on={!it.hidden} label={it.text || it.id} onSet={(v) => void patchMenus({ title: { items: { [it.id]: { hidden: !v } } } })} />
          </li>
        ))}
      </ul>
      <p className="tip">끈 항목은 타이틀 화면에서 빠져요. 편집 중에는 흐리게 보여요.</p>
    </div>
  );
}
