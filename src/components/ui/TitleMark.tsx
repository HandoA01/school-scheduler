import React from 'react';
import { useTheme } from '../../store/themeStore';

// 제목 앞 파란 세로바. 규격은 하나: 너비 4 · 높이 18 · 모서리 2 (docs/05-design-system.md)
export const TitleBar: React.FC = () => (
  <span style={{ display: 'inline-block', width: 4, height: 18, background: 'var(--primary)', borderRadius: 'var(--r-2)', flexShrink: 0 }} />
);

// 제목 앞 표시: 기본 디자인은 파란 세로바, 컬러 디자인은 아이콘
export const TitleMark: React.FC<{ icon: React.ReactNode }> = ({ icon }) => {
  const theme = useTheme(s => s.theme);
  return theme === 'bright' ? <>{icon}</> : <TitleBar />;
};

export default TitleMark;
