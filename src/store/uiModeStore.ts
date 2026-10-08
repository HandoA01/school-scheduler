import { create } from 'zustand';

export type UiMode = 'detail' | 'simple';

const STORAGE_KEY = 'app-ui-mode';

function getSavedMode(): UiMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'simple' ? 'simple' : 'detail';
  } catch {
    return 'detail';
  }
}

interface UiModeStore {
  mode: UiMode;
  setMode: (mode: UiMode) => void;
}

export const useUiMode = create<UiModeStore>((set) => ({
  mode: getSavedMode(),
  setMode: (mode) => {
    try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* 저장 실패해도 이번 실행에는 적용 */ }
    set({ mode });
  },
}));

// 문서 루트에 반영해 base.css의 :root[data-ui-mode="simple"] 가 변수를 덮어쓸 수 있게 한다.
// 모듈이 import되는 순간(첫 렌더 전)에 적용되고, 이후 변경도 따라간다.
const applyToRoot = (mode: UiMode) => document.documentElement.setAttribute('data-ui-mode', mode);
applyToRoot(useUiMode.getState().mode);
useUiMode.subscribe((s) => applyToRoot(s.mode));
