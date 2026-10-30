import { create } from 'zustand';
import { gradeCountOf } from '../lib/normalize';

// 로그인한 교사의 학교명 — 학년 선택지(초등 6학년, 중·고 3학년)를 모든 화면에서 같게 쓰려고 App이 채워둔다.
interface SchoolStore { school: string; setSchool: (school: string) => void }

export const useSchoolStore = create<SchoolStore>((set) => ({
  school: '',
  setSchool: (school) => set({ school }),
}));

export const useGradeCount = () => useSchoolStore(s => gradeCountOf(s.school));
