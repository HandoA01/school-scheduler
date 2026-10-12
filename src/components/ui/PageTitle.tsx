import React from 'react';
import { useTheme } from '../../store/themeStore';
import PageTitleBright from '../bright/PageTitleBright';

interface Props {
  title: string;
  breadcrumb: string[];
  actions?: React.ReactNode;
}

const PageTitle: React.FC<Props> = ({ title, breadcrumb, actions }) => {
  // 컬러 디자인은 배치가 달라 별도 컴포넌트로 그린다 (docs/05-design-system.md)
  const theme = useTheme(s => s.theme);
  if (theme === 'bright') return <PageTitleBright title={title} breadcrumb={breadcrumb} actions={actions} />;
  return (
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
};

export default PageTitle;
