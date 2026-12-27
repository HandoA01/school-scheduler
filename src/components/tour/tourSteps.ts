// 사용법 안내(말풍선 투어) 단계. page로 화면을 옮긴 뒤 target(CSS 선택자)을 비춘다.
// 그 화면에 target이 없으면(디자인 테마에 따라 버튼이 다르거나 아직 데이터가 없을 때) 그 단계는 건너뛴다.
// 새 화면에 안내를 더하려면 버튼을 <span data-tour="이름">으로 감싸고 여기에 한 줄 추가하면 된다.
export interface TourStep { page: string; target: string; title: string; text: string }

// 처음 안내(온보딩 끝·설정 > 다시 보기): 메뉴마다 한 줄씩만. 자세한 건 화면 위 '도우미'로
export const BASIC_TOUR_STEPS: TourStep[] = [
  { page: 'home', target: '[data-tour="nav-home"]', title: '메인보드',
    text: '달력에 학사일정과 할 일을 적고, 오른쪽 창에서 그날 기록과 급식을 봐요.' },
  { page: 'students-info', target: '[data-tour="nav-students"]', title: '학생관리',
    text: '학생 명단과 세부정보, 상담일지, 가정방문, 집중지원 학생을 관리해요.' },
  { page: 'program-manage', target: '[data-tour="nav-program"]', title: '사업관리',
    text: '프로그램을 만들고 참여 학생·출석·예산을 기록해요. 사업 총괄표에 자동으로 모여요.' },
  { page: 'resources-link', target: '[data-tour="nav-resources"]', title: '자원관리',
    text: '학생에게 연결한 지원과 같은 지역 선생님들이 함께 쓰는 지역자원·연락처를 관리해요.' },
  { page: 'professional-training', target: '[data-tour="nav-professional"]', title: '전문성 향상',
    text: '연수·워크숍과 개인 참여 교육을 기록해요.' },
  { page: 'stats-report', target: '[data-tour="nav-stats"]', title: '통계·조회',
    text: '월·연말 실적표와 협의회 기록을 봐요. 다른 메뉴에 적은 내용이 자동으로 모여요.' },
  { page: 'settings', target: '[data-tour="nav-settings"]', title: '설정',
    text: '학교 정보, 담임교사 명단, 화면 크기·디자인, 백업을 바꿔요. 이 안내는 설정 > 일반에서 다시 볼 수 있어요.' },
  { page: 'home', target: '[data-tour="help-btn"]', title: '도우미',
    text: '자세한 안내가 있는 화면에서는 여기에 도우미가 보여요. 누르면 그 화면에서 할 수 있는 일을 하나씩 알려 줘요.' },
];

// 화면별 자세한 안내: '도우미' 버튼이 지금 화면(page)의 단계만 골라 띄운다
export const PAGE_TOUR_STEPS: TourStep[] = [
  { page: 'home', target: '.calendar-grid', title: '달력',
    text: '날짜를 누르면 오른쪽에 그날 할 일이 보여요. 상담·협의회·자원연계 기록 수와 학생 생일도 날짜마다 자동으로 표시돼요.' },
  { page: 'home', target: '.calendar-upload-btn', title: '학사일정 넣기',
    text: '학교 학사일정 파일(엑셀·한글·PDF·사진)을 올리면 달력에 학사일정이 들어가요.' },
  { page: 'home', target: '[title="할 일 추가"]', title: '할 일 추가',
    text: '+ 를 눌러 고른 날짜에 할 일을 추가해요. 달력 칸에 보이는 할 일을 누르면 고치거나 지울 수 있어요.' },
  { page: 'home', target: '.home-side', title: '오른쪽 창 옮기기',
    text: '창을 꾹 눌러서 끌면 순서가 바뀌어요. 달력과 창 사이 틈을 끌면 너비가 바뀌고, 틈을 두 번 누르면 원래대로 돌아와요.' },

  { page: 'students-info', target: '[data-tour="student-import"]', title: '학생 명단 불러오기',
    text: '교육복지 신청서 엑셀을 고르면 학생 명단이 들어와요. 저장하기 전에 어떻게 읽었는지 먼저 보여줘요.' },
  { page: 'students-info', target: '[data-tour="student-add"]', title: '학생 한 명 추가',
    text: '엑셀 없이 학생을 한 명씩 직접 추가할 때 눌러요.' },
  { page: 'students-info', target: '[data-tour="student-table"]', title: '학생 정보 보기·고치기',
    text: '학생 이름을 누르면 세부정보가 열려요. 거기서 정보를 고치고, 상담·가정방문 기록도 함께 볼 수 있어요.' },
  { page: 'students-counsel', target: '[data-tour="counsel-add"]', title: '상담일지',
    text: '상담을 기록하려면 추가를 눌러요. 목록에서 기록을 누르면 고치거나 지울 수 있어요.' },
  { page: 'students-visit', target: '[data-tour="visit-add"]', title: '가정방문',
    text: '초기방문·재방문·장기결석 방문을 추가해요. 목록에서 기록을 누르면 내용을 고칠 수 있어요.' },

  { page: 'program-manage', target: '[data-tour="program-overview-stats"]', title: '사업 총괄표',
    text: '참여율과 구분별 현황을 자동으로 집계해요. 위쪽 필터로 보고 싶은 연도·기간만 볼 수 있어요.' },
  { page: 'program-manage', target: '[data-tour="program-overview-list"]', title: '프로그램 목록',
    text: '프로그램 행을 누르면 상세 화면으로 바로 이동해요.' },

  { page: 'program-detail', target: '[data-tour="program-list"]', title: '프로그램',
    text: '+ 로 새 프로그램을 만들어요. 프로그램을 꾹 눌러 끌면 순서를 바꾸거나 다른 구분으로 옮길 수 있어요. 누르면 참여 학생·출석·예산을 기록하는 화면이 열려요.' },
  { page: 'program-detail', target: '[data-tour="program-tabs"]', title: '예산·협의회·단위사업',
    text: '예산·협의회·공동추진·단위사업 탭에서 프로그램별 세부 내용을 기록해요.' },
  { page: 'program-detail', target: '[data-tour="program-export"]', title: '엑셀 내려받기',
    text: '엑셀저장을 누르면 기본정보·예산·참여자 출석 기록을 한 번에 내려받을 수 있어요.' },
  { page: 'resources-link', target: '[data-tour="resource-add"]', title: '자원연계',
    text: '학생에게 연결한 금전·물품·기관 지원을 추가해요. 목록의 행을 누르면 고칠 수 있어요.' },
  { page: 'resources-region-pool', target: '[data-tour="region-pool-actions"]', title: '[공유] 지역자원 풀',
    text: '같은 지역 선생님들이 함께 보고 함께 고치는 기관·사업 목록이에요. 여기서 추가·수정·삭제하면 같은 지역 모든 선생님 화면에 바로 반영돼요. 표에는 처음 입력한 사람과 마지막으로 고친 사람 이름이 남아요.' },
  { page: 'resources-region-pool', target: '[data-tour="region-pool-trash"]', title: '지운 자원 되살리기',
    text: '지운 자원은 휴지통에 30일 동안 남아요. 같은 지역 선생님 누구나 휴지통에서 다시 살릴 수 있어요.' },
  { page: 'stats-report', target: '.home-tabs', title: '실적표',
    text: '통계·조회 > 실적표에서 월 실적표·연말 실적표를 봐요. 상담·프로그램·협의회에 기록한 내용이 자동으로 모여요.' },
  { page: 'stats-council', target: '[data-tour="council-form"], [data-tour="council-add"]', title: '협의회',
    text: '회의록을 적고 저장해요. 목록에서 기록을 누르면 불러와서 고칠 수 있어요.' },

  { page: 'settings', target: '[data-tour="nav-settings"]', title: '설정',
    text: '학교 정보, 담임교사 명단, 화면 크기·디자인, 백업은 설정에서 바꿔요. 처음 안내는 설정 > 일반에서 다시 볼 수 있어요.' },
];

