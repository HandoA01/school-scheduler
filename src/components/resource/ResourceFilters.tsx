import React from 'react';
import { Search } from 'lucide-react';
import CalendarPicker from '../CalendarPicker';
import LabelBox from '../LabelBox';
import ActionButton from '../ActionButton';
import { CheckBtn, SearchInput } from '../search/SearchControls';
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
          <ActionButton variant="primary"><Search size={12} /> 조회</ActionButton>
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
