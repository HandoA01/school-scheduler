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

  assessmentType: '나형',
  assessIndividual: '', assessFamily: '', assessSchoolLife: '', assessCommunity: '',
  assessStudentStrength: '', assessEnvResource: '', assessSummary: '',
  assessNeededSupport: [], assessNeededSupportOther: '',
  assessFutureAction: '', assessDate: '', assessAuthor: '',
});

// ─── 사정Assessment - 2. 의뢰 및 접수 경위 상수 ───────────────────────────────

export const REFERRAL_PATH_OPTIONS = ['자체발굴', '담임교사', '보호자', '외부기관', '자발적 방문', '기타'];

// ─── 사정Assessment - 3. 가족 및 방과후 생활 상수 ─────────────────────────────

export const MEAL_RATING_OPTIONS = ['잘함', '보통', '못함'];

export const ASSESS_MEAL_METHOD_OPTIONS = ['외부기관 해결', '가정 내 식사', '굶거나 간식대체', '기타'];
export const ASSESS_MEAL_MENU_OUTSIDE_OPTIONS = ['지역아동센터', '복지관/복지회관', '청소년수련관', '기타'];
export const ASSESS_MEAL_MENU_HOME_OPTIONS = ['일반 가정식', '인스턴트/편의점식', '배달음식', '기타'];

export const ASSESS_AFTER_SCHOOL_OPTIONS = ['지역아동센터', '복지관', '청소년 수련관', '학원', '자택', '기타'];
export const ASSESS_HOME_ALONE_COMPANION_OPTIONS = ['조부모', '부모', '형제/자매', '친척', '혼자 있음', '기타'];

// ─── 사정Assessment - 4. 종합 사정(나형) 상수 ─────────────────────────────────

export const ASSESSMENT_TYPE_OPTIONS = ['가형', '나형'] as const;

export const NEEDED_SUPPORT_OPTIONS = [
  '학습 및 교육지원', '문화, 진로체험', '심리정서(상담및치료)', '보건의료(안경,치과,진료)',
  '일상생활지원(생필품,의료,식사)', '경제지원(긴급복지,장학금)', '방과후 돌봄', '가족지원(복지관 의뢰 및 연계)', '기타',
];

export const ASSESS_FUTURE_ACTION_OPTIONS = ['사례회의 개최', '가정방문 필요', '별도 조치 불요'];

export const BOTTOM_TABS = ['소견 및 의견', '상담내역', '과정기록', '프로그램', '가족관계', '가정상황', '가정방문', '진급정보'] as const;
export type BottomTab = (typeof BOTTOM_TABS)[number];

// ─── StudentList 컬럼 정의 ────────────────────────────────────────────────────

export interface ColDef {
  key: string; label: string; group?: string; groupColor?: string; always?: boolean;
}

export const ALL_COLS: ColDef[] = [
  { key: 'grade',         label: '학년',           always: true },
  { key: 'cls',           label: '반',             always: true },
  { key: 'num',           label: '번호',           always: true },
  { key: 'name',          label: '성명',           always: true },
  { key: 'gender',        label: '성별' },
  { key: 'manageType',    label: '관리유형' },
  { key: 'householdQual', label: '가구자격' },
  { key: 'incomeRatio',   label: '중위소득\n(%)' },
  { key: 'welfare_생계',  label: '생계',    group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_의료',  label: '의료',    group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_주거',  label: '주거',    group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_교육',  label: '교육',    group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_한부모', label: '한부모', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_차상위', label: '차상위', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_학교장', label: '학교장', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_국가유형', label: '국가유형', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_다문화', label: '다문화', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_조손',  label: '조손가정', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_특수',  label: '특수교육', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'welfare_기타',  label: '기타대상', group: '교육복지', groupColor: '#dbeafe' },
  { key: 'risk_미달',     label: '3RS',        group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_정서',     label: '정서/행동',  group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_스마트폰', label: '스마트폰',   group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_인터넷',   label: '인터넷',     group: '위기군', groupColor: '#dcfce7' },
  { key: 'risk_가족수',   label: '가족명수' },
  { key: 'siblings',      label: '교내 형제/자매' },
  { key: 'scholarship',   label: '장학금' },
  { key: 'programCount',  label: '프로그램\n참여수' },
  { key: 'afterSchool',   label: '방과후\n활동' },
  { key: 'homeVisit',     label: '가정방문' },
  { key: 'summary',       label: '현황요약' },
];

