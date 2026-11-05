import { useEffect } from 'react';
import { zoomSet } from '../lib/storage';

const STORAGE_KEY = 'app-zoom';

export const ZOOM_OPTIONS = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
// 기본 배율은 저장된 배율이 없는 처음 사용자에게만 쓰인다 (기존 사용자는 저장값 유지).
// 노트북은 화면이 작고 윈도우 배율(125~150%)까지 걸려 screen.width가 1280~1536 정도라 80%, 큰 모니터는 110%.
// ponytail: 너비 1600 기준 하나로 나눔. 애매한 기기가 많으면 기준을 조정한다.
export const DEFAULT_ZOOM = window.screen.width < 1600 ? 0.8 : 1.1;

export function getSavedZoom(): number {
  const saved = parseFloat(localStorage.getItem(STORAGE_KEY) || '');
  // 예전 Ctrl+휠로 저장된 선택지 밖의 값(1.3 등)은 기본 배율로 되돌림
  return ZOOM_OPTIONS.includes(saved) ? saved : DEFAULT_ZOOM;
}

// 설정 화면에서 고른 배율 적용 (Electron 네이티브 줌 — 레이아웃까지 다시 계산되어 화면을 꽉 채움)
export async function applyZoom(z: number) {
  const applied = await zoomSet(z);
  localStorage.setItem(STORAGE_KEY, String(applied ?? z));
}

// 실행 시 저장된 배율 적용 + Ctrl+휠 확대/축소 차단 (Ctrl +/-/0 단축키는 main.js에서 차단)
export function useZoomControl() {
  useEffect(() => {
    applyZoom(getSavedZoom());

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);
}
