// 글자 효과 카드의 등장 효과 고르기 창 (2026-12-03 사용자). 예전 드롭다운(이름만 길게)을 바꾼 것.
// 그림 고르기 창(ImagePicker.tsx)과 같은 틀에 [효과] 탭 갤러리의 샘플(TextStill·TextLive)을 2열·3열 격자로 보여 준다.
// 카드에 마우스를 올리면 움직이고(되풀이), ↻로 처음부터 다시. 한 번 누르면 고르고, 두 번 누르기·Enter·[넣기]로 넣는다
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bestMatch } from './bestMatch';
import { createPortal } from 'react-dom';
import { EFFECTS, RENPY_EFFECTS } from './stage';
import { shaderEffect, textHold } from './fx/textShaders';
import { TextLive, TextPhotographer, TextStill } from './FxGallery';
import { useGameFolder } from './gameFolder';
import { tr } from './i18n';

const COLS_KEY = 'pygaki.fxPickerCols';
const SAMPLE = '안녕, 반가워!';
// [지속] 칸 카드 표시: 이름, 마우스를 올리면 보이는 설명
const HOLD_BADGE = {
  loop: ['계속', '다 나온 뒤에도 계속 움직여요 (값으로 멈추게 할 수 있는 효과도 있어요)'],
  keep: ['남음', '중간 모양이 남아요. 남는 정도는 [남는 …] 값으로 고쳐요 (0이면 깨끗한 글자로 끝나요)'],
} as const;

