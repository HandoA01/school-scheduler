import React from 'react';

// 공용 입력 줄: 왼쪽 라벨 + 오른쪽 입력칸. hint는 입력칸 아래 작은 설명
export const FieldRow: React.FC<{ label: string; hint?: string; labelWidth?: number; children: React.ReactNode }> = ({ label, hint, labelWidth = 92, children }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-12)' }}>
      <div style={{ width: labelWidth, flexShrink: 0, fontSize: 'var(--fs-9)', fontWeight: 600, color: 'var(--text)' }}>{label}</div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
    {hint && <div style={{ fontSize: 'var(--fs-8)', color: 'var(--text-muted)', marginTop: 'var(--sp-3)', paddingLeft: labelWidth + 12 }}>{hint}</div>}
  </div>
);

// 공용 입력칸·선택칸 모양 (input, select, textarea에 그대로 style로 준다)
export const fieldInput: React.CSSProperties = {
  width: '100%', padding: 'var(--sp-9) var(--sp-12)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)',
  background: 'var(--surface)', fontSize: 'var(--fs-10)', color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box',
};

export default FieldRow;
