import React, { useEffect, useState } from 'react';
import { useTheme } from '../../store/themeStore';
import { TitleIcon } from './TitleMark';

// 프로젝트 전체 "표준 모달"(AttendanceModal/CouncilModal/ResourceModal/AddCounselingModal/
// ImportPreviewModal/WelfareServiceModal 등)의 오버레이·카드·헤더 뼈대를 한 곳에 모은 공용 컴포넌트.
// 좌측 세로 바(기본 디자인, 컬러 디자인은 제목 아이콘) 색상(barColor)은 모달마다 의미가 달라(예: 프로그램 계열은 var(--program)) 그대로 prop으로 남겨둔다.

interface Props {
  onClose: () => void;
  title: React.ReactNode;
  barColor?: string;
  headerActions?: React.ReactNode;
  maxWidth?: number;
  sizing?: 'fixed' | 'max'; // 'fixed'면 height:82.8vh 고정, 'max'면 maxHeight:82.8vh(내용에 따라 작아짐)
  closeOnOverlayClick?: boolean;
  withinContent?: boolean; // true면 사이드바(와 상단 헤더)를 뺀 페이지 영역 가운데에 띄운다
  children: React.ReactNode;
}

const Modal: React.FC<Props> = ({
  onClose, title, barColor = 'var(--primary)', headerActions, maxWidth = 1200,
  sizing = 'fixed', closeOnOverlayClick = true, withinContent = false, children,
}) => {
  // 컬러 디자인은 페이지 카드 제목처럼 세로바 대신 제목에 맞는 아이콘
  const bright = useTheme(s => s.theme) === 'bright';
  const [offset] = useState(() => {
    const r = withinContent ? document.querySelector('.app-content')?.getBoundingClientRect() : undefined;
    return r ? { left: r.left, top: r.top } : {};
  });
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div data-modal
      onClick={closeOnOverlayClick ? e => { if (e.target === e.currentTarget) onClose(); } : undefined}
      style={{ position: 'fixed', inset: 0, ...offset, background: 'rgba(0,0,0,0.55)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-20)' }}>
      <div data-modal-card style={{
        background: 'var(--surface)', borderRadius: 'var(--r-20)', width: '100%', maxWidth,
        ...(sizing === 'fixed' ? { height: '82.8vh' } : { maxHeight: '82.8vh' }),
        overflowY: 'auto', boxShadow: '0 24px 64px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--sp-22) var(--sp-28) var(--sp-18)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)' }}>
            {bright ? <TitleIcon title={title} /> : <div style={{ width: 5, height: 22, background: barColor, borderRadius: 'var(--r-3)' }} />}
            <span style={{ fontSize: 'var(--fs-16)', fontWeight: 800, color: 'var(--dark)' }}>{title}</span>
          </div>
          {headerActions && <div style={{ display: 'flex', gap: 'var(--sp-10)' }}>{headerActions}</div>}
        </div>
        {children}
      </div>
    </div>
  );
};

export default Modal;
