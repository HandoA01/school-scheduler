import React from 'react';
import { TitleBar } from './TitleMark';
import type { Cat } from './StatTile';

// "조건검색" 등 파란 세로바 + 굵은 제목을 가진 섹션 카드의 공용 뼈대.
// 상담일지/가정방문/자원연계/학생정보 페이지에서 거의 동일하게 반복되던 마크업을 한 곳으로 모았다.

interface Props {
  title: string;
  action?: React.ReactNode;
  tint?: Cat; // 제목 아이콘 색(컬러 디자인). 없으면 기본 파랑
  children: React.ReactNode;
}

const SectionCard: React.FC<Props> = ({ title, action, tint, children }) => (
  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, var(--r-12))', boxShadow: 'var(--shadow-card, none)', padding: 'var(--sp-12) var(--sp-14)' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-8)', marginBottom: 'var(--sp-14)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
        <TitleBar tint={tint}>{title}</TitleBar>
      </div>
      {action}
    </div>
    {children}
  </div>
);

export default SectionCard;
