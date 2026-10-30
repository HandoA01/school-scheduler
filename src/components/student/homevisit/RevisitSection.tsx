import React from 'react';
import {
  type HomeVisitForm, type SectionProps,
  lS, iS, taS, chipStyle, MultiToggle, SingleToggle, LabeledRow, grayInputStyle,
} from './InitialVisitSection';
import {
  REVISIT_PURPOSE_OPTIONS, SERVICE_TYPE_OPTIONS, SERVICE_STATUS_OPTIONS,
  CHANGE_HOUSING_OPTIONS, CHANGE_PARENTING_OPTIONS, CHANGE_STUDENT_OPTIONS, CHANGE_AFTERSCHOOL_OPTIONS,
  GOAL_ACHIEVEMENT_OPTIONS,
} from '../../../constants/homeVisit';

type ServiceCheck = NonNullable<HomeVisitForm['serviceChecks']>[number];

// ─── 1. 재방문 목적 및 점검 사항 ───────────────────────────────────────────────

export const RevisitPurposeSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
    <MultiToggle options={REVISIT_PURPOSE_OPTIONS} value={form.revisitPurpose ?? []} onChange={v => set('revisitPurpose', v)} />
    {(form.revisitPurpose ?? []).includes('기타') && (
      <input value={form.revisitPurposeOther ?? ''} onChange={e => set('revisitPurposeOther', e.target.value)} placeholder="기타 입력"
        style={{ ...iS, ...grayInputStyle, width: 200 }} />
    )}
  </div>
);

// ─── 2. 서비스 점검 ────────────────────────────────────────────────────────────

export const ServiceCheckSection: React.FC<SectionProps> = ({ form, set }) => {
  const checks = form.serviceChecks ?? [];
  const updateAt = (idx: number, patch: Partial<ServiceCheck>) => {
    const next = checks.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    set('serviceChecks', next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {checks.map((c, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, ...(i > 0 ? { paddingTop: 14, borderTop: '1px solid var(--gray-100)' } : {}) }}>
          <LabeledRow label="제공된 서비스">
            <SingleToggle options={SERVICE_TYPE_OPTIONS} value={c.type} onChange={v => updateAt(i, { type: v })} />
          </LabeledRow>
          <LabeledRow label="서비스 이용상태">
            <SingleToggle options={SERVICE_STATUS_OPTIONS} value={c.status} onChange={v => updateAt(i, { status: v })} />
          </LabeledRow>
          <LabeledRow label="이용하지 않는경우 원인">
            <input value={c.reason} onChange={e => updateAt(i, { reason: e.target.value })} placeholder="예) 거리가 멀어서, 아이가 싫어해서 등"
              style={{ ...iS, ...grayInputStyle, fontSize: 12.5, padding: '4px 10px' }} />
          </LabeledRow>
        </div>
      ))}
    </div>
  );
};

export function addServiceCheck(form: HomeVisitForm, set: SectionProps['set']) {
  set('serviceChecks', [...(form.serviceChecks ?? []), { type: '', status: '', reason: '' }]);
}
export function removeServiceCheck(form: HomeVisitForm, set: SectionProps['set']) {
  const checks = form.serviceChecks ?? [];
  if (checks.length <= 1) return;
  set('serviceChecks', checks.slice(0, -1));
}

// ─── 3. 지난 방문 대비 변화 (이전 방문 시점과 비교) ─────────────────────────────

const ChangeRow: React.FC<{
  label: string; options: string[]; value: string; onChange: (v: string) => void;
  detail: string; onDetailChange: (v: string) => void;
}> = ({ label, options, value, onChange, detail, onDetailChange }) => (
  <div style={{ display: 'flex', gap: 14 }}>
    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0, width: 130 }}>{label}</span>
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <SingleToggle options={options} value={value} onChange={onChange} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 10, color: 'var(--text-light)', flexShrink: 0 }}>세부내용:</span>
        <input value={detail} onChange={e => onDetailChange(e.target.value)} style={{ ...iS, ...grayInputStyle, flex: 1, fontSize: 10.5, padding: '4px 10px' }} />
      </div>
    </div>
  </div>
);

