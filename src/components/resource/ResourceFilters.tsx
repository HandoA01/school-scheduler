import React, { useState } from 'react';
import { currentSchoolYear, schoolYearRange } from '../../lib/schoolYear';
import { Search } from 'lucide-react';
import RangePicker from '../ui/RangePicker';
import LabelBox from '../ui/LabelBox';
import ActionButton from '../ui/ActionButton';
import { CheckBtn, SearchInput } from '../search/SearchControls';
import { RESOURCE_CATEGORIES, type ResourceCategoryId } from '../../constants/resource';
import type { DateRange } from '../../types';

const fmtD = (d: Date) =>
  `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
const fmtRange = (r: DateRange) =>
  `${fmtD(new Date(r.startYear, r.startMonth - 1, r.startDay))} ~ ${fmtD(new Date(r.endYear, r.endMonth - 1, r.endDay))}`;
const parseRange = (s: string): DateRange | null => {
  const [a, b] = s.split('~').map(x => x.trim().replace(/\./g, '-'));
  const da = a ? new Date(a) : null;
  const db = b ? new Date(b) : da;
  if (!da || isNaN(da.getTime()) || !db || isNaN(db.getTime())) return null;
  return {
    startYear: da.getFullYear(), startMonth: da.getMonth() + 1, startDay: da.getDate(),
    endYear: db.getFullYear(), endMonth: db.getMonth() + 1, endDay: db.getDate(),
  };
};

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
  padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7,
  fontSize: 11, color: 'var(--text)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit',
};

const ResourceFilters: React.FC<Props> = ({
  periodRange, onPeriodRangeChange, catFilter, onToggleCat,
  orgSearch, onOrgSearchChange, nameSearch, onNameSearchChange,
}) => {
  const thisYear = currentSchoolYear();
  const years = Array.from({ length: 5 }, (_, i) => thisYear - 2 + i);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRange: DateRange = parseRange(periodRange) ?? schoolYearRange(thisYear);

  // N개월: 오늘(그날 포함)부터 N개월 이전까지를 구간으로 잡는다
  const applyMonths = (n: number) => {
    const to = new Date(); to.setHours(0, 0, 0, 0);
    const from = new Date(to); from.setMonth(from.getMonth() - n);
    onPeriodRangeChange(`${fmtD(from)} ~ ${fmtD(to)}`);
  };

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>네트워크 검색창</span>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
        <LabelBox>기간</LabelBox>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <RangePicker light align="left" dateRange={pickerRange}
            onChange={r => onPeriodRangeChange(fmtRange(r))}
            open={pickerOpen} onToggle={() => setPickerOpen(o => !o)} />
          {periodRange && (
            <button onClick={() => onPeriodRangeChange('')} style={{ ...inputS, cursor: 'pointer', fontSize: 10 }}>전체</button>
          )}
          <select value="" onChange={e => { const n = Number(e.target.value); if (n) applyMonths(n); }}
            style={{ ...inputS, cursor: 'pointer' }}>
            <option value="">개월</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}개월</option>)}
          </select>
          <select value="" onChange={e => { const y = Number(e.target.value); if (y) onPeriodRangeChange(fmtRange(schoolYearRange(y))); }}
            style={{ ...inputS, cursor: 'pointer' }}>
            <option value="">학년도</option>
            {years.map(y => <option key={y} value={y}>{y}학년도</option>)}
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
          <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>기관명</span>
          <SearchInput value={orgSearch} onChange={onOrgSearchChange} />
          <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>학생명</span>
          <SearchInput value={nameSearch} onChange={onNameSearchChange} />
        </div>
      </div>
    </div>
  );
};

export default ResourceFilters;