export function FxPicker({ value, exclude, noneLabel, title, onPick, onClose }: {
  value: string; // 지금 효과 이름 ('' = 없음)
  exclude?: string; // 같이 도는 다른 칸의 효과 (고를 수 없게)
  noneLabel: string;
  title: string;
  onPick(name: string): void;
  onClose(): void;
}) {
  const fxSeq = useGameFolder((f) => f.fxSeq); // 효과 폴더를 다시 읽으면 목록도
  const look = useGameFolder((s) => s.look);
  const [cols, setCols] = useState<2 | 3>(() => (localStorage.getItem(COLS_KEY) === '2' ? 2 : 3));
  const [q, setQ] = useState('');
  const [cur, setCur] = useState(value);
  const [hover, setHover] = useState<string | null>(null);
  const [round, setRound] = useState<Record<string, number>>({});
  const search = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => search.current?.focus(), []);
  useEffect(() => {
    try {
      localStorage.setItem(COLS_KEY, String(cols));
    } catch {
      /* 이번 창에서만 */
    }
  }, [cols]);

  // [등장] 칸(없음 + 나오고 끝나는 효과) 다음에 [지속] 칸(계속 움직이거나 모양이 남는 효과). 화살표 키는 두 칸을 이어서 차례대로
  const [enter, hold] = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const holdOf = (k: string) => textHold(shaderEffect(k));
    const tag = (k: string) => {
      const h = holdOf(k);
      return h ? ' 지속 ' + HOLD_BADGE[h.kind][0] : '';
    };
    const list = EFFECTS.filter(([k]) => k && k !== exclude).filter(([k, t]) => words.every((w) => (k + ' ' + t + tag(k)).toLowerCase().includes(w)));
    // 지금 든 효과가 목록에 없으면(끈 효과 등) 그대로 보인다
    if (value && !EFFECTS.some(([k]) => k === value) && words.every((w) => value.toLowerCase().includes(w))) list.unshift([value, value]);
    return [[['', noneLabel] as [string, string], ...list.filter(([k]) => !holdOf(k))], list.filter(([k]) => holdOf(k))];
  }, [q, exclude, value, noneLabel, EFFECTS.length, fxSeq]);
  const items = useMemo(() => [...enter, ...hold], [enter, hold]);
  // 찾으면 가장 잘 맞는 것을 골라 둔다 (바로 Enter를 눌러도 찾은 것이 들어가게)
  const found = q.trim() ? bestMatch(items.filter(([k]) => k), q, ([k, t]) => [t, k]) : undefined;
  useLayoutEffect(() => {
    if (found) setCur(found[0]);
  }, [q]);
  useLayoutEffect(() => {
    body.current?.querySelector(`[data-name="${CSS.escape(cur || '-')}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cur, cols]);

  const pick = (n: string) => {
    onPick(n);
    onClose();
  };
  const replay = (n: string) => setRound((r) => ({ ...r, [n]: (r[n] ?? 0) + 1 }));
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation(); // 창은 body에 그리지만 React 이벤트는 줄·상자로 올라간다
    if (e.key === 'Escape') {
      e.preventDefault();
      return onClose();
    }
    if (e.nativeEvent.isComposing) return;
    const i = Math.max(0, items.findIndex(([k]) => k === cur));
    const step: Record<string, number> = { ArrowDown: cols, ArrowUp: -cols, ArrowRight: 1, ArrowLeft: -1 };
    if (e.key in step) {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && q && (e.target as HTMLElement).tagName === 'INPUT') return;
      e.preventDefault();
      const n = items[Math.max(0, Math.min(items.length - 1, i + step[e.key]))][0];
      setCur(n);
      replay(n);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (q.trim() && !found) return; // 찾은 것이 없으면 그대로 둔다
      pick(cur);
    }
  };
  const ratio = `${look.width} / ${look.height}`;
  const curLabel = items.find(([k]) => k === cur)?.[1] ?? cur;

  return createPortal(
    <div
      className="modal-bg ip-bg"
      onMouseDown={(e) => (e.stopPropagation(), e.target === e.currentTarget && onClose())}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="modal ip-modal fp-modal nodrag" role="dialog" tabIndex={-1} style={{ outline: 'none' }} aria-label={title} onKeyDown={onKey}>
        <div className="ip-bar">
          <h3>{title}</h3>
          <input ref={search} className="ip-search" value={q} placeholder="찾기 (이름)" onChange={(e) => setQ(e.target.value)} aria-label="효과 찾기" />
          <span className="ip-seg" role="group" aria-label="칸 수">
            {([2, 3] as const).map((n) => (
              <button key={n} type="button" className={cols === n ? 'on' : ''} aria-pressed={cols === n} onClick={() => setCols(n)} title={n === 2 ? '크게 (한 줄에 둘)' : '한 줄에 셋'}>
                {n === 2 ? '▦ 크게' : '▦ 작게'}
              </button>
            ))}
          </span>
          <button type="button" className="ip-x" onClick={onClose} title="닫기 (Esc)" aria-label="닫기">
            ✕
          </button>
        </div>
        <div ref={body} className="ip-body">
          {([
            ['등장', '나온 뒤 깨끗한 글자로 끝나요', enter],
            ['지속', '다 나온 뒤에도 계속 움직이거나 모양이 남아요', hold],
          ] as const).map(([head, note, list]) => list.length > 0 && (
            <section key={head}>
              <h4 className="ip-head">{head}<span>{note}</span></h4>
              <div className="fp-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="listbox" aria-label={head + ' 효과'}>
                {list.map(([k, label]) => {
                  const live = hover === k || (cur === k && (round[k] ?? 0) > 0);
                  const hd = k ? textHold(shaderEffect(k)) : null;
                  const spec = hd?.sample ? `${k}:${hd.sample}` : k;
                  return (
                    <div
                      key={k || '-'}
                      role="option"
                      data-name={k || '-'}
                      aria-selected={k === cur}
                      className={'gal-card fp-card' + (k === cur ? ' on' : '') + (k === value ? ' now' : '')}
                      onMouseEnter={() => setHover(k)}
                      onMouseLeave={() => setHover((h) => (h === k ? null : h))}
                      onClick={() => (setCur(k), replay(k))}
                      onDoubleClick={() => pick(k)}
                    >
                      <div className="gal-pic" style={{ aspectRatio: ratio }}>
                        {!k ? (
                          <div className="gal-text fp-plain" style={{ color: look.textColor }}>{tr(SAMPLE)}</div>
                        ) : live ? (
                          <TextLive key={round[k] ?? 0} spec={spec} name={k} text={tr(SAMPLE)} />
                        ) : (
                          <TextStill spec={spec} name={k} text={tr(SAMPLE)} />
                        )}
                        {k && (
                          <button type="button" className="fp-replay" title="처음부터 다시 보기" onClick={(e) => (e.stopPropagation(), setCur(k), replay(k))}>
                            ↻
                          </button>
                        )}
                      </div>
                      <div className="gal-meta">
                        <div className="gal-line">
                          <span className="fxv-label">{label}</span>
                          <span className="grow" />
                          {k === value && <span className="sp-badge fp-now">지금</span>}
                          {hd && <span className="sp-badge" title={HOLD_BADGE[hd.kind][1]}>{HOLD_BADGE[hd.kind][0]}</span>}
                          {k && RENPY_EFFECTS.includes(k) && <span className="sp-badge" title="렌파이에 들어 있는 효과 (pygaki 플러그인 없이도 돌아요)">렌파이</span>}
                        </div>
                        {k && <div className="gal-line"><span className="fxv-name">{k}</span>{shaderEffect(k)?.outlines.length ? <span className="tb-hint" title="외곽선 겹을 써요">외곽선</span> : null}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {items.length === 1 && <p className="tip ip-empty">찾는 효과가 없어요.</p>}
        </div>
        <div className="fp-foot">
          <span className="ip-help">↑↓←→ 고르기 · 올리면 움직임 · 누르면 다시 보기 · 두 번 누르기·Enter 넣기 · Esc 닫기</span>
          <span className="grow" />
          <button type="button" className="primary" onClick={() => pick(cur)}>
            {cur === value ? '그대로 두기' : `"${curLabel}" 넣기`}
          </button>
        </div>
        <TextPhotographer />
      </div>
    </div>,
    document.body,
  );
}
