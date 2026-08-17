import React from 'react';

// ─── 협의회 페이지 공용 스타일 ─────────────────────────────────────────────────

export const cardS: React.CSSProperties = { background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px' };
export const statTh: React.CSSProperties = { padding: '8px 10px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 13, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
export const statTd: React.CSSProperties = { padding: '8px 10px', border: '1px solid #E7E7ED', fontSize: 14, textAlign: 'center', color: 'var(--text)', background: '#fff' };
export const listTh: React.CSSProperties = { padding: '8px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
export const listTd: React.CSSProperties = { padding: '8px 8px', border: '1px solid #E7E7ED', fontSize: 12.5, textAlign: 'center', color: 'var(--text)', background: '#fff' };
export const inputS: React.CSSProperties = { width: '100%', padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 14, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
export const gridRowS: React.CSSProperties = { display: 'flex', borderBottom: '1px solid #E7E7ED' };
export const gridLabelS: React.CSSProperties = {
  width: 90, flexShrink: 0, padding: '12px 10px', fontSize: 13, fontWeight: 600, color: '#374151',
  background: '#F8F9FB', borderRight: '1px solid #E7E7ED', display: 'flex', alignItems: 'center',
  justifyContent: 'center', textAlign: 'center',
};
export const gridCellS: React.CSSProperties = { flex: 1, padding: '8px 12px', display: 'flex', alignItems: 'center', minWidth: 0 };
export const bareInputS: React.CSSProperties = {
  width: '100%', border: 'none', outline: 'none', fontSize: 13, color: '#374151',
  background: 'transparent', fontFamily: 'inherit', padding: '4px 0',
};

export const BlueBar: React.FC<{ title: string }> = ({ title }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
    <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
    <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
  </div>
);

export const shortDate = (d: string) => d.replace(/^20/, '').replace(/\./g, '-');
