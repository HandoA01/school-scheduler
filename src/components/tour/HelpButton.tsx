import React from 'react';
import { HelpCircle } from 'lucide-react';
import { useTour } from './TourOverlay';
import { PAGE_TOUR_STEPS, OFFICE_TOUR_STEPS, pageTour } from './tourSteps';

// 화면 위 '도우미': 지금 화면의 자세한 사용법만 띄운다. 그 화면 안내가 없으면 숨긴다
const HelpButton: React.FC<{ page: string; office?: boolean; style?: React.CSSProperties }> = ({ page, office, style }) => {
  const steps = pageTour(office ? OFFICE_TOUR_STEPS : PAGE_TOUR_STEPS, page);
  if (!steps.length) return null;
  return (
    <button type="button" data-tour="help-btn" onClick={() => useTour.getState().start(steps)} title="이 화면 자세한 사용법"
      style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-8)',
        border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--primary)', fontSize: 'var(--fs-11)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', ...style }}>
      <HelpCircle size={14} />도우미
    </button>
  );
};

export default HelpButton;
