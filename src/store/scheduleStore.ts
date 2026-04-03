import { create } from 'zustand';
import { readData, writeData } from '../lib/storage';
import { Schedule, Priority } from '../types';

interface ScheduleStore {
  schedules: Schedule[];
  userId: string | null;
  init: (userId: string) => Promise<void>;
  addSchedule: (schedule: Omit<Schedule, 'id'>) => Promise<void>;
  removeSchedule: (id: string) => Promise<void>;
  getByPriority: (priority: Priority) => Schedule[];
  getByDate: (date: string) => Schedule[];
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  schedules: [],
  userId: null,

  init: async (userId: string) => {
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    const schedules = all.filter((s) => s.userId === userId);
    set({ schedules, userId });
  },

  addSchedule: async (schedule) => {
    const userId = get().userId;
    if (!userId) return;
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    const newItem = { ...schedule, id: Date.now().toString(), userId };
    const updated = [...all, newItem];
    await writeData('schedules.json', updated);
    set((state) => ({ schedules: [...state.schedules, newItem] }));
  },

  removeSchedule: async (id: string) => {
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    const updated = all.filter((s) => s.id !== id);
    await writeData('schedules.json', updated);
    set((state) => ({ schedules: state.schedules.filter((s) => s.id !== id) }));
  },

  getByPriority: (priority) =>
    get().schedules.filter((s) => s.priority === priority),

  getByDate: (date) =>
    get().schedules.filter((s) => s.date === date),
}));