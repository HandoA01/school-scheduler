// ─── 공통 ────────────────────────────────────────────────────────────────────

export type Category = 'counseling' | 'meeting' | 'donation';

export interface DateRange {
  startYear: number; startMonth: number; startDay: number;
  endYear: number;   endMonth: number;   endDay: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  school: string;
  province?: string;
  region?: string;
  email?: string;
  id: string;
  role: string;
  approved: boolean;
  expiresAt?: string;
  /** 승인 후 첫 접속 온보딩을 마친 시각. 있으면 다시 띄우지 않는다 */
  onboardedAt?: string;
  /** 'office'면 교육청 계정: 실적관리 화면(OfficePage)만 보인다 */
  orgType?: 'office';
}

export interface Schedule {
  id: string;
  title: string;
  date: string;
  category: Category;
}

// 달력 할 일 (todos.json). 완료 안 한 지난 할 일은 불러올 때 오늘 날짜로 옮긴다
export type TodoColor = 'none' | 'yellow' | 'green' | 'pink' | 'blue' | 'purple';
export interface Todo {
  id: string;
  userId: string;
  date: string;      // YYYY-MM-DD
  title: string;
  memo: string;
  color: TodoColor;  // 형광펜 배경색
  penColor?: string; // 펜(글자) 색 키 (TodoModal의 PEN). 없으면 기본 검정
  done: boolean;
}

// 학교에서 받은 학사일정 파일을 올려 저장한 일정 (schoolCalendar.json). 나이스에 학사일정이 없는 학교용
export interface SchoolCalendarEvent {
  id: string;
  userId: string;
  date: string;      // YYYY-MM-DD
  title: string;
  holiday: boolean;  // 쉬는 날(빨간 날)
  grades?: number[]; // 해당 학년 (비어 있으면 전체)
  color?: string;    // 달력 글자 색 키 (TextColorPicker의 TEXT_COLORS). 없으면 기본(쉬는 날은 빨강)
}

// 학사일정 하나의 형광펜·펜 색 (schoolEventStyles.json). 나이스 일정도 바꿀 수 있게 '날짜|행사 이름'으로 저장
export interface SchoolEventStyle {
  userId: string;
  key: string;           // YYYY-MM-DD|행사 이름 (학년 붙이기 전 이름)
  highlight?: TodoColor; // 형광펜 (할 일과 같은 색)
  pen?: string;          // 펜 색 키 (TodoModal의 PEN)
}

// 나이스 학교 연결 (schoolLink.json, 사용자별 1개)
export interface SchoolLink {
  userId: string;
  atptCode: string;     // 시도교육청 코드
  schoolCode: string;   // 학교 코드
  schoolName: string;
  region: string;       // 시도교육청 이름
  province: string;     // 소재지 시/도 (나이스 LCTN_SC_NM)
  address: string;
  query?: string;       // 연결할 때 쓴 '학교명|시도|시군구'. 설정이 바뀌면 다시 찾는다
  homepage: string;
  boards?: SchoolBoard[]; // 홈페이지에서 찾은 게시판. 없으면 아직 안 찾음, []면 못 찾음
}

export interface SchoolBoard {
  name: string;         // 가정통신문, 공지사항
  boardUrl: string;     // 게시판 목록 주소
  feedUrl: string;      // RSS 주소
  lastSeenAt?: number;  // 마지막으로 본 글 시각 (새 글 표시용)
}

export interface User {
  schoolName: string;
  teacherName: string;
  role: string;
}

// ─── 학생 (StudentList) ───────────────────────────────────────────────────────

