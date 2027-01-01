import { useTheme, type Theme } from '../../store/themeStore';

// 사용법 안내(말풍선 투어) 단계. page로 화면을 옮긴 뒤 target(CSS 선택자)을 비춘다.
// 그 화면에 target이 없으면(디자인 테마에 따라 버튼이 다르거나 아직 데이터가 없을 때) 그 단계는 건너뛴다.
// 새 화면에 안내를 더하려면 버튼을 <span data-tour="이름">으로 감싸고 여기에 한 줄 추가하면 된다.
// page: 그 화면으로 옮긴 뒤 비춘다(없으면 지금 화면 그대로). target: CSS 선택자, 또는 'text:글자'(그 글자가 적힌 칸, 팝업이 열려 있으면 팝업 안에서),
// 뒤에 ^n을 붙이면 n단계 바깥 상자. ' || '로 여러 후보. click: 대상이 없으면 먼저 눌러 볼 곳(같은 문법, ' >> '로 여러 곳을 차례로) — 팝업·탭을 열어 안을 보여줄 때
// press: 단계를 시작할 때 늘 누를 곳(앞에서 연 작은 창 닫기). text 안의 **글자**는 굵게 보인다
// end: need 설명을 띄운 단계면 거기서 안내를 끝낸다(뒤 단계도 모두 없을 때)
// need: 데이터가 있어야 보이는 칸. 대상이 없어도 건너뛰지 않고 화면 가운데에 설명과 함께 이 문장을 띄운다
// theme: 그 디자인 테마에서만 보이는 단계. 도우미를 시작할 때 미리 빼서 기다림·번호 건너뜀이 없다
export interface TourStep { page?: string; target: string; title: string; text: string; click?: string; press?: string; need?: string; end?: boolean; theme?: Theme }

// 여러 화면에서 같은 자리를 가리키는 표시. 앞에 있는 것부터 찾는다 (컬러·기본 디자인이 다른 부품을 써서)
const T = (...ids: string[]) => ids.map(id => `[data-tour="${id}"]`).join(', ');
const ON_SOON = '아직 만드는 중이라 누르면 "준비 중입니다"가 보여요.';
const NEED_STUDENT = '[학생 추가]로 학생을 한 명 넣으면 이 칸이 나와요.';
const NEED_ROLE = '이 다음은 사례관리 학생의 내용이에요. 기본정보 위쪽에서 사례관리 역할을 고르면 사례회의·계획·과정기록·모니터링·중간점검·평가·종결 탭이 생겨요. 안내는 여기까지예요.';
const NEED_FOCUS = '학생세부정보에서 사례관리 역할을 고른 학생이 있으면 여기에 나와요.';
const NEED_PROGRAM = '왼쪽 구분 옆 [+]로 프로그램을 하나 만들면 이 칸이 나와요.';
// 사례관리 탭(STUDENT_ROLE_TABS)은 학생이 있어도 없을 수 있어 뺀다
const withNeed = (steps: TourStep[], need: string) => steps.map(st => (STUDENT_ROLE_TABS.includes(st) ? st : { need, ...st }));
const RESIZE = ' 칸 오른쪽 아래 귀퉁이의 빗금(//)을 마우스로 꾹 누른 채 아래로 끌면 칸이 커져요.';

// 처음 안내(온보딩 끝·설정 > 다시 보기): 메뉴마다 한 줄씩만. 자세한 건 화면 위 '도우미'로
export const BASIC_TOUR_STEPS: TourStep[] = [
  { page: 'home', target: T('nav-home'), title: '메인보드', text: '달력에 학사일정과 할 일을 적고, 오른쪽에서 그날 기록과 급식을 봐요.' },
  { page: 'students-info', target: T('nav-students-info'), title: '학생현황 및 조회', text: '학생 명단을 넣고, 학생 한 명 한 명의 정보를 보고 고쳐요.' },
  { page: 'students-counsel', target: T('nav-students-counsel'), title: '상담일지', text: '학생과 상담한 내용을 적어요.' },
  { page: 'students-visit', target: T('nav-students-visit'), title: '가정방문', text: '학생 집에 다녀온 내용을 적어요.' },
  { page: 'students-focus', target: T('nav-students-focus'), title: '집중지원 학생', text: '사례관리하는 학생만 모아서 계획과 진행 상황을 봐요.' },
  { page: 'program-manage', target: T('nav-program-manage'), title: '사업 총괄표', text: '모든 프로그램의 참여율과 진행 상황을 한눈에 봐요.' },
  { page: 'program-detail', target: T('nav-program-detail'), title: '프로그램 상세', text: '프로그램을 만들고 참여 학생·출석을 적어요. 쓴 돈(지출)도 여기서 한 건씩 적어요.' },
  { page: 'program-participation', target: T('nav-program-participation'), title: '학생별 참여현황', text: '학생마다 어떤 프로그램에 참여했는지 봐요.' },
  { page: 'program-budget', target: T('nav-program-budget'), title: '예산관리', text: '모든 프로그램의 예산과 지출이 모여요. 프로그램별·월별·항목별로 얼마 썼는지 보고, 그 자리에서 지출을 적고 고쳐요.' },
  { page: 'resources-link', target: T('nav-resources-link'), title: '자원 연계', text: '학생에게 연결해 준 돈·물건·기관 도움을 적어요.' },
  { page: 'resources-service-status', target: T('nav-resources-service-status'), title: '서비스 필요학생 조회', text: '필요한 도움을 고르면 그 도움이 필요한 학생을 찾아 줘요.' },
  { page: 'resources-region-pool', target: T('nav-resources-region-pool'), title: '[공유] 지역자원 풀', text: '같은 지역 선생님들과 함께 쓰는 기관·사업 목록이에요.' },
  { page: 'resources-links', target: T('nav-resources-links'), title: '자료 바로가기', text: '공동으로 쓰는 구글 시트 링크나 자주 여는 파일·폴더를 모아 두고 바로 열어요. 지역 링크는 같은 지역 선생님들과 함께 봐요.' },
  { page: 'resources-contacts', target: T('nav-resources-contacts'), title: '기관·담당자 연락처', text: '자주 연락하는 기관과 담당자 전화번호를 적어 둬요.' },
  { page: 'professional-training', target: T('nav-professional-training'), title: '연수·워크샵', text: ON_SOON },
  { page: 'duty-training', target: T('nav-duty-training'), title: '개인참여 교육', text: ON_SOON },
  { page: 'stats-report', target: T('nav-stats-report'), title: '실적표', text: '다른 메뉴에 적은 내용이 모여 월·연말 실적표가 자동으로 만들어져요.' },
  { page: 'stats-council', target: T('nav-stats-council'), title: '교내·외 협의회 등', text: '회의를 하고 회의록을 적어요.' },
  { page: 'stats-case', target: T('nav-stats-case'), title: '사례 협의회', text: '사례회의 기록을 모아 봐요.' },
  { page: 'duty-personal', target: T('nav-duty-personal'), title: '개별 복무', text: '연차·조퇴·병가·출장 같은 복무를 적으면 남은 연차와 휴가 일수를 저절로 계산해 줘요. 헷갈리는 복무 규정은 자주 묻는 질문에서 봐요.' },
  { page: 'settings', target: T('nav-settings'), title: '설정', text: '학교 정보, 화면 크기, 백업을 바꿔요. 이 안내는 설정 > 일반에서 다시 볼 수 있어요.' },
  { page: 'settings', target: T('card-기본정보'), title: '설정 · 내 정보', text: '이름·지역·이메일을 고치고 [저장]을 눌러요.' },
  { page: 'settings', target: T('card-화면·실행 환경'), title: '설정 · 화면',
    text: '디자인(기본·컬러 모양), 화면 배율(글자가 작으면 더 큰 숫자), 컴퓨터 켤 때 자동 실행, 자동로그인, 생일 표시를 정해요. 사용법 안내 다시 보기도 여기 있어요.' },
  { page: 'settings', target: T('card-학생 수'), title: '설정 · 학생 수', text: '학년도마다 남학생·여학생·전교생 수를 적어 두면 참여율 같은 통계에 쓰여요.' },
  { page: 'settings', target: T('card-비밀번호 변경'), title: '설정 · 비밀번호', text: '지금 비밀번호와 새 비밀번호를 적고 바꿔요.' },
  { page: 'settings', target: T('card-데이터 백업 및 복원'), title: '설정 · 백업',
    text: '가끔 [지금 백업하기]를 눌러 기록을 저장해 두세요. 컴퓨터를 바꾸면 [복원하기]로 돌려놓아요. 이전 복실이에서 쓰던 엑셀도 여기서 불러와요.' },
  { page: 'settings', target: T('card-인수인계'), title: '설정 · 인수인계', text: '학교를 옮길 때 다음 선생님께 기록을 넘겨요. 넘길 날짜를 정하면 그날까지는 그대로 쓸 수 있어요.' },
  { page: 'settings', target: 'text:담임교사 명단^2', click: 'text:교직원', title: '설정 · 교직원 탭 — 담임교사',
    text: '위쪽 [교직원] 글자를 누르면 이 칸이 나와요. 학년·반마다 담임 선생님 이름을 적어 두면 학생세부정보에 담임이 저절로 채워져요. 적고 칸 밖을 누르면 저절로 저장돼요.' },
  { page: 'settings', target: 'text:교직원 명단^2', title: '설정 · 교직원 탭 — 교직원',
    text: '교장·교감 등 담임이 아닌 선생님 성함과 직책을 적어요. [+ 직책 추가]로 줄을 늘려요. 적어 두면 상담 기록과 협의회 참여자에서 이름으로 찾을 수 있어요.' },
  { page: 'home', target: T('help-btn'), title: '도우미',
    text: '어떻게 쓰는지 모르겠으면 여기를 눌러요. 지금 보고 있는 화면을 하나씩 천천히 알려 줘요.' },
];

