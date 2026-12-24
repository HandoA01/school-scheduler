// 학교명 비교/매칭(인수인계 등)이 깨지지 않도록, 저장 시점에 공백 차이를 무시하고
// "학교"가 빠진 채로 입력된 경우(예: "클로드" → "클로드학교") 자동으로 붙여준다.
// 가입 시 학교명 칸에 'OO교육지원청'·'OO교육청'을 적으면 교육청 계정 (어드민이 승인 때 확인)
export const isOfficeName = (name: string) => /교육(지원)?청$/.test(name.replace(/\s+/g, ''));

export function normalizeSchool(school: string): string {
  const noSpaces = school.replace(/\s+/g, '');
  if (!noSpaces || noSpaces.endsWith('학교') || isOfficeName(noSpaces)) return noSpaces;
  return `${noSpaces}학교`;
}

// 초등학교는 6학년, 그 외(중·고)는 3학년까지 — 학교명("OO초", "OO초등학교")으로 판단
export function gradeCountOf(school: string): number {
  return /초(등)?학교$/.test(normalizeSchool(school)) ? 6 : 3;
}

// 지역 공유자원처럼 같은 시(지역) 사용자끼리 데이터를 공유할 때, 공백 차이로 다른 그룹으로
// 갈라지지 않도록 저장/조회 양쪽에서 항상 이 함수를 거친 값으로 비교한다.
export function normalizeRegion(region: string): string {
  return region.replace(/\s+/g, '');
}

// 지역공유자원 소재지 - "중원"이라고만 입력해도 "중원구"로, 공백 차이도 무시하고 저장한다 (normalizeSchool과 같은 패턴)
export function normalizeDistrictGu(gu: string): string {
  const noSpaces = gu.replace(/\s+/g, '');
  if (!noSpaces || noSpaces.endsWith('구')) return noSpaces;
  return `${noSpaces}구`;
}

export function normalizeDistrictDong(dong: string): string {
  const noSpaces = dong.replace(/\s+/g, '');
  if (!noSpaces || noSpaces.endsWith('동')) return noSpaces;
  return `${noSpaces}동`;
}
