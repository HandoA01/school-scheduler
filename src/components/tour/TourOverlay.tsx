import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { BASIC_TOUR_STEPS, type TourStep } from './tourSteps';

// 사용법 안내(말풍선 투어). 처음 설정이 끝나면, 또는 설정에서 "사용법 다시 보기"를 누르면 처음 안내로 시작한다.
// 화면 위 '도우미'는 steps에 그 화면의 자세한 단계를 넘겨 시작한다.
interface TourState { index: number | null; dir: 1 | -1; steps: TourStep[] | null; start: (steps?: TourStep[]) => void; stop: () => void; go: (i: number) => void }
export const useTour = create<TourState>(set => ({
  index: null, dir: 1, steps: null,
  start: steps => set({ index: 0, dir: 1, steps: steps ?? null }),
  stop: () => set({ index: null }),
  go: i => set(s => ({ index: i, dir: i >= (s.index ?? 0) ? 1 : -1 })),
}));

// 안내 대상 찾기 (TourStep.target 문법). 글자로 찾을 때는 그 글자를 가진 가장 안쪽 칸
const norm = (t: string | null) => (t ?? '').replace(/[\s*▸◂]/g, '');
export const findEl = (sel: string): Element | null => {
  for (const raw of sel.split(' || ')) {
    const up = raw.match(/\^(\d+)$/), one = up ? raw.slice(0, up.index) : raw;
    let el: Element | null;
    if (!one.startsWith('text:')) el = document.querySelector(one);
    else {
      const want = norm(one.slice(5));
      const root = [...document.querySelectorAll('[data-modal]')].pop() ?? document;
      el = [...root.querySelectorAll('label, span, button, th, b, div, a')]
        .find(e => norm(e.textContent) === want && ![...e.children].some(c => norm(c.textContent) === want)) ?? null;
    }
    for (let n = Number(up?.[1] ?? 0); el && n > 0; n--) el = el.parentElement;
    if (el) return el;
  }
  return null;
};

const BUBBLE_W = 500; // 가장 긴 안내 문장(약 450px)이 한 줄에 들어가게
const PAD = 6; // 비추는 칸이 대상보다 살짝 크게