// '추가' 같은 버튼을 감싼 표시 안의 실제 버튼 (팝업·기록지를 열 때 누른다)
const ADD = (id: string) => `[data-tour="${id}"] button`;

// 집중지원 학생 탭: 학생을 하나 골라 두고(없으면 첫 줄을 눌러) 탭마다 무엇을 적는 곳인지
const FOCUS_TAB_TEXT: [string, string][] = [
  ['사례정보', '이 학생 사례의 요약이에요. 목표, 진행 상태, 최근 기록이 한눈에 보여요.'],
  ['욕구사정', '학생에게 어떤 도움이 필요한지 살펴본 내용이에요. 의뢰 경로, 주 호소 문제, 학교생활·가족의 어려움, 학생의 강점, 사정 종합의견을 적어요.'],
  ['지원계획', '앞으로 어떻게 도울지 정한 계획이에요. 장기목표, 단기목표, 기간, 보호자·학생 동의를 적어요.'],
  ['지원내역', '실제로 도운 일을 날짜별로 적는 과정기록이에요. 상담·연계 등 한 일을 차례로 쌓아요.'],
  ['사례회의', '이 학생을 두고 연 사례회의 기록이에요. 통계·조회 > 사례 협의회에도 같이 모여요.'],
  ['모니터링', '중간에 계획대로 잘 되고 있는지 점검한 기록이에요. 회차마다 적어요.'],
  ['종결', '사례관리를 마칠 때 적어요. 종결일과 종결 사유를 적으면 사례상태가 완료로 바뀌어요.'],
];
const FOCUS_TABS: TourStep[] = FOCUS_TAB_TEXT.map(([name, text], i) => ({
  target: `[data-tour="focus-tabs"] button:nth-child(${i + 1})`, title: `${name} 탭`,
  text: i === 0 ? `학생을 고르면 위에 이 단추들이 나와요. 단추를 누르면 그 기록만 보여요. 칸 옆 [수정]을 누르면 그 자리에서 고치고 저장해요. ${text}` : text,
  ...(i === 0 ? { click: '[data-tour="focus-list"] tbody tr', need: NEED_FOCUS + ' 안내는 여기까지예요.', end: true } : {}),
}));

// 가정방문 기록지(방문 등록·기록지 열기로 여는 화면). 방문구분에 따라 아래 칸이 바뀌어 없는 칸은 건너뛴다
const VISIT_OVERVIEW = '이름 칸에 학생 이름을 두세 글자 적고, 나오는 목록에서 학생을 눌러요(학년·반·주소가 채워져요). 방문구분 칸을 눌러 초기방문·재방문·장기결석 중에 골라요. 고른 것에 따라 아래 적는 칸이 바뀌어요. 방문일시, 동행자, 방문목적을 적어요.';
const VISIT_SAVE = '다 적었으면 위쪽 [저장]을 눌러요. [닫기]를 누르면 가정방문 목록으로 돌아가요.';
const HOMEVISIT_VIEW: TourStep[] = [
  { target: T('box-방문 개요'), title: '① 누구 집에 언제', text: VISIT_OVERVIEW },
  { target: T('box-주거환경', 'box-재방문 목적 및 점검 사항', 'box-결석사유 ※주된 사유에 체크'), title: '② 보고 온 것',
    text: '방문구분에 맞는 칸이에요. 집에서 보고 들은 것을 네모에 체크하고 적어요.' },
  { target: T('box-방문자 의견 (종합소견 및 향후계획)', 'box-평가 및 향후 모니터링 계획', 'box-가정방문 결과 조치사항'), title: '③ 의견·조치',
    text: '방문하고 느낀 점과 앞으로 할 일을 적어요.' + RESIZE },
  { target: T('box-현장 사진'), title: '④ 사진',
    text: '찍어 온 사진 파일을 이 칸에 끌어다 놓거나, 눌러서 골라요.' },
  { target: '[data-help="homevisit-detail"] button', title: '⑤ 저장·닫기', text: VISIT_SAVE + ' 이제 직접 적어 보세요.' },
];
// 방문구분 칸을 열고 n번째(1 초기방문, 2 재방문, 3 장기결석)를 고른다
const VISIT_TYPE = (n: number) => `[data-tour="visit-type"] button >> [role="listbox"] [role="option"]:nth-child(${n})`;
const HOMEVISIT_TYPES: TourStep[] = [
  { target: T('box-방문 개요'), click: ADD('visit-add'), title: '① 누구 집에 언제', text: VISIT_OVERVIEW },
  { target: T('box-주거환경'), click: VISIT_TYPE(1), title: '② 초기방문일 때',
    text: '처음 가 보는 집이면 초기방문을 골라요. 주거환경 네모에 체크하고, 아래로 내려가며 취침시간·식사 해결 방법·방과후 보호·가정 내 생활 모습을 적어요.' },
  { target: T('box-방문자 의견 (종합소견 및 향후계획)'), title: '③ 초기방문 의견·조치',
    text: '방문자 의견에 느낀 점과 앞으로 할 일을, 아래 가정방문 결과 조치사항에 한 일을 적어요.' + RESIZE },
  { target: T('box-현장 사진'), title: '④ 사진',
    text: '찍어 온 사진 파일을 이 칸에 끌어다 놓거나, 눌러서 골라요. 사진 칸은 어느 방문구분이든 있어요.' },
  { target: T('box-재방문 목적 및 점검 사항'), click: VISIT_TYPE(2), title: '⑤ 재방문일 때',
    text: '방문구분을 재방문으로 바꿔 봤어요. 같은 학생 집에 두 번째부터 가면 재방문을 골라요(초기방문을 한 학생을 고르면 저절로 재방문이 돼요). 다시 간 까닭과 점검할 것을 체크해요.' },
  { target: T('box-평가 및 향후 모니터링 계획'), title: '⑥ 재방문 변화·평가',
    text: '서비스 점검, 지난 방문 대비 변화, 이번에 상담·도운 내용을 적고, 평가 및 향후 모니터링 계획에 앞으로 어떻게 살펴볼지 적어요.' },
  { target: T('box-결석사유 ※주된 사유에 체크'), click: VISIT_TYPE(3), title: '⑦ 장기결석일 때',
    text: '방문구분을 장기결석으로 바꿔 봤어요. 학생이 오래 학교에 안 나와서 가는 방문이면 장기결석을 골라요. 위 점검 결과를 고르고, 결석사유 중 주된 사유에 체크해요.' },
  { target: T('box-가정방문 결과 조치사항'), title: '⑧ 장기결석 조치',
    text: '방문하고 한 조치를 적어요. 아래에 사진과 첨부파일도 넣을 수 있어요.' },
  { target: '[data-help="homevisit-detail"] button', title: '⑨ 저장·닫기',
    text: VISIT_SAVE + ' 방문구분은 실제 방문에 맞게 다시 골라 주세요. 이제 직접 적어 보세요.' },
];

