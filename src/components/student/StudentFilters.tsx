import React from 'react';
import LabelBox from '../ui/LabelBox';
import { CheckBtn, SearchInput } from '../search/SearchControls';
import { MANAGE_TYPE_OPTIONS } from '../../constants/student';
import Select from '../ui/Select';

export interface FilterState {
  grade: string;
  cls: string;
  name: string;
  genderM: boolean;
  genderF: boolean;
  household: { 생계: boolean; 의료: boolean; 주거: boolean; 교육: boolean; 한부모: boolean; 차상위: boolean; 기타60이하: boolean; 기타61이상80이하: boolean; 일반: boolean };
  manage: { wer: boolean; agt: boolean; pm: boolean };
  scholarship: { yes: boolean; no: boolean };
  enrollStatus: 'enrolled' | 'transfer' | 'graduated' | 'all';
  target: 'target' | 'general' | 'all'; // 대상구분 (#740), 기본 '대상'
}

export const TARGET_OPTIONS: { key: FilterState['target']; label: string }[] = [
  { key: 'all', label: '전체' }, { key: 'target', label: '대상' }, { key: 'general', label: '일반' },
];

export const ENROLL_STATUS_OPTIONS: { key: FilterState['enrollStatus']; label: string }[] = [
  { key: 'enrolled', label: '재학중' },
  { key: 'transfer', label: '전학, 유예' },
  { key: 'graduated', label: '졸업' },
  { key: 'all', label: '전체' },
];

interface Props {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  showAdvanced?: boolean;  // false면 학년/반/이름/성별 줄만 노출
  gradeCount?: number;     // 학년 선택지 수 (초등 6, 중·고 3)
}


export default function StudentFilters({ filters, onChange, showAdvanced = true, gradeCount = 3 }: Props) {
  const { grade, cls, name, genderM, genderF, household, manage, scholarship, enrollStatus, target } = filters;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

      {/* 학년/반/이름/성별 */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>학년 / 반</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Select value={grade} onChange={v => onChange({ grade: v })} style={{ width: 130 }}
              options={[{ value: '', label: '학년 선택' }, ...Array.from({ length: gradeCount }, (_, i) => `${i + 1}학년`).map(g => ({ value: g, label: g }))]} />
            <Select value={cls} onChange={v => onChange({ cls: v })} style={{ width: 120 }}
              options={[{ value: '', label: '반 선택' }, ...['1반', '2반', '3반', '4반', '5반'].map(c => ({ value: c, label: c }))]} />
            <div style={{ width: 120 }}>
              <SearchInput value={name} onChange={v => onChange({ name: v })} placeholder="이름" />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 76 }}>
          <LabelBox>재학상태</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {ENROLL_STATUS_OPTIONS.map(opt => (
              <CheckBtn key={opt.key} active={enrollStatus === opt.key} onClick={() => onChange({ enrollStatus: opt.key })}>{opt.label}</CheckBtn>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>대상구분</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {TARGET_OPTIONS.map(opt => (
              <CheckBtn key={opt.key} active={target === opt.key} onClick={() => onChange({ target: opt.key })}>{opt.label}</CheckBtn>
            ))}
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>성별</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckBtn active={genderM} onClick={() => onChange({ genderM: !genderM })}>남</CheckBtn>
            <CheckBtn active={genderF} onClick={() => onChange({ genderF: !genderF })}>여</CheckBtn>
          </div>
        </div>
      </div>

      {showAdvanced && <>
      {/* 가구유형 / 장학금 */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LabelBox>가구유형</LabelBox>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {(Object.keys(household) as Array<keyof typeof household>).map(k => (
            <CheckBtn key={k} active={household[k]} onClick={() => onChange({ household: { ...household, [k]: !household[k] } })}>
              {k === '기타60이하' ? '기타 60%이하' : k === '기타61이상80이하' ? '기타 61~80%이하' : k}
            </CheckBtn>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>장학금</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckBtn active={scholarship.yes} onClick={() => onChange({ scholarship: { ...scholarship, yes: !scholarship.yes } })}>유</CheckBtn>
            <CheckBtn active={scholarship.no}  onClick={() => onChange({ scholarship: { ...scholarship, no: !scholarship.no } })}>무</CheckBtn>
          </div>
        </div>
      </div>

      {/* 관리유형 */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LabelBox>관리유형</LabelBox>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {MANAGE_TYPE_OPTIONS.map(opt => {
            const active = manage[opt.key];
            return (
              <button key={opt.key} onClick={() => onChange({ manage: { ...manage, [opt.key]: !manage[opt.key] } })}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 6, fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${active ? opt.filterColor : 'rgba(17,17,17,0.32)'}`, background: active ? opt.filterBg : 'var(--surface)', color: active ? opt.filterColor : 'var(--text)', whiteSpace: 'nowrap' }}>
                <span style={{ padding: '1px 5px', borderRadius: 4, background: opt.filterBg, color: opt.filterColor, fontSize: 9, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap' }}>{opt.badge}</span>
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
      </>}

    </div>
  );
}
