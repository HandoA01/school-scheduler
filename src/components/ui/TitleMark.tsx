import React from 'react';
import { useTheme } from '../../store/themeStore';

// 제목 앞 표시: 기본 디자인은 파란 세로바(SectionCard와 같은 모양), 컬러 디자인은 아이콘
export const TitleMark: React.FC<{ icon: React.ReactNode; height?: number }> = ({ icon, height = 18 }) => {
  const theme = useTheme(s => s.theme);
  if (theme === 'bright') return <>{icon}</>;
  return <div style={{ width: 4, height, background: 'var(--primary)', borderRadius: 'var(--r-2)', flexShrink: 0 }} />;
};

export default TitleMark;