// 학생세부정보(학생 이름의 상세·수정, 학생 추가로 여는 화면). 탭은 press로 눌러 바꾼 뒤 그 탭 칸을 짚는다
const DETAIL_TAB = (n: number) => `[data-tour="detail-tabs"] button:nth-child(${n})`;
const CARD = (title: string) => `[data-tour="title-${title}"]^1`;
// 사례관리 학생에게만 생기는 탭 4개
const STUDENT_ROLE_TABS: TourStep[] = [
  { target: DETAIL_TAB(3), press: DETAIL_TAB(3), title: '사례회의 탭',
    text: '사례관리 학생에게만 생기는 탭이에요. 이 학생을 두고 연 사례회의를 적어요.' },
  { target: T('caseconf-form'), title: '사례회의 적기',
    text: '일자, 구분, 관련 학생, 장소, 회의방식을 고르고 회의 내용을 적은 뒤 저장해요. 저장한 회의는 위 사례회의 목록에 쌓이고, 통계·조회 > 사례 협의회에도 모여요.' + RESIZE },
  { target: DETAIL_TAB(4), press: DETAIL_TAB(4), title: '계획·과정기록 탭',
    text: '어떻게 도울지 계획을 세우고, 실제로 한 일을 날짜별로 쌓는 곳이에요.' },
  { target: CARD('2. 동의 여부'), title: '동의 여부',
    text: '보호자와 학생이 사례관리에 동의했는지 체크해요. 동의서 같은 파일은 아래 첨부파일 칸에 끌어다 놓아요.' },
  { target: CARD('4. 개입 계획 (Case Management Plan)'), title: '개입 계획',
    text: '장기 목표, 단기 목표, 어떻게 도울지를 적어요. 오른쪽 위 [진행중]·[종료]를 눌러 상태를 바꿔요.' },
  { target: CARD('5. 과정 기록지 (Process Log)'), title: '과정 기록',
    text: '상담·연계처럼 실제로 도운 일을 날짜와 함께 한 줄씩 추가해요. 쌓인 기록은 평가·종결 탭에서 다시 보여요.' },
  { target: DETAIL_TAB(5), press: DETAIL_TAB(5), title: '모니터링·중간점검 탭',
    text: '중간에 계획대로 잘 되고 있는지 점검하는 곳이에요.' },
  { target: T('midcheck-form'), title: '중간점검 보고서',
    text: '이번 회차의 점검 내용을 체크하고 적은 뒤 저장해요. 저장하면 왼쪽 모니터링 회차 정보에 회차가 하나씩 쌓여요.' },
  { target: DETAIL_TAB(6), press: DETAIL_TAB(6), title: '평가·종결 탭',
    text: '사례관리를 마칠 때 쓰는 곳이에요.' },
  { target: CARD('3. 사례관리 종결 보고서'), title: '종결 보고서',
    text: '종결일과 종결사유를 적고 평가를 적어요. 왼쪽 종결 보고서 작성 참고 자료에 지금까지의 과정기록이 모여 있어서 보면서 쓰면 돼요.' },
];
const STUDENT_VIEW: TourStep[] = withNeed([
  { target: T('detail-tabs'), press: DETAIL_TAB(1), title: '탭',
    text: '위쪽 글자(탭)를 누르면 볼 내용이 바뀌어요. 지금은 기본정보 탭이에요. 사례관리 학생은 사례회의·계획·모니터링·종결 탭이 더 생겨요. 탭을 하나씩 열어 볼게요.' },
  { target: T('title-기본정보 영역'), title: '기본정보 고치기',
    text: '오른쪽 [연필] 버튼을 누르면 이름·학년·반·자격·연락처·주소를 고칠 수 있어요. 다 고치면 [저장]을 눌러요. 위쪽 칸에서는 사례관리 역할(해당없음 등)을 골라요.' },
  { target: 'text:필요 복지서비스^1', title: '필요한 도움',
    text: '[+] 를 눌러 이 학생에게 필요한 도움(학습·정서 등)을 체크해요. 서비스 필요학생 조회에서 이걸로 학생을 찾아요.' },
  { target: T('title-가족 영역'), title: '가족',
    text: '가정형태 네모에 체크하고, 아래 가족관계 표에 가족을 적어요. 주거환경·취침시간·식사 해결 방법도 글자를 눌러 바꿔 가며 적어요.' },
  { target: 'text:가정방문 기록지^1', title: '가정방문 기록',
    text: '이 학생의 가정방문 횟수와 최근 방문일이 저절로 보여요. [이동]을 누르면 가정방문 화면으로 가요.' },
  { target: 'text:교육복지사 의견^2', title: '의견·비고',
    text: '교육복지사 의견, 담임교사 및 외부담당자 의견, 비고를 적어요. 칸 밖을 누르면 저절로 저장돼요. 칸 오른쪽 아래 귀퉁이의 빗금(//)을 마우스로 꾹 누른 채 아래로 끌면 칸이 커져요.' },
  { target: T('title-학교 및 지역서비스 영역'), title: '상담·프로그램·연계',
    text: '상담 내역 옆 [+] 를 누르면 이 학생 상담을 바로 적어요. 외부 연계 옆 [+] 는 자원연계를 적어요. 교내 프로그램은 프로그램 상세에서 참여 학생으로 넣으면 저절로 보여요.' },
  { target: T('title-학교 생활'), title: '학교 생활',
    text: '출결·교우관계·학업성취를 체크하고, 희망 프로그램·장래희망·취미를 적어요. 첨부파일 칸에 파일을 끌어다 놓으면 올라가요.' },
  { target: DETAIL_TAB(2), press: DETAIL_TAB(2), title: '기초조사 · 사정 탭',
    text: '사례관리를 시작할 때 학생을 조사하고 살펴본 내용을 적는 곳이에요. 적고 칸 밖을 누르면 저절로 저장돼요.' },
  { target: CARD('1. 기본 학생정보'), title: '1. 기본 학생정보 · 2. 의뢰 및 접수 경위',
    text: '**1. 기본 학생정보**: 기본정보 탭에 적은 이름·학년·가구자격이 저절로 채워져요. **2. 의뢰 및 접수 경위**: 누가(담임·보호자·학생 스스로 등) 어떻게 도움을 부탁했는지 고르고, 주 호소 문제와 의뢰 전에 받은 도움을 적어요.' },
  { target: CARD('3. 가족 및 방과후 생활'), title: '3. 가족 및 방과후 생활',
    text: '가족 상황, 잠자는 시간, 방과후에 누가 돌보는지를 체크하고 적어요.' },
  { target: CARD('4. 종합 사정'), title: '4. 종합 사정',
    text: '영역마다 학생의 어려움과 강점을 네모에 체크하고, 아래 칸에 종합 의견을 적어요.' + RESIZE },
  ...STUDENT_ROLE_TABS.map((st, i) => i === 0 ? { ...st, need: NEED_ROLE, end: true } : st),
  { target: '[data-help="student-detail"] button', press: DETAIL_TAB(1), title: '인쇄·닫기',
    text: '[프린터]를 누르면 이 학생 정보를 종이로 뽑아요. [닫기]를 누르면 학생 목록으로 돌아가요. **새 학생을 넣는 중이면 [저장]을 눌러야 들어가요**.' },
], NEED_STUDENT);

// 화면을 덮는 창(data-help)의 안내. 도우미를 그 창에서 누르면 이걸 띄운다
export const VIEW_TOUR_STEPS: Record<string, TourStep[]> = {
  'student-detail': STUDENT_VIEW,
  'homevisit-detail': HOMEVISIT_VIEW,
};

