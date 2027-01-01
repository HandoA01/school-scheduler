import { create } from 'zustand';

// 'default'는 지금 디자인, 'bright'는 새 컬러 디자인 (docs/05-design-system.md)
export type Theme = 'default' | 'bright';

const STORAGE_KEY = 'app-theme';

export function getSavedTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'bright' ? 'bright' : 'default';
  } catch {
    return 'default';
  }
}

interface ThemeStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const useTheme = create<ThemeStore>((set) => ({
  theme: getSavedTheme(),
  setTheme: (theme) => {
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* 저장 실패해도 이번 실행에는 적용 */ }
    set({ theme });
  },
}));

// 문서 루트에 반영해 base.css의 :root[data-theme="bright"] 가 변수를 덮어쓸 수 있게 한다.
// 모듈이 import되는 순간(첫 렌더 전)에 적용되고, 이후 변경도 따라간다.
const applyToRoot = (theme: Theme) => document.documentElement.setAttribute('data-theme', theme);
applyToRoot(useTheme.getState().theme);
useTheme.subscribe((s) => applyToRoot(s.theme));

// ─── 움직임(말랑말랑) ─────────────────────────────────────
// 'soft' 살짝 말랑, 'bouncy' 확실히 띠용, 'off' 끄기. 실제 움직임은 base.css의 :root[data-motion] 규칙이 정한다
export type Motion = 'off' | 'soft' | 'bouncy';
const MOTION_KEY = 'app-motion';
const savedMotion = (): Motion => {
  try { const v = localStorage.getItem(MOTION_KEY); return v === 'off' || v === 'bouncy' ? v : 'soft'; } catch { return 'soft'; }
};
export const useMotion = create<{ motion: Motion; setMotion: (m: Motion) => void }>((set) => ({
  motion: savedMotion(),
  setMotion: (motion) => {
    try { localStorage.setItem(MOTION_KEY, motion); } catch { /* 이번 실행에만 적용 */ }
    set({ motion });
  },
}));
const applyMotion = (m: Motion) => document.documentElement.setAttribute('data-motion', m);
applyMotion(useMotion.getState().motion);
useMotion.subscribe((s) => applyMotion(s.motion));
