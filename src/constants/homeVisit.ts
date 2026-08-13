import type { HomeVisitRecord } from '../types';
import {
  MEAL_RATING_OPTIONS, ASSESS_MEAL_METHOD_OPTIONS, ASSESS_MEAL_MENU_OUTSIDE_OPTIONS, ASSESS_MEAL_MENU_HOME_OPTIONS,
  ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
} from './student';

// 학생 상세정보(사정 섹션)와 같은 선택지를 써야, 학생 데이터로 초기값을 채웠을 때 값이 그대로 매칭된다.
export {
  MEAL_RATING_OPTIONS, ASSESS_MEAL_METHOD_OPTIONS, ASSESS_MEAL_MENU_OUTSIDE_OPTIONS, ASSESS_MEAL_MENU_HOME_OPTIONS,
  ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
};

export const VISIT_TYPE_OPTIONS: HomeVisitRecord['visitType'][] = ['초기방문', '재방문', '장기결석'];

export const INTERVIEW_TARGET_OPTIONS = ['부', '모', '학생', '조부', '조모', '기타'];

export const VISIT_LOCATION_OPTIONS = ['자택', '집앞', '기타'];

// ─── 초기방문 전용 옵션 ───────────────────────────────────────────────

export const HOUSING_OWNERSHIP_OPTIONS = ['자가', '전세', '월세', '영구임대(LH)', '무상임대(회사)', '기타'];
export const HOUSING_TYPE_OPTIONS = ['아파트', '연립빌라', '다세대주택', '단독주택', '기타(고시원 등)'];
export const HOUSING_CLEANLINESS_OPTIONS = ['양호', '보통', '불량'];
export const HOUSING_CLEANLINESS_DANGER = ['불량']; // 빨간색으로 강조 표시, 선택 시 상세 입력칸 노출
export const STUDY_ENV_OPTIONS = ['독립된 방/책상 있음', '공용 공간 사용', '없음'];
export const STUDY_ENV_DANGER = ['없음'];
export const ROOM_LOCATION_OPTIONS = ['내부', '외부'];

export const FAMILY_NEEDS_OPTIONS = [
  '돌봄 및 학습연계(방과후돌봄,기초학습지도)',
  '경제지원(장학금, 의료비, 긴급생계비, 생필품, 난방용품, 도시락 등)',
  '가족 관계 회복(가족 단위 심리치료, 가족캠프)',
  '심리·정서상담(학생의 우울,불안,분노 조절_개인상담)',
  '부모 양육 코칭(사춘기 자녀 대화법, 양육태도 등에 대한 부모상담/교육)',
  '특별히 바라는 점 없음',
];

export const INITIAL_RESULT_ACTION_OPTIONS = ['사례관리 대상 등록 추천', '교내외 긴급지원 신청(식비, 장학금, 생필품 등)', '외부 기관 연계'];

// ─── 재방문 전용 옵션 ─────────────────────────────────────────────────

export const REVISIT_PURPOSE_OPTIONS = ['연계 서비스/지원물품 제공 및 점검', '주거환경 개선 현황 확인', '보호자 상담 및 양육 지렛대 역할 강화', '모니터링 및 변화 관찰', '기타'];

export const SERVICE_TYPE_OPTIONS = ['지아센', '복지관', '수련관', '병원치료', '심리상담', '기타'];
export const SERVICE_STATUS_OPTIONS = ['적극 이용 중', '불규칙적 이용', '이용중단', '거부'];

export const CHANGE_HOUSING_OPTIONS = ['현저히 개선', '변화없음', '악화됨'];
export const CHANGE_PARENTING_OPTIONS = ['협조 및 양육태도 개선', '변화없음', '비협조 심화'];
export const CHANGE_STUDENT_OPTIONS = ['등교/학업태도 향상', '정서적 안정', '변화없음'];
export const CHANGE_AFTERSCHOOL_OPTIONS = ['크게 개선 됨', '약간 개선 됨', '변화없음', '오히려 악화'];

export const GOAL_ACHIEVEMENT_OPTIONS = ['상 (80% 이상)', '중 (80%~50%)', '하 (50%미만)'];
export const FUTURE_ACTION_OPTIONS = ['서비스 유지', '사례 종결 논의', '개입 변경 및 수정', '차기 재방문 계획'];

// ─── 장기결석 전용 옵션 ───────────────────────────────────────────────

export const RESIDING_OPTIONS = ['주소지에 거주하고 있음', '주소지에 거주하지 않음'];

export const ABSENCE_REASON_HOME_OPTIONS = ['경제사정', '가정불화', '주거불안정', '기타'];
export const ABSENCE_REASON_CONDUCT_OPTIONS = ['폭행(가해)·절도 등', '이성교제', '기타'];
export const ABSENCE_REASON_MALADAPT_OPTIONS = ['엄격한 교칙 등', '학습부진/학업기피', '인간관계악화', '기타'];
export const ABSENCE_REASON_ETC_OPTIONS = ['미인정 해외출국', '가출', '행방불명', '대안교육', '종교', '방송활동', '기타'];

export const LONG_TERM_RESULT_ACTION_OPTIONS = [
  '소재/안전이 파악되지 않거나 아동학대 징후가 보여 경찰에 수사 의뢰',
  '출석독려',
];

export const EMPTY_HOME_VISIT_FORM: Omit<HomeVisitRecord, 'id' | 'userId'> = {
  visitType: '초기방문',
  studentName: '', grade: '', classNum: '', number: '',
  purpose: '', studentPhone: '', guardianPhone: '',
  interviewTargets: [], interviewTargetOther: '',
  location: '', locationOther: '',
  date: '', timeFrom: '', timeTo: '',
  companionCount: '', companionNames: '',
  address: '', enrolled: true,

  attachments: [],
  sitePhotos: [null, null, null, null],

  housingOwnership: '', housingType: '', housingCleanliness: '', housingCleanlinessDetail: '', studyEnvironment: [],
  housingPyeong: '', housingRoomCount: '',
  kitchenLocation: '', bathLocation: '', toiletLocation: '', housingNote: '',

  bedTime: '', wakeTime: '',

  afterSchoolPrimary: '', afterSchoolSecondary: '', homeAloneCompanion: '',

  mealRating: '', mealWeekday: '', mealWeekend: '', mealVacation: '',
  mealWeekdayMenuType: '', mealWeekendMenuType: '', mealVacationMenuType: '',

  familyMood: '', familyNeeds: [], familyNeedsDetail: '',

  visitorOpinion: '',

  resultActions: [], nextVisitDate: '', noNextVisitPlanned: false,

  revisitPurpose: [], revisitPurposeOther: '',
  serviceChecks: [{ type: '', status: '', reason: '' }],
  changeHousing: '', changeHousingDetail: '',
  changeParenting: '', changeParentingDetail: '',
  changeStudent: '', changeStudentDetail: '',
  changeAfterschool: '', changeAfterschoolDetail: '',
  consultSupportContent: '', consultInterview: '',
  goalAchievement: '', futureActions: [], futureActionReason: '',
  nextVisitPlanDate: '', nextVisitPlanReason: '',

  absenceStartDate: '', studentResiding: '',
  homeEnvironmentNote: '', studentInterviewNote: '', guardianInterviewNote: '',
  absenceReasonHome: [], absenceReasonHomeOther: '',
  absenceReasonConduct: [], absenceReasonConductOther: '',
  absenceReasonMaladapt: [], absenceReasonMaladaptOther: '',
  absenceReasonEtc: [], absenceReasonEtcOther: '',
  longTermResultActions: [], longTermResultNote: '',
};
