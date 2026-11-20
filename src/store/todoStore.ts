import { create } from 'zustand';
import { readData, writeData } from '../lib/storage';
import type { Todo } from '../types';

export const todayStr = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

interface TodoStore {
  todos: Todo[];
  loadTodos: (uid: string) => Promise<void>;
  saveTodo: (todo: Todo) => Promise<void>;     // 추가/수정
  removeTodo: (id: string) => Promise<void>;
}

// 다른 사용자의 할 일은 건드리지 않도록 매번 파일 전체를 읽고 바꿔 쓴다
const update = async (fn: (all: Todo[]) => Todo[]) => {
  const next = fn(await readData<Todo>('todos.json'));
  await writeData('todos.json', next);
  return next;
};

export const useTodoStore = create<TodoStore>((set) => {
  let uid = '';
  const setMine = (all: Todo[]) => set({ todos: all.filter(t => t.userId === uid) });

  return {
    todos: [],

    // 완료 안 한 지난 할 일은 오늘로 옮긴다 (홈 화면에 올 때마다 확인)
    loadTodos: async (userId) => {
      uid = userId;
      const today = todayStr();
      const all = await readData<Todo>('todos.json');
      const stale = (t: Todo) => t.userId === uid && !t.done && t.date < today;
      setMine(all.some(stale) ? await update(a => a.map(t => (stale(t) ? { ...t, date: today } : t))) : all);
    },

    saveTodo: async (todo) => {
      setMine(await update(all => (all.some(t => t.id === todo.id)
        ? all.map(t => (t.id === todo.id ? todo : t))
        : [...all, todo])));
    },

    removeTodo: async (id) => {
      setMine(await update(all => all.filter(t => t.id !== id)));
    },
  };
});