export const ChangeComparisonSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <div style={{ display: 'flex', gap: 14, paddingBottom: 6, borderBottom: '1px solid var(--gray-100)' }}>
      <span style={{ fontSize: 9, color: 'var(--text-light)', flexShrink: 0, width: 130 }}>구분</span>
      <span style={{ fontSize: 9, color: 'var(--text-light)' }}>주요 변화 및 현황(이전 방문 시점과 비교)</span>
    </div>
    <ChangeRow label="가. 주거 / 위생환경" options={CHANGE_HOUSING_OPTIONS}
      value={form.changeHousing ?? ''} onChange={v => set('changeHousing', v)}
      detail={form.changeHousingDetail ?? ''} onDetailChange={v => set('changeHousingDetail', v)} />
    <ChangeRow label="나. 보호자 양육 태도 및 분위기" options={CHANGE_PARENTING_OPTIONS}
      value={form.changeParenting ?? ''} onChange={v => set('changeParenting', v)}
      detail={form.changeParentingDetail ?? ''} onDetailChange={v => set('changeParentingDetail', v)} />
    <ChangeRow label="다. 학생 생활태도" options={CHANGE_STUDENT_OPTIONS}
      value={form.changeStudent ?? ''} onChange={v => set('changeStudent', v)}
      detail={form.changeStudentDetail ?? ''} onDetailChange={v => set('changeStudentDetail', v)} />
    <ChangeRow label="라. 방과후/식사 환경 변화" options={CHANGE_AFTERSCHOOL_OPTIONS}
      value={form.changeAfterschool ?? ''} onChange={v => set('changeAfterschool', v)}
      detail={form.changeAfterschoolDetail ?? ''} onDetailChange={v => set('changeAfterschoolDetail', v)} />
  </div>
);

// ─── 4. 금회 상담 및 개입내용 ──────────────────────────────────────────────────

export const ConsultSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div>
      <label style={lS}>제공 및 지원 내용</label>
      <textarea value={form.consultSupportContent ?? ''} onChange={e => set('consultSupportContent', e.target.value)}
        placeholder="예) 식료품 키트 전달, 외부 기관 상담 연결 현황 안내 등" style={{ ...taS, ...grayInputStyle, minHeight: 54 }} />
    </div>
    <div>
      <label style={lS}>보호자 / 학생 면담</label>
      <textarea value={form.consultInterview ?? ''} onChange={e => set('consultInterview', e.target.value)}
        placeholder="예) 제공된 서비스에 대한 만족도, 최근 가정 내 발생한 변화나 문제" style={{ ...taS, ...grayInputStyle, minHeight: 54 }} />
    </div>
  </div>
);

// ─── 5. 평가 및 향후 모니터링 계획 ─────────────────────────────────────────────

export const EvaluationSection: React.FC<SectionProps> = ({ form, set }) => {
  const futureActions = form.futureActions ?? [];
  const toggleAction = (opt: string) => {
    const active = futureActions.includes(opt);
    set('futureActions', active ? futureActions.filter(a => a !== opt) : [...futureActions, opt]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <LabeledRow label="목표 달성도 평가">
        <SingleToggle options={GOAL_ACHIEVEMENT_OPTIONS} value={form.goalAchievement ?? ''} onChange={v => set('goalAchievement', v)} />
      </LabeledRow>
      <LabeledRow label="향후 조치사항">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {['서비스 유지', '사례 종결 논의'].map(opt => {
              const active = futureActions.includes(opt);
              return (
                <button key={opt} onClick={() => toggleAction(opt)} style={chipStyle(active, false)}>
                  {opt}
                </button>
              );
            })}
            {(() => {
              const active = futureActions.includes('개입 변경 및 수정');
              return (
                <div onClick={() => toggleAction('개입 변경 및 수정')} style={{ ...chipStyle(active, false), display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>개입 변경 및 수정</span>
                  <span style={{ fontWeight: 400 }}>(이유:</span>
                  <input value={form.futureActionReason ?? ''} onChange={e => set('futureActionReason', e.target.value)}
                    onClick={e => e.stopPropagation()} placeholder="입력"
                    style={{ border: 'none', background: grayInputStyle.background, borderRadius: 4, outline: 'none', fontFamily: 'inherit', fontSize: 10, color: 'inherit', width: 100, padding: '1px 4px' }} />
                  <span style={{ fontWeight: 400 }}>)</span>
                </div>
              );
            })()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button onClick={() => toggleAction('차기 재방문 계획')} style={chipStyle(futureActions.includes('차기 재방문 계획'), false)}>
              차기 재방문 계획
            </button>
            {futureActions.includes('차기 재방문 계획') && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>예정일:</span>
                <input type="date" value={form.nextVisitPlanDate ?? ''} onChange={e => set('nextVisitPlanDate', e.target.value)}
                  style={{ ...iS, ...grayInputStyle, width: 150, fontSize: 10.5, padding: '4px 10px' }} />
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>사유:</span>
                <input value={form.nextVisitPlanReason ?? ''} onChange={e => set('nextVisitPlanReason', e.target.value)}
                  style={{ ...iS, ...grayInputStyle, width: 160, fontSize: 10.5, padding: '4px 10px' }} />
              </div>
            )}
          </div>
        </div>
      </LabeledRow>
    </div>
  );
};
