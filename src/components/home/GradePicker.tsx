import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

// 학년 고르기: 칸에는 "전체", "1·2학년", "3~6학년"처럼 요약만 보이고, 누르면 작은 창에서 고른다.
// 초등학교(6개 학년)는 저·중·고학년 묶음을 한 번에 고를 수 있다. 빈 배열 = 전체 학년
export const gradeLabel = (grades: number[] | undefined, count: number) => {
  const g = [...new Set(grades ?? [])].sort((a, b) => a - b);
  if (!g.length || g.length === count) return '전체';
  const consecutive = g.length > 2 && g.every((n, i) => i === 0 || n === g[i - 1] + 1);
  return consecutive ? `${g[0]}~${g[g.length - 1]}학년` : `${g.join('·')}학년`;
};

const PRESETS_ELEMENTARY: { label: string; grades: number[] }[] = [
  { label: '저학년 (1·2)', grades: [1, 2] },
  { label: '중학년 (3·4)', grades: [3, 4] },
  { label: '고학년 (5·6)', grades: [5, 6] },
];

// 버튼 아래에 뜨는 작은 창. 바깥을 누르거나 스크롤하면 닫는다 (목록이 스크롤돼도 창이 엉뚱한 곳에 남지 않게)
export function usePopover(height: number) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    document.addEventListener('mousedown', close);
    document.addEventListener('scroll', close, true);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('scroll', close, true); };
  }, [pos]);
  const toggle = () => {
    const r = btn.current!.getBoundingClientRect();
    const top = r.bottom + height > window.innerHeight ? r.top - height : r.bottom + 4; // 아래 공간이 모자라면 위로
    setPos(pos ? null : { left: r.left, top });
  };
  return { pos, btn, pop, toggle, close: () => setPos(null) };
}

interface Props { grades: number[] | undefined; count: number; onChange: (grades: number[]) => void }

export const GradePicker: React.FC<Props> = ({ grades = [], count, onChange }) => {
  const { pos, btn, pop, toggle: open, close } = usePopover(230);
  const toggle = (g: number) => onChange(grades.includes(g) ? grades.filter(x => x !== g) : [...grades, g].sort((a, b) => a - b));
  const same = (a: number[]) => a.length === grades.length && a.every(g => grades.includes(g));

  return (
    <>
      <button ref={btn} type="button" className={`grade-picker-btn ${gradeLabel(grades, count) !== '전체' ? 'set' : ''}`} onClick={open}>
        {gradeLabel(grades, count)} <ChevronDown size={12} />
      </button>
      {pos && (
        <div ref={pop} className="grade-picker-pop" style={{ left: pos.left, top: pos.top }}>
          <button type="button" className={`grade-preset ${grades.length === 0 ? 'on' : ''}`} onClick={() => { onChange([]); close(); }}>
            전체 학년
          </button>
          {count === 6 && PRESETS_ELEMENTARY.map(p => (
            <button key={p.label} type="button" className={`grade-preset ${same(p.grades) ? 'on' : ''}`} onClick={() => { onChange(p.grades); close(); }}>
              {p.label}
            </button>
          ))}
          <div className="grade-picker-sep">직접 고르기 (여러 개)</div>
          <div className="grade-picker-grid" style={{ gridTemplateColumns: `repeat(${Math.min(count, 3)}, 1fr)` }}>
            {Array.from({ length: count }, (_, i) => i + 1).map(g => (
              <label key={g}>
                <input type="checkbox" checked={grades.includes(g)} onChange={() => toggle(g)} /> {g}학년
              </label>
            ))}
          </div>
        </div>
      )}
    </>
  );
};
