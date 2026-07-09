// 학년 > 반 > 번호 > 이름 순으로 정렬하는 공통 비교 함수.
// 필드명이 표마다 달라서(grade/cls/num, grade/classNum/number 등) pick 함수로 매핑해서 사용한다.

export interface GradeClsNumName {
  grade: string;
  cls: string;
  num?: string;
  name: string;
}

export const compareGradeClsNumName = (a: GradeClsNumName, b: GradeClsNumName): number => {
  const grade = (Number(a.grade) || 0) - (Number(b.grade) || 0);
  if (grade !== 0) return grade;
  const cls = (Number(a.cls) || 0) - (Number(b.cls) || 0);
  if (cls !== 0) return cls;
  const num = (Number(a.num) || 0) - (Number(b.num) || 0);
  if (num !== 0) return num;
  return a.name.localeCompare(b.name, 'ko');
};

export const byGradeClsNumName = <T,>(pick: (item: T) => GradeClsNumName) =>
  (a: T, b: T) => compareGradeClsNumName(pick(a), pick(b));
