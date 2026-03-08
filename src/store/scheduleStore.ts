import { create } from 'zustand';
import { Schedule, Priority } from '../types';

interface ScheduleStore {
  schedules: Schedule[];
  addSchedule: (schedule: Omit<Schedule, 'id'>) => void;
  removeSchedule: (id: string) => void;
  getByPriority: (priority: Priority) => Schedule[];
  getByDate: (date: string) => Schedule[];
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  schedules: [
    { id: '1', title: '000 학생 상담일', priority: 'important-urgent', date: '2026-03-21' },
    { id: '2', title: '학부모 회의', priority: 'urgent', date: '2026-03-21' },
    { id: '3', title: '교육 자료 준비', priority: 'important-urgent', date: '2026-03-15' },
    { id: '4', title: '성적 처리', priority: 'important-urgent', date: '2026-03-10' },
    { id: '5', title: '수업 계획서 제출', priority: 'urgent', date: '2026-03-18' },
    { id: '6', title: '학교 행사 준비', priority: 'important-urgent', date: '2026-03-25' },
    { id: '7', title: '동료 교사 면담', priority: 'urgent', date: '2026-03-12' },
    { id: '8', title: '교실 환경 정리', priority: 'important-urgent', date: '2026-03-08' },
    { id: '9', title: '출결 마감', priority: 'urgent', date: '2026-03-31' },
    { id: '10', title: '학생 생활기록부', priority: 'important-urgent', date: '2026-03-28' },
    { id: '11', title: '교육청 보고', priority: 'urgent', date: '2026-03-20' },
    { id: '12', title: '방과후 활동 신청', priority: 'none', date: '2026-03-14' },
  ],

  addSchedule: (schedule) => {
    const newSchedule: Schedule = { ...schedule, id: Date.now().toString() };
    set((state) => ({ schedules: [...state.schedules, newSchedule] }));
  },

  removeSchedule: (id) => {
    set((state) => ({ schedules: state.schedules.filter((s) => s.id !== id) }));
  },

  getByPriority: (priority) => {
    return get().schedules.filter((s) => s.priority === priority);
  },

  getByDate: (date) => {
    return get().schedules.filter((s) => s.date === date);
  },
}));
