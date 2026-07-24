import type { HomeVisitRecord } from '../types';

export const VISIT_TYPE_OPTIONS: HomeVisitRecord['visitType'][] = ['초기방문', '재방문', '장기결석'];

export const INTERVIEW_TARGET_OPTIONS = ['부', '모', '학생', '조부', '조모', '기타'];

export const VISIT_LOCATION_OPTIONS = ['자택', '집앞', '기타'];

// ─── 초기방문 전용 옵션 ───────────────────────────────────────────────

export const HOUSING_OWNERSHIP_OPTIONS = ['자가', '전세', '월세', '영구임대(LH)', '무상임대(회사)', '기타'];
export const HOUSING_TYPE_OPTIONS = ['아파트', '연립빌라', '다세대주택', '단독주택', '기타(고시원 등)'];
export const HOUSING_CLEANLINESS_OPTIONS = ['양호', '보통', '불량', '곰팡이, 쓰레기더미'];
export const HOUSING_CLEANLINESS_DANGER = ['불량', '곰팡이, 쓰레기더미']; // 빨간색으로 강조 표시
export const STUDY_ENV_OPTIONS = ['독립된 방/책상 있음', '공용 공간 사용', '없음'];
export const STUDY_ENV_DANGER = ['없음'];
export const ROOM_LOCATION_OPTIONS = ['내부', '외부'];

export const AFTER_SCHOOL_OPTIONS = ['지역아동센터', '복지관', '청소년수련관', '학원', '자택', '기타'];
export const HOME_ALONE_COMPANION_OPTIONS = ['조부모', '부모', '형제자매', '친척', '혼자 있음', '기타'];

export const MEAL_OPTIONS = ['지역아동센터', '복지관/수련관', '편의점', '식당', '자택', '기타'];
export const MEAL_TYPE_OPTIONS = ['일반 가정식', '인스턴트/편의점식', '배달음식', '기타'];

export const FAMILY_NEEDS_OPTIONS = [
  '돌봄 및 학습연계(방과후돌봄,기초학습지도)',
  '경제지원(장학금, 의료비, 긴급생계비, 생필품, 난방용품, 도시락 등)',
  '가족 관계 회복(가족 단위 심리치료, 가족캠프)',
  '심리·정서상담(학생의 우울,불안,분노 조절_개인상담)',
  '부모 양육 코칭(사춘기 자녀 대화법, 양육태도 등에 대한 부모상담/교육)',
  '특별히 바라는 점 없음',
];

export const INITIAL_RESULT_ACTION_OPTIONS = ['사례관리 대상 등록 추천', '교내외 긴급지원 신청(식비, 장학금, 생필품 등)', '외부 기관 연계'];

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

  housingOwnership: '', housingType: '', housingCleanliness: [], studyEnvironment: [],
  housingPyeong: '', housingRoomCount: '', housingRoomDetail: '',
  kitchenLocation: '', bathLocation: '', toiletLocation: '', housingNote: '',

  afterSchoolPrimary: '', afterSchoolSecondary: '', homeAloneCompanion: '',

  mealWeekday: '', mealWeekend: '', mealVacation: '', mealType: '',

  familyMood: '', familyNeeds: [], familyNeedsDetail: '',

  visitorOpinion: '',

  resultActions: [], nextVisitDate: '', noNextVisitPlanned: false,
};
