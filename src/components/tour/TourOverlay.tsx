import React, { useEffect, useLayoutEffect, useState } from 'react';
import { create } from 'zustand';
import { TOUR_STEPS } from './tourSteps';

// 사용법 안내(말풍선 투어). 처음 설정이 끝나면, 또는 설정에서 "사용법 다시 보기"를 누르면 시작한다.
interface TourState { index: number | null; dir: 1 | -1; start: () => void; stop: () => void; go: (i: number) => void }
export const useTour = create<TourState>(set => ({
  index: null, dir: 1,
  start: () => set({ index: 0, dir: 1 }),
  stop: () => set({ index: null }),
  go: i => set(s => ({ index: i, dir: i >= (s.index ?? 0) ? 1 : -1 })),
}));

const BUBBLE_W = 320;
const PAD = 6; // 비추는 칸이 대상보다 살짝 크게

export const TourOverlay: React.FC<{ navigate: (page: string) => void }> = ({ navigate }) => {
  const { index, dir, stop, go } = useTour();
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = index == null ? null : TOUR_STEPS[index];

  // 화면을 옮기고 대상이 나타날 때까지 잠깐 기다린다. 끝내 없으면 그 단계는 건너뜀
  useEffect(() => {
    if (index == null || !step) return;
    setRect(null);
    navigate(step.page);
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.querySelector(step.target);
      if (el) {
        window.clearInterval(timer);
        el.scrollIntoView({ block: 'nearest' });
        setRect(el.getBoundingClientRect());
      } else if (++tries > 15) {
        window.clearInterval(timer);
        const next = index + dir;
        if (next < 0 || next >= TOUR_STEPS.length) stop(); else go(next);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  // 창 크기가 바뀌면 다시 잰다
  useLayoutEffect(() => {
    if (!step) return;
    const remeasure = () => { const el = document.querySelector(step.target); if (el) setRect(el.getBoundingClientRect()); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') stop(); };
    window.addEventListener('resize', remeasure);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('resize', remeasure); window.removeEventListener('keydown', onKey); };
  }, [step, stop]);

  if (index == null || !step) return null;
  const last = index === TOUR_STEPS.length - 1;

  // 말풍선은 대상 아래에, 아래 자리가 모자라면 위에. 좌우는 화면 밖으로 나가지 않게
  const vw = window.innerWidth, vh = window.innerHeight;
  // 대상이 화면만큼 커서 위아래 둘 다 자리가 없으면 대상 안쪽 아래에 띄운다
  const below = rect ? rect.bottom + 180 < vh : true;
  const above = rect ? rect.top > 180 : false;
  const left = rect ? Math.min(Math.max(rect.left, 12), vw - BUBBLE_W - 12) : (vw - BUBBLE_W) / 2;
  const top = !rect ? vh / 2 - 80 : below ? rect.bottom + PAD + 10 : undefined;
  const bottom = rect && !below ? (above ? vh - rect.top + PAD + 10 : 24) : undefined;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 5000 }}>
      {/* 대상만 밝게 남기고 나머지를 어둡게 (눌러도 아래 화면은 반응하지 않음) */}
      {/* 자리를 옮길 때 미끄러지듯 움직이면 눈이 피로해서, 비추는 칸은 바로 옮기고 말풍선만 새 자리에서 살짝 나타나게 한다 */}
      {rect ? (
        <div style={{
          position: 'fixed', left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
          borderRadius: 'var(--r-10)', boxShadow: '0 0 0 9999px rgba(15,23,42,0.55)', outline: '2px solid var(--primary)',
          pointerEvents: 'none',
        }} />
      ) : <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)' }} />}

      {rect && <div key={index} className="tour-fade" style={{
        position: 'fixed', left, top, bottom, width: BUBBLE_W, background: 'var(--surface)', borderRadius: 'var(--r-12)',
        boxShadow: '0 12px 32px rgba(0,0,0,0.25)', padding: '16px 18px 14px',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
          <b style={{ fontSize: 14, color: 'var(--text)' }}>{step.title}</b>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{index + 1} / {TOUR_STEPS.length}</span>
        </div>
        <p style={{ fontSize: 12.5, lineHeight: 1.7, color: 'var(--text)', margin: 0 }}>{step.text}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 14 }}>
          <button type="button" onClick={stop} style={linkBtn}>안내 끝내기</button>
          <span style={{ flex: 1 }} />
          {index > 0 && <button type="button" onClick={() => go(index - 1)} style={secondaryBtn}>이전</button>}
          <button type="button" onClick={() => (last ? stop() : go(index + 1))} style={primaryBtn}>{last ? '시작하기' : '다음'}</button>
        </div>
      </div>}
    </div>
  );
};

const baseBtn: React.CSSProperties = { fontSize: 12, fontWeight: 700, padding: '6px 14px', borderRadius: 'var(--r-8)', cursor: 'pointer', fontFamily: 'inherit' };
const primaryBtn: React.CSSProperties = { ...baseBtn, background: 'var(--primary)', color: 'var(--on-primary)', border: '1px solid var(--primary)' };
const secondaryBtn: React.CSSProperties = { ...baseBtn, background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' };
const linkBtn: React.CSSProperties = { ...baseBtn, background: 'none', border: 'none', color: 'var(--text-muted)', fontWeight: 500, padding: '6px 0' };
