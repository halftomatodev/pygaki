// 방향(도) 값을 시계 바늘로 고르는 다이얼. 효과 세부 값 중 방향 값(stage.ts DIAL_KNOBS)에 막대 대신 씀.
// 바늘 끝이 가리키는 쪽이 그 각도. 'ccw'는 0 오른쪽·90 위(수학 각도), 'cw'는 0 오른쪽·90 아래(화면 각도).
// 바늘을 끌거나 원 안을 누르면 그 쪽으로, Shift는 15도씩. 화살표 키 1도(Shift 15도).
// 효과 칸의 <label> 안에 들어가므로 누를 때 label 기본 동작(첫 단추 누르기)을 막는다.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

const SIZE = 34;
const R = SIZE / 2;

export function AngleDial({ value, dir, onChange, onCommit, title }: { value: number; dir: 'ccw' | 'cw'; onChange: (deg: number) => void; onCommit?: () => void; title?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const sy = dir === 'ccw' ? -1 : 1; // 화면 y로 바꿀 때
  const norm = (d: number) => ((Math.round(d) % 360) + 360) % 360;
  const fromPointer = (e: PointerEvent) => {
    const b = ref.current?.getBoundingClientRect();
    if (!b) return;
    const dx = e.clientX - (b.left + b.width / 2);
    const dy = e.clientY - (b.top + b.height / 2);
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    let d = (Math.atan2(sy * dy, dx) * 180) / Math.PI;
    if (e.shiftKey) d = Math.round(d / 15) * 15;
    const n = norm(d);
    if (n !== norm(value)) onChange(n);
  };
  const end = () => {
    if (!dragging.current) return;
    dragging.current = false;
    onCommit?.();
  };
  const key = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 1;
    const up = dir === 'ccw' ? 1 : -1; // 위쪽 화살표는 바늘을 시계 반대(위로) 돌림
    const m = { ArrowUp: up, ArrowRight: -up, ArrowDown: -up, ArrowLeft: up }[e.key];
    if (!m) return;
    e.preventDefault();
    onChange(norm(value + m * step));
  };
  const a = (value * Math.PI) / 180;
  const nx = R + Math.cos(a) * (R - 6);
  const ny = R + sy * Math.sin(a) * (R - 6);
  // 0·90·180·270 눈금
  const ticks = [0, 90, 180, 270].map((t) => {
    const r = (t * Math.PI) / 180;
    const c = Math.cos(r);
    const s = sy * Math.sin(r);
    return <line key={t} x1={R + c * (R - 2.5)} y1={R + s * (R - 2.5)} x2={R + c * (R - 5)} y2={R + s * (R - 5)} />;
  });
  return (
    <svg
      ref={ref}
      className="angle-dial"
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      tabIndex={0}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={norm(value)}
      aria-label={title}
      onClick={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        (e.currentTarget as SVGSVGElement).focus();
        dragging.current = true;
        fromPointer(e);
      }}
      onPointerMove={(e) => dragging.current && fromPointer(e)}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={key}
      onKeyUp={() => onCommit?.()}
      onBlur={() => onCommit?.()}
    >
      <title>{(title ? title + ': ' : '') + '바늘을 끌어 방향을 정해요 (Shift: 15도씩)'}</title>
      <circle className="ad-face" cx={R} cy={R} r={R - 1} />
      <g className="ad-ticks">{ticks}</g>
      <line className="ad-hand" x1={R} y1={R} x2={nx} y2={ny} />
      <circle className="ad-tip" cx={nx} cy={ny} r={3} />
      <circle className="ad-pin" cx={R} cy={R} r={2} />
    </svg>
  );
}