export interface Student {
  id: string;
  grade: string; cls: string; num: string; name: string;
  gender: '남' | '여'; manageType: string; householdQual: string; incomeRatio: string;
  // 교육복지 대상유형 (표에 노출)
  welfare_생계: boolean; welfare_의료: boolean; welfare_주거: boolean; welfare_교육: boolean;
  welfare_한부모: boolean; welfare_차상위: boolean; welfare_학교장: boolean; welfare_국가유형: boolean;
  welfare_다문화: boolean; welfare_조손: boolean; welfare_특수: boolean; welfare_기타: boolean;
  // 교육복지 대상유형 (신청서 원본에는 있으나 아직 표/필터에는 미노출 - 데이터만 보관)
  welfare_다자녀: boolean; welfare_탈북: boolean; welfare_소년소녀: boolean;
  welfare_보훈대상: boolean; welfare_난민: boolean;
  // 학생상세 페이지 - 돌봄취약/이주배경 보강용 (학생정보 페이지에서만 사용)
  welfare_위탁: boolean; welfare_외국인: boolean;
  // 가정유형(돌봄취약)의 한부모 - 학생자격(법정 한부모급여)의 welfare_한부모와 별개로 체크한다.
  // 학생자격은 일반이어도 가정유형은 한부모인 경우가 있어 분리함.
  welfare_한부모가정?: boolean;
  // 학생자격 표의 60%이하/잠재적/일반 - 원래 계산값만 표시했으나 수동 체크도 가능하게 추가
  welfare_60이하?: boolean; welfare_잠재적?: boolean; welfare_일반?: boolean;
  // 학생상세 페이지 - 재학 상태 (없으면 enrolled로부터 유추)
  enrollStatus?: '전학' | '유예' | '재학' | '졸업';
  graduateYear?: number; // 졸업한 학년도 (반편성 명단으로 졸업 처리할 때 남긴다)
  // 학습·정서·행동 위기군
  // 기초학력 미도달 여부. 3RS·정서행동·스마트폰·인터넷과 같은 '학습 정서 행동 위기군' 묶음
  risk_기초학력?: boolean;
  risk_미달: boolean; risk_정서: boolean; risk_스마트폰: boolean; risk_인터넷: boolean;
  risk_가족수: string; risk_형제수: string; risk_SR: boolean; risk_기타: boolean;
  // 기타
  siblings: string; scholarship: boolean; programCount: string;
  afterSchool: string; homeVisit: string; summary: string;
  enrolled: boolean;
  // 연락처 (현재 학년 GradeInfo에서 평탄화되어 저장됨 - 목록/참여자 표시용)
  contact?: string; studentPhone?: string;
}

// ─── 학생 상세 (StudentFormModal) ────────────────────────────────────────────

export interface GradeInfo {
  class: number | null;
  number: number | null;
  householdQualification: string;
  caseManagement: boolean;
  contact: string;
  guardianPhone: string;
  studentPhone: string;
  zipCode: string;
  address: string;
  riskLevel: string;
  strengths: string;
  difficulties: string;
  scholarships: string;
  opinion: string;
  memo: string;
  teacher: string;
  role: 'PM' | "W'er" | 'Agt' | '';
}

// ─── 학생상세 페이지 (StudentDetail) - 학년 비종속 데이터 ───────────────────────

export interface FamilyMember {
  id: string; name: string; relation: string; age: string; job: string;
  cohabiting: boolean; contact: string; note: string; isPrimary: boolean;
}

export interface SiblingRef {
  id: string; studentId: string; relation: string;
}

// ─── 연도별 학교 규모 (실적 보고서 비율 계산용 참고값) ──────────────────────────
export interface SchoolStats {
  id: string; userId: string;
  year: number;      // 학년도
  total: number;     // 전교생 수
  male: number;      // 남학생 수
  female: number;    // 여학생 수
}

// ─── 담임교사 명단 (학교/사용자 공용, 연도·학년·반 -> 담임 성명) ─────────────────
// 담임 외 교직원 (교장, 교감 등). 학년도마다 직책 순서대로 저장
export interface StaffEntry {
  id: string; userId: string;
  year: number; role: string; name: string; order: number;
}

export interface TeacherRosterEntry {
  id: string; userId: string;
  year: number; grade: number; cls: number; teacher: string;
}

// ─── 필요 서비스 현황 - 카테고리별 세부항목 (사용자가 추가/삭제 가능) ────────────
export interface WelfareServiceItem {
  id: string;
  userId: string;
  category: string;
  label: string;
}

export interface MealPlan {
  semester: { breakfast: boolean; lunch: boolean; dinner: boolean };
  vacation: { breakfast: boolean; lunch: boolean; dinner: boolean };
  methodSemester: string;
  methodVacation: string;
}

