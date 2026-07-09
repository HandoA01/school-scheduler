import React from 'react';

const LabelBox: React.FC<{ children: React.ReactNode; width?: number }> = ({ children, width = 76 }) => (
  <span style={{
    width, padding: '6px 0', borderRadius: 7, border: '1px solid #E7E7ED',
    background: '#F4F6FA', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600,
    flexShrink: 0, textAlign: 'center',
  }}>
    {children}
  </span>
);

export default LabelBox;
