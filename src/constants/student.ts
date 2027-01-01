import type { GradeInfo, StudentDetailExtra } from '../types';

// ─── StudentFormModal 상수 ────────────────────────────────────────────────────

export const EMPTY_GRADE_INFO: GradeInfo = {
  class: null, number: null,
  householdQualification: '', caseManagement: false,
  contact: '', guardianPhone: '', studentPhone: '',
  zipCode: '', address: '', riskLevel: '', strengths: '',
  difficulties: '', scholarships: '', opinion: '', memo: '',
  teacher: '', role: '',
};

// 사례관리 학생 여부: 학생세부정보에서 사례관리 담당(W'er/Agt/PM)을 고르면 role에 저장된다.
// caseManagement는 예전 항목이라 지금은 켜는 화면이 없지만, 옛 데이터를 위해 같이 본다.
export const isCaseManaged = (gi?: { role?: string; caseManagement?: boolean } | null) => !!(gi?.role || gi?.caseManagement);

// ─── StudentDetail 상수 ───────────────────────────────────────────────────────

export const EMPTY_DETAIL = (): StudentDetailExtra => ({
  photoPath: '', scholarshipCount: '',
  statusTags: [], welfareServices: [], migrationCountry: '', siblingRefs: [],
  familyEnvType: '', familyEnvSub: '',
  bedTime: '', wakeTime: '',
  meal: {
    semester: { breakfast: false, lunch: false, dinner: false },
    vacation: { breakfast: false, lunch: false, dinner: false },
    methodSemester: '', methodVacation: '',
  },
  familyMembers: [], housingEnv: '', familyMemo: '', homeVisitFiles: [],
  schoolLife: '', schoolMemo: '', schoolOpinion: '', afterSchoolTags: [],
  schoolAttendance: '', schoolDisciplinary: '', schoolPeerRelation: '', schoolAcademicAchievement: '',
  closeFriends: '', schoolLifeSatisfaction: 0, schoolLifeSatisfactionReason: '',
  desiredProgram1: '', desiredProgram2: '', desiredProgram3: '', futureGoal: '', hobby: '',
  afterSchool1Type: '', afterSchool1Detail: '', afterSchool2Type: '', afterSchool2Detail: '', afterSchool3Type: '', afterSchool3Detail: '',
  welfareOpinion: '', teacherOpinion: '', note: '',
  noteUpdatedAt: '', familyUpdatedAt: '', welfareOpinionUpdatedAt: '', teacherOpinionUpdatedAt: '', schoolOpinionUpdatedAt: '',

  assessReferralPath: [], assessReferralPathOther: '',
  assessChiefComplaint: '',
  assessPriorSupportStatus: '',
  assessPriorSupportSchoolCounsel: false, assessPriorSupportSchoolCounselDetail: '',
  assessPriorSupportSchoolProgram: false, assessPriorSupportSchoolProgramDetail: '',
  assessPriorSupportSpecialistTreatment: false, assessPriorSupportSpecialistTreatmentDetail: '',
  assessPriorSupportEmergencyWelfare: false, assessPriorSupportEmergencyWelfareDetail: '',

  assessMealRating: '',
  assessMealWeekday: '', assessMealWeekend: '', assessMealVacation: '',
  assessMealWeekdayMenuType: '', assessMealWeekendMenuType: '', assessMealVacationMenuType: '',
  assessAfterSchoolPrimary: '', assessAfterSchoolSecondary: '', assessHomeAloneCompanion: '',

  assessmentType: '가형',
  assessIndividual: '', assessFamily: '', assessSchoolLife: '', assessCommunity: '',
  assessStudentStrength: '', assessEnvResource: '', assessSummary: '',

  assessAAttendance: '', assessAPeerRelation: '', assessADisciplinary: '', assessAAcademic: '',
  assessAPsychTest: [], assessAPsychTestOther: '',
  assessADifficulty: [], assessADifficultyOther: '',
  assessASchoolLifeContent: '',
  assessAFamilyIssue: [], assessAFamilyIssueOther: '',
  assessAWelfareNeed: [], assessAWelfareNeedOther: '',
  assessAFamilyContent: '',
  assessAStudentStrength: [], assessAStudentStrengthContent: '',
  assessAEnvResource: [], assessAEnvResourceOther: '', assessAEnvResourceContent: '',
  assessASummary: '',

  assessNeededSupport: [], assessNeededSupportOther: '',
  assessFutureAction: '', assessDate: '', assessAuthor: '',

  planConsentGuardian: '', planConsentStudent: '', planAttachments: [], schoolAttachments: [],
  planStatus: '진행중', planLongTermGoal: '', planPeriod: '',
  planGoals: [{ shortGoal: '', actionPlan: '', agency: '', cycle: '' }, { shortGoal: '', actionPlan: '', agency: '', cycle: '' }, { shortGoal: '', actionPlan: '', agency: '', cycle: '' }],
  processLogStatus: '진행중', caseConfProgress: '',

  caseStatus: '진행중', closeDate: '', closeInitialDate: '', closeReason: '', closeReasonDetail: '',
  closeGoalAchievements: [{ achievement: '', note: '' }, { achievement: '', note: '' }, { achievement: '', note: '' }],
  closeSummary: '',
});

