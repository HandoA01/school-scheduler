import React from 'react';
import { HelpCircle } from 'lucide-react';
import { useTour } from './TourOverlay';
import { PAGE_TOUR_STEPS, OFFICE_TOUR_STEPS, VIEW_TOUR_STEPS, pageTour } from './tourSteps';

// 화면 위 '도우미': 지금 보이는 화면의 자세한 사용법을 띄운다.
// 학생세부정보·가정방문 기록지처럼 화면을 덮는 창(data-help)이 떠 있으면 그 창 안내를, 아니면 메뉴 화면 안내를.
// 팝업(data-modal)이 열려 있을 때는 누르지 않는다(팝업 안 설명은 화면 안내가 팝업을 열어 보여준다).
// 덮는 창(z 100) 위·팝업 가림막(z 2000) 아래에 두어, 덮는 창에서는 눌리고 팝업에서는 가려진다
const HelpButton: React.FC<{ page: string; office?: boolean; style?: React.CSSProperties }> = ({ page, office, style }) => {
  const open = () => {
    if (document.querySelector('[data-modal]')) return;
    const view = document.querySelector('[data-help]')?.getAttribute('data-help');
    const steps = (view && VIEW_TOUR_STEPS[view]) || pageTour(office ? OFFICE_TOUR_STEPS : PAGE_TOUR_STEPS, page);
    if (steps.length) useTour.getState().start(steps);
  };
  return (
    <button type="button" data-tour="help-btn" onClick={open} title="이 화면 자세한 사용법"
      style={{ position: 'relative', zIndex: 1000, display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-8)',
        border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--primary)', fontSize: 'var(--fs-11)', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', ...style }}>
      <HelpCircle size={14} />도우미
    </button>
  );
};

export default HelpButton;
