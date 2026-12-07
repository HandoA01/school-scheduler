import React from 'react';
import { useTheme } from '../../store/themeStore';

const bar = <span style={{ display: 'inline-block', width: 4, height: 18, background: 'var(--primary)', borderRadius: 'var(--r-2)', flexShrink: 0 }} />;

// 제목 앞 파란 세로바. 규격은 하나: 너비 4 · 높이 18 · 모서리 2, 제목 글자 13px 굵게 (docs/05-design-system.md)
// children을 주면 바 + 제목 글자를 함께 그린다. 감싸는 쪽은 flex + gap 8로 둔다.
export const TitleBar: React.FC<{ children?: React.ReactNode }> = ({ children }) => children == null ? bar : (
  <>{bar}<span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>{children}</span></>
);

// 제목 앞 표시: 기본 디자인은 파란 세로바, 컬러 디자인은 아이콘
export const TitleMark: React.FC<{ icon: React.ReactNode }> = ({ icon }) => {
  const theme = useTheme(s => s.theme);
  return theme === 'bright' ? <>{icon}</> : <TitleBar />;
};

export default TitleMark;