// 같은 화면을 가리키는 메뉴 id (상위 메뉴를 눌러 열린 화면)
const SAME_PAGE: Record<string, string> = { students: 'students-info', program: 'program-manage' };
export const pageTour = (steps: TourStep[], page: string) => steps.filter(st => st.page === (SAME_PAGE[page] ?? page));

// 교육청 계정 안내 (App이 orgType: 'office'면 이 목록으로 띄운다)
export const OFFICE_TOUR_STEPS: TourStep[] = [
  { page: 'office-act', target: '[data-tour="nav-office-act"]', title: '교육청 실적관리',
    text: '왼쪽 메뉴에서 활동 실적·집계 결과·직접 입력 항목을 오가요. 메뉴를 옮겨도 입력하던 내용은 남아 있어요.' },
  { page: 'office-act', target: '[data-tour="office-form"]', title: '활동 추가',
    text: '오른쪽 칸에서 컨설팅·연수·사례회의·공동사업·회의·워크숍을 한 건씩 적어요. 참여 학교와 기관은 쉼표로 나눠 적고, 고른 유형이 보고서 어디에 들어가는지 색으로 보여요(② 초록, ③ 보라).' },
  { page: 'office-act', target: '[data-tour="office-list"]', title: '활동 내역',
    text: '적은 활동이 최신순으로 쌓여요. 위 조건 검색으로 찾고, 줄을 누르거나 ↑↓·휠로 옮겨 Enter를 누르면 오른쪽에서 고치거나 삭제해요.' },
  { page: 'office-sum', target: '[data-tour="office-report"]', title: '월·연말 실적표',
    text: '오른쪽 위 날짜 선택으로 기간을 고르면 그 달 실적과 누계가 A4 한 장으로 나와요(누계는 그해 1월 1일부터). 주요 성과·건의사항은 보고서 안 입력칸에 적으면 저장되고(연말 실적표에 적은 것은 엑셀 양식에도 들어가요), PDF로 저장하거나 인쇄해요.' },
  { page: 'office-sum', target: '[data-tour="office-names"]', title: '이름 확인',
    text: '누르면 보고서 기간에 집계된 학교·기관 이름이 창으로 떠요. 같은 곳이 두 번 보이면 활동 실적에서 이름을 통일해 주세요.' },
  { page: 'office-sum', target: '[data-tour="office-export"]', title: '엑셀 실적보고서',
    text: '보고서 위 PDF 버튼 옆에 있어요. 도교육청에 내는 공식 엑셀 양식에 보고 기간(설정 > 보고 기간) 집계와 직접 입력 항목을 채워 내려받아요.' },
  { page: 'office-man', target: '[data-tour="office-manual"]', title: '직접 입력 항목',
    text: '운영학교 수, 운영 지원체계, 네트워크 비고처럼 활동으로 셀 수 없는 내용을 적어요. 색은 보고서와 같고(파랑 ① 운영 현황, 보라 ③ 네트워크), 입력하면 자동으로 저장돼요.' },
  { page: 'settings', target: '[data-tour="nav-settings"]', title: '설정',
    text: '교육청 정보, 보고 기간, 화면 크기, 백업은 설정에서 바꿔요. 이 안내와 처음 설정도 설정 > 화면·실행 환경에서 다시 볼 수 있어요.' },
];