// ─── 학교 영역 상수 ───────────────────────────────────────────────────────────

export const SCHOOL_ATTENDANCE_OPTIONS = ['정상', '지각/결석'];
export const SCHOOL_DISCIPLINARY_OPTIONS = ['있음', '없음'];
export const SCHOOL_PEER_RELATION_OPTIONS = ['좋음', '보통', '모름'];
export const SCHOOL_ACADEMIC_OPTIONS = ['우수', '보통', '노력요함'];

// ─── 사정Assessment - 2. 의뢰 및 접수 경위 상수 ───────────────────────────────

export const REFERRAL_PATH_OPTIONS = ['자체발굴', '담임교사', '보호자', '외부기관', '자발적 방문', '기타'];

// ─── 사정Assessment - 3. 가족 및 방과후 생활 상수 ─────────────────────────────

export const MEAL_RATING_OPTIONS = ['잘함', '보통', '못함'];

export const ASSESS_MEAL_METHOD_OPTIONS = ['외부기관 해결', '가정 내 식사', '굶거나 간식대체', '기타'];
export const ASSESS_MEAL_MENU_OUTSIDE_OPTIONS = ['지역아동센터', '복지관/복지회관', '청소년수련관', '기타'];
export const ASSESS_MEAL_MENU_HOME_OPTIONS = ['일반 가정식', '인스턴트/편의점식', '배달음식', '기타'];

export const ASSESS_AFTER_SCHOOL_OPTIONS = ['지역아동센터', '복지관', '청소년 수련관', '학원', '자택', '기타'];
export const ASSESS_HOME_ALONE_COMPANION_OPTIONS = ['조부모', '부모', '형제/자매', '친척', '혼자 있음', '기타'];

// ─── 사정Assessment - 4. 종합 사정(가형) 상수 ─────────────────────────────────

export const ASSESS_A_ATTENDANCE_OPTIONS = ['잘함', '잦은 결석/지각'];
export const ASSESS_A_PEER_RELATION_OPTIONS = ['잘함', '보통', '못함'];
export const ASSESS_A_DISCIPLINARY_OPTIONS = ['유', '무'];
export const ASSESS_A_ACADEMIC_OPTIONS = ['우수', '보통', '교과부진', '기초학력부진', '3RS 미도달'];
export const ASSESS_A_PSYCH_TEST_OPTIONS = ['정서행동 문제', '스마트폰 중독', '인터넷 중독', '기타'];
export const ASSESS_A_DIFFICULTY_OPTIONS = [
  '자해·자살시도', '음주·흡연·약물', '가출·도벽', 'ADHD', '이성문제',
  '내재화 문제 (우울·불안·자아존중감 저하 등)', '의사소통 부족', '무기력', '애정결핍',
  '외현화 문제 (분노·공격·폭력성 등)', '사회성 부족', '기타',
];
export const ASSESS_A_FAMILY_ISSUE_OPTIONS = ['가족갈등', '학대(방임)', '가정폭력', '식습관불량', '기타'];
export const ASSESS_A_WELFARE_NEED_OPTIONS = [
  '생계비(기초생계 유지 관련)', '주거비(월세, 전기세, 난방비 등)', '의료비(상담 및 치료)',
  '교육비(학원 및 교재)', '기타 긴급비',
];
export const ASSESS_A_STUDENT_STRENGTH_OPTIONS = ['회복탄력성 및 낙관성', '문제 해결 의지', '성실성 및 책임감', '공감 및 경청능력', '고마움 표현'];
export const ASSESS_A_ENV_RESOURCE_OPTIONS = ['보호자의 긍정적 태도', '담임교사의 적극적 도움', '지역기관의 지원', '주변이웃의 협조', '기타'];

// ─── 사정Assessment - 4. 종합 사정(나형) 상수 ─────────────────────────────────

export const ASSESSMENT_TYPE_OPTIONS = ['가형', '나형'] as const;

export const NEEDED_SUPPORT_OPTIONS = [
  '학습 및 교육지원', '문화, 진로체험', '심리정서(상담및치료)', '보건의료(안경,치과,진료)',
  '일상생활지원(생필품,의료,식사)', '경제지원(긴급복지,장학금)', '방과후 돌봄', '가족지원(복지관 의뢰 및 연계)', '기타',
];

export const ASSESS_FUTURE_ACTION_OPTIONS = ['사례회의 개최', '가정방문 필요', '별도 조치 불요'];

export const BOTTOM_TABS = ['소견 및 의견', '상담내역', '과정기록', '프로그램', '가족관계', '가정상황', '가정방문', '진급정보'] as const;
export type BottomTab = (typeof BOTTOM_TABS)[number];

