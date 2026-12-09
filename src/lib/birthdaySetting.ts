// 달력의 지원 대상 학생 생일 표시 설정 (켜기/끄기, 형광펜 색). 이 PC(localStorage)에 저장한다
export interface BirthdaySetting { show: boolean; color: string }

// 6칸 × 4줄. 사용자가 고르는 구분색이라 테마 토큰을 쓰지 않는다
export const BIRTHDAY_COLORS = [
  '#ad1457', '#f4511e', '#e4c441', '#0b8043', '#3f51b5', '#8e24aa',
  '#d81b60', '#ef6c00', '#c0ca33', '#009688', '#7986cb', '#795548',
  '#d50000', '#f09300', '#7cb342', '#039be5', '#b39ddb', '#616161',
  '#e67c73', '#f6bf26', '#33b679', '#4285f4', '#9e69af', '#a79b8e',
];
const DEFAULT: BirthdaySetting = { show: true, color: '#039be5' }; // 하늘색
const KEY = 'calendar-birthday';

export function loadBirthdaySetting(): BirthdaySetting {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      show: typeof saved.show === 'boolean' ? saved.show : DEFAULT.show,
      color: BIRTHDAY_COLORS.includes(saved.color) ? saved.color : DEFAULT.color,
    };
  } catch { return DEFAULT; }
}

export const saveBirthdaySetting = (s: BirthdaySetting) => localStorage.setItem(KEY, JSON.stringify(s));

// 형광펜 바탕: 고른 색을 옅게 (끝 두 자리 = 투명도 약 22%)
export const birthdayHighlight = (color: string) => `${color}38`;