export interface StudentDetailExtra {
  photoPath: string;
  scholarshipCount: string;
  statusTags: string[];
  welfareServices: string[];
  migrationCountry: string;
  siblingRefs: SiblingRef[];
  familyEnvType: '한부모' | '조손' | '일반' | '친인척/위탁' | '보호시설(그룹홈 등)' | '';
  familyEnvSub: string;
  bedTime: string;
  wakeTime: string;
  meal: MealPlan;
  familyMembers: FamilyMember[];
  housingEnv: string;
  familyMemo: string;
  homeVisitFiles: { id: string; name: string; storedPath: string }[];
  schoolLife: string;
  schoolMemo: string;
  schoolOpinion: string;
  afterSchoolTags: string[];
  schoolAttendance: '정상' | '지각/결석' | '';
  schoolDisciplinary: '있음' | '없음' | '';
  schoolPeerRelation: '좋음' | '보통' | '모름' | '';
  schoolAcademicAchievement: '우수' | '보통' | '노력요함' | '';
  closeFriends: string;
  schoolLifeSatisfaction: number;
  schoolLifeSatisfactionReason: string;
  desiredProgram1: string;
  desiredProgram2: string;
  desiredProgram3: string;
  futureGoal: string;
  hobby: string;
  afterSchool1Type: string;
  afterSchool1Detail: string;
  afterSchool2Type: string;
  afterSchool2Detail: string;
  afterSchool3Type: string;
  afterSchool3Detail: string;
  // 방과후 활동 1~3순위 요일 ('월'~'금'). 예전 기록엔 없다
  afterSchool1Days?: string[];
  afterSchool2Days?: string[];
  afterSchool3Days?: string[];
  welfareOpinion: string;
  teacherOpinion: string;
  note: string;
  noteUpdatedAt: string;
  familyUpdatedAt: string;
  welfareOpinionUpdatedAt: string;
  teacherOpinionUpdatedAt: string;
  schoolOpinionUpdatedAt: string;

  // ─── 사정Assessment - 2. 의뢰 및 접수 경위 ──────────────────────────────────
  assessReferralPath: string[];        // 자체발굴/담임교사/보호자/외부기관/자발적 방문/기타 (중복)
  assessReferralPathOther: string;
  assessChiefComplaint: string;        // 주 호소 문제
  assessPriorSupportStatus: '유' | '무' | '';
  assessPriorSupportSchoolCounsel: boolean;             // 교내 상담
  assessPriorSupportSchoolCounselDetail: string;
  assessPriorSupportSchoolProgram: boolean;             // 교내 프로그램
  assessPriorSupportSchoolProgramDetail: string;
  assessPriorSupportSpecialistTreatment: boolean;       // 전문기관 치료
  assessPriorSupportSpecialistTreatmentDetail: string;
  assessPriorSupportEmergencyWelfare: boolean;          // 긴급 복지지원
  assessPriorSupportEmergencyWelfareDetail: string;

  // ─── 사정Assessment - 3. 가족 및 방과후 생활 ────────────────────────────────
  assessMealRating: '잘함' | '보통' | '못함' | '';
  assessMealWeekday: string;           // 평일 저녁 해결방식
  assessMealWeekend: string;           // 주말 해결방식
  assessMealVacation: string;          // 방학중 해결방식
  assessMealWeekdayMenuType: string;   // 평일 저녁 메뉴형태
  assessMealWeekendMenuType: string;   // 주말 메뉴형태
  assessMealVacationMenuType: string;  // 방학중 메뉴형태
  assessAfterSchoolPrimary: string;    // 주 이용기관(1순위)
  assessAfterSchoolSecondary: string;  // 주 이용기관(2순위)
  assessHomeAloneCompanion: string;    // 자택 체류시 동반자

  // ─── 사정Assessment - 4. 종합 사정(나형) ───────────────────────────────────
  assessmentType: '가형' | '나형' | '';
  assessIndividual: string;        // 개인(심리/건강 등)
  assessFamily: string;            // 가족(가족관계/경제)
  assessSchoolLife: string;        // 학교생활(교우/출석)
  assessCommunity: string;         // 지역사회(자원)
  assessStudentStrength: string;   // 강점 및 자원파악 - 학생 내적 강점
  assessEnvResource: string;       // 강점 및 자원파악 - 환경적 자원
  assessSummary: string;           // 사정 종합의견

