import React from 'react';

// 지원 영역 6종. 컬러 디자인에서 --cat-{영역}-bg/fg 파스텔 색이 정의돼 있다 (docs/05-design-system.md)
export type Cat = 'counsel' | 'program' | 'resource' | 'homevisit' | 'caseconf' | 'council';

// 공용 요약 타일: 아이콘 + 작은 라벨 + 큰 숫자. 컬러 디자인은 영역 파스텔, 기본 디자인은 회색 바탕
export const StatTile: React.FC<{ cat: Cat; icon?: React.ReactNode; label: string; value: React.ReactNode }> = ({ cat, icon, label, value }) => {
  const fg = `var(--cat-${cat}-fg, var(--text-muted))`;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', padding: 'var(--sp-8) var(--sp-10)', borderRadius: 'var(--r-8)', background: `var(--cat-${cat}-bg, var(--surface-2))` }}>
      {icon && <span style={{ color: fg, display: 'flex' }}>{icon}</span>}
      <div>
        <div style={{ fontSize: 'var(--fs-9)', color: fg, fontWeight: 600 }}>{label}</div>
        <div style={{ fontSize: 'var(--fs-13)', fontWeight: 800, color: 'var(--gray-700)' }}>{value}</div>
      </div>
    </div>
  );
};

export default StatTile;
