import React, { useState } from 'react';
import { X, Check, ChevronDown } from 'lucide-react';
import type { FamilyMember, StudentDetailExtra, GradeInfo } from '../../types';
import {
  ASSESSMENT_TYPE_OPTIONS, ASSESS_FUTURE_ACTION_OPTIONS,
  REFERRAL_PATH_OPTIONS, ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
  ASSESS_A_ATTENDANCE_OPTIONS, ASSESS_A_PEER_RELATION_OPTIONS, ASSESS_A_DISCIPLINARY_OPTIONS, ASSESS_A_ACADEMIC_OPTIONS,
  ASSESS_A_PSYCH_TEST_OPTIONS, ASSESS_A_DIFFICULTY_OPTIONS, ASSESS_A_FAMILY_ISSUE_OPTIONS, ASSESS_A_WELFARE_NEED_OPTIONS,
  ASSESS_A_STUDENT_STRENGTH_OPTIONS, ASSESS_A_ENV_RESOURCE_OPTIONS,
} from '../../constants/student';
import {
  cardS, inputS, labelS, thL, tdL, grayBoxS, formatPhone, CardTitle, CheckCell, MealResolutionFields, WelfareServicePicker, SiblingPicker,
  type WelfareServiceCategoryGroup, type FullStudent,
} from './common';
import { computeHouseholdQualLabel } from '../../lib/householdQual';

// 기본정보 영역의 학년 요약 표와 동일하게 맞춘 스타일 (좁은 가로 패딩)
const thGradeS: React.CSSProperties = { ...thL, padding: '4px 3px' };
const tdGradeS: React.CSSProperties = { ...tdL, padding: '4px 3px' };

// 사정Assessment 드롭다운(가형/나형과 동일한 하늘색 알약 스타일)
const pillSelectS: React.CSSProperties = { padding: '4px 10px', fontSize: 12.5, fontWeight: 600, border: 'none', borderRadius: 8, background: '#EFF4FF', color: '#2A6EF0', cursor: 'pointer', fontFamily: 'inherit', outline: 'none' };

