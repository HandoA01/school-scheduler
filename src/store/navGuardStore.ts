import { create } from 'zustand';

// 저장하지 않은 편집이 있는 화면들이 각자 키를 등록한다.
// 하나라도 등록돼 있으면 사이드바로 페이지를 벗어날 때 App이 확인 팝업을 띄운다.
interface NavGuardStore {
  dirtyKeys: Set<object>;
  register: (key: object, dirty: boolean) => void;
  clearAll: () => void;
}

export const useNavGuard = create<NavGuardStore>((set) => ({
  dirtyKeys: new Set(),
  register: (key, dirty) =>
    set((state) => {
      if (dirty === state.dirtyKeys.has(key)) return state;
      const next = new Set(state.dirtyKeys);
      if (dirty) next.add(key);
      else next.delete(key);
      return { dirtyKeys: next };
    }),
  clearAll: () => set((state) => (state.dirtyKeys.size ? { dirtyKeys: new Set() } : state)),
}));

export const isNavBlocked = () => useNavGuard.getState().dirtyKeys.size > 0;
