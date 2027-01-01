import type { Student } from '../types';

// 가구자격 분류 규칙 - 학생세부정보/학생목록/통계에서 같은 기준을 쓰도록 한 곳에 모아둔다.
// "생계"가 체크되어 있으면 생계로, 없으면 다음 우선순위로 내려가는 식.
// 우선순위: 생계 > 의료 > 주거 > 교육 > 한부모 > 차상위 > 중위60%이하 > 학교장 > 잠재적지원대상 > 일반
export function isQualified60(s: Student): boolean {
  const r = parseFloat(s.incomeRatio || '');
  return !isNaN(r) && r <= 60;
}

// 법정 대상자(생계/의료/주거/교육/한부모/차상위/중위60%이하) 여부
export function isLegallyQualified(s: Student): boolean {
  return !!(s.welfare_생계 || s.welfare_의료 || s.welfare_주거 || s.welfare_교육 || s.welfare_한부모 || s.welfare_차상위 || isQualified60(s));
}

function hasNonLegalWelfare(s: Student): boolean {
  return !!(s.welfare_국가유형 || s.welfare_다문화 || s.welfare_조손 || s.welfare_특수 || s.welfare_기타 ||
    s.welfare_다자녀 || s.welfare_탈북 || s.welfare_소년소녀 || s.welfare_보훈대상 || s.welfare_난민 || s.welfare_위탁 || s.welfare_외국인);
}

// 엑셀 "가구자격" 열의 원문 글자를 최우선으로 본다 (예: "생계급여수급자"처럼 글자에 "생계"가 들어있으면 생계).
// 체크박스 가져오기가 실패했거나 아예 없는 파일에서도 이 텍스트만으로 분류가 되도록 하기 위함.
// "중위소득"은 퍼센티지와 무관하게 그대로 "중위소득"으로 표시한다 (몇 %인지는 통계 계산에서 별도로 따진다).
const HOUSEHOLD_QUAL_TEXT_KEYWORDS = ['생계', '의료', '주거', '교육', '한부모', '차상위', '중위소득', '학교장'];

export function computeHouseholdQualLabel(s: Student): string {
  const text = s.householdQual || '';
  // "담임추천"은 "학교장추천"과 같은 것으로 취급한다.
  if (text.includes('담임')) return '학교장';
  for (const k of HOUSEHOLD_QUAL_TEXT_KEYWORDS) {
    if (text.includes(k)) return k;
  }

  // 텍스트에서 못 찾으면 생계/의료 등 체크박스 기준으로 보조 판정
  if (s.welfare_생계) return '생계';
  if (s.welfare_의료) return '의료';
  if (s.welfare_주거) return '주거';
  if (s.welfare_교육) return '교육';
  if (s.welfare_한부모) return '한부모';
  if (s.welfare_차상위) return '차상위';
  if (isQualified60(s)) return '60%이하';
  if (s.welfare_학교장) return '학교장';
  const legalQualified = isLegallyQualified(s);
  if (!legalQualified && hasNonLegalWelfare(s)) return '잠재적';
  if (!legalQualified && !hasNonLegalWelfare(s)) return '일반';
  return '';
}

// 대상구분 '대상' (#740): 가구자격이나 지원 항목이 하나라도 있는 학생. 학생 목록의 기본 필터가 이걸로 걸린다
export const isTargetStudent = (s: Student) => computeHouseholdQualLabel(s) !== '일반';