  // ─── 사정Assessment - 4. 종합 사정(가형) ───────────────────────────────────
  assessAAttendance: string;           // 출결상황: 잘함/잦은 결석·지각
  assessAPeerRelation: string;         // 교우관계: 잘함/보통/못함
  assessADisciplinary: string;         // 징계여부: 유/무
  assessAAcademic: string;             // 학업성취도
  assessAPsychTest: string[];          // 학기초 심리검사결과 (중복)
  assessAPsychTestOther: string;
  assessADifficulty: string[];         // 관찰된 어려움 (중복)
  assessADifficultyOther: string;
  assessASchoolLifeContent: string;    // 학교생활/심리정서 - 내용 서술
  assessAFamilyIssue: string[];        // 가족관계 어려움 (중복)
  assessAFamilyIssueOther: string;
  assessAWelfareNeed: string[];        // 복지적 어려움 (중복)
  assessAWelfareNeedOther: string;     // '기타 긴급비' 상세
  assessAFamilyContent: string;        // 가족/복지 - 내용 서술
  assessAStudentStrength: string[];    // 학생 내적 강점 (중복)
  assessAStudentStrengthContent: string;
  assessAEnvResource: string[];        // 환경적 자원 (중복)
  assessAEnvResourceOther: string;
  assessAEnvResourceContent: string;
  assessASummary: string;              // 사정 종합의견(가형)

  // ─── 사정Assessment - 4. 판정 (가형/나형 공용) ─────────────────────────────
  assessNeededSupport: string[];   // 학생에게 필요한 지원 (기본정보의 welfareServices와 값 동기화됨)
  assessNeededSupportOther: string;
  assessFutureAction: string;      // 향후 조치사항
  assessDate: string;              // 작성일
  assessAuthor: string;            // 작성자

  // ─── 계획Plan - 개입 계획 ───────────────────────────────────────────────────
  planConsentGuardian: '동의' | '미동의' | '';
  planConsentStudent: '동의' | '미동의' | '';
  planAttachments: { id: string; name: string; storedPath: string }[];
  // 학교 생활 영역 첨부파일
  schoolAttachments?: { id: string; name: string; storedPath: string }[];
  planStatus: '진행중' | '종료' | '';       // 4. 개입 계획 진행상태
  planLongTermGoal: string;
  planPeriod: string;
  planGoals: PlanGoal[];                    // 단기 목표 3개 (종결보고서 목표달성도 평가와 항목 공유)
  processLogStatus: '진행중' | '종료' | ''; // 5. 과정 기록지 진행상태
  caseConfProgress: '진행함' | '진행 예정' | '진행하지 않음' | ''; // 사례회의 진행 여부

  // ─── 평가Eval - 사례 진행/종결 ──────────────────────────────────────────────
  caseStatus: '진행중' | '종  결' | '';
  closeDate: string;
  closeInitialDate: string;
  closeReason: string;
  closeReasonDetail: string;
  closeGoalAchievements: { achievement: string; note: string }[]; // planGoals와 같은 순서(목표1~3)
  closeSummary: string;
  // 집중지원 학생 '사례진행 현황'에서 선생님이 직접 고른 단계 (없으면 기록으로 자동, lib/caseStage)
  caseStageOverride?: string;
}

export interface PlanGoal {
  shortGoal: string;   // 단기 목표
  actionPlan: string;  // 실천계획/세부 개입 내용/서비스
  agency: string;      // 연계기관/담당자
  cycle: string;       // 주기
}

export interface StudentFormData {
  id?: string;
  name: string;
  gender: '남' | '여' | null;
  birthDate: string;
  guardianType: string;
  familyType: string;
  currentGrade: number;
  gradeData: { [grade: number]: GradeInfo };
  detail?: StudentDetailExtra;
}

// ─── 상담일지 ─────────────────────────────────────────────────────────────────

export interface CounselingRecord {
  id: string;
  userId: string;
  date: string;
  timeFrom: string;
  timeTo: string;
  period: string;
  grade: string;
  classNum: string;
  number: string;
  studentName: string;
  studentId?: string;       // 목록에서 고른 학생의 id (lib/studentLink). 예전 기록엔 없어 이름으로 찾는다
  relations: string[];
  count: string;
  targetDetail: string;
  method: string;
  counselingType: string;
  typeDetail: string;       // 상담유형이 '[사례관리]서비스연계'일 때만 사용
  content: string;
  note: string;
  enrolled: boolean;
}

// ─── 가정방문 ─────────────────────────────────────────────────────────────────

export interface HomeVisitRecord {
  id: string;
  userId: string;
  visitType: '초기방문' | '재방문' | '장기결석';
  studentName: string;
  studentId?: string;           // 목록에서 고른 학생의 id (lib/studentLink). 예전 기록엔 없어 이름으로 찾는다
  grade: string;
  classNum: string;
  number: string;
  purpose: string;              // 방문목적
  studentPhone: string;
  guardianPhone: string;
  interviewTargets: string[];   // 면담대상 중복체크: 부/모/학생/조부/조모/기타
  interviewTargetOther: string; // '기타' 선택 시 자유입력
  location: string;             // 면담장소: 자택/집앞/기타
  locationOther: string;
  date: string;
  timeFrom: string;
  timeTo: string;
  companionCount: string;       // 동행자 인원수
  companionNames: string;       // 동행자(직책/이름)
  address: string;
  enrolled: boolean;

