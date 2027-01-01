import React from 'react';
import type { Cat } from './StatTile';

export type BadgeTone = 'success' | 'info' | 'neutral' | 'warning' | 'danger';
// 톤 토큰은 컬러 디자인에서만 정의돼 있어 기본 디자인용 대체색을 둔다
export const FALLBACK: Record<BadgeTone, [string, string]> = {
  success: ['#dcfce7', '#15803d'], info: ['#dbeafe', '#1d4ed8'], neutral: ['#f1f5f9', '#475569'],
  warning: ['#fef3c7', '#b45309'], danger: ['#fee2e2', '#b91c1c'],
};

// 공용 상태 배지 (진행중·종료·선정 등). 상태마다 색을 만들지 않고 톤 5개 중에 고른다.
// 지원 영역 표시는 cat으로 (컬러 디자인에서 영역 파스텔, 기본은 회색)
export const Badge: React.FC<{ tone?: BadgeTone; cat?: Cat; children: React.ReactNode }> = ({ tone = 'neutral', cat, children }) => (
  <span style={{
    display: 'inline-block', padding: '2px 9px', borderRadius: 999, fontSize: 'var(--fs-9)', fontWeight: 600, whiteSpace: 'nowrap',
    ...(cat
      ? { background: `var(--cat-${cat}-bg, var(--surface-2))`, color: `var(--cat-${cat}-fg, var(--text-muted))` }
      : { background: `var(--tone-${tone}-bg, ${FALLBACK[tone][0]})`, color: `var(--tone-${tone}-fg, ${FALLBACK[tone][1]})` }),
  }}>{children}</span>
);

export default Badge;
