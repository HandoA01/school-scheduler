import React from 'react';

const LabelBox: React.FC<{ children: React.ReactNode; width?: number }> = ({ children, width = 76 }) => (
  <span style={{
    width, padding: 'var(--sp-6) 0', borderRadius: 'var(--r-7)', border: '1px solid var(--border)',
    background: 'var(--surface-th)', fontSize: 'var(--fs-10)', color: 'var(--text-muted)', fontWeight: 600,
    flexShrink: 0, textAlign: 'center',
  }}>
    {children}
  </span>
);

export default LabelBox;
