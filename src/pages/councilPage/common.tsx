import React from 'react';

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
    <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
  </div>
);

export const shortDate = (d: string) => d.replace(/^20/, '').replace(/\./g, '-');
