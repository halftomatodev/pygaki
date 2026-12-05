// 항목마다 한 줄 설명이 붙은 고르기 (드롭다운 목록, role="listbox"). 2026-12-04 사용자: 카메라 [다음으로]의
// "바로, 움직임이 끝나면"이 무슨 뜻인지 브라우저 기본 툴팁(늦게 뜨고 눈에 안 띔)으로는 알기 어렵다 →
// 고를 때 항목 아래에 설명을 바로 보여 준다. 열고 닫는 모양은 TransPicker와 같은 끈적 드롭다운(GooMenu).
// 키보드: 단추에서 Enter·Space·↓로 열고, ↑↓로 옮기고, Enter로 고르고, Esc로 닫음
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GooMenu } from './GooMenu';

export interface DescItem {
  k: string;
  label: string;
  desc: string;
}

interface Props {
  value: string;
  items: DescItem[];
  onPick(k: string): void;
  className?: string; // 상자 안이면 'nodrag'
  invalid?: boolean;
  label?: string; // 화면 읽기용 이름 (예: "다음으로")
}

export function DescSelect({ value, items, onPick, className = '', invalid = false, label }: Props) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(0);
  const [at, setAt] = useState<{ left: number; top: number; maxH: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const now = items.find((i) => i.k === value);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !btn.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', down);
    return () => document.removeEventListener('mousedown', down);
  }, [open]);

  // 열린 동안 고른 줄이 보이게
  useEffect(() => {
    if (open) pop.current?.querySelector<HTMLElement>(`[data-i="${cur}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, cur]);

  // 칸 밖으로 잘리지 않게 창 위에 띄운다 (단추 아래, 모자라면 위로)
  const show = () => {
    const r = btn.current!.getBoundingClientRect();
    const W = 300;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const maxH = Math.min(360, Math.max(below, above));
    const top = below >= Math.min(240, above) ? r.bottom + 4 : Math.max(8, r.top - 4 - maxH);
    setAt({ left, top, maxH });
    setCur(Math.max(0, items.findIndex((i) => i.k === value)));
    setOpen(true);
  };
  const pick = (k: string) => {
    setOpen(false);
    if (k !== value) onPick(k);
    btn.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') (e.preventDefault(), show());
      return;
    }
    if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setOpen(false));
    else if (e.key === 'ArrowDown') (e.preventDefault(), setCur((c) => Math.min(items.length - 1, c + 1)));
    else if (e.key === 'ArrowUp') (e.preventDefault(), setCur((c) => Math.max(0, c - 1)));
    else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), e.stopPropagation(), pick(items[cur].k));
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={'dsel-btn ' + className + (invalid ? ' invalid' : '')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label ? `${label}: ${now?.label ?? value}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
      >
        {now?.label ?? value} <span className="dsel-caret">▾</span>
      </button>
      {open &&
        at &&
        createPortal(
          <div className="dsel-pop" ref={pop} role="listbox" aria-label={label} style={{ left: at.left, top: at.top, maxHeight: at.maxH }}>
            <GooMenu anchor={btn.current} ready />
            {items.map((it, i) => (
              <div
                key={it.k}
                data-i={i}
                role="option"
                aria-selected={it.k === value}
                className={'dsel-item' + (i === cur ? ' cur' : '') + (it.k === value ? ' on' : '')}
                onMouseEnter={() => setCur(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(it.k)}
              >
                <span className="dsel-label">
                  <span className="dsel-check">{it.k === value ? '✓' : ''}</span>
                  {it.label}
                </span>
                <span className="dsel-desc">{it.desc}</span>
              </div>
            ))}
            <div className="dsel-foot">↑↓ 옮기기 · Enter 고르기 · Esc 닫기</div>
          </div>,
          document.body,
        )}
    </>
  );
}
