// 사용법 안내(말풍선 투어) 단계. page로 화면을 옮긴 뒤 target(CSS 선택자)을 비춘다.
// 그 화면에 target이 없으면(디자인 테마에 따라 버튼이 다르거나 아직 데이터가 없을 때) 그 단계는 건너뛴다.
// 새 화면에 안내를 더하려면 버튼을 <span data-tour="이름">으로 감싸고 여기에 한 줄 추가하면 된다.
export interface TourStep { page: string; target: string; title: string; text: string }

// 여러 화면에서 같은 자리를 가리키는 표시. 앞에 있는 것부터 찾는다 (컬러·기본 디자인이 다른 부품을 써서)
const T = (...ids: string[]) => ids.map(id => `[data-tour="${id}"]`).join(', ');
const ON_SOON = '아직 만드는 중이라 누르면 "준비 중입니다"가 보여요.';

// 처음 안내(온보딩 끝·설정 > 다시 보기): 메뉴마다 한 줄씩만. 자세한 건 화면 위 '도우미'로
export const BASIC_TOUR_STEPS: TourStep[] = [
  { page: 'home', target: T('nav-home'), title: '메인보드', text: '달력에 학사일정과 할 일을 적고, 오른쪽에서 그날 기록과 급식을 봐요.' },
  { page: 'students-info', target: T('nav-students-info'), title: '학생현황 및 조회', text: '학생 명단을 넣고, 학생 한 명 한 명의 정보를 보고 고쳐요.' },
  { page: 'students-counsel', target: T('nav-students-counsel'), title: '상담일지', text: '학생과 상담한 내용을 적어요.' },
  { page: 'students-visit', target: T('nav-students-visit'), title: '가정방문', text: '학생 집에 다녀온 내용을 적어요.' },
  { page: 'students-focus', target: T('nav-students-focus'), title: '집중지원 학생', text: '사례관리하는 학생만 모아서 계획과 진행 상황을 봐요.' },
  { page: 'program-manage', target: T('nav-program-manage'), title: '사업 총괄표', text: '모든 프로그램의 참여율과 진행 상황을 한눈에 봐요.' },
  { page: 'program-detail', target: T('nav-program-detail'), title: '프로그램 상세', text: '프로그램을 만들고 참여 학생·출석·예산을 적어요.' },
  { page: 'program-participation', target: T('nav-program-participation'), title: '학생별 참여현황', text: '학생마다 어떤 프로그램에 참여했는지 봐요.' },
  { page: 'program-budget', target: T('nav-program-budget'), title: '예산관리', text: ON_SOON },
  { page: 'resources-link', target: T('nav-resources-link'), title: '자원 연계', text: '학생에게 연결해 준 돈·물건·기관 도움을 적어요.' },
  { page: 'resources-service-status', target: T('nav-resources-service-status'), title: '서비스 필요학생 조회', text: '필요한 도움을 고르면 그 도움이 필요한 학생을 찾아 줘요.' },
  { page: 'resources-region-pool', target: T('nav-resources-region-pool'), title: '[공유] 지역자원 풀', text: '같은 지역 선생님들과 함께 쓰는 기관·사업 목록이에요.' },
  { page: 'resources-contacts', target: T('nav-resources-contacts'), title: '기관·담당자 연락처', text: '자주 연락하는 기관과 담당자 전화번호를 적어 둬요.' },
  { page: 'professional-training', target: T('nav-professional-training'), title: '연수·워크샵', text: ON_SOON },
  { page: 'duty-training', target: T('nav-duty-training'), title: '개인참여 교육', text: ON_SOON },
  { page: 'stats-report', target: T('nav-stats-report'), title: '실적표', text: '다른 메뉴에 적은 내용이 모여 월·연말 실적표가 자동으로 만들어져요.' },
  { page: 'stats-council', target: T('nav-stats-council'), title: '교내·외 협의회 등', text: '회의를 하고 회의록을 적어요.' },
  { page: 'stats-case', target: T('nav-stats-case'), title: '사례 협의회', text: '사례회의 기록을 모아 봐요.' },
  { page: 'duty-personal', target: T('nav-duty-personal'), title: '개별 복무', text: ON_SOON },
  { page: 'settings', target: T('nav-settings'), title: '설정', text: '학교 정보, 화면 크기, 백업을 바꿔요. 이 안내는 설정 > 일반에서 다시 볼 수 있어요.' },
  { page: 'home', target: T('help-btn'), title: '도우미',
    text: '어떻게 쓰는지 모르겠으면 여기를 눌러요. 지금 보고 있는 화면을 하나씩 천천히 알려 줘요.' },
];

