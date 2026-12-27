import React from 'react';
import { useTheme } from '../../store/themeStore';
import PageTitleBright from '../bright/PageTitleBright';

interface Props {
  title: string;
  breadcrumb: string[];
  actions?: React.ReactNode;
  extra?: React.ReactNode; // 컬러 디자인에서만: 설명 옆 요약 칩 등
}

const PageTitle: React.FC<Props> = ({ title, breadcrumb, actions, extra }) => {
  // 컬러 디자인은 배치가 달라 별도 컴포넌트로 그린다 (docs/05-design-system.md)
  const theme = useTheme(s => s.theme);
  // 제목 아래 첫 흰 박스까지 간격은 여기서 16px로 정한다 (컬러는 PageTitleBright 아래 여백 8 + 8). 페이지에서 따로 marginTop을 주지 않는다
  if (theme === 'bright') return <div style={{ marginBottom: 'var(--sp-8)' }}><PageTitleBright title={title} breadcrumb={breadcrumb} actions={actions} extra={extra} /></div>;
  return (
  <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box', marginBottom: 'var(--sp-16)' }}>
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
      {actions && <div data-tour="page-actions" style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--sp-8)', alignItems: 'center' }}>{actions}</div>}
    </div>
    <div style={{ height: 1, background: 'var(--border)' }} />
  </div>
  );
};

export default PageTitle;
