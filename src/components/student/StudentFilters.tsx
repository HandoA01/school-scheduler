import React from 'react';
import LabelBox from '../LabelBox';

export interface FilterState {
  grade: string;
  cls: string;
  name: string;
  genderM: boolean;
  genderF: boolean;
  household: { 생계: boolean; 의료: boolean; 주거: boolean; 교육: boolean; 한부모: boolean; 차상위: boolean; 기타60이하: boolean; 기타60이상: boolean };
  manage: { wer: boolean; agt: boolean; pm: boolean };
  scholarship: { yes: boolean; no: boolean };
  casecare: { yes: boolean; no: boolean };
}

interface Props {
  filters: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
}

const CheckBox: React.FC<{ active: boolean }> = ({ active }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: 12, height: 12, borderRadius: 2, flexShrink: 0,
    background: active ? '#2A6EF0' : 'rgba(17,17,17,0.32)',
    border: 'none',
    transition: 'all 0.12s',
  }}>
    {active && (
      <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
        <path d="M1 3L2.8 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </span>
);

const ToggleBtn: React.FC<{ active: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }> = ({ active, onClick, wide, children }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: wide ? 8 : 5,
    padding: wide ? '3px 18px' : '3px 8px',
    minWidth: wide ? 58 : undefined,
    borderRadius: 6, fontSize: 13, cursor: 'pointer',
    border: `1px solid ${active ? '#2A6EF0' : 'rgba(17,17,17,0.32)'}`,
    background: '#FFFFFF',
    color: 'var(--text)', whiteSpace: 'nowrap' as const,
  }}>
    <CheckBox active={active} />
    {children}
  </button>
);

const selectStyle: React.CSSProperties = {
  padding: '5px 8px', border: '0.5px solid var(--border)', borderRadius: 7,
  fontSize: 14, background: 'var(--surface-2)', color: 'var(--text)',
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
            <input value={name} onChange={e => onChange({ name: e.target.value })} placeholder="이름"
              style={{ ...selectStyle, width: 90 }} />
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>성별</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ToggleBtn wide active={genderM} onClick={() => onChange({ genderM: !genderM })}>남</ToggleBtn>
            <ToggleBtn wide active={genderF} onClick={() => onChange({ genderF: !genderF })}>여</ToggleBtn>
          </div>
        </div>
      </div>

      {/* 가구유형 / 장학금 */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LabelBox>가구유형</LabelBox>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {(Object.keys(household) as Array<keyof typeof household>).map(k => (
            <ToggleBtn key={k} active={household[k]} onClick={() => onChange({ household: { ...household, [k]: !household[k] } })}>
              {k === '기타60이하' ? '기타 60%이하' : k === '기타60이상' ? '기타 60%이상' : k}
            </ToggleBtn>
          ))}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>장학금</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ToggleBtn wide active={scholarship.yes} onClick={() => onChange({ scholarship: { ...scholarship, yes: !scholarship.yes } })}>유</ToggleBtn>
            <ToggleBtn wide active={scholarship.no}  onClick={() => onChange({ scholarship: { ...scholarship, no: !scholarship.no } })}>무</ToggleBtn>
          </div>
        </div>
      </div>

      {/* 관리유형 / 사례관리 */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <LabelBox>관리유형</LabelBox>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <ToggleBtn active={manage.wer} onClick={() => onChange({ manage: { ...manage, wer: !manage.wer } })}>W'er</ToggleBtn>
          <ToggleBtn active={manage.agt} onClick={() => onChange({ manage: { ...manage, agt: !manage.agt } })}>Agt (기관연계)</ToggleBtn>
          <ToggleBtn active={manage.pm}  onClick={() => onChange({ manage: { ...manage, pm: !manage.pm } })}>PM (프로그램 관리)</ToggleBtn>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LabelBox>사례관리</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ToggleBtn wide active={casecare.yes} onClick={() => onChange({ casecare: { ...casecare, yes: !casecare.yes } })}>유</ToggleBtn>
            <ToggleBtn wide active={casecare.no}  onClick={() => onChange({ casecare: { ...casecare, no: !casecare.no } })}>무</ToggleBtn>
          </div>
        </div>
      </div>

    </div>
  );
}
