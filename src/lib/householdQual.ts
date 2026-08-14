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

export function computeHouseholdQualLabel(s: Student): string {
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
