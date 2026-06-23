import { create } from 'zustand';
import { readData, writeData } from '../lib/storage';
import type { Schedule } from '../types';

interface ScheduleStore {
  schedules: Schedule[];
  loaded: boolean;
  loadSchedules: (uid: string) => Promise<void>;
  addSchedule: (item: Omit<Schedule, 'id'> & { userId: string }) => Promise<void>;
  removeSchedule: (id: string) => Promise<void>;
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  schedules: [],
  loaded: false,

  loadSchedules: async (uid: string) => {
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    set({ schedules: all.filter(s => s.userId === uid), loaded: true });
  },

  addSchedule: async (item) => {
    const newItem = { ...item, id: Date.now().toString() };
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    await writeData('schedules.json', [...all, newItem]);
    set(state => ({ schedules: [...state.schedules, newItem] }));
  },

  removeSchedule: async (id: string) => {
    const all = await readData<Schedule & { userId: string }>('schedules.json');
    await writeData('schedules.json', all.filter(s => s.id !== id));
    set(state => ({ schedules: state.schedules.filter(s => s.id !== id) }));
  },
}));