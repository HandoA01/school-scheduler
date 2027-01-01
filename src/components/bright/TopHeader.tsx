import React from 'react';
import { Calendar, Settings, UserCircle2 } from 'lucide-react';
import boksilLogo from '../../assets/boksil_logo.svg';
import HelpButton from '../tour/HelpButton';

// 컬러 디자인(bright)에서만 쓰는 상단 헤더. 레퍼런스의 "로고 / 날짜 / 학교 / 사용자 / 설정" 줄.
// 계정당 학교가 하나라 학교는 선택 드롭다운이 아니라 표시만 한다 (docs/todo/redesign-check.md).

interface Props {
  schoolName: string;
  teacherName: string;
  onOpenSettings: () => void;
  page: string;
  office?: boolean;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const formatToday = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())} (${WEEKDAYS[d.getDay()]})`;
};

const divider = <span style={{ width: 1, height: 18, background: 'var(--border)' }} />;

const TopHeader: React.FC<Props> = ({ schoolName, teacherName, onOpenSettings, page, office }) => (
  <header style={{
    height: 52, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 'var(--sp-16)',
    padding: '0 var(--sp-20)', background: 'var(--surface)', borderBottom: '1px solid var(--border)',
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
      <img src={boksilLogo} alt="" style={{ height: 26 }} />
      <span style={{ fontSize: 'var(--fs-16)', fontWeight: 700, color: 'var(--gray-700)' }}>복실이</span>
      <span style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)' }}>교육복지 통합관리</span>
      <HelpButton page={page} office={office} style={{ marginLeft: 'var(--sp-8)' }} />
    </div>

    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 'var(--sp-16)', fontSize: 'var(--fs-11)', color: 'var(--text)' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
        <Calendar size={15} color="var(--text-muted)" />
        {formatToday()}
      </span>
      {divider}
      <span>{schoolName || '학교명'}</span>
      {divider}
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
        <UserCircle2 size={22} color="var(--text-muted)" />
        <span style={{ fontWeight: 600, color: 'var(--gray-700)' }}>{teacherName ? `${teacherName} 선생님` : '선생님'}</span>
      </span>
      <button onClick={onOpenSettings} title="설정" style={{ display: 'flex', padding: 'var(--sp-4)', borderRadius: 'var(--r-6)', color: 'var(--text-muted)' }}>
        <Settings size={17} />
      </button>
    </div>
  </header>
);

export default TopHeader;
