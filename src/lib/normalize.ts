// 학교명 비교/매칭(인수인계 등)이 깨지지 않도록, 저장 시점에 공백 차이를 무시하고
// "학교"가 빠진 채로 입력된 경우(예: "클로드" → "클로드학교") 자동으로 붙여준다.
export function normalizeSchool(school: string): string {
  const noSpaces = school.replace(/\s+/g, '');
  if (!noSpaces || noSpaces.endsWith('학교')) return noSpaces;
  return `${noSpaces}학교`;
}