  // ─── 초기방문 전용 ───────────────────────────────────────────────
  attachments?: { id: string; name: string; storedPath: string }[];
  sitePhotos?: ({ id: string; name: string; storedPath: string } | null)[]; // 현장 사진 4슬롯

  housingOwnership?: string;       // 소유형태
  housingType?: string;            // 주택유형
  housingCleanliness?: string;     // 청결상태 (단일 선택)
  housingCleanlinessDetail?: string; // 청결상태 "불량" 선택 시 상세 서술
  studyEnvironment?: string[];     // 공부환경 (중복 가능)
  housingPyeong?: string;          // 평수(약)
  housingRoomCount?: string;       // 방 개수
  kitchenLocation?: string;        // 주방: 내부/외부
  bathLocation?: string;           // 욕실: 내부/외부
  toiletLocation?: string;         // 화장실: 내부/외부
  housingNote?: string;            // 특이사항

  // 학생 상세정보(사정 섹션)의 값을 초기값으로 가져오되, 이 방문기록 안에서는 독립적으로 수정 가능
  bedTime?: string;                // 취침시간
  wakeTime?: string;                // 기상시간

  afterSchoolPrimary?: string;     // 방과후 주 이용기관 1순위
  afterSchoolSecondary?: string;   // 2순위
  homeAloneCompanion?: string;     // 자택 체류 시 동반자

  mealRating?: string;             // 식사 해결 방법 평가: 잘함/보통/못함
  mealWeekday?: string;            // 평일 저녁 식사 해결방식
  mealWeekend?: string;            // 주말 식사 해결방식
  mealVacation?: string;           // 방학중 식사 해결방식
  mealWeekdayMenuType?: string;    // 평일 저녁 메뉴형태
  mealWeekendMenuType?: string;    // 주말 메뉴형태
  mealVacationMenuType?: string;   // 방학중 메뉴형태

  familyMood?: string;             // 가정 내 학생의 모습, 표현하는 감정
  familyNeeds?: string[];          // 가족이 원하는 도움 (중복 가능)
  familyNeedsDetail?: string;      // 상세 서술

  visitorOpinion?: string;         // 방문자 의견(종합소견 및 향후계획)

  resultActions?: string[];        // 가정방문 결과 조치사항
  nextVisitDate?: string;          // 추후 재방문 예정일
  noNextVisitPlanned?: boolean;    // 재방문 계획 없음

  // ─── 재방문 전용 ───────────────────────────────────────────────
  revisitPurpose?: string[];       // 재방문 목적 및 점검 사항 (중복 가능)
  revisitPurposeOther?: string;    // '기타' 선택 시 자유입력

  serviceChecks?: { type: string; status: string; reason: string }[]; // 서비스 점검 목록

  changeHousing?: string;          // 가. 주거/위생환경 변화
  changeHousingDetail?: string;
  changeParenting?: string;        // 나. 보호자 양육 태도 및 분위기 변화
  changeParentingDetail?: string;
  changeStudent?: string;          // 다. 학생 생활태도 변화
  changeStudentDetail?: string;
  changeAfterschool?: string;      // 라. 방과후/식사 환경 변화
  changeAfterschoolDetail?: string;

  consultSupportContent?: string;  // 제공 및 지원 내용
  consultInterview?: string;       // 보호자/학생 면담

  goalAchievement?: string;        // 목표 달성도 평가
  futureActions?: string[];        // 향후 조치사항 (중복 가능)
  futureActionReason?: string;     // '개입 변경 및 수정' 이유
  nextVisitPlanDate?: string;      // '차기 재방문 계획' 예정일
  nextVisitPlanReason?: string;    // '차기 재방문 계획' 사유

  // ─── 장기결석 전용 ───────────────────────────────────────────────
  absenceStartDate?: string;       // 무단결석 시작일
  studentResiding?: string;        // 학생 거주 여부: 주소지에 거주하고 있음/거주하지 않음
  homeEnvironmentNote?: string;    // 가정 환경 (방문자가 확인한 가정환경)
  studentInterviewNote?: string;   // 학생 면담 (학생의 신체 발달 등 외관)
  guardianInterviewNote?: string;  // 보호자 면담 (향후 계획)

