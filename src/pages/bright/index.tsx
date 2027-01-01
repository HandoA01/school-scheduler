import React from 'react';
import type { UserProfile } from '../../types';
import StudentListBright from './StudentListBright';
import CounselingBright from './CounselingBright';
import HomeVisitBright from './HomeVisitBright';
import ResourceBright from './ResourceBright';
import ProgramBright from './ProgramBright';
import CaseConfBright from './CaseConfBright';
import FocusStudentBright from './FocusStudentBright';
import ProgramManagePage from '../ProgramManagePage';

// 컬러 디자인(bright) 전용 페이지 목록. 여기에 있는 메뉴만 컬러일 때 새 화면으로 바뀌고,
// 없는 메뉴는 기존 페이지를 그대로 쓴다. 기존 페이지 파일은 수정하지 않는다 (docs/05-design-system.md).
export interface BrightPageContext {
  profile: UserProfile;
  navigate: (page: string) => void;
  goToHomeVisit: (recordId: string) => void;
  homeVisitOpenId: string | null;      // 학생 세부정보에서 가정방문 기록지로 이동할 때 열 기록
  clearHomeVisitOpenId: () => void;
}

export const BRIGHT_PAGES: Record<string, (ctx: BrightPageContext) => React.ReactNode> = {
  'students':      ctx => <StudentListBright school={ctx.profile.school} onNavigateToHomeVisit={ctx.goToHomeVisit} />,
  'students-info': ctx => <StudentListBright school={ctx.profile.school} onNavigateToHomeVisit={ctx.goToHomeVisit} />,
  'students-counsel': () => <CounselingBright />,
  'students-visit':   ctx => <HomeVisitBright openRecordId={ctx.homeVisitOpenId} onOpened={ctx.clearHomeVisitOpenId} />,
  'resources-link':   () => <ResourceBright />,
  'program':          ctx => <ProgramBright onNavigateToHomeVisit={ctx.goToHomeVisit} />,
  'program-manage':   ctx => <ProgramBright onNavigateToHomeVisit={ctx.goToHomeVisit} />,
  // 메뉴 '프로그램 상세'는 기존 상세 화면 그대로, 닫으면 컬러 사업 총괄표로 간다
  'program-detail':   ctx => <ProgramManagePage key="program-detail" initialView="detail" onExitDetail={() => ctx.navigate('program-manage')} />,
  'stats-case':       () => <CaseConfBright />,
  'students-focus':   ctx => <FocusStudentBright onNavigateToHomeVisit={ctx.goToHomeVisit} />,
};
