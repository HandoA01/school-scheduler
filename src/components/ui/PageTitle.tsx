import React from 'react';

interface Props {
  title: string;
  breadcrumb: string[];
  actions?: React.ReactNode;
}

const PageTitle: React.FC<Props> = ({ title, breadcrumb, actions }) => (
  <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box' }}>
    <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
      <span style={{ fontSize: 'var(--fs-18)', fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>{title}</span>
      <span style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginLeft: 'var(--sp-12)', lineHeight: 1 }}>
        {breadcrumb.map((item, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span style={{ margin: '0 var(--sp-4)' }}>{'>'}</span>}
            {item}
          </React.Fragment>
        ))}
      </span>
      {actions && <div style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--sp-8)', alignItems: 'center' }}>{actions}</div>}
    </div>
    <div style={{ height: 1, background: 'var(--border)' }} />
  </div>
);

export default PageTitle;