  absenceReasonHome?: string[];         // 결석사유 - 가사
  absenceReasonHomeOther?: string;
  absenceReasonConduct?: string[];      // 결석사유 - 품행
  absenceReasonConductOther?: string;
  absenceReasonMaladapt?: string[];     // 결석사유 - 부적응
  absenceReasonMaladaptOther?: string;
  absenceReasonEtc?: string[];          // 결석사유 - 기타
  absenceReasonEtcOther?: string;

  longTermResultActions?: string[];     // 가정방문 결과 조치사항
  longTermResultNote?: string;          // 기타 조치사항 기재
}

// ─── 사례회의 ─────────────────────────────────────────────────────────────────

export interface CaseConferenceRecord {
  id: string;
  userId: string;
  date: string;
  kind: '슈퍼비전' | '연수' | '교내 사례회의' | '통합 사례회의';
  sub: string;                     // 슈퍼비전/연수 유형 (구분에 따라 옵션이 다름, 없으면 '')
  // 이 회의가 다루는 대상 학생. 학생 세부정보에서 이 기록을 보여줄 기준이 된다.
  // 참석 여부와는 무관하며(어른들만 모여 학생 얘기를 하는 회의가 대부분),
  // 대상 학생이 없는 유형(연수·슈퍼비전(사업))은 ''.
  subjectStudentId: string;
  participantStudentIds: string[]; // 회의에 실제로 참석한 학생 (없으면 [])
  participantAdults: string[];     // 참여 성인 이름 목록
  topic: string;                   // 안건(회의) / 주제(그 외)
  location: string;
  method: string;                  // 대면/비대면/혼합
  content: string;                 // 협의 내용(회의) / 주요 내용(그 외)
  result: string;                  // 회의 결과(회의) / 업무적용(그 외)
  extra1: string;                  // 관련 공문(회의) / 수퍼바이저·진행자강사명(그 외)
  extra2: string;                  // 관련 기관(회의) / 진행시간(그 외)
  note: string;
}

// ─── 과정기록지 ───────────────────────────────────────────────────────────────

export interface ProcessLogRecord {
  id: string;
  userId: string;
  studentId: string;
  date: string;
  category: string; // 학습 및 진로/문화체험/심리정서/보건의료/생활지원/가족지원/경제지원/지역자원연계/기타
  content: string;   // 서비스지원 및 모니터링 내용
  note: string;
}

// ─── 중간점검(모니터링) ────────────────────────────────────────────────────────

export interface MonitoringRecord {
  id: string;
  userId: string;
  studentId: string;
  round: number;
  date: string;             // 중간점검일
  method: string;           // 대면/비대면
  methodDetail: string;     // 장소 등
  serviceChecks: { service: string; useState: string; reason: string }[];
  evaluation: string;       // 전체 평가
  nextCheckDate: string;
  note: string;             // 모니터링 & 평가 상세 서술
}

// ─── 개별 복무 ────────────────────────────────────────────────────────────────

export interface DutyRecord {
  id: string;
  userId: string;
  date: string;      // YYYY-MM-DD
  type: string;      // 연차|반차(오전)|반차(오후)|조퇴|외출|지각|병가|경조휴가|공가|학습휴가|가족돌봄휴가|출장|기타
  timeFrom?: string; // HH:MM - 조퇴/외출/지각: 시작 시각
  timeTo?: string;   // HH:MM - 조퇴/외출/지각: 종료 시각
  days?: number;     // 병가/경조 등: 일수 (기본 1)
  note: string;
}

export interface DutySetting {
  id: string;
  userId: string;
  year: number;
  annualQuota: number;      // 해당 연도 부여 연차 일수
  workStart?: string;       // HH:MM 출근 시간 (기본 09:00)
  workEnd?: string;         // HH:MM 퇴근 시간 (기본 18:00)
  hireDate?: string;        // YYYY-MM-DD 첫 출근일
  prevServiceDays?: number; // 채용전 근속일수
  childCount?: number;      // 자녀수
  hasYoungChildren?: boolean; // 만4세 미만 자녀 여부
}

// 사용자 정의 휴가 카테고리 (재량휴업일, 학습휴가 등 사용자가 쿼터·이름을 직접 관리하는 유형)
export interface DutyCategory {
  id: string;
  userId: string;
  year: number;
  name: string;   // 카테고리 이름 (= DutyRecord.type 과 매칭)
  quota: number;  // 해당 연도 부여 일수
}