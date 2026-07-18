import React from 'react';
import { Search, User } from 'lucide-react';
import CalendarPicker from '../CalendarPicker';
import LabelBox from '../LabelBox';
import { RESOURCE_CATEGORIES, type ResourceCategoryId } from '../../constants/resource';

interface Props {
  periodRange: string;
  onPeriodRangeChange: (v: string) => void;
  catFilter: Record<ResourceCategoryId, boolean>;
  onToggleCat: (id: ResourceCategoryId) => void;
  orgSearch: string;
  onOrgSearchChange: (v: string) => void;
  nameSearch: string;
  onNameSearchChange: (v: string) => void;
}

const inputS: React.CSSProperties = {
  padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7,
  fontSize: 14, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit',
};

const CheckBtn: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px',
    borderRadius: 6, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit',
    border: `1.5px solid ${active ? '#2A6EF0' : 'rgba(17,17,17,0.32)'}`,
    background: '#fff', color: 'var(--text)',
  }}>
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 12, height: 12, borderRadius: 2, flexShrink: 0,
      background: active ? '#2A6EF0' : 'transparent',
      border: `1.5px solid ${active ? '#2A6EF0' : 'rgba(17,17,17,0.32)'}`,
    }}>
      {active && (
        <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
          <path d="M1 3L2.8 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
    {children}
  </button>
);

const SearchInput: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div style={{ position: 'relative', flex: 1 }}>
    <input value={value} onChange={e => onChange(e.target.value)} placeholder="입력"
      style={{ ...inputS, width: '100%', paddingRight: 46, boxSizing: 'border-box' }} />
    <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: 4, color: 'var(--text-muted)', pointerEvents: 'none' }}>
      <Search size={13} />
      <User size={13} />
    </div>
  </div>
);

const ResourceFilters: React.FC<Props> = ({
  periodRange, onPeriodRangeChange, catFilter, onToggleCat,
  orgSearch, onOrgSearchChange, nameSearch, onNameSearchChange,
}) => {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => thisYear - 2 + i);

  return (
    <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>네트워크 검색창</span>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
        <LabelBox>기간</LabelBox>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <CalendarPicker value={periodRange} onChange={onPeriodRangeChange} split style={{ ...inputS, width: 110 }} />
          <select
            onChange={e => {
              const y = e.target.value;
              if (y) onPeriodRangeChange(`${y}.01.01 ~ ${y}.12.31`);
            }}
            style={{ ...inputS, cursor: 'pointer' }}>
            <option value="">개월</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}개월</option>)}
          </select>
          <select
            onChange={e => {
              const y = e.target.value;
              if (y) onPeriodRangeChange(`${y}.01.01 ~ ${y}.12.31`);
            }}
            style={{ ...inputS, cursor: 'pointer' }}>
            <option value="">년도</option>
            {years.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          <button style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '7px 16px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 7, fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            <Search size={12} /> 조회
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <LabelBox>구분</LabelBox>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {RESOURCE_CATEGORIES.map(c => (
            <CheckBtn key={c.id} active={catFilter[c.id]} onClick={() => onToggleCat(c.id)}>{c.label}</CheckBtn>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <LabelBox>세부검색</LabelBox>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
          <span style={{ fontSize: 14, color: 'var(--text-muted)', flexShrink: 0 }}>기관명</span>
          <SearchInput value={orgSearch} onChange={onOrgSearchChange} />
          <span style={{ fontSize: 14, color: 'var(--text-muted)', flexShrink: 0 }}>학생명</span>
          <SearchInput value={nameSearch} onChange={onNameSearchChange} />
        </div>
      </div>
    </div>
  );
};

export default ResourceFilters;
