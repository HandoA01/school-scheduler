import React from 'react';
import type { UserProfile } from '../../types';
import StudentListBright from './StudentListBright';

// 컬러 디자인(bright) 전용 페이지 목록. 여기에 있는 메뉴만 컬러일 때 새 화면으로 바뀌고,
// 없는 메뉴는 기존 페이지를 그대로 쓴다. 기존 페이지 파일은 수정하지 않는다 (docs/05-design-system.md).
export interface BrightPageContext {
  profile: UserProfile;
  navigate: (page: string) => void;
  goToHomeVisit: (recordId: string) => void;
}

export const BRIGHT_PAGES: Record<string, (ctx: BrightPageContext) => React.ReactNode> = {
  'students':      ctx => <StudentListBright school={ctx.profile.school} onNavigateToHomeVisit={ctx.goToHomeVisit} />,
  'students-info': ctx => <StudentListBright school={ctx.profile.school} onNavigateToHomeVisit={ctx.goToHomeVisit} />,
};