// ─── 관리유형(W'er/기관연계/프로그램관리) 뱃지 ─────────────────────────────────
// 조건검색 버튼, 학생목록 표의 관리유형 열 등 여러 곳에서 같은 색상/약칭을 쓰기 위해 한 곳에 모아둔다.

export const MANAGE_TYPE_OPTIONS: {
  key: 'wer' | 'agt' | 'pm';
  badge: string;        // 작은 뱃지에 들어가는 약칭 (W'er / A.M / P.M)
  label: string;        // 뱃지 옆에 붙는 설명 라벨
  filterColor: string;  // 뱃지 글자/버튼 테두리 색
  filterBg: string;     // 뱃지/버튼의 연한 배경색
  match: (manageType: string) => boolean;
}[] = [
  { key: 'wer', badge: "W'er", label: '교육복지사 관리', filterColor: '#4F5FE0', filterBg: '#e8eafd', match: mt => mt.includes("W'er") || mt === 'W' },
  { key: 'agt', badge: 'A.M',  label: '기관연계 관리',   filterColor: '#8a6d3b', filterBg: '#f5efe3', match: mt => mt.includes('Agt') || mt.includes('기관연계') },
  { key: 'pm',  badge: 'P.M',  label: '프로그램 관리',   filterColor: 'var(--text)', filterBg: '#eef0f2', match: mt => mt.includes('PM') || mt.includes('프로그램') },
];

// ─── StudentList 컬럼 정의 ────────────────────────────────────────────────────

export interface ColDef {
  key: string; label: string; group?: string; groupColor?: string; always?: boolean;
}

export const ALL_COLS: ColDef[] = [
  { key: 'seq',            label: '순번',           always: true },
  { key: 'grade',         label: '학년',           always: true },
  { key: 'cls',           label: '반',             always: true },
  { key: 'name',          label: '성명',           always: true },
  { key: 'gender',        label: '성별' },
  { key: 'manageType',    label: '관리유형' },
  { key: 'householdQual', label: '가구자격' },
  { key: 'incomeRatio',   label: '중위소득\n(%)' },
  // 수급자 - 법정 자격
  { key: 'welfare_생계',   label: '생계',   group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_의료',   label: '의료',   group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_주거',   label: '주거',   group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_교육',   label: '교육',   group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_한부모', label: '한부모', group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_차상위', label: '차상위', group: '수급자', groupColor: 'var(--blue-100)' },
  { key: 'welfare_학교장', label: '학교장', group: '수급자', groupColor: 'var(--blue-100)' },
  // 유형별 현황(중복체크) - 라벨은 양식을 따르고 필드명은 기존 것을 그대로 쓴다.
  // 조부모=조손가정 / 유공=국가유공 / 보훈=보훈대상자 /
  // 여기의 한부모는 가정형태(welfare_한부모가정)로, 위 수급자 줄의 법정 한부모급여와 별개다.
  { key: 'welfare_위탁',      label: '위탁',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_조손',      label: '조손',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_한부모가정', label: '한부모',   group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_탈북',      label: '탈북',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_난민',      label: '난민',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_다문화',    label: '다문화',   group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_외국인',    label: '외국인',   group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_국가유형',  label: '유공자',   group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_보훈대상',  label: '보훈',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_특수',      label: '특수',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_다자녀',    label: '다자녀',   group: '유형별현황', groupColor: 'var(--blue-100)' },
  { key: 'welfare_기타',      label: '기타',     group: '유형별현황', groupColor: 'var(--blue-100)' },
  // 학습 정서 행동 위기군
  { key: 'risk_기초학력', label: '기초',       group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_미달',     label: '3RS',        group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_정서',     label: '정서',       group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_스마트폰', label: '휴대폰',     group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_인터넷',   label: '인터넷',     group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_가족수',   label: '가족명수' },
  { key: 'siblings',      label: '교내 형제/자매' },
  { key: 'scholarship',   label: '장학금' },
  { key: 'programCount',  label: '프로그램\n참여수' },
  { key: 'afterSchool',   label: '방과후\n활동' },
  { key: 'homeVisit',     label: '가정방문' },
  { key: 'summary',       label: '현황요약' },
];


// 방과후 활동(보호) 이용 요일
export const WEEKDAYS = ['월', '화', '수', '목', '금'];

// 방과후 활동 한 줄 요약: 'OO지역아동센터(월·수), 자택(금)'. 기관명이 없으면 종류, 자택은 '자택'
export function afterSchoolSummary(d?: Partial<StudentDetailExtra>): string {
  if (!d) return '';
  return ([1, 2, 3] as const).map(n => {
    const type = d[`afterSchool${n}Type`] ?? '';
    const place = type === '자택' ? '자택' : (d[`afterSchool${n}Detail`] || type);
    const days = d[`afterSchool${n}Days`] ?? [];
    return place ? `${place}${days.length ? `(${days.join('·')})` : ''}` : '';
  }).filter(Boolean).join(', ');
}