// 가형/나형 커스텀 드롭다운 - 옵션 첫 글자(가/나)만 볼드로 강조 (native select는 글자 단위 스타일 불가)
const AssessTypeDropdown: React.FC<{ value: string; onChange: (v: '가형' | '나형') => void }> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const renderLabel = (o: string) => (
    <>
      <span style={{ fontWeight: 700 }}>{o[0]}</span>
      <span style={{ fontWeight: 400 }}>{o.slice(1)}</span>
    </>
  );
  return (
    <div style={{ position: 'relative' }}>
      <button onClick={() => setOpen(p => !p)}
        style={{ ...pillSelectS, display: 'flex', alignItems: 'center', gap: 4 }}>
        {renderLabel(value)}
        <ChevronDown size={13} />
      </button>
      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 15 }} onClick={() => setOpen(false)} />
          <div style={{ position: 'absolute', top: '110%', right: 0, zIndex: 16, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: 4, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 70 }}>
            {ASSESSMENT_TYPE_OPTIONS.map(o => (
              <button key={o} onClick={() => { onChange(o); setOpen(false); }}
                style={{ padding: '6px 10px', border: 'none', borderRadius: 6, background: o === value ? '#EFF4FF' : 'transparent', color: o === value ? '#2A6EF0' : 'var(--text)', fontSize: 12.5, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
                {renderLabel(o)}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// 종합 사정(나형) 표의 서술형 행 — 렌더링마다 재정의되면 편집 중 IME 조합이 끊기므로 모듈 스코프에 고정
const assessLabelCellS: React.CSSProperties = { ...tdL, background: '#F9FAFB', fontWeight: 700 };
const assessContentTdS: React.CSSProperties = { ...tdL, textAlign: 'left', padding: '6px 10px', verticalAlign: 'top' };
const ASSESS_ROW_MIN_H = 90;
const assessRowTaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: ASSESS_ROW_MIN_H, overflow: 'hidden', lineHeight: 1.5, fontSize: 13, border: '1px solid transparent', background: 'transparent', boxSizing: 'border-box' };
const assessRowDisplayS: React.CSSProperties = { fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', color: 'var(--text)', minHeight: ASSESS_ROW_MIN_H, boxSizing: 'border-box' };

// 내용이 minHeight를 넘으면 스크롤 대신 textarea 자체 높이를 늘림
const autoGrowTextarea = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

const AssessRow: React.FC<{ mainLabel: string; subLabel?: string; value: string; onChange: (v: string) => void; bold?: boolean; editMode: boolean }> = ({ mainLabel, subLabel, value, onChange, bold, editMode }) => (
  <tr>
    <td colSpan={2} style={{ ...assessLabelCellS, textAlign: 'center' }}>
      {mainLabel}
      {subLabel && <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 400 }}>({subLabel})</div>}
    </td>
    <td style={assessContentTdS}>
      {editMode ? (
        <textarea ref={autoGrowTextarea} value={value} onChange={e => { onChange(e.target.value); autoGrowTextarea(e.target); }}
          style={{ ...assessRowTaS, fontWeight: bold ? 700 : 400 }} placeholder="(예) 내용을 서술해주세요." />
      ) : (
        <div style={{ ...assessRowDisplayS, fontWeight: bold ? 700 : 400 }}>{value || <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>—</span>}</div>
      )}
    </td>
  </tr>
);

// 가형 표 - 다중선택 체크그룹('기타'류는 괄호 안에 상세 입력)
const AssessCheckGroup: React.FC<{
  options: string[]; selected: string[]; editMode: boolean; onToggle: (opt: string) => void;
  otherOption?: string; otherValue?: string; onOtherChange?: (v: string) => void; columns?: number; gap?: string;
}> = ({ options, selected, editMode, onToggle, otherOption = '기타', otherValue, onOtherChange, columns, gap = '5px 16px' }) => (
  <div style={columns ? { display: 'grid', gridTemplateColumns: `repeat(${columns}, max-content)`, gap } : { display: 'flex', flexWrap: 'wrap', gap }}>
    {options.map(opt => {
      const checked = selected.includes(opt);
      return (
        <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: checked ? 700 : 400, cursor: editMode ? 'pointer' : 'default', whiteSpace: 'nowrap' }}>
          <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
            checked={checked} onChange={() => editMode && onToggle(opt)}
            style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
          {opt}
          {opt === otherOption && checked && onOtherChange && (
            <>
              <span>(</span>
              <input value={otherValue} onChange={e => onOtherChange(e.target.value)} disabled={!editMode}
                style={{ ...inputS, width: 110, fontSize: 12, padding: '2px 6px' }} />
              <span>)</span>
            </>
          )}
        </label>
      );
    })}
  </div>
);

// 가형 표 - 단일선택 체크그룹
const AssessRadioGroup: React.FC<{ options: string[]; value: string; editMode: boolean; onChange: (v: string) => void }> = ({ options, value, editMode, onChange }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px 10px' }}>
    {options.map(opt => {
      const checked = value === opt;
      return (
        <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: checked ? 700 : 400, cursor: editMode ? 'pointer' : 'default', whiteSpace: 'nowrap' }}>
          <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
            checked={checked} onChange={() => editMode && onChange(checked ? '' : opt)}
            style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
          {opt}
        </label>
      );
    })}
  </div>
);

// 가형 표 - 서술형 내용(자동 높이조절 textarea / 표시용 div). minHeight 기본값은 종합의견용, 나머지는 더 작은 값을 넘겨받음
const ASSESS_A_CONTENT_MIN_H = 50;
const AssessTextBlock: React.FC<{ value: string; editMode: boolean; onChange: (v: string) => void; bold?: boolean; minHeight?: number }> = ({ value, editMode, onChange, bold, minHeight = ASSESS_ROW_MIN_H }) => (
  editMode ? (
    <textarea ref={autoGrowTextarea} value={value} onChange={e => { onChange(e.target.value); autoGrowTextarea(e.target); }}
      style={{ ...assessRowTaS, minHeight, fontSize: 12, fontWeight: bold ? 700 : 400 }} placeholder="(예) 내용을 서술해주세요." />
  ) : (
    <div style={{ ...assessRowDisplayS, minHeight, fontSize: 12, fontWeight: bold ? 700 : 400 }}>{value || <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>—</span>}</div>
  )
);

// ─── 사정Assessment - 2. 의뢰 및 접수 경위 ─────────────────────────────────────

interface AssessmentSectionProps {
  detail: StudentDetailExtra;
  editMode: boolean;
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
}

