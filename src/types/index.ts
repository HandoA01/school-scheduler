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
  region?: string;
  email?: string;
  id: string;
  role: string;
  approved: boolean;
  expiresAt?: string;
}

export interface Schedule {
  id: string;
  title: string;
  date: string;
  category: Category;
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
  // 학생상세 페이지 - 재학 상태 (없으면 enrolled로부터 유추)
  enrollStatus?: '전학' | '유예' | '재학';
  // 학습·정서·행동 위기군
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
  familyEnvType: '한부모' | '조손' | '일반' | '기타' | '';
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
  welfareOpinion: string;
  teacherOpinion: string;
  note: string;
  noteUpdatedAt: string;
  familyUpdatedAt: string;
  welfareOpinionUpdatedAt: string;
  teacherOpinionUpdatedAt: string;
  schoolOpinionUpdatedAt: string;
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
  relations: string[];
  count: string;
  targetDetail: string;
  method: string;
  counselingType: string;
  category: string;
  subCategory: string;
  content: string;
  note: string;
  enrolled: boolean;
}