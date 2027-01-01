import type { DateRange } from '../types';

// 학교의 한 해 = 학년도: 3월 1일 ~ 다음 해 2월 말일. 1~2월은 지난 학년도에 속한다
export const currentSchoolYear = (d = new Date()) => (d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1);

export const schoolYearRange = (year = currentSchoolYear()): DateRange => ({
  startYear: year, startMonth: 3, startDay: 1,
  endYear: year + 1, endMonth: 2, endDay: new Date(year + 1, 2, 0).getDate(), // 2월 말일 (윤년이면 29일)
});