export const ReferralSection: React.FC<AssessmentSectionProps> = ({ detail, editMode, setDetail }) => {
  const toggleReferralPath = (opt: string) => {
    const arr = detail.assessReferralPath;
    setDetail('assessReferralPath', arr.includes(opt) ? arr.filter(v => v !== opt) : [...arr, opt]);
  };

  const priorSupportItems: Array<{ label: string; checked: boolean; onToggle: () => void; detail: string; onDetailChange: (v: string) => void }> = [
    { label: '교내 상담', checked: detail.assessPriorSupportSchoolCounsel, onToggle: () => setDetail('assessPriorSupportSchoolCounsel', !detail.assessPriorSupportSchoolCounsel), detail: detail.assessPriorSupportSchoolCounselDetail, onDetailChange: v => setDetail('assessPriorSupportSchoolCounselDetail', v) },
    { label: '교내 프로그램', checked: detail.assessPriorSupportSchoolProgram, onToggle: () => setDetail('assessPriorSupportSchoolProgram', !detail.assessPriorSupportSchoolProgram), detail: detail.assessPriorSupportSchoolProgramDetail, onDetailChange: v => setDetail('assessPriorSupportSchoolProgramDetail', v) },
    { label: '전문기관 치료', checked: detail.assessPriorSupportSpecialistTreatment, onToggle: () => setDetail('assessPriorSupportSpecialistTreatment', !detail.assessPriorSupportSpecialistTreatment), detail: detail.assessPriorSupportSpecialistTreatmentDetail, onDetailChange: v => setDetail('assessPriorSupportSpecialistTreatmentDetail', v) },
    { label: '긴급 복지지원', checked: detail.assessPriorSupportEmergencyWelfare, onToggle: () => setDetail('assessPriorSupportEmergencyWelfare', !detail.assessPriorSupportEmergencyWelfare), detail: detail.assessPriorSupportEmergencyWelfareDetail, onDetailChange: v => setDetail('assessPriorSupportEmergencyWelfareDetail', v) },
  ];

  return (
    <>
      <div style={{ height: 1, background: '#E7E7ED', margin: '4px 0 8px' }} />
      <CardTitle>2. 의뢰 및 접수 경위</CardTitle>

      <div>
        <div style={{ ...labelS, fontWeight: 700, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}>의뢰 경위</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {REFERRAL_PATH_OPTIONS.map(opt => {
            const active = detail.assessReferralPath.includes(opt);
            return (
              <button key={opt} disabled={!editMode} onClick={() => toggleReferralPath(opt)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 16, fontSize: 12.5, fontWeight: 700, cursor: editMode ? 'pointer' : 'default', fontFamily: 'inherit', border: `1.5px solid ${active ? '#2A6EF0' : '#e5e7eb'}`, background: active ? '#EFF4FF' : '#fff', color: active ? '#2A6EF0' : 'var(--text-muted)' }}>
                {active && <Check size={12} />}
                {opt}
              </button>
            );
          })}
          {detail.assessReferralPath.includes('기타') && (
            <input value={detail.assessReferralPathOther} onChange={e => setDetail('assessReferralPathOther', e.target.value)} disabled={!editMode}
              style={{ ...inputS, width: 140 }} placeholder="직접 입력" />
          )}
        </div>
      </div>

      <div>
        <div style={{ ...labelS, fontWeight: 700, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}>주 호소 문제</div>
        <input value={detail.assessChiefComplaint} onChange={e => setDetail('assessChiefComplaint', e.target.value)} disabled={!editMode}
          style={{ ...inputS, width: '100%', background: '#f9fafb' }} placeholder="ex) 학생/의뢰인이 진술한 가장 시급한 어려움을 그대로 기술" />
      </div>

      <div>
        <div style={{ ...labelS, fontWeight: 700, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}>의뢰 전 지원내용</div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: '10px 14px', background: '#F9FAFB', display: 'flex', gap: 16, width: 'fit-content', flexShrink: 0 }}>
            {(['유', '무'] as const).map(opt => (
              <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: editMode ? 'pointer' : 'default' }}>
                <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
                  checked={detail.assessPriorSupportStatus === opt}
                  onChange={() => editMode && setDetail('assessPriorSupportStatus', detail.assessPriorSupportStatus === opt ? '' : opt)}
                  style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                {opt}
              </label>
            ))}
          </div>
          <div style={{ flex: 1, minWidth: 0, border: '1px solid #E7E7ED', borderRadius: 10, padding: '10px 14px', background: '#fff', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: '8px 16px', marginTop: -20 }}>
            {priorSupportItems.map(item => (
              <label key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: editMode ? 'pointer' : 'default', minWidth: 0 }}>
                <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
                  checked={item.checked} onChange={() => editMode && item.onToggle()}
                  style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none', flexShrink: 0 }} />
                <span style={{ whiteSpace: 'nowrap', flexShrink: 0, fontWeight: item.checked ? 700 : 400 }}>{item.label}</span>
                <span style={{ color: 'var(--text-muted)', flexShrink: 0, fontWeight: item.checked ? 700 : 400 }}>(내용:</span>
                <input value={item.detail} onChange={e => item.onDetailChange(e.target.value)} disabled={!editMode}
                  style={{ ...inputS, flex: '1 1 0%', minWidth: 0, padding: '3px 8px', fontWeight: item.checked ? 700 : 400 }} />
                <span style={{ color: 'var(--text-muted)', flexShrink: 0, fontWeight: item.checked ? 700 : 400 }}>)</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

// ─── 사정Assessment - 1. 기본 학생정보 (+ 2. 의뢰 및 접수 경위) ─────────────────

interface StudentSummaryCardProps extends AssessmentSectionProps {
  cur: FullStudent;
  gd: GradeInfo;
  age: number | null;
  studentDirectory: FullStudent[];
  studentId: string | null;
  computedHouseholdQual: string;
  computedFamilyType: string;
  computedGuardianRelation: string;
  autoProgramCount: number;
  autoScholarshipCount: number;
  gradeNums: number[];
  gradeData: Record<number, GradeInfo>;
  gradeYear: (g: number) => number;
  /** 의뢰 및 접수 경위를 함께 보일지. 사정 탭에서만 true (계획·중간점검·종결 탭은 기본 학생정보만 사용) */
  showReferral?: boolean;
}

export const StudentSummaryCard: React.FC<StudentSummaryCardProps> = ({
  detail, editMode, setDetail, cur, gd, age, studentDirectory, studentId,
  computedHouseholdQual, computedFamilyType, computedGuardianRelation, autoProgramCount, autoScholarshipCount,
  gradeNums, gradeData, gradeYear, showReferral = true,
}) => (
  <div style={cardS}>
    <CardTitle>1. 기본 학생정보</CardTitle>
    <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', gap: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20, fontWeight: 800 }}>{cur.name}</span>
            {gd.role && <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: '#2A6EF0', color: '#fff' }}>{gd.role}</span>}
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {cur.currentGrade ?? cur.grade ?? '—'}-{gd.class ?? cur.cls ?? '—'} {(gd.number ?? cur.num) ? `${gd.number ?? cur.num}번` : ''}
          </span>
          <div style={{ height: 8 }} />
          <SiblingPicker refs={detail.siblingRefs} editable={false} students={studentDirectory} selfId={studentId ?? ''} onChange={() => {}} />
        </div>

        <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

        <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'flex-start', gap: 14, flexShrink: 0, whiteSpace: 'nowrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{computedHouseholdQual}</div>
            {cur.incomeRatio && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가정유형</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{computedFamilyType}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>주양육자</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{computedGuardianRelation}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>참여P/G</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{autoProgramCount}개</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>장학금</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{autoScholarshipCount}회</div>
          </div>
        </div>

        <table style={{ borderCollapse: 'collapse', flex: '1 1 0', minWidth: 0, height: 'fit-content', border: '1px solid #E7E7ED' }}>
          <thead>
            <tr>
              <th style={{ ...thGradeS, width: 52 }} rowSpan={2}>학년도</th>
              <th style={{ ...thGradeS, width: 78 }} rowSpan={2}>학년·반·번호</th>
              <th style={{ ...thGradeS, width: 58 }} rowSpan={2}>담임교사</th>
              <th style={{ ...thGradeS, width: 52 }} rowSpan={2}>가구자격</th>
            </tr>
          </thead>
          <tbody>
            {gradeNums.slice().reverse().map(g => {
              const row = gradeData[g] ?? gd;
              return (
                <tr key={g}>
                  <td style={tdGradeS}>{gradeYear(g)}</td>
                  <td style={tdGradeS}>{g}-{row.class ?? '—'}-{row.number ?? '—'}</td>
                  <td style={tdGradeS}>{row.teacher || '—'}</td>
                  <td style={tdGradeS}>{computeHouseholdQualLabel(row.householdQualification ? { ...cur, householdQual: row.householdQualification } : cur) || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {detail.statusTags.length > 0 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {detail.statusTags.map((t, i) => (
            <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-muted)' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: ['#ef4444', '#9ca3af', '#f59e0b', '#3b82f6'][i % 4] }} />
              {t}
            </span>
          ))}
        </div>
      )}
    </div>

    {showReferral && <ReferralSection detail={detail} editMode={editMode} setDetail={setDetail} />}
  </div>
);

// ─── 사정Assessment - 3. 가족 및 방과후 생활 ───────────────────────────────────

export const FamilyAfterSchoolSection: React.FC<AssessmentSectionProps> = ({ detail, editMode, setDetail }) => (
  <div style={cardS}>
    <CardTitle>3. 가족 및 방과후 생활</CardTitle>

    <div>
      <div style={{ ...labelS, fontWeight: 700, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}>가족관계</div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <colgroup>
            <col style={{ width: 44 }} /><col style={{ width: 70 }} /><col style={{ width: 64 }} /><col style={{ width: 50 }} />
            <col style={{ width: 70 }} /><col style={{ width: 40 }} /><col style={{ width: 125 }} /><col />
            {editMode && <col style={{ width: 28 }} />}
          </colgroup>
          <thead>
            <tr>
              <th style={thL}>주양육자</th>
              <th style={thL}>성명</th><th style={thL}>관계</th><th style={thL}>연령</th><th style={thL}>직업</th>
              <th style={thL}>동거</th><th style={thL}>연락처</th><th style={thL}>비고 (건강·국적·형제)</th>
              {editMode && <th style={thL} />}
            </tr>
          </thead>
          <tbody>
            {detail.familyMembers.length === 0 && !editMode && (
              <tr><td style={tdL} colSpan={8}>등록된 가족관계가 없습니다.</td></tr>
            )}
            {detail.familyMembers.map((m, i) => (
              <tr key={m.id}>
                <td style={tdL}>
                  <CheckCell checked={m.isPrimary} editable={editMode} onToggle={() => setDetail('familyMembers', detail.familyMembers.map((x, j) => ({ ...x, isPrimary: j === i })))} />
                </td>
                {(['name', 'relation', 'age', 'job'] as const).map(k => (
                  <td key={k} style={tdL}>
                    {editMode ? <input value={m[k]} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m[k] || '—'}
                  </td>
                ))}
                <td style={tdL}>
                  <span onClick={() => editMode && setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, cohabiting: !x.cohabiting } : x))} style={{ cursor: editMode ? 'pointer' : 'default' }}>
                    {m.cohabiting ? 'O' : 'X'}
                  </span>
                </td>
                <td style={tdL}>
                  {editMode ? <input value={m.contact} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, contact: formatPhone(e.target.value) } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.contact || '—'}
                </td>
                <td style={{ ...tdL, textAlign: 'left' }}>
                  {editMode ? <input value={m.note} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} style={{ ...inputS, width: '100%' }} /> : m.note || '—'}
                </td>
                {editMode && (
                  <td style={tdL}>
                    <button onClick={() => setDetail('familyMembers', detail.familyMembers.filter((_, j) => j !== i))} style={{ background: 'none', cursor: 'pointer', color: '#bbb' }}><X size={13} /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {editMode && (
          <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '', isPrimary: detail.familyMembers.length === 0 } as FamilyMember])}
            style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed #C7CBD6', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
        )}
      </div>
    </div>

    <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <CardTitle>취침시간</CardTitle>
      <div style={{ ...grayBoxS, fontSize: 13 }}>
        {detail.bedTime || detail.wakeTime ? `취침 ${detail.bedTime || '—'} ~ 기상 ${detail.wakeTime || '—'}` : '—'}
      </div>

      <div style={{ height: 1, background: '#E7E7ED' }} />

      <MealResolutionFields detail={detail} editMode={editMode} setDetail={setDetail} />
    </div>

    <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <CardTitle>방과후 보호</CardTitle>
      <div style={{ display: 'flex', gap: 12 }}>
        <span style={{ flex: 2, textAlign: 'center', padding: '4px 10px', borderRadius: 8, background: '#EFF4FF', color: '#2A6EF0', fontSize: 12, fontWeight: 700 }}>외부 기관 보호</span>
        <span style={{ flex: 1, textAlign: 'center', padding: '4px 10px', borderRadius: 8, background: '#EFF4FF', color: '#2A6EF0', fontSize: 12, fontWeight: 700 }}>자택 체류</span>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 2, minWidth: 0, display: 'flex', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>주 이용기관(1순위)</span>
            <select value={detail.assessAfterSchoolPrimary} onChange={e => setDetail('assessAfterSchoolPrimary', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
              <option value="">선택</option>
              {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>주 이용기관(2순위)</span>
            <select value={detail.assessAfterSchoolSecondary} onChange={e => setDetail('assessAfterSchoolSecondary', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
              <option value="">선택</option>
              {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>자택 체류시 동반자</span>
          <select value={detail.assessHomeAloneCompanion} onChange={e => setDetail('assessHomeAloneCompanion', e.target.value)} style={{ ...pillSelectS, flex: 1, minWidth: 0 }}>
            <option value="">선택</option>
            {ASSESS_HOME_ALONE_COMPANION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </div>
    </div>
  </div>
);

// ─── 사정Assessment - 4. 종합 사정(나형) ───────────────────────────────────────

interface ComprehensiveAssessmentSectionProps extends AssessmentSectionProps {
  onTypeChange: (v: StudentDetailExtra['assessmentType']) => void;
  welfareCategories: WelfareServiceCategoryGroup[];
}

// 판정 — 가형/나형 공용
const VerdictBlock: React.FC<AssessmentSectionProps & { welfareCategories: WelfareServiceCategoryGroup[] }> = ({ detail, editMode, setDetail, welfareCategories }) => {
  return (
    <div style={{ background: '#F9FAFB', border: '1px solid #E7E7ED', borderRadius: 10, marginTop: 4, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>판정</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap' }}>학생에게 필요한 지원</span>
        <div style={{ flex: 1, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, padding: '8px 12px' }}>
          <WelfareServicePicker categories={welfareCategories} tags={detail.assessNeededSupport} editable={editMode} onChange={t => { setDetail('assessNeededSupport', t); setDetail('welfareServices', t); }} />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 700, flexShrink: 0, width: 110 }}>향후 조치사항</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {ASSESS_FUTURE_ACTION_OPTIONS.map(opt => {
            const active = detail.assessFutureAction === opt;
            return (
              <button key={opt} disabled={!editMode} onClick={() => setDetail('assessFutureAction', active ? '' : opt)}
                style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', borderRadius: 16, fontSize: 12.5, fontWeight: 700, cursor: editMode ? 'pointer' : 'default', fontFamily: 'inherit', border: `1.5px solid ${active ? '#2A6EF0' : '#e5e7eb'}`, background: active ? '#EFF4FF' : '#fff', color: active ? '#2A6EF0' : 'var(--text-muted)' }}>
                {active && <Check size={12} />}
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 24, fontSize: 13, borderTop: '1px solid #E7E7ED', paddingTop: 10 }}>
        {editMode ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: 'var(--text-muted)' }}>작성일</span>
            <input type="date" value={detail.assessDate} onChange={e => setDetail('assessDate', e.target.value)} style={{ ...inputS, width: 140 }} />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'baseline' }}>
                  <span style={{ marginRight: 6 }}>{detail.assessDate ? `20${detail.assessDate.slice(2, 4)}` : '20  '}</span><span style={{ marginRight: 3 }}>년</span>
                  <span style={{ minWidth: 14, textAlign: 'center', marginRight: 3 }}>{detail.assessDate ? detail.assessDate.slice(5, 7) : '  '}</span><span style={{ marginRight: 3 }}>월</span>
                  <span style={{ minWidth: 14, textAlign: 'center', marginRight: 3 }}>{detail.assessDate ? detail.assessDate.slice(8, 10) : '  '}</span><span>일</span>
                </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: 'var(--text-muted)' }}>작성자:</span>
          {editMode ? (
            <input value={detail.assessAuthor} onChange={e => setDetail('assessAuthor', e.target.value)} style={{ ...inputS, width: 100 }} placeholder="이름" />
          ) : (
            <span>{detail.assessAuthor || '   '}<span style={{ marginLeft: 12 }}>(인)</span></span>
          )}
        </div>
      </div>
    </div>
  );
};

// 가형 표
const TypeATable: React.FC<AssessmentSectionProps> = ({ detail, editMode, setDetail }) => {
  const toggle = <K extends keyof StudentDetailExtra>(key: K, arr: string[], opt: string) =>
    setDetail(key, (arr.includes(opt) ? arr.filter(v => v !== opt) : [...arr, opt]) as StudentDetailExtra[K]);

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
        <colgroup><col style={{ width: 83 }} /><col style={{ width: 63 }} /><col /></colgroup>
        <thead>
          <tr>
            <th colSpan={2} style={{ ...thL, background: '#D6D9DE' }}>영역별 문제 및 욕구</th>
            <th style={{ ...thL, background: '#D6D9DE' }}>내용</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td rowSpan={2} style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>
              학교생활<br />
              <span style={{ fontSize: 10 }}>(교우/출석)</span><br />
              및<br />
              <span style={{ fontSize: 12 }}>심리/정서적</span><br />
              상황
            </td>
            <td colSpan={2} style={{ ...assessContentTdS, padding: 0, border: 'none' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', borderRight: '1px solid #E7E7ED', tableLayout: 'fixed' }}>
                <colgroup>
                  <col style={{ width: 50 }} /><col style={{ width: 115 }} />
                  <col style={{ width: 54 }} /><col style={{ width: 115 }} />
                  <col style={{ width: 54 }} /><col style={{ width: 60 }} />
                </colgroup>
                <tbody>
                  <tr>
                    <td style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>출결상황</td>
                    <td style={assessContentTdS}><AssessRadioGroup options={ASSESS_A_ATTENDANCE_OPTIONS} value={detail.assessAAttendance} editMode={editMode} onChange={v => setDetail('assessAAttendance', v)} /></td>
                    <td style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>교우관계</td>
                    <td style={assessContentTdS}><AssessRadioGroup options={ASSESS_A_PEER_RELATION_OPTIONS} value={detail.assessAPeerRelation} editMode={editMode} onChange={v => setDetail('assessAPeerRelation', v)} /></td>
                    <td style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>징계여부</td>
                    <td style={assessContentTdS}><AssessRadioGroup options={ASSESS_A_DISCIPLINARY_OPTIONS} value={detail.assessADisciplinary} editMode={editMode} onChange={v => setDetail('assessADisciplinary', v)} /></td>
                  </tr>
                  <tr>
                    <td style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>학업성취도</td>
                    <td colSpan={5} style={assessContentTdS}><AssessRadioGroup options={ASSESS_A_ACADEMIC_OPTIONS} value={detail.assessAAcademic} editMode={editMode} onChange={v => setDetail('assessAAcademic', v)} /></td>
                  </tr>
                  <tr>
                    <td rowSpan={2} style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>관찰된<br />어려움<br /><span style={{ fontSize: 10 }}>(중복체크)</span></td>
                    <td style={{ ...assessLabelCellS, fontSize: 12, padding: '4px 4px' }}>학기초<br />심리검사 결과</td>
                    <td colSpan={4} style={assessContentTdS}>
                      <AssessCheckGroup options={ASSESS_A_PSYCH_TEST_OPTIONS} selected={detail.assessAPsychTest} editMode={editMode}
                        onToggle={opt => toggle('assessAPsychTest', detail.assessAPsychTest, opt)}
                        otherValue={detail.assessAPsychTestOther} onOtherChange={v => setDetail('assessAPsychTestOther', v)} />
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} style={assessContentTdS}>
                      <AssessCheckGroup options={ASSESS_A_DIFFICULTY_OPTIONS} selected={detail.assessADifficulty} editMode={editMode}
                        onToggle={opt => toggle('assessADifficulty', detail.assessADifficulty, opt)}
                        otherValue={detail.assessADifficultyOther} onOtherChange={v => setDetail('assessADifficultyOther', v)} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={assessContentTdS}>
              <AssessTextBlock value={detail.assessASchoolLifeContent} editMode={editMode} onChange={v => setDetail('assessASchoolLifeContent', v)} minHeight={ASSESS_A_CONTENT_MIN_H} />
            </td>
          </tr>

          <tr>
            <td rowSpan={3} style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>
              가족<br />
              <span style={{ fontSize: 10 }}>(가족관계<br />/경제)</span><br />
              및<br />
              복지적<br />
              어려움
            </td>
            <td colSpan={2} style={assessContentTdS}>
              <AssessCheckGroup options={ASSESS_A_FAMILY_ISSUE_OPTIONS} selected={detail.assessAFamilyIssue} editMode={editMode}
                onToggle={opt => toggle('assessAFamilyIssue', detail.assessAFamilyIssue, opt)}
                otherValue={detail.assessAFamilyIssueOther} onOtherChange={v => setDetail('assessAFamilyIssueOther', v)} />
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={assessContentTdS}>
              <AssessCheckGroup options={ASSESS_A_WELFARE_NEED_OPTIONS} selected={detail.assessAWelfareNeed} editMode={editMode}
                onToggle={opt => toggle('assessAWelfareNeed', detail.assessAWelfareNeed, opt)}
                otherOption="기타 긴급비" otherValue={detail.assessAWelfareNeedOther} onOtherChange={v => setDetail('assessAWelfareNeedOther', v)} columns={3} />
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={assessContentTdS}>
              <AssessTextBlock value={detail.assessAFamilyContent} editMode={editMode} onChange={v => setDetail('assessAFamilyContent', v)} minHeight={ASSESS_A_CONTENT_MIN_H} />
            </td>
          </tr>

          <tr>
            <td rowSpan={2} style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>강점 및<br />자원 파악</td>
            <td style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>학생<br />내적 강점</td>
            <td style={assessContentTdS}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <AssessCheckGroup options={ASSESS_A_STUDENT_STRENGTH_OPTIONS} selected={detail.assessAStudentStrength} editMode={editMode}
                  onToggle={opt => toggle('assessAStudentStrength', detail.assessAStudentStrength, opt)} gap="5px 8px" />
                <div style={{ height: 1, background: '#E7E7ED', margin: '0 -10px' }} />
                <AssessTextBlock value={detail.assessAStudentStrengthContent} editMode={editMode} onChange={v => setDetail('assessAStudentStrengthContent', v)} minHeight={ASSESS_A_CONTENT_MIN_H} />
              </div>
            </td>
          </tr>
          <tr>
            <td style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>환경적<br />자원</td>
            <td style={assessContentTdS}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <AssessCheckGroup options={ASSESS_A_ENV_RESOURCE_OPTIONS} selected={detail.assessAEnvResource} editMode={editMode}
                  onToggle={opt => toggle('assessAEnvResource', detail.assessAEnvResource, opt)} gap="5px 8px" />
                <div style={{ height: 1, background: '#E7E7ED', margin: '0 -10px' }} />
                <AssessTextBlock value={detail.assessAEnvResourceContent} editMode={editMode} onChange={v => setDetail('assessAEnvResourceContent', v)} minHeight={ASSESS_A_CONTENT_MIN_H} />
              </div>
            </td>
          </tr>

          <tr>
            <td colSpan={2} style={{ ...assessLabelCellS, textAlign: 'center', fontSize: 12 }}>사정<br />종합의견</td>
            <td style={assessContentTdS}>
              <AssessTextBlock value={detail.assessASummary} editMode={editMode} onChange={v => setDetail('assessASummary', v)} bold />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export const ComprehensiveAssessmentSection: React.FC<ComprehensiveAssessmentSectionProps> = ({ detail, editMode, setDetail, onTypeChange, welfareCategories }) => (
  <div style={cardS}>
    <CardTitle right={
      <AssessTypeDropdown value={detail.assessmentType || '나형'} onChange={onTypeChange} />
    }>4. 종합 사정</CardTitle>

    {detail.assessmentType === '가형' ? (
      <TypeATable detail={detail} editMode={editMode} setDetail={setDetail} />
    ) : (
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup><col style={{ width: 70 }} /><col style={{ width: 90 }} /><col /></colgroup>
          <thead>
            <tr>
              <th colSpan={2} style={{ ...thL, background: '#D6D9DE' }}>영역별 문제 및 욕구</th>
              <th style={{ ...thL, background: '#D6D9DE' }}>내용</th>
            </tr>
          </thead>
          <tbody>
            <AssessRow editMode={editMode} mainLabel="개인" subLabel="심리/건강 등" value={detail.assessIndividual} onChange={v => setDetail('assessIndividual', v)} />
            <AssessRow editMode={editMode} mainLabel="가족" subLabel="가족관계/경제" value={detail.assessFamily} onChange={v => setDetail('assessFamily', v)} />
            <AssessRow editMode={editMode} mainLabel="학교생활" subLabel="교우/출석" value={detail.assessSchoolLife} onChange={v => setDetail('assessSchoolLife', v)} />
            <AssessRow editMode={editMode} mainLabel="지역사회" subLabel="자원" value={detail.assessCommunity} onChange={v => setDetail('assessCommunity', v)} />
            <tr>
              <td rowSpan={2} style={{ ...assessLabelCellS, textAlign: 'center' }}>강점 및<br />자원 파악</td>
              <td style={{ ...assessLabelCellS, textAlign: 'center' }}>학생 내적 강점</td>
              <td style={assessContentTdS}>
                {editMode ? (
                  <textarea ref={autoGrowTextarea} value={detail.assessStudentStrength} onChange={e => { setDetail('assessStudentStrength', e.target.value); autoGrowTextarea(e.target); }} style={assessRowTaS} placeholder="(예) 내용을 서술해주세요." />
                ) : (
                  <div style={assessRowDisplayS}>{detail.assessStudentStrength || '—'}</div>
                )}
              </td>
            </tr>
            <tr>
              <td style={{ ...assessLabelCellS, textAlign: 'center' }}>환경적 자원</td>
              <td style={assessContentTdS}>
                {editMode ? (
                  <textarea ref={autoGrowTextarea} value={detail.assessEnvResource} onChange={e => { setDetail('assessEnvResource', e.target.value); autoGrowTextarea(e.target); }} style={assessRowTaS} placeholder="(예) 내용을 서술해주세요." />
                ) : (
                  <div style={assessRowDisplayS}>{detail.assessEnvResource || '—'}</div>
                )}
              </td>
            </tr>
            <AssessRow editMode={editMode} mainLabel="사정 종합의견" value={detail.assessSummary} onChange={v => setDetail('assessSummary', v)} bold />
          </tbody>
        </table>
      </div>
    )}

    <VerdictBlock detail={detail} editMode={editMode} setDetail={setDetail} welfareCategories={welfareCategories} />
  </div>
);
