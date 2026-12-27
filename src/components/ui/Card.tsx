import React from 'react';
import type { Cat } from './StatTile';

// 공용 카드: 아이콘 + 제목 머리, 아래로 줄들이 쌓인다. 모양 값은 토큰만 쓴다 (docs/05-design-system.md)
// cat을 주면 컬러 디자인에서 제목 아이콘이 그 영역 색이 된다 (기본 디자인은 늘 파랑).
// 격자 안에서 높이가 같아지도록 세로 flex이고, CardFoot은 맨 아래로 붙는다.
export const Card: React.FC<{ icon?: React.ReactNode; cat?: Cat; title: string; extra?: React.ReactNode; children: React.ReactNode }> = ({ icon, cat, title, extra, children }) => (
  <div data-tour={`card-${title}`} style={{
    background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, var(--r-10))', boxShadow: 'var(--shadow-card, none)',
    padding: 'var(--sp-18) var(--sp-20)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)', minWidth: 0,
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', marginBottom: 'var(--sp-4)' }}>
      {icon && <span style={{ color: cat ? `var(--cat-${cat}-fg, var(--primary))` : 'var(--primary)', display: 'inline-flex' }}>{icon}</span>}
      <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)', flex: 1 }}>{title}</span>
      {extra}
    </div>
    {children}
  </div>
);

// 카드 안 회색 안내 문구
export const CardNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', lineHeight: 1.6 }}>{children}</div>
);

// 카드 맨 아래 오른쪽 버튼 줄 (저장 등)
export const CardFoot: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 'var(--sp-10)', marginTop: 'auto', paddingTop: 'var(--sp-4)' }}>{children}</div>
);

export default Card;
