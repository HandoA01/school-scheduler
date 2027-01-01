import React from 'react';
import { TitleBar } from './TitleMark';

// "조건검색" 등 파란 세로바 + 굵은 제목을 가진 섹션 카드의 공용 뼈대.
// 상담일지/가정방문/자원연계/학생정보 페이지에서 거의 동일하게 반복되던 마크업을 한 곳으로 모았다.

interface Props {
  title: string;
  action?: React.ReactNode;
  /** 제목 바로 옆에 붙는 버튼 */
  titleAction?: React.ReactNode;
  children: React.ReactNode;
  /** 카드 안쪽을 세로 플렉스로 깔아, children에 flex:1을 주면 남은 높이를 채울 수 있게 함 */
  fill?: boolean;
}

const SectionCard: React.FC<Props> = ({ title, titleAction, action, children, fill }) => (
  <div data-tour={`card-${title}`} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, var(--r-12))', boxShadow: 'var(--shadow-card, none)', padding: 'var(--sp-12) var(--sp-14)', ...(fill ? { display: 'flex', flexDirection: 'column', height: '100%' } : {}) }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-8)', marginBottom: 'var(--sp-14)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
        <TitleBar>{title}</TitleBar>
        {titleAction}
      </div>
      {action}
    </div>
    {children}
  </div>
);

export default SectionCard;
