import { useEffect, useRef } from 'react';
import { zoomSet, zoomGet } from '../lib/storage';

const MIN_ZOOM = 0.7;
const MAX_ZOOM = 2;
const STEP = 0.1;
const STORAGE_KEY = 'app-zoom';

// Ctrl(+Cmd) + '+'/'-'/'0' 또는 Ctrl+휠로 Electron 네이티브 줌 조절 (레이아웃까지 다시 계산되어 화면을 꽉 채움)
export function useZoomControl() {
  const zoomRef = useRef(1);

  useEffect(() => {
    const apply = async (z: number) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z * 100) / 100));
      zoomRef.current = clamped;
      const applied = await zoomSet(clamped);
      if (applied != null) zoomRef.current = applied;
      localStorage.setItem(STORAGE_KEY, String(zoomRef.current));
    };

    (async () => {
      const saved = parseFloat(localStorage.getItem(STORAGE_KEY) || '');
      if (!isNaN(saved)) await apply(saved);
      else zoomRef.current = await zoomGet();
    })();

    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '=' || e.key === '+') { e.preventDefault(); apply(zoomRef.current + STEP); }
      else if (e.key === '-') { e.preventDefault(); apply(zoomRef.current - STEP); }
      else if (e.key === '0') { e.preventDefault(); apply(1); }
    };

    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      apply(zoomRef.current + (e.deltaY < 0 ? STEP : -STEP));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);
}
