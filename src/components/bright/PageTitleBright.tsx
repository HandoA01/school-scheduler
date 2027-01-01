import React from 'react';
import { Home, ChevronRight } from 'lucide-react';

// 컬러 디자인(bright)의 페이지 머리: 위에 경로, 아래에 큰 제목 + 한 줄 설명 + 오른쪽 버튼.
// PageTitle이 bright일 때만 이 컴포넌트를 그린다. 설명은 페이지 파일을 건드리지 않도록 제목별로 여기 모은다.
const DESCRIPTIONS: Record<string, string> = {
  '학생현황 및 조회': '학생의 기본정보와 교육복지 대상 현황을 관리합니다.',
  '상담일지': '학생, 보호자, 교사와의 상담을 기록하고 관리합니다.',
  '가정방문': '가정방문 기록을 유형별로 작성하고 관리합니다.',
  '자원 연계': '학생에게 연계한 지역사회 자원과 지원금을 관리합니다.',
  '서비스 필요학생 조회': '필요한 복지 서비스별로 대상 학생을 찾습니다.',
  '사업 총괄표': '교육복지 프로그램과 참여 학생, 예산을 한눈에 봅니다.',
  '교내·외 협의회 등': '교내·외 협의회와 네트워크 실적을 기록합니다.',
  '[공유] 지역자원 풀(Pool)': '같은 지역 선생님들과 지역 자원 정보를 함께 봅니다.',
  '자료 바로가기': '공동으로 쓰는 링크와 자주 여는 파일·폴더를 모아 두고 바로 엽니다.',
  '설정': '프로필, 담임교사 명단, 백업 등 프로그램 설정을 관리합니다.',
  '어드민': '계정 승인과 인수인계를 관리합니다.',
};

interface Props {
  title: string;
  breadcrumb: string[];
  actions?: React.ReactNode;
  extra?: React.ReactNode; // 설명 옆에 붙는 것 (요약 칩 등)
}

const PageTitleBright: React.FC<Props> = ({ title, breadcrumb, actions, extra }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)', flexShrink: 0, padding: 'var(--sp-4) 0 var(--sp-8)' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>
      <Home size={12} />
      {breadcrumb.map((item, i) => (
        <React.Fragment key={i}>
          <ChevronRight size={11} />
          <span>{item}</span>
        </React.Fragment>
      ))}
    </div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--sp-10)' }}>
      <span style={{ fontSize: 'var(--fs-18)', fontWeight: 800, color: 'var(--gray-700)', lineHeight: 1.2 }}>{title}</span>
      {DESCRIPTIONS[title] && <span style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)' }}>{DESCRIPTIONS[title]}</span>}
      {extra && <div style={{ alignSelf: 'center', display: 'flex', gap: 'var(--sp-8)' }}>{extra}</div>}
      {actions && <div data-tour="page-actions" style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--sp-8)', alignItems: 'center', alignSelf: 'center' }}>{actions}</div>}
    </div>
  </div>
);

export default PageTitleBright;