// 화면별 자세한 안내('도우미'): 컴퓨터가 낯선 선생님도 따라 할 수 있게, 누를 곳을 하나씩 짚고 순서대로 적는다
export const PAGE_TOUR_STEPS: TourStep[] = [
  // 메인보드
  { page: 'home', target: '.calendar-grid', title: '달력',
    text: '이번 달 달력이에요. 날짜 칸을 마우스로 한 번 누르면 그날이 골라져요. 고른 날의 할 일과 기록이 오른쪽에 나와요.' },
  { page: 'home', target: '.calendar-nav', title: '다른 달 보기',
    text: '[‹] 를 누르면 지난달로 가요. [›] 를 누르면 다음 달로 가요. [오늘]을 누르면 오늘 날짜로 돌아와요.' },
  { page: 'home', target: '.calendar-upload-btn', title: '학사일정 넣기',
    text: '학교 학사일정 파일이 있으면 이 버튼을 눌러요. 창이 뜨면 파일을 골라요(엑셀·한글·PDF·사진 모두 돼요). 읽은 행사를 확인하고 [저장]을 누르면 달력에 들어가요.' },
  { page: 'home', target: T('side-todo'), title: '할 일 적기',
    text: '먼저 달력에서 날짜를 골라요. 여기 [+] 를 누르면 할 일을 적는 창이 떠요. 내용을 적고 [저장]을 누르면 끝이에요. 적은 할 일을 누르면 고치거나 지울 수 있어요.' },
  { page: 'home', target: T('side-board'), title: '가정통신문·공지사항',
    text: '학교 홈페이지의 글이 저절로 보여요. 제목을 누르면 그 글이 열려요. 따로 할 일은 없어요.' },
  { page: 'home', target: T('side-record'), title: '그날 기록',
    text: '고른 날에 적은 상담·협의회 기록과 자원연계 중 물품지원(후원물품)이 저절로 모여요. 여기에는 따로 적지 않아도 돼요.' },
  { page: 'home', target: T('side-meal'), title: '급식',
    text: '고른 날의 학교 급식 메뉴예요.' },
  { page: 'home', target: '.home-side', title: '창 순서·크기 바꾸기',
    text: '창 위에서 마우스 왼쪽 버튼을 꾹 누른 채 위아래로 끌면 순서가 바뀌어요. 달력과 창 사이 틈을 좌우로 끌면 너비가, 창과 창 사이 틈을 위아래로 끌면 높이가 바뀌어요. 틈을 빠르게 두 번 누르면 원래대로 돌아와요.' },

  // 학생현황 및 조회
  // 위쪽 버튼이 기본·컬러 모드에서 달라 한쪽만 맞는 단계를 둔다 (컬러 모드는 [학생 추가]도 위에 있어 '학생 한 명 넣기'는 기본 모드만)
  { page: 'students-info', theme: 'bright', target: T('page-actions'), title: '위쪽 버튼',
    text: '**[엑셀 저장]**: 지금 보이는 학생 명단을 엑셀 파일로 저장해요. 저장할 곳을 묻는 창이 뜨면 바탕화면을 고르면 찾기 쉬워요. **[학생 불러오기]**: 반편성 명단·학급 명부·대상 학생 명단 중 무엇인지 먼저 고르고 파일(엑셀·한글·PDF)을 올려요. 어떻게 읽었는지 미리 보여 주고, 같은 학생인지 모르는 줄은 직접 골라요. 맞으면 [가져오기]를 눌러요. **[학생 추가]**: 학생 한 명을 직접 넣어요. 학년·반·번호·이름을 적고 [저장]을 누르면 목록에 들어가요.' },
  { page: 'students-info', theme: 'default', target: T('page-actions'), title: '위쪽 버튼',
    text: '**[프린터]**: 지금 보이는 학생 명단을 인쇄해요. **[엑셀저장]**: 지금 보이는 학생 명단을 엑셀 파일로 저장해요. 저장할 곳을 묻는 창이 뜨면 바탕화면을 고르면 찾기 쉬워요. **[학생 불러오기]**: 반편성 명단·학급 명부·대상 학생 명단 중 무엇인지 먼저 고르고 파일(엑셀·한글·PDF)을 올려요. 어떻게 읽었는지 미리 보여 주고, 같은 학생인지 모르는 줄은 직접 골라요. 맞으면 [가져오기]를 눌러요.' },
  { page: 'students-info', theme: 'default', target: T('student-add'), title: '학생 한 명 넣기',
    text: '[+ 신규 입력]을 눌러요. 빈 칸이 나오면 학년·반·번호·이름을 적어요. 아래 [저장]을 누르면 목록에 들어가요.' },
  { page: 'students-info', target: T('page-filter', 'card-조건검색'), title: '학생 찾기',
    text: '네모 칸에 학생 이름을 적으면 그 학생만 보여요. 학년·반 칸을 눌러 고르면 그 반 학생만 보여요. 다시 전부 보려면 칸을 비우거나 전체를 골라요.' },
  { page: 'students-info', theme: 'bright', target: T('student-table'), title: '학생 고르기',
    text: '목록에서 학생 이름을 한 번 누르면 그 학생 정보가 옆에 나와요. 키보드의 ↑ ↓ 화살표로도 위아래 학생으로 옮겨요. 학생이 많으면 아래 숫자를 눌러 다음 쪽을 봐요.' },
  { page: 'students-info', target: T('student-edit', 'student-table'), title: '학생 정보 고치기',
    text: '[상세·수정]을 누르면 학생세부정보 창이 열려요(기본 모드는 학생 줄을 누르면 바로 열려요). [학생 추가](기본 모드는 [+ 신규 입력])를 눌러도 같은 창이 빈 칸으로 열려요. 이제 창을 열어서 칸을 하나씩 알려 드릴게요.' },
  ...STUDENT_VIEW.map((st, i) => i === 0 ? { ...st, click: `${ADD('student-edit')} || [data-tour="student-name"]` } : st),

  // 상담일지 — 끝에 '상담 등록' 창을 열어 칸마다 짚고, 창이 열린 채로 끝난다(바로 적을 수 있게)
  { page: 'students-counsel', target: T('page-filter', 'card-조건검색'), title: '상담 찾기',
    text: '네모 칸에 학생 이름이나 상담 내용의 낱말을 적으면 맞는 상담만 보여요. 기간·상담유형 칸을 눌러 골라도 줄어들어요.' },
  { page: 'students-counsel', target: T('page-stats', 'card-상담내역'), title: '상담 수',
    text: '고른 기간에 상담을 몇 번 했는지 저절로 세어 줘요. 실적표에도 이 숫자가 들어가요.' },
  { page: 'students-counsel', theme: 'bright', target: T('page-list'), title: '상담 목록',
    text: '적은 상담이 최근 날짜부터 쌓여요. 줄을 한 번 누르면 그 상담 내용이 나와요. ↑ ↓ 화살표로 옮기고 Enter를 눌러도 돼요.' },
  { page: 'students-counsel', theme: 'default', target: T('card-최근 상담내역'), title: '상담 목록·고치기',
    text: '적은 상담이 최근 날짜부터 쌓여요. 줄을 누르면 상담 창이 열려요. 고칠 칸을 고친 뒤 [저장]을 눌러요. 지우려면 [삭제]를 누르고 지울 줄을 체크한 뒤 [선택 삭제]를 눌러요.' },
  { page: 'students-counsel', target: T('page-detail'), title: '상담 고치기',
    text: '고른 상담의 내용이 여기 보여요. [수정]을 누르면 상담 창이 다시 열려요. 고칠 칸을 고친 뒤 [저장]을 눌러요.' },
  { page: 'students-counsel', target: T('counsel-add'), title: '상담 적기',
    text: '새 상담은 [상담 등록](기본 모드는 [추가])을 눌러 적어요. 이제 상담 창을 열어서 칸을 하나씩 알려 드릴게요.' },
  { target: '[data-modal] label^1', click: ADD('counsel-add'), title: '① 누구와 상담했나요',
    text: '이름 칸에 학생 이름을 두세 글자 적어요. 아래에 나오는 목록에서 학생을 누르면 학년·반이 저절로 채워져요. 담임 선생님이나 교직원 이름으로도 찾을 수 있어요(설정 > 교직원에 적어 둔 명단).' },
  { target: 'text:상담대상^1', title: '② 상담대상',
    text: '학생·보호자·교사 중 누구와 이야기했는지 골라요. 대상상세에는 부, 모, 00복지관처럼 자세히 적어요.' },
  { target: 'text:날짜^1', title: '③ 언제',
    text: '날짜 칸에 상담한 날짜를 넣어요(예: 2026.12.27). 교시(몇 교시에 했는지)도 골라요.' },
  { target: 'text:상담유형^1', title: '④ 어떤 상담',
    text: '상담유형을 고르고, 상담방법(대면·전화·문자·e알리미 등)을 골라요. 실적표에 이 구분대로 세어져요.' },
  { target: 'text:상세일지^1', title: '⑤ 상담 내용',
    text: '이야기 나눈 내용을 적어요. 칸 안의 회색 글씨 순서(상담 사유 → 주요 대화 → 지원 내용 → 추후 조치)대로 적으면 쉬워요. 칸 오른쪽 아래 귀퉁이의 빗금(//)을 마우스로 꾹 누른 채 아래로 끌면 칸이 커져요.' },
  { target: 'text:저장^1', title: '⑥ 저장',
    text: '다 적었으면 [저장]을 눌러요. 같은 학생 상담을 하나 더 적으려면 옆 [추가]를 눌러요. 그냥 닫으려면 [닫기]를 눌러요. 이제 직접 적어 보세요.' },
  // 가정방문 — 끝에 '방문 등록'으로 기록지를 열어 칸마다 짚는다
  { page: 'students-visit', target: T('page-filter', 'card-조건검색'), title: '방문 찾기',
    text: '네모 칸에 학생 이름을 적으면 그 학생 방문만 보여요. 기간·방문유형을 골라 줄일 수도 있어요.' },
  { page: 'students-visit', target: T('page-stats', 'card-가정방문 현황'), title: '방문 수',
    text: '고른 기간에 몇 번 방문했는지 저절로 세어 줘요.' },
  { page: 'students-visit', theme: 'bright', target: T('page-list'), title: '방문 목록',
    text: '적은 방문이 최근 날짜부터 쌓여요. 줄을 한 번 누르면 그 방문 내용이 나와요.' },
  { page: 'students-visit', theme: 'default', target: T('card-가정방문 내역'), title: '방문 목록·고치기',
    text: '적은 방문이 최근 날짜부터 쌓여요. 줄을 누르면 그 방문 기록지가 열려요. 고친 뒤 [저장]을 눌러요. 지우려면 [삭제]를 누르고 지울 줄을 체크한 뒤 [선택 삭제]를 눌러요.' },
  { page: 'students-visit', target: T('page-detail'), title: '방문 고치기',
    text: '고른 방문의 내용과 사진이 여기 보여요. 고칠 것이 있으면 [기록지 열기]를 눌러요. 고친 뒤 [저장]을 눌러요.' },
  { page: 'students-visit', target: T('visit-add'), title: '가정방문 적기',
    text: '새 방문은 [방문 등록](기본 모드는 [추가])을 눌러 기록지에 적어요. 이제 기록지를 열어서 칸을 하나씩 알려 드릴게요.' },
  ...HOMEVISIT_TYPES,
  // 집중지원 학생 — 탭마다 무엇을 적는 곳인지
  { page: 'students-focus', target: T('page-filter'), title: '학생 찾기',
    text: '사례관리하는 학생만 모여 있어요(학생세부정보에서 사례관리 역할을 정한 학생). 이름을 적거나 학년·반·사례상태를 골라 찾아요.' },
  { page: 'students-focus', target: T('focus-list'), title: '학생 고르기',
    text: '학생 이름을 한 번 누르면 오른쪽에 그 학생의 사례 기록이 나와요.' },
  ...FOCUS_TABS,
  { page: 'students-focus', target: T('focus-edit'), title: '자세히 적기',
    text: '[상세·수정]을 누르면 이 학생의 학생세부정보가 열려요. 위 탭에서 본 기록을 거기 있는 [사례회의] [계획·과정기록] [모니터링·중간점검] [평가·종결] 탭에서 더 자세히 적어요. 다 적고 [닫기]를 누르면 이 화면으로 돌아와요.' },
  // 사업 총괄표
  { page: 'program-manage', target: T('program-overview-stats'), title: '참여율 한눈에 보기',
    text: '프로그램 참여율과 구분별 현황을 저절로 계산해 줘요. 위쪽 칸에서 연도나 구분을 고르면 그것만 보여요.' },
  { page: 'program-manage', theme: 'default', target: T('program-overview-list'), title: '프로그램 목록',
    text: '모든 프로그램이 여기 모여요. 프로그램 줄을 누르면 그 프로그램의 자세한 화면으로 가요.' },
  { page: 'program-manage', theme: 'bright', target: T('program-overview-list'), title: '프로그램 목록',
    text: '모든 프로그램이 여기 모여요. 프로그램 줄을 한 번 누르면 오른쪽에 그 프로그램 내용이 나와요.' },
  { page: 'program-manage', target: T('page-detail'), title: '고른 프로그램',
    text: '고른 프로그램의 정보·출석·예산을 간단히 보여 줘요. 고치려면 [상세 보기]를 눌러 프로그램 상세 화면으로 가요.' },

  // 프로그램 상세 — 맞춤형 통합사례관리 / 프로그램(네트워크 포함) / 출석부. 고른 프로그램에 없는 칸은 건너뛴다
  { page: 'program-detail', target: T('program-list'), title: '프로그램 만들기·고르기',
    text: '구분 옆 [+] 를 누르고 이름을 적으면 새 프로그램이 생겨요. 이름을 누르면 오른쪽에 그 프로그램 화면이 열려요. 이름을 꾹 누른 채 끌면 같은 구분 안에서 순서를 바꿔요.' },
  { page: 'program-detail', target: 'text:맞춤형 통합사례관리', title: '맞춤형 통합사례관리',
    text: '이 항목은 프로그램이 아니라 사례관리 학생 모음이에요. 누르면 오른쪽에 집중지원 학생 화면(학생관리 > 집중지원 학생과 같은 화면)이 나와요.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: '#program-basic-print', click: T('program-item'), title: '① 기본정보·예산',
    text: '프로그램 명, 구분, 년도, 운영기간, 운영회기, 예산을 적어요. 네트워크 구분 프로그램도 지금은 이 양식으로 적어요. **다 적으면 오른쪽 위 [저장]을 꼭 눌러요**.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: 'text:계획서^1', title: '② 계획서·결과보고서',
    text: '계획서나 결과보고서 파일을 이 칸에 끌어다 놓거나 눌러서 골라요.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: T('program-tabs'), title: '③ 예산·협의회·공동추진·단위사업',
    text: '위쪽 탭 글자를 누르면 칸이 바뀌어요. **예산**: [지출 내역]을 누르고 쓴 돈을 한 건씩(월·항목·내용·금액) 적은 뒤 [지출 추가]를 눌러요. 날짜는 달까지만 골라요. [월별 보기]의 달 칸에 그 달 합계를 바로 적어도 되고, 늘어난 만큼은 미분류 지출이 돼요. 항목 칸에서 [+ 새 항목]을 골라 강사비·간식비 같은 항목을 직접 만들어요. 적은 지출은 달별로 저절로 더해져 [월별 보기]와 집행액·잔액, **사업관리 > 예산관리**에 바로 보여요. 예산관리에서 적은 지출도 여기 들어와요(네트워크 프로그램은 달마다 쓴 돈을 바로 적어요). **협의회**: 이 프로그램 관련 회의록을 적어요. **공동추진**: 다른 기관과 함께 한 일을 적어요. **단위사업**: 한 번 다녀온 체험·활동을 적고 파일을 붙여요(출석부 빈 회차에 날짜가 들어가요).' },
  { page: 'program-detail', need: NEED_PROGRAM, target: '#program-participants-print', title: '④ 참여자 넣기',
    text: '[학생] 글자를 누르고 이름 칸에 학생 이름을 적어 고르면 참여 학생이 들어가요. [성인] 글자를 누르면 강사·보호자 같은 어른을 넣어요. [전체]를 누르면 학생과 어른을 함께 봐요. 기본 정보의 참여 방식을 [학급]으로 고르면 여기서 반을 눌러 그 반 학생을 한 번에 넣고, [전교생]이면 명단 없이 전교생 수로 세요. [정렬]로 학년·반·번호순, 이름순, 추가한 순을 골라요.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: 'text:참여자 목록^1', title: '⑤ 참여자 빼기·학생 정보 보기',
    text: '[수정]을 누르면 이름 옆에 [×] 가 나와요. [×] 를 누르면 그 사람이 빠져요. 학생 이름을 빠르게 두 번 누르면 학생세부정보가 열려요.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: T('program-export'), title: '⑥ 엑셀저장',
    text: '[엑셀저장]을 누르면 기본정보·예산·출석을 한 파일로 받아요.' },
  { page: 'program-detail', need: NEED_PROGRAM, target: 'text:출석부', title: '⑦ 출석부',
    text: '[출석부]를 누르면 회차마다 출석을 체크하는 창이 떠요. 이제 출석부를 열어 볼게요.' },
  { need: NEED_PROGRAM, target: 'text:학생출석부^1', click: 'text:출석부', title: '출석부 보기',
    text: '학생 출석부와 강사 출석부(강사 출근부·일지)를 위쪽 [학생 출석부]·[강사 출석부] 글자로 바꿔요.' },
  { need: NEED_PROGRAM, target: '[data-modal] table', title: '출석 체크',
    text: '학생 줄과 회차 칸이 만나는 곳을 누르면 출석 표시가 생겨요. 한 번 더 누르면 지워져요. 맨 위 줄에는 그 회차 날짜를 적어요.' },
  { need: NEED_PROGRAM, target: 'text:저장^1', title: '저장·인쇄',
    text: '다 체크했으면 [저장]을 눌러요. [닫기]를 누르면 창이 닫혀요. 이제 직접 체크해 보세요.' },
  // 예산관리 — 프로그램 상세 예산 탭에 적은 지출이 모이는 곳. 펼친 프로그램 아래에서 바로 추가도 한다
  { page: 'program-budget', target: T('page-actions'), title: '위쪽 버튼',
    text: '학년도·구분 칸을 눌러 볼 프로그램을 골라요. 구분은 여러 개를 체크해 함께 볼 수 있어요. 이 화면에서 고친 것은 **저절로 저장돼요**(따로 누를 [저장]이 없어요). **[엑셀저장]**을 누르면 프로그램별·월별·항목별 합계, 추경, 전체 지출 내역을 한 파일로 받아요.' },
  { page: 'program-budget', target: T('budget-tip'), title: '예산 사용 팁',
    text: '제목 옆 **[예산 사용 팁]**을 누르면 일반수용비·교육운영비 같은 목(원가통계비목)을 고를 때 참고할 안내가 떠요. 창 오른쪽 위 ‹ › 로 자주 쓰는 목, 헷갈리기 쉬운 지출 사례, 특히 주의할 구분 6가지, 영역별 추천 목을 넘겨 봐요.' },
  { page: 'program-budget', target: T('budget-summary'), title: '한눈에 보기',
    text: '고른 학년도·구분의 총예산, 쓴 돈(집행액), 남은 돈(잔액), 집행률이에요. 저절로 계산돼요. 추경이 있으면 총예산 칸에 본예산과 추경으로 늘거나 준 금액이 함께 보여요.' },
  { page: 'program-budget', target: T('card-프로그램별 집행'), title: '프로그램별 집행',
    text: '예산 칸을 누르면 그 자리에서 예산을 고쳐요. 집행률 막대는 예산 중 얼마나 썼는지예요. 예산보다 많이 쓰면 잔액 칸에 빨간 글씨로 초과 금액이 보여요. 예산 칸 아래 작은 글씨는 작년 같은 프로그램의 최종 예산과 쓴 돈이에요(다음 해 예산 잡을 때 참고). **프로그램 줄을 누르면 바로 아래에 그 프로그램의 지출이 펼쳐지고**, 칸을 눌러 내용·항목·금액·월을 고치고, 줄 끝 ×로 지워요. 한 번 더 누르면 접혀요.' },
  { page: 'program-budget', target: T('card-프로그램별 집행'), title: '지출 적기',
    text: '프로그램 줄을 눌러 펼치면 맨 아래 파란 줄에 새 지출을 적어요. 내용·항목·금액·월을 적고 **[추가]**를 누르거나 Enter를 눌러요. 월과 항목은 남아 있어서 영수증 여러 장을 이어 적기 쉬워요. 여기 적은 지출과 프로그램 상세 > 예산 탭에 적은 지출은 같은 기록이라 어디서 적어도 양쪽에 똑같이 보여요. 지출을 지우려면 줄 끝 **×**를 눌러요.' },
  { page: 'program-budget', target: T('card-프로그램별 집행'), press: 'text:추경', title: '추경',
    text: '**[추경]**을 누르면 본예산 옆에 1차 추경 칸이 나와요. 예산이 바뀐 프로그램만 그 칸에 **바뀐 뒤 예산**을 적어요(비우면 그대로). 늘면 빨강, 줄면 파랑이고, 추경은 프로그램끼리 돈을 옮기는 것이라 **회차마다 합계가 0**이어야 해요(안 맞으면 빨간 글씨로 알려 줘요). 표 오른쪽 **[+]**를 누르면 2차·3차 칸이 생기고, 아무것도 안 적은 회차는 제목 옆 [×]로 지워요. 지난 회차 기록은 그대로 남아요. 집행률·잔액·실적표는 마지막 회차 예산으로 봐요. **[집행]**을 누르면 돌아가요.' },
  { page: 'program-budget', target: T('card-프로그램별 집행'), press: 'text:월별', title: '월별 집행',
    text: '오른쪽 **[월별]**을 누르면 같은 자리에서 프로그램마다 달별로 쓴 돈을 봐요. 제목 옆 **[표]**는 금액이 클수록 칸 색이 진해요. **[그래프]**를 누르면 달마다 막대로 보여 주고, 막대에 마우스를 올리면 그 달 어느 프로그램에 얼마 썼는지 나와요. 이번 달은 파란 글씨로 보여요. [표]·[그래프]는 월별일 때만 나오고, **[집행]**을 누르면 돌아가요. **[표]**의 칸에 그 달 합계를 바로 적어도 돼요. 항목을 정한 지출은 그대로 두고, 늘어난 만큼은 미분류 지출이 돼요. 프로그램 이름을 누르면 집행 표처럼 바로 아래에 지출 목록이 펼쳐져요.' },
  { page: 'program-budget', target: T('card-항목별 합계'), press: 'text:집행', title: '항목별 합계',
    text: '강사비·간식비처럼 항목마다 몇 건, 얼마를 썼는지 동그라미 그래프로 보여 줘요. 항목을 고르지 않은 지출은 미분류로 세어요. 왼쪽 프로그램 줄을 누르면 그 프로그램 것만 보여요.' },
  { page: 'program-budget', target: T('card-항목별 합계'), press: 'text:항목 관리', title: '항목 관리',
    text: '[항목 관리]를 누르면 항목 목록이 나와요. 위 칸에 이름을 적고 [추가]를 누르면 항목이 생겨요. **[이름 바꾸기]**를 하면 지난 지출의 항목 이름도 같이 바뀌어요. **[삭제]**를 하면 그 항목으로 적은 지출은 미분류가 돼요. 다 봤으면 [합계 보기]를 눌러 돌아가요.' },

  // 학생별 참여현황
  { page: 'program-participation', target: T('page-filter'), title: '학생 찾기',
    text: '학생 이름을 적거나 학년도·학년·반·사업 분류를 골라요. 고른 대로 아래 표가 바뀌어요.' },
  { page: 'program-participation', target: T('page-stats'), title: '참여 숫자',
    text: '고른 조건에서 참여한 학생 수를 저절로 세어 줘요.' },
  { page: 'program-participation', target: T('page-list'), title: '참여 표',
    text: '학생마다 어떤 프로그램에 참여했는지 표로 보여 줘요. 적을 것은 없고, 프로그램 상세에서 참여 학생을 넣으면 여기 저절로 보여요.' },

  // 자원 연계 — 끝에 '연계 추가' 창을 열어 칸마다 짚는다
  { page: 'resources-link', target: T('page-filter'), title: '연계 찾기',
    text: '네모 칸에 학생 이름이나 기관 이름을 적으면 맞는 기록만 보여요. 구분·기간을 골라도 돼요.' },
  { page: 'resources-link', target: T('page-list'), title: '연계 목록',
    text: '적은 연계가 쌓여요. 줄을 한 번 누르면 그 내용이 옆에 나와요.' },
  { page: 'resources-link', theme: 'default', target: T('resource-list'), title: '연계 목록·고치기',
    text: '적은 연계가 쌓여요. 줄을 누르면 그 연계 창이 열려요. 고친 뒤 [저장]을 눌러요. 지우려면 [삭제]를 누르고 지울 줄을 체크한 뒤 [선택 삭제]를 눌러요.' },
  { page: 'resources-link', target: T('page-detail'), title: '연계 고치기',
    text: '고른 기록의 내용이 보여요. [수정]을 누르고 고친 뒤 [저장]을 눌러요.' },
  { page: 'resources-link', target: T('resource-add'), title: '연계 적기',
    text: '새 연계는 [연계 추가](기본 모드는 [추가])를 눌러 적어요. 이제 창을 열어서 칸을 알려 드릴게요.' },
  { target: '[data-modal] label^1', click: ADD('resource-add'), title: '① 학생',
    text: '학생 이름을 두세 글자 적고 목록에서 골라요. 별표(*)가 붙은 칸은 꼭 적어야 해요.' },
  { target: 'text:서비스구분^1', title: '② 어떤 도움',
    text: '서비스 구분(돈·물건·기관 서비스 등)을 고르고, 연계 내용(사업명)과 기관명을 적어요. 금액이 있으면 금액 칸에 숫자만 적어요.' },
  { target: 'text:신청일^1', title: '③ 날짜',
    text: '신청일을 고르고, 연계가 되었으면 연계 여부와 연계 시작·종료 날짜를 골라요.' },
  { target: 'text:저장^1 || text:닫기^1', title: '④ 저장',
    text: '다 적었으면 [저장]을 눌러요. 이제 직접 적어 보세요.' },
  // 서비스 필요학생 조회
  { page: 'resources-service-status', target: T('service-pick'), title: '필요한 도움 고르기',
    text: '찾고 싶은 도움(예: 학습, 정서) 앞의 네모를 눌러 체크해요. 여러 개를 체크해도 돼요.' },
  { page: 'resources-service-status', target: T('service-result'), title: '찾은 학생',
    text: '체크한 도움이 필요한 학생이 여기 나와요. 학생세부정보의 필요 서비스에 적힌 것으로 찾아요.' },

  // 지역자원 풀 — 같은 지역 선생님들과 같이 쓰는 곳이라 조심
  { page: 'resources-region-pool', target: T('region-pool-actions', 'page-actions'), title: '⚠ 여럿이 함께 쓰는 곳이에요',
    text: '이 화면은 나만 보는 곳이 아니에요. 같은 지역 선생님들이 모두 같은 목록을 봐요. **내가 추가하거나 고치거나 지우면 다른 선생님 화면에서도 바로 바뀌어요**. **학생 이름 같은 개인정보는 절대 적지 마세요**.' },
  { page: 'resources-region-pool', target: T('page-filter', 'card-지역자원 검색창'), title: '기관 찾기',
    text: '기관 이름을 적거나 구분을 골라 찾아요. 이미 다른 선생님이 적어 둔 기관이 있는지 먼저 찾아보고, 없을 때만 추가해요.' },
  { page: 'resources-region-pool', target: T('region-pool-edit'), title: '추가·고치기·지우기',
    text: '[추가]를 누르면 표에 빈 줄이 생기고 바로 적을 수 있어요. [수정]을 누르면 칸을 고칠 수 있고, 적는 대로 저장돼요. 다 고쳤으면 [완료]를 눌러요. [삭제]를 누르고 지울 줄을 체크한 뒤 [선택 삭제]를 눌러요. 표에는 처음 적은 사람과 마지막으로 고친 사람 이름이 남아요. 다른 선생님이 적은 것은 꼭 필요할 때만 고쳐요.' },
  { page: 'resources-region-pool', target: T('region-pool-trash'), title: '잘못 지웠을 때',
    text: '지운 기관은 휴지통에 30일 동안 남아요. [휴지통]을 누르고, 살릴 기관 옆의 [복원]을 누르면 돌아와요. 같은 지역 선생님 누구나 살릴 수 있어요.' },
  // 기관·담당자 연락처
  { page: 'resources-contacts', target: T('page-actions'), title: '기관 넣기',
    text: '[기관 등록]을 눌러요. 기관 이름, 연락처, 주소를 적고 [저장]을 눌러요.' },
  { page: 'resources-contacts', target: T('page-filter', 'card-조건검색'), title: '기관 찾기',
    text: '기관 이름이나 기관 유형을 적으면 맞는 기관만 보여요.' },
  { page: 'resources-contacts', target: T('page-list', 'card-기관 목록'), title: '기관 목록',
    text: '기관 줄을 한 번 누르면 그 기관의 자세한 정보와 담당자가 나와요.' },
  { page: 'resources-contacts', target: T('page-detail', 'card-기관 상세정보'), title: '담당자 적기',
    text: '고른 기관의 정보예요. [담당자 추가]를 누르고 담당자 이름과 전화번호를 적은 뒤 [저장]을 눌러요.' },

  // 실적표
  { page: 'stats-report', target: '.home-tabs', title: '월·연말 고르기',
    text: '[월 실적표] / [연말 실적표] 글자를 눌러 바꿔요. 상담·프로그램·협의회에 적은 내용이 저절로 모여요. 여기서 따로 적을 것은 거의 없어요.' },
  { page: 'stats-report', target: T('report-range'), title: '기간 고르기',
    text: '날짜 칸을 누르면 달이 보이는 창이 떠요. 시작 달과 끝 달을 차례로 누르면 그 기간 실적표로 바뀌어요. 연도를 누르면 그 학년도(3월~다음 해 2월)가 한 번에 골라져요.' },

  // 교내·외 협의회 — 소분류 관리(기본 참여자) → 회의록 적기 → 참여자. 기본 모드는 '회의록 추가' 창을 열어 보여준다
  { page: 'stats-council', target: T('council-list'), title: '회의록 찾기',
    text: '위 네모 칸에 회의 이름을 적으면 찾아져요. 목록에서 회의를 누르면 내용이 열려 고칠 수 있어요.' },
  { page: 'stats-council', target: 'text:소분류 관리', title: '소분류 관리',
    text: '협의회는 대분류 > 중분류 > 소분류로 나뉘어요. 소분류는 우리 학교 회의 이름(예: 학생맞춤통합지원 협의회)이에요. [소분류 관리]를 누르면 소분류를 추가하고 고칠 수 있어요. 지금 열어 볼게요.' },
  { page: 'stats-council', target: '[title="눌러서 기본 참여자 정하기"]', click: 'text:소분류 관리', need: '소분류를 하나 만들면 그 이름이 여기 나와요.', title: '소분류 고치기',
    text: '이미 있는 소분류 이름을 누르면 색과 기본 참여자를 고칠 수 있어요. 이름은 지난 회의록과 이어져 있어서 바꿀 수 없어요.' },
  { page: 'stats-council', target: '[title="소분류 추가"]', click: 'text:소분류 관리', title: '소분류 추가',
    text: '중분류 옆 [+] 를 누르면 소분류를 새로 만드는 창이 떠요. 지금 열어 볼게요.' },
  { target: T('sub-name'), click: '[title="소분류 추가"]', title: '① 소분류 이름',
    text: '소분류 (협의회명) 칸에 우리 학교 회의 이름을 적어요(예: 학생맞춤통합지원 협의회). 창 맨 위에 어느 대분류 > 중분류 아래에 생기는지 적혀 있어요.' },
  { target: T('sub-people'), title: '② 기본 참여자',
    text: '이 회의에 늘 오는 분을 넣어 두는 곳이에요. 왼쪽 작은 칸에 직책(예: 교감)을, 옆 칸에 이름을 적어요. 이름이나 직책을 두세 글자 적으면 설정 > 교직원에 적어 둔 명단에서 골라져요. [+] 를 누르면 아래 표에 들어가고, 줄 끝 [×] 를 누르면 빠져요. **이 협의회로 회의록을 새로 쓸 때 이 사람들이 참여자에 미리 들어가요**.' },
  { target: T('sub-color'), title: '③ 색·저장',
    text: '동그라미를 하나 눌러 이 협의회를 표시할 색을 골라요. 다 적었으면 [저장]을 눌러요. 그만두려면 [취소]를 눌러요. 이름을 적어야 [저장]이 눌려요.' },
  { page: 'stats-council', target: T('council-add', 'council-form'), press: '[data-tour="sub-color"] button:last-child', title: '회의록 적기',
    text: '소분류를 다 봤으면 [통계 보기]를 눌러 돌아가요. 이제 회의록 적는 칸을 알려 드릴게요.' },
  { target: '[title="눌러서 회의구분 바꾸기"] || [data-modal] label^1', click: ADD('council-add'), title: '① 어떤 회의인가요',
    text: '회의구분을 눌러 대분류·중분류·소분류를 골라요. 기본 참여자를 정해 둔 소분류를 고르면 참여자가 저절로 들어가요.' },
  { target: 'text:회의명^1 || text:주제^1', title: '② 회의 이름·날짜·장소',
    text: '회의명, 회의일자, 회의장소를 적어요.' },
  { target: 'text:회의내용^1 || text:주요내용^1', title: '③ 회의 내용',
    text: '회의에서 나온 이야기를 적어요. 첨부파일 칸에 회의 자료를 끌어다 놓을 수도 있어요.' },
  { target: 'text:참여자목록^2', title: '④ 참여자 넣기',
    text: '[성인] 글자를 누르고, 칸에 이름이나 직책을 적어 고르거나 그대로 적은 뒤 [추가]를 눌러요. [학생] 글자를 누르고 이름을 적어 고르면 참여 학생이 들어가요. [전체]에서는 함께 봐요.' },
  { target: 'text:참여자목록^1', title: '⑤ 참여자 빼기',
    text: '[수정]을 누르면 이름 옆에 [×] 가 나와요. [×] 를 누르면 빠져요.' },
  { target: 'text:저장^1 || [data-tour="council-form"]', title: '⑥ 저장',
    text: '다 적었으면 [저장]을 눌러요(내용을 적기 시작하면 [저장] 버튼이 나와요). 이제 직접 적어 보세요.' },
  // 사례 협의회
  { page: 'stats-case', target: T('page-filter'), title: '사례회의 찾기',
    text: '회의 이름이나 학생 이름을 적어 찾아요. 기간·분류를 골라도 돼요.' },
  { page: 'stats-case', target: T('page-list'), title: '사례회의 목록',
    text: '학생세부정보의 사례회의 탭에 적은 회의가 모두 여기 모여요. 줄을 한 번 누르면 그 회의 내용이 옆에 나와요.' },
  { page: 'stats-case', target: T('page-detail'), title: '회의 내용·고치기',
    text: '고른 회의의 날짜·참여·수퍼바이저·관련 기관이 보여요. 고칠 때는 학생관리 > 학생현황에서 그 학생의 학생세부정보를 열고 사례회의 탭에서 고쳐요.' },
  { page: 'stats-case', target: T('page-actions') + ' || text:추가', title: '사례회의 적기',
    text: '[사례회의 추가](기본 모드는 [추가])를 누르면 창이 떠요. 먼저 관련 학생을 고르고, 회의 날짜·참여자·내용을 적은 뒤 [저장]을 눌러요. 지금 열어 볼게요.' },
  { target: '[data-modal] input', click: T('page-actions') + ' button || text:추가', title: '① 학생 고르기',
    text: '학생 이름을 두세 글자 적고 목록에서 골라요. 고른 학생의 사례회의 기록으로 저장돼요.' },
  { target: '[data-modal] > div', title: '② 회의 내용 적기',
    text: '회의 날짜, 진행 시간, 참여자, 수퍼바이저, 관련 기관, 논의 내용을 적어요. 학생세부정보 사례회의 탭과 같은 칸이에요. 다 적었으면 [저장]을 눌러요.' },
  // 개별 복무
  { page: 'duty-personal', target: 'text:연도^1', title: '① 연도 고르기',
    text: '[연도] 옆 숫자를 누르면 10년짜리 달력이 열려요. 점이 찍힌 해엔 기록이 있어요. 지난 연차 기록은 감사·연말 결산·이월 계산 때 봐요.' },
  { page: 'duty-personal', target: T('card-기본정보'), title: '② 기본정보 — 먼저 적어요',
    text: '첫 출근일과 채용 전 근속일수를 넣으면 그해 연차 일수가 저절로 계산돼요. 자녀수와 만 4세 미만 자녀 유·무도 골라요(유를 고르면 가족돌봄휴가가 늘어나요). 적는 대로 저장돼요.' },
  { page: 'duty-personal', target: T('card-연차 현황'), title: '③ 연차 현황',
    text: '부여·사용·잔여 연차가 보여요. 부여 일수는 직접 고칠 수 있고, 옆 자동계산 숫자의 [적용]을 누르면 계산한 값으로 돌아가요. 출근·퇴근 시간을 맞춰 두면 조퇴·외출·지각 시간을 연차에서 빼 줘요. 아래에 병가·학습휴가·가족돌봄·출장 현황도 보여요.' },
  { page: 'duty-personal', target: T('card-유형 필터'), title: '④ 유형 필터',
    text: '연차·조퇴·병가 같은 유형 단추를 눌러 끄고 켜면 오른쪽 복무 기록에 그 유형만 보여요. [전체]를 누르면 모두 켜지고, 모두 켜져 있을 때 누르면 모두 꺼져요.' },
  { page: 'duty-personal', target: 'text:자주 묻는 질문^2', title: '⑤ 자주 묻는 질문',
    text: '경조휴가·학습휴가처럼 헷갈리는 복무 규정이 모여 있어요. 제목을 누르면 내용이 펼쳐져요.' },
  { page: 'duty-personal', target: T('card-복무 기록'), title: '⑥ 복무 기록 목록',
    text: '적은 복무가 날짜순으로 쌓여요. 고치려면 줄 끝 [수정]을 눌러요. 지우려면 [삭제]를 누르고 지울 줄을 체크한 뒤 [선택 삭제]를 눌러요. 이제 [추가]를 열어 적는 칸을 알려 드릴게요.' },
  { target: '[data-modal] input[type="date"]', click: ADD('duty-add'), title: '⑦ 날짜·유형',
    text: '날짜 칸에 복무한 날짜를 넣고, 유형에서 연차·조퇴·외출·병가·출장 같은 것을 골라요. 유형을 고르면 아래 적는 칸이 바뀌어요.' },
  { target: '[data-modal] select', title: '⑧ 유형에 따라 바뀌는 칸',
    text: '조퇴·외출·지각을 고르면 아래에 **시각** 칸이, 병가·출장·학습휴가처럼 일 단위는 **일수** 칸이 나와요. 연차는 추가 입력 없이 1일로 잡혀요. 시각을 고르면 연차에서 자동으로 몇 일 차감되는지 바로 아래에 나와요.' },
  { target: 'text:내용 / 사유^1', title: '⑨ 내용·저장',
    text: '내용이나 사유를 적고 [저장]을 눌러요. 그만두려면 [취소]를 눌러요. 이제 직접 적어 보세요.' },
  // 설정
  { page: 'settings', target: T('card-기본정보'), title: '내 정보',
    text: '이름·지역·이메일을 고치고 [저장]을 눌러요.' },
  { page: 'settings', target: T('card-화면·실행 환경'), title: '화면 크기·디자인',
    text: '글자가 작으면 화면 배율을 눌러 더 큰 숫자를 골라요. 디자인에서 기본·컬러 모양을 바꿀 수 있어요. 처음 안내도 여기서 다시 볼 수 있어요.' },
  { page: 'settings', target: T('card-데이터 백업 및 복원'), title: '백업',
    text: '컴퓨터를 바꾸거나 고장 날 때를 대비해 가끔 [지금 백업하기]를 눌러 저장해 두세요. 새 컴퓨터에서는 [복원하기]를 누르고 백업해 둔 것을 고르면 돌아와요.' },
  { page: 'settings', target: T('card-인수인계'), title: '인수인계',
    text: '학교를 옮길 때 다음 선생님께 기록을 넘겨요. 넘길 날짜를 정하면 그날까지는 그대로 쓸 수 있어요.' },
];

// 같은 화면을 가리키는 메뉴 id (상위 메뉴를 눌러 열린 화면)
const SAME_PAGE: Record<string, string> = { students: 'students-info', program: 'program-manage' };
// page가 없는 단계(팝업·기록지 안)는 바로 앞 단계의 화면에 딸린다
export const pageTour = (steps: TourStep[], page: string) => {
  const want = SAME_PAGE[page] ?? page;
  let cur: string | undefined;
  const theme = useTheme.getState().theme;
  return steps.filter(st => { if (st.page) cur = st.page; return cur === want && (!st.theme || st.theme === theme); });
};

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