// 화면별 자세한 안내('도우미'): 컴퓨터가 낯선 선생님도 따라 할 수 있게, 누를 곳을 하나씩 짚고 순서대로 적는다
export const PAGE_TOUR_STEPS: TourStep[] = [
  // 메인보드
  { page: 'home', target: '.calendar-title', title: '달력',
    text: '이번 달 달력이에요. 날짜 칸을 마우스로 한 번 누르면 그날이 골라져요. 고른 날의 할 일과 기록이 오른쪽에 나와요.' },
  { page: 'home', target: '.calendar-nav', title: '다른 달 보기',
    text: '‹ 를 누르면 지난달로 가요. › 를 누르면 다음 달로 가요. 오늘 을 누르면 오늘 날짜로 돌아와요.' },
  { page: 'home', target: '.calendar-upload-btn', title: '학사일정 넣기',
    text: '학교 학사일정 파일이 있으면 이 버튼을 눌러요. 창이 뜨면 파일을 골라요(엑셀·한글·PDF·사진 모두 돼요). 읽은 행사를 확인하고 저장을 누르면 달력에 들어가요.' },
  { page: 'home', target: T('side-todo'), title: '할 일 적기',
    text: '먼저 달력에서 날짜를 골라요. 여기 + 를 누르면 할 일을 적는 창이 떠요. 내용을 적고 저장을 누르면 끝이에요. 적은 할 일을 누르면 고치거나 지울 수 있어요.' },
  { page: 'home', target: T('side-board'), title: '가정통신문·공지사항',
    text: '학교 홈페이지의 글이 저절로 보여요. 제목을 누르면 그 글이 열려요. 따로 할 일은 없어요.' },
  { page: 'home', target: T('side-record'), title: '그날 기록',
    text: '고른 날에 적은 상담·협의회·자원연계 기록 수가 저절로 모여요. 여기에는 따로 적지 않아도 돼요.' },
  { page: 'home', target: T('side-meal'), title: '급식',
    text: '고른 날의 학교 급식 메뉴예요.' },
  { page: 'home', target: '.home-side', title: '창 순서·너비 바꾸기',
    text: '창 위에서 마우스 왼쪽 버튼을 꾹 누른 채 위아래로 끌면 순서가 바뀌어요. 달력과 창 사이 틈을 좌우로 끌면 너비가 바뀌어요. 틈을 빠르게 두 번 누르면 원래대로 돌아와요.' },

  // 학생현황 및 조회
  { page: 'students-info', target: T('student-import'), title: '학생 명단 한 번에 넣기',
    text: '교육복지 신청서 엑셀 파일이 있으면 이 버튼을 눌러요. 파일을 고르면 어떻게 읽었는지 미리 보여 줘요. 맞으면 저장을 눌러요.' },
  { page: 'students-info', target: T('student-add'), title: '학생 한 명 넣기',
    text: '학생 추가를 눌러요. 빈 칸이 나오면 학년·반·번호·이름을 적어요. 아래 저장을 누르면 목록에 들어가요.' },
  { page: 'students-info', target: T('page-filter', 'card-조건검색'), title: '학생 찾기',
    text: '네모 칸에 학생 이름을 적으면 그 학생만 보여요. 학년·반 칸을 눌러 고르면 그 반 학생만 보여요. 다시 전부 보려면 칸을 비우거나 전체를 골라요.' },
  { page: 'students-info', target: T('student-table'), title: '학생 고르기',
    text: '목록에서 학생 이름을 한 번 누르면 그 학생 정보가 옆에 나와요. 키보드의 ↑ ↓ 화살표로도 위아래 학생으로 옮겨요. 학생이 많으면 아래 숫자를 눌러 다음 쪽을 봐요.' },
  { page: 'students-info', target: T('student-edit'), title: '학생 정보 고치기',
    text: '상세·수정을 누르면 학생세부정보 창이 열려요. 고칠 칸을 눌러 고친 뒤 저장을 눌러요. 상담·가정방문 기록도 이 창에서 함께 볼 수 있어요.' },
  { page: 'students-info', target: T('page-actions'), title: '엑셀로 받기',
    text: '엑셀 저장을 누르면 지금 보이는 학생 명단이 엑셀 파일로 저장돼요. 저장할 곳을 묻는 창이 뜨면 바탕화면을 고르면 찾기 쉬워요.' },

  // 상담일지
  { page: 'students-counsel', target: T('counsel-add'), title: '상담 적기',
    text: '상담 등록을 눌러요. 창이 뜨면 학생 이름을 적고 목록에서 골라요. 날짜, 상담방법(대면·전화 등), 상담유형을 골라요. 상담 내용을 적고 저장을 누르면 끝이에요.' },
  { page: 'students-counsel', target: T('page-filter', 'card-조건검색'), title: '상담 찾기',
    text: '네모 칸에 학생 이름이나 상담 내용의 낱말을 적으면 맞는 상담만 보여요. 기간·상담유형 칸을 눌러 골라도 줄어들어요.' },
  { page: 'students-counsel', target: T('page-stats', 'card-상담내역'), title: '상담 수',
    text: '고른 기간에 상담을 몇 번 했는지 저절로 세어 줘요. 실적표에도 이 숫자가 들어가요.' },
  { page: 'students-counsel', target: T('page-list', 'card-최근 상담내역'), title: '상담 목록',
    text: '적은 상담이 최근 날짜부터 쌓여요. 줄을 한 번 누르면 그 상담 내용이 나와요. ↑ ↓ 화살표로 옮기고 Enter를 눌러도 돼요.' },
  { page: 'students-counsel', target: T('page-detail'), title: '상담 고치기',
    text: '고른 상담의 내용이 여기 보여요. 수정을 누르면 상담 창이 다시 열려요. 고칠 칸을 고친 뒤 저장을 눌러요.' },

  // 가정방문
  { page: 'students-visit', target: T('visit-add'), title: '가정방문 적기',
    text: '방문 등록을 눌러요. 학생을 고르고 날짜와 방문유형(초기방문·재방문 등)을 골라요. 방문 목적과 결과를 적어요. 사진이 있으면 현장 사진에 넣고 저장을 눌러요.' },
  { page: 'students-visit', target: T('page-filter', 'card-조건검색'), title: '방문 찾기',
    text: '네모 칸에 학생 이름을 적으면 그 학생 방문만 보여요. 기간·방문유형을 골라 줄일 수도 있어요.' },
  { page: 'students-visit', target: T('page-stats', 'card-가정방문 현황'), title: '방문 수',
    text: '고른 기간에 몇 번 방문했는지 저절로 세어 줘요.' },
  { page: 'students-visit', target: T('page-list', 'card-가정방문 내역'), title: '방문 목록',
    text: '적은 방문이 최근 날짜부터 쌓여요. 줄을 한 번 누르면 그 방문 내용이 나와요.' },
  { page: 'students-visit', target: T('page-detail'), title: '방문 고치기',
    text: '고른 방문의 내용과 사진이 여기 보여요. 고칠 것이 있으면 기록지 열기를 눌러요. 고친 뒤 저장을 눌러요.' },

  // 집중지원 학생
  { page: 'students-focus', target: T('page-filter'), title: '학생 찾기',
    text: '사례관리하는 학생만 모여 있어요. 이름을 적거나 학년·반·사례상태를 골라 찾아요.' },
  { page: 'students-focus', target: T('focus-list'), title: '학생 고르기',
    text: '학생 이름을 한 번 누르면 오른쪽에 그 학생의 사례 기록이 나와요.' },
  { page: 'students-focus', target: T('focus-tabs'), title: '기록 나눠 보기',
    text: '사례정보·욕구사정·지원계획처럼 이름이 적힌 단추를 누르면 그 기록만 보여요. 칸 옆의 수정을 누르면 그 자리에서 고치고 저장할 수 있어요.' },

  // 사업 총괄표
  { page: 'program-manage', target: T('program-overview-stats'), title: '참여율 한눈에 보기',
    text: '프로그램 참여율과 구분별 현황을 저절로 계산해 줘요. 위쪽 칸에서 연도나 구분을 고르면 그것만 보여요.' },
  { page: 'program-manage', target: T('program-overview-list'), title: '프로그램 목록',
    text: '모든 프로그램이 여기 모여요. 프로그램 줄을 누르면 자세한 내용으로 가요.' },
  { page: 'program-manage', target: T('page-detail'), title: '고른 프로그램',
    text: '고른 프로그램의 정보·출석·예산을 간단히 보여 줘요. 고치려면 상세 보기를 눌러 프로그램 상세 화면으로 가요.' },

  // 프로그램 상세
  { page: 'program-detail', target: T('program-list'), title: '프로그램 만들기·고르기',
    text: '+ 를 누르면 새 프로그램이 생겨요. 이름을 누르면 그 프로그램 화면이 열려요. 이름을 꾹 누른 채 끌면 순서를 바꿀 수 있어요.' },
  { page: 'program-detail', target: T('program-tabs'), title: '예산·협의회·단위사업',
    text: '위쪽 이름표(탭)를 누르면 예산·협의회·공동추진·단위사업 칸으로 바뀌어요. 칸마다 내용을 적고 저장을 눌러요.' },
  { page: 'program-detail', target: T('program-export'), title: '엑셀로 받기',
    text: '엑셀저장을 누르면 기본정보·예산·참여자 출석을 한 파일로 받아요.' },

  // 학생별 참여현황
  { page: 'program-participation', target: T('page-filter'), title: '학생 찾기',
    text: '학생 이름을 적거나 학년도·학년·반·사업 분류를 골라요. 고른 대로 아래 표가 바뀌어요.' },
  { page: 'program-participation', target: T('page-stats'), title: '참여 숫자',
    text: '고른 조건에서 참여한 학생 수를 저절로 세어 줘요.' },
  { page: 'program-participation', target: T('page-list'), title: '참여 표',
    text: '학생마다 어떤 프로그램에 참여했는지 표로 보여 줘요. 적을 것은 없고, 프로그램 상세에서 참여 학생을 넣으면 여기 저절로 보여요.' },

  // 자원 연계
  { page: 'resources-link', target: T('resource-add'), title: '연계 적기',
    text: '연계 추가를 눌러요. 학생을 고르고, 어떤 도움(돈·물건·기관 서비스)인지와 기관 이름을 적어요. 날짜와 내용을 적고 저장을 눌러요.' },
  { page: 'resources-link', target: T('page-filter'), title: '연계 찾기',
    text: '네모 칸에 학생 이름이나 기관 이름을 적으면 맞는 기록만 보여요. 구분·기간을 골라도 돼요.' },
  { page: 'resources-link', target: T('page-list'), title: '연계 목록',
    text: '적은 연계가 쌓여요. 줄을 한 번 누르면 그 내용이 옆에 나와요.' },
  { page: 'resources-link', target: T('page-detail'), title: '연계 고치기',
    text: '고른 기록의 내용이 보여요. 수정을 누르고 고친 뒤 저장을 눌러요.' },

  // 서비스 필요학생 조회
  { page: 'resources-service-status', target: T('service-pick'), title: '필요한 도움 고르기',
    text: '찾고 싶은 도움(예: 학습, 정서) 앞의 네모를 눌러 체크해요. 여러 개를 체크해도 돼요.' },
  { page: 'resources-service-status', target: T('service-result'), title: '찾은 학생',
    text: '체크한 도움이 필요한 학생이 여기 나와요. 학생세부정보의 필요 서비스에 적힌 것으로 찾아요.' },

  // 지역자원 풀
  { page: 'resources-region-pool', target: T('page-filter', 'card-지역자원 검색창'), title: '기관 찾기',
    text: '기관 이름을 적거나 구분을 골라 찾아요.' },
  { page: 'resources-region-pool', target: T('region-pool-actions'), title: '[공유] 함께 쓰는 목록',
    text: '같은 지역 선생님들이 함께 보고 함께 고치는 목록이에요. 추가를 누르고 기관 정보를 적어 저장하면 같은 지역 모든 선생님 화면에 바로 보여요. 누가 적고 고쳤는지 이름이 남아요.' },
  { page: 'resources-region-pool', target: T('region-pool-trash'), title: '지운 것 되살리기',
    text: '지운 기관은 휴지통에 30일 동안 남아요. 휴지통을 누르고, 살릴 기관 옆의 복원을 누르면 돌아와요.' },

  // 기관·담당자 연락처
  { page: 'resources-contacts', target: T('page-actions'), title: '기관 넣기',
    text: '기관 등록을 눌러요. 기관 이름, 연락처, 주소를 적고 저장을 눌러요.' },
  { page: 'resources-contacts', target: T('page-filter', 'card-조건검색'), title: '기관 찾기',
    text: '기관 이름이나 기관 유형을 적으면 맞는 기관만 보여요.' },
  { page: 'resources-contacts', target: T('page-list', 'card-기관 목록'), title: '기관 목록',
    text: '기관 줄을 한 번 누르면 그 기관의 자세한 정보와 담당자가 나와요.' },
  { page: 'resources-contacts', target: T('page-detail', 'card-기관 상세정보'), title: '담당자 적기',
    text: '고른 기관의 정보예요. 담당자 추가를 누르고 담당자 이름과 전화번호를 적은 뒤 저장을 눌러요.' },

  // 실적표
  { page: 'stats-report', target: '.home-tabs', title: '월·연말 고르기',
    text: '월 실적표 / 연말 실적표 글자를 눌러 바꿔요. 상담·프로그램·협의회에 적은 내용이 저절로 모여요. 여기서 따로 적을 것은 거의 없어요.' },
  { page: 'stats-report', target: T('report-range'), title: '기간 고르기',
    text: '날짜 칸을 누르면 달력이 떠요. 시작 날과 끝 날을 차례로 누르면 그 기간 실적표로 바뀌어요.' },

  // 교내·외 협의회
  { page: 'stats-council', target: T('council-form', 'council-add'), title: '회의록 적기',
    text: '회의 이름, 날짜, 참여자, 내용을 적고 저장을 눌러요. 회의록 추가 버튼이 보이면 먼저 그걸 눌러 창을 열어요.' },
  { page: 'stats-council', target: T('council-list'), title: '회의록 찾기·고치기',
    text: '위 네모 칸에 회의 이름을 적으면 찾아져요. 목록에서 회의를 누르면 내용이 열려 고칠 수 있어요. 다 고치면 저장을 눌러요.' },

  // 사례 협의회
  { page: 'stats-case', target: T('page-actions'), title: '사례회의 적기',
    text: '사례회의 추가를 눌러요. 먼저 관련 학생을 고르고, 회의 날짜와 내용을 적은 뒤 저장을 눌러요.' },
  { page: 'stats-case', target: T('page-filter'), title: '사례회의 찾기',
    text: '회의 이름이나 학생 이름을 적어 찾아요. 기간·분류를 골라도 돼요.' },
  { page: 'stats-case', target: T('page-list'), title: '사례회의 목록',
    text: '줄을 한 번 누르면 그 회의 내용이 옆에 나와요.' },

  // 설정
  { page: 'settings', target: T('card-기본정보'), title: '내 정보',
    text: '이름·지역·이메일을 고치고 저장을 눌러요.' },
  { page: 'settings', target: T('card-화면·실행 환경'), title: '화면 크기·디자인',
    text: '글자가 작으면 화면 배율을 눌러 더 큰 숫자를 골라요. 디자인에서 기본·컬러 모양을 바꿀 수 있어요. 처음 안내도 여기서 다시 볼 수 있어요.' },
  { page: 'settings', target: T('card-데이터 백업 및 복원'), title: '백업',
    text: '컴퓨터를 바꾸거나 고장 날 때를 대비해 가끔 백업하기를 눌러 저장해 두세요. 새 컴퓨터에서는 복원하기를 누르고 백업해 둔 것을 고르면 돌아와요.' },
  { page: 'settings', target: T('card-인수인계'), title: '인수인계',
    text: '학교를 옮길 때 다음 선생님께 기록을 넘겨요. 넘길 날짜를 정하면 그날까지는 그대로 쓸 수 있어요.' },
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
