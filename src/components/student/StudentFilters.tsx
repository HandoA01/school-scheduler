import React from 'react';
import LabelBox from '../LabelBox';
import { CheckBtn, SearchInput } from '../search/SearchControls';
import { MANAGE_TYPE_OPTIONS } from '../../constants/student';

export interface FilterState {
  grade: string;
  cls: string;
  name: string;
  genderM: boolean;
  genderF: boolean;
  household: { 생계: boolean; 의료: boolean; 주거: boolean; 교육: boolean; 한부모: boolean; 차상위: boolean; 기타60이하: boolean; 기타61이상80이하: boolean; 일반: boolean };
  manage: { wer: boolean; agt: boolean; pm: boolean };
  scholarship: { yes: boolean; no: boolean };
  casecare: { yes: boolean; no: boolean };
}

interface Props {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
}

const selectStyle: React.CSSProperties = {
  padding: '7px 8px', border: '1px solid #E7E7ED', borderRadius: 7,
  fontSize: 14, background: '#fff', color: 'var(--text)',
};

export default function StudentFilters({ filters, onChange }: Props) {
  const { grade, cls, name, genderM, genderF, household, manage, scholarship, casecare } = filters;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

      {/* 학년/반/이름/성별 */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>학년 / 반</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select value={grade} onChange={e => onChange({ grade: e.target.value })} style={{ ...selectStyle, width: 100 }}>
              <option value="">학년 선택</option>
              {['1학년', '2학년', '3학년'].map(g => <option key={g}>{g}</option>)}
            </select>
            <select value={cls} onChange={e => onChange({ cls: e.target.value })} style={{ ...selectStyle, width: 90 }}>
              <option value="">반 선택</option>
              {['1반', '2반', '3반', '4반', '5반'].map(c => <option key={c}>{c}</option>)}
            </select>
            <div style={{ width: 120 }}>
              <SearchInput value={name} onChange={v => onChange({ name: v })} placeholder="이름" />
            </div>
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

      {/* 관리유형 / 사례관리 */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LabelBox>관리유형</LabelBox>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {MANAGE_TYPE_OPTIONS.map(opt => {
            const active = manage[opt.key];
            return (
              <button key={opt.key} onClick={() => onChange({ manage: { ...manage, [opt.key]: !manage[opt.key] } })}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '5px 16px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: 'none', color: opt.color, background: opt.bg, opacity: active ? 1 : 0.4 }}>
                {opt.short}
              </button>
            );
          })}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>사례관리</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckBtn active={casecare.yes} onClick={() => onChange({ casecare: { ...casecare, yes: !casecare.yes } })}>유</CheckBtn>
            <CheckBtn active={casecare.no}  onClick={() => onChange({ casecare: { ...casecare, no: !casecare.no } })}>무</CheckBtn>
          </div>
        </div>
      </div>

    </div>
  );
}
