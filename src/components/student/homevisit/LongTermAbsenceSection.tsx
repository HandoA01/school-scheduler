import React from 'react';
import {
  type SectionProps,
  lS, iS, taS, chipStyle, MultiToggle, SingleToggle, LabeledRow, grayInputStyle,
} from './InitialVisitSection';
import {
  RESIDING_OPTIONS,
  ABSENCE_REASON_HOME_OPTIONS, ABSENCE_REASON_CONDUCT_OPTIONS, ABSENCE_REASON_MALADAPT_OPTIONS, ABSENCE_REASON_ETC_OPTIONS,
  LONG_TERM_RESULT_ACTION_OPTIONS,
} from '../../../constants/homeVisit';
import CalendarPicker from '../../ui/CalendarPicker';

// ─── 2. 점검 결과 ──────────────────────────────────────────────────────────────

export const CheckStatusSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    <LabeledRow label="무단결석 시작일">
      <CalendarPicker singleDate value={form.absenceStartDate ?? ''} onChange={v => set('absenceStartDate', v)}
        style={{ ...iS, ...grayInputStyle, padding: '5px 8px', width: 130 }} />
    </LabeledRow>
    <LabeledRow label="학생 거주 여부">
      <SingleToggle options={RESIDING_OPTIONS} value={form.studentResiding ?? ''} onChange={v => set('studentResiding', v)} />
    </LabeledRow>
    <div>
      <label style={lS}>가정 환경 <span style={{ fontWeight: 400, fontSize: 8.5, color: 'var(--text-light)' }}>(방문자가 확인한 가정환경)</span></label>
      <textarea value={form.homeEnvironmentNote ?? ''} onChange={e => set('homeEnvironmentNote', e.target.value)}
        style={{ ...taS, ...grayInputStyle, minHeight: 64 }} />
    </div>
    <div>
      <label style={lS}>학생 면담 <span style={{ fontWeight: 400, fontSize: 8.5, color: 'var(--text-light)' }}>(학생의 신체 발달 등 외관)</span></label>
      <textarea value={form.studentInterviewNote ?? ''} onChange={e => set('studentInterviewNote', e.target.value)}
        style={{ ...taS, ...grayInputStyle, minHeight: 64 }} />
    </div>
    <div>
      <label style={lS}>보호자 면담 <span style={{ fontWeight: 400, fontSize: 8.5, color: 'var(--text-light)' }}>(향후 계획)</span></label>
      <textarea value={form.guardianInterviewNote ?? ''} onChange={e => set('guardianInterviewNote', e.target.value)}
        style={{ ...taS, ...grayInputStyle, minHeight: 64 }} />
    </div>
  </div>
);

// ─── 결석사유 ※주된 사유에 체크 ─────────────────────────────────────────────────

const AbsenceReasonRow: React.FC<{
  label: string; options: string[]; value: string[]; onChange: (v: string[]) => void;
  other: string; onOtherChange: (v: string) => void;
}> = ({ label, options, value, onChange, other, onOtherChange }) => (
  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0, width: 60 }}>{label}</span>
    <div style={{ flex: 1, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <MultiToggle options={options} value={value} onChange={onChange} />
      {value.includes('기타') && (
        <input value={other} onChange={e => onOtherChange(e.target.value)} placeholder="기타 입력"
          style={{ ...iS, ...grayInputStyle, width: 160 }} />
      )}
    </div>
  </div>
);

export const AbsenceReasonSection: React.FC<SectionProps> = ({ form, set }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <AbsenceReasonRow label="가사" options={ABSENCE_REASON_HOME_OPTIONS}
      value={form.absenceReasonHome ?? []} onChange={v => set('absenceReasonHome', v)}
      other={form.absenceReasonHomeOther ?? ''} onOtherChange={v => set('absenceReasonHomeOther', v)} />
    <AbsenceReasonRow label="품행" options={ABSENCE_REASON_CONDUCT_OPTIONS}
      value={form.absenceReasonConduct ?? []} onChange={v => set('absenceReasonConduct', v)}
      other={form.absenceReasonConductOther ?? ''} onOtherChange={v => set('absenceReasonConductOther', v)} />
    <AbsenceReasonRow label="부적응" options={ABSENCE_REASON_MALADAPT_OPTIONS}
      value={form.absenceReasonMaladapt ?? []} onChange={v => set('absenceReasonMaladapt', v)}
      other={form.absenceReasonMaladaptOther ?? ''} onOtherChange={v => set('absenceReasonMaladaptOther', v)} />
    <AbsenceReasonRow label="기타" options={ABSENCE_REASON_ETC_OPTIONS}
      value={form.absenceReasonEtc ?? []} onChange={v => set('absenceReasonEtc', v)}
      other={form.absenceReasonEtcOther ?? ''} onOtherChange={v => set('absenceReasonEtcOther', v)} />
  </div>
);

// ─── 가정방문 결과 조치사항 (장기결석) ───────────────────────────────────────────

export const LongTermResultSection: React.FC<SectionProps> = ({ form, set }) => {
  const actions = form.longTermResultActions ?? [];
  const toggle = (opt: string) => {
    const active = actions.includes(opt);
    set('longTermResultActions', active ? actions.filter(a => a !== opt) : [...actions, opt]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {LONG_TERM_RESULT_ACTION_OPTIONS.map(opt => (
        <LabeledRow key={opt} label="선택">
          <button onClick={() => toggle(opt)} style={chipStyle(actions.includes(opt), false)}>{opt}</button>
        </LabeledRow>
      ))}
      <LabeledRow label="기타">
        <textarea value={form.longTermResultNote ?? ''} onChange={e => set('longTermResultNote', e.target.value)}
          placeholder="조치사항 기재" style={{ ...taS, ...grayInputStyle, minHeight: 54 }} />
      </LabeledRow>
    </div>
  );
};