export const TourOverlay: React.FC<{ navigate: (page: string) => void; steps?: TourStep[] }> = ({ navigate, steps: basic = BASIC_TOUR_STEPS }) => {
  const { index, dir, stop, go, steps: picked } = useTour();
  const steps = picked ?? basic;
  const [rect, setRect] = useState<DOMRect | null>(null);
  // need가 있는 단계는 대상이 없어도(아직 데이터가 없을 때) 화면 가운데에 설명을 띄운다
  const [missing, setMissing] = useState(false);
  const step = index == null ? null : steps[index];

  const shownPage = useRef<string | null>(null);

  // 화면을 옮기고 대상이 나타날 때까지 잠깐 기다린다. 끝내 없으면 그 단계는 건너뜀.
  // 이미 떠 있는 화면이면 기다릴 필요가 없어 바로 건너뛴다(테마마다 없는 버튼 때문에 안내가 늦게 뜨지 않게)
  useEffect(() => {
    if (index == null || !step) { shownPage.current = null; return; }
    setRect(null); setMissing(false);
    let maxTries = !step.page || shownPage.current === step.page ? 1 : 15;
    if (step.page) { shownPage.current = step.page; navigate(step.page); }
    // press: 단계를 시작할 때 늘 누를 곳(앞 단계에서 연 작은 창 닫기 등). 없으면 그냥 넘어간다
    const press = () => step.press?.split(' >> ').forEach(sel => (findEl(sel) as HTMLElement | null)?.click());
    press();
    // click은 ' >> '로 여러 곳을 차례로 누른다(고르기 칸 열기 >> 항목 고르기)
    const clicks = step.click?.split(' >> ') ?? [];
    let tries = 0, ci = 0;
    const timer = window.setInterval(() => {
      const el = findEl(step.target);
      // 대상이 없고 눌러 볼 곳이 있으면(팝업·탭 열기) 한 번 누르고 조금 더 기다린다
      if (!el && ci < clicks.length) { (findEl(clicks[ci++]) as HTMLElement | null)?.click(); maxTries = 15; return; }
      if (el) {
        window.clearInterval(timer);
        if (ci > 0) press(); // click으로 창을 막 열었으면 그 창 안에서 다시 누른다(탭 고르기 등)
        el.scrollIntoView({ block: 'nearest' });
        setRect(el.getBoundingClientRect());
        // 페이지·창이 말랑하게 떠오르는 중(base.css 움직임, 최대 0.36초)에 쟀을 수 있어 움직임이 끝난 뒤 한 번 더 잰다
        window.setTimeout(() => { const e2 = findEl(step.target); if (e2) setRect(e2.getBoundingClientRect()); }, 500);
      } else if (++tries > maxTries) {
        window.clearInterval(timer);
        if (step.need) { setMissing(true); return; }
        const next = index + dir;
        if (next < 0 || next >= steps.length) stop(); else go(next);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  // 창 크기가 바뀌면 다시 잰다
  useLayoutEffect(() => {
    if (!step) return;
    const remeasure = () => { const el = findEl(step.target); if (el) setRect(el.getBoundingClientRect()); };
    // 키보드로도 넘긴다: → · Enter · Space 다음, ← 이전, Esc 끝내기
    const onKey = (e: KeyboardEvent) => {
      const { index: i } = useTour.getState();
      if (i == null) return;
      if (e.key === 'Escape') stop();
      else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (i >= steps.length - 1 || (missing && step.end)) stop(); else go(i + 1); }
      else if (e.key === 'ArrowLeft' && i > 0) go(i - 1);
    };
    window.addEventListener('resize', remeasure);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('resize', remeasure); window.removeEventListener('keydown', onKey); };
  }, [step, stop, go, missing]);

  if (index == null || !step) return null;
  // end: 대상이 없어 설명만 띄운 단계면 여기서 안내를 끝낸다(사례관리 학생이 아닐 때 뒤 탭들)
  const last = index === steps.length - 1 || (missing && !!step.end);
  const next = () => (last ? stop() : go(index + 1));

  // 설명 창은 비추는 칸 바로 옆에 둔다(눈이 멀리 오가지 않게). 아래에 자리가 없으면 위에,
  // 대상이 화면만큼 커서 위아래 둘 다 없으면 대상 안쪽 아래에. 넘기는 버튼은 두지 않고 화면 아무 곳이나 누르거나 키보드로 넘긴다
  const vw = window.innerWidth, vh = window.innerHeight;
  const below = rect ? rect.bottom + 200 < vh : true;
  const above = rect ? rect.top > 200 : false;
  const left = rect ? Math.min(Math.max(rect.left, 12), vw - BUBBLE_W - 12) : (vw - BUBBLE_W) / 2;
  const top = rect ? (below ? rect.bottom + PAD + 10 : undefined) : vh / 2 - 120;
  const bottom = rect && !below ? (above ? vh - rect.top + PAD + 10 : 24) : undefined;

  return (
    <div onClick={rect || missing ? next : undefined} style={{ position: 'fixed', inset: 0, zIndex: 5000, cursor: 'pointer' }}>
      {/* 대상만 밝게 남기고 나머지를 어둡게 (아래 화면은 눌리지 않고, 누르면 다음 단계로) */}
      {rect ? (
        <div style={{
          position: 'fixed', left: rect.left - PAD, top: rect.top - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2,
          borderRadius: 'var(--r-10)', boxShadow: '0 0 0 9999px rgba(15,23,42,0.55)', outline: '2px solid var(--primary)',
          pointerEvents: 'none',
        }} />
      ) : <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)' }} />}

      {(rect || missing) && <div onClick={e => e.stopPropagation()} style={{
        position: 'fixed', left, top, bottom, width: BUBBLE_W, cursor: 'default', background: 'var(--surface)', borderRadius: 'var(--r-12)',
        boxShadow: '0 12px 32px rgba(0,0,0,0.25)', padding: '16px 18px 14px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <b style={{ fontSize: 14, color: 'var(--text)' }}>{step.title}</b>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{index + 1} / {steps.length}</span>
          <span style={{ flex: 1 }} />
          <button type="button" onClick={stop} style={linkBtn}>안내 끝내기</button>
        </div>
        {/* 문장마다 줄을 나눠 읽기 쉽게 */}
        {step.text.split(/(?<=\.)\s+/).map((line, i) => (
          <p key={i} style={{ fontSize: 12.5, lineHeight: 1.7, color: 'var(--text)', margin: 0 }}>
            {/* **글자**는 굵게 */}
            {line.split(/\*\*(.+?)\*\*/).map((part, j) => j % 2 ? <b key={j}>{part}</b> : part)}
          </p>
        ))}
        {missing && <p style={{ fontSize: 12.5, lineHeight: 1.7, margin: '10px 0 0', padding: '8px 12px', borderRadius: 'var(--r-8)', background: 'var(--primary-tint)', color: 'var(--primary)', fontWeight: 600 }}>
          지금은 보여 드릴 칸이 없어요. {step.need}
        </p>}
        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          {last ? '화면 아무 곳이나 누르면 안내가 끝나요' : '화면 아무 곳이나 누르거나 → · 스페이스바로 넘겨요 (← 이전)'}
        </div>
      </div>}
    </div>
  );
};

const baseBtn: React.CSSProperties = { fontSize: 12, fontWeight: 700, padding: '6px 14px', borderRadius: 'var(--r-8)', cursor: 'pointer', fontFamily: 'inherit' };
const linkBtn: React.CSSProperties = { ...baseBtn, background: 'none', border: 'none', color: 'var(--text-muted)', fontWeight: 500, padding: '2px 0', whiteSpace: 'nowrap' };
