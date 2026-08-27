import { create } from 'zustand';

// 저장하지 않은 편집이 있는 화면이 blocked=true 로 등록해두면,
// 사이드바로 다른 페이지로 이동할 때 App 이 확인 팝업을 띄운다.
interface NavGuardStore {
  blocked: boolean;
  setBlocked: (blocked: boolean) => void;
}

export const useNavGuard = create<NavGuardStore>((set) => ({
  blocked: false,
  setBlocked: (blocked) => set({ blocked }),
}));
