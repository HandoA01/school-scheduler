import React from 'react';
import { TitleBar } from '../../components/ui/TitleMark';

// ─── 협의회 페이지 공용 스타일 ─────────────────────────────────────────────────

export const cardS: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px' };
export const statTh: React.CSSProperties = { padding: '8px 10px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
export const statTd: React.CSSProperties = { padding: '8px 10px', border: '1px solid var(--border)', fontSize: 11, textAlign: 'center', color: 'var(--text)', background: 'var(--surface)' };
export const listTh: React.CSSProperties = { padding: '8px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 9.5, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
export const listTd: React.CSSProperties = { padding: '8px 8px', border: '1px solid var(--border)', fontSize: 9.5, textAlign: 'center', color: 'var(--text)', background: 'var(--surface)' };
export const inputS: React.CSSProperties = { width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, color: 'var(--text)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
export const gridRowS: React.CSSProperties = { display: 'flex', borderBottom: '1px solid var(--border)' };
export const gridLabelS: React.CSSProperties = {
  width: 90, flexShrink: 0, padding: '12px 10px', fontSize: 10, fontWeight: 600, color: 'var(--gray-700)',
  background: 'var(--surface-2)', borderRight: '1px solid var(--border)', display: 'flex', alignItems: 'center',
  justifyContent: 'center', textAlign: 'center',
};
export const gridCellS: React.CSSProperties = { flex: 1, padding: '8px 12px', display: 'flex', alignItems: 'center', minWidth: 0 };
export const bareInputS: React.CSSProperties = {
  width: '100%', border: 'none', outline: 'none', fontSize: 10, color: 'var(--gray-700)',
  background: 'transparent', fontFamily: 'inherit', padding: '4px 0',
};

export const BlueBar: React.FC<{ title: string }> = ({ title }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
    <TitleBar>{title}</TitleBar>
  </div>
);

export const shortDate = (d: string) => d.replace(/^20/, '').replace(/\./g, '-');

// ─── 컬러 모드 색 ───────────────────────────────────────────────────────────────
// 대분류마다 다른 색(교내 초록·교외 파랑·공동 분홍). --cat-* 토큰은 컬러 모드에만 있어 기본 모드에서는 쓰지 않는다.
export const MAJOR_TONE: Record<string, { bg: string; fg: string }> = {
  '교내': { bg: 'var(--cat-program-bg)', fg: 'var(--cat-program-fg)' },
  '교외': { bg: 'var(--cat-counsel-bg)', fg: 'var(--cat-counsel-fg)' },
  '공동': { bg: 'var(--cat-homevisit-bg)', fg: 'var(--cat-homevisit-fg)' },
};

// 카드 제목 아이콘 네모. 카드마다 tone을 달리 줘서 알록달록하게 (TitleMark 안에서만 쓰여 기본 모드엔 안 보인다)
export const IconTile: React.FC<{ tone: string; size?: number; children: React.ReactNode }> = ({ tone, size = 32, children }) => (
  <div style={{ width: size, height: size, borderRadius: 'var(--r-8)', background: `var(--cat-${tone}-bg)`, color: `var(--cat-${tone}-fg)`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    {children}
  </div>
);
