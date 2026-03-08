import { create } from 'zustand';
import { db } from '../firebase';
import {
  collection, doc, addDoc, deleteDoc,
  onSnapshot, query, where
} from 'firebase/firestore';
import { Schedule, Priority } from '../types';

interface ScheduleStore {
  schedules: Schedule[];
  userId: string | null;
  init: (userId: string) => () => void;
  addSchedule: (schedule: Omit<Schedule, 'id'>) => Promise<void>;
  removeSchedule: (id: string) => Promise<void>;
  getByPriority: (priority: Priority) => Schedule[];
  getByDate: (date: string) => Schedule[];
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  schedules: [],
  userId: null,

  // Firestore 실시간 구독 시작
  init: (userId: string) => {
    const q = query(collection(db, 'schedules'), where('userId', '==', userId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const schedules: Schedule[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Schedule[];
      set({ schedules, userId });
    });
    return unsubscribe;
  },

  addSchedule: async (schedule) => {
    const userId = get().userId;
    if (!userId) return;
    await addDoc(collection(db, 'schedules'), { ...schedule, userId });
  },

  removeSchedule: async (id) => {
    await deleteDoc(doc(db, 'schedules', id));
  },

  getByPriority: (priority) =>
    get().schedules.filter((s) => s.priority === priority),

  getByDate: (date) =>
    get().schedules.filter((s) => s.date === date),
}));