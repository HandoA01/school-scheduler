import React, { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton';
import RemoveButton from '../../components/ui/RemoveButton';
import type { MonitoringRecord } from '../../types';
import { cardS, CardTitle, thL, tdL, grayBoxS } from './common';

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* 보고서 안에서 쓰는 파란 세로줄 소제목 */
const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
    <div style={{ width: 3, height: 13, background: 'var(--primary)', borderRadius: 2 }} />
    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
  </div>
);

const RadioOption: React.FC<{ label: string; checked: boolean; onSelect: () => void; disabled?: boolean }> = ({ label, checked, onSelect, disabled }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: disabled ? 'default' : 'pointer', userSelect: 'none', flex: 1, minWidth: 0 }}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={onSelect} style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: disabled ? 'default' : 'pointer', margin: 0, flexShrink: 0 }} />
    <span style={{ fontSize: 9.5, whiteSpace: 'nowrap', fontWeight: checked ? 700 : 400, color: checked ? 'var(--primary)' : 'var(--text)' }}>{label}</span>
  </label>
);

/* ── 좌측: 모니터링 회차 정보 - monitoring.json 목록 ── */
/** fill: 남는 세로 공간을 표가 채운다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const MonitoringRoundCard: React.FC<{ records: MonitoringRecord[]; onDelete: (id: string) => void; editMode: boolean; fill?: boolean }> = ({ records, onDelete, editMode, fill = false }) => (
  <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
    <CardTitle>모니터링 회차 정보</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
      <colgroup><col style={{ width: 110 }} /><col style={{ width: 66 }} /><col style={{ width: 90 }} /><col style={{ width: 106 }} /><col /><col style={{ width: 26 }} /></colgroup>
      <thead><tr>
        <th style={thL}>날짜(점검일)</th><th style={thL}>회차</th><th style={thL}>평가</th><th style={thL}>다음점검일</th><th style={thL}>모니터링 &amp; 평가</th><th style={thL} />
      </tr></thead>
      <tbody>{records.length === 0 ? emptyRows(6).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      )) : records.map(r => (
        <tr key={r.id}>
          <td style={tdL}>{r.date}</td><td style={tdL}>{r.round}</td><td style={tdL}>{r.evaluation}</td>
          <td style={tdL}>{r.nextCheckDate}</td><td style={{ ...tdL, textAlign: 'left' }}>{r.note}</td>
          <td style={tdL}>{editMode && <RemoveButton onClick={() => onDelete(r.id)} title="삭제" />}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 제공된 서비스 한 블록 ── */
const USE_STATES = ['적극 이용 중', '불규칙적 이용', '이용중단', '거부'];

interface ServiceCheck { service: string; useState: string; reason: string }

const ServiceCheckBlock: React.FC<{ index: number; value: ServiceCheck; onChange: (v: ServiceCheck) => void; disabled: boolean }> = ({ index, value, onChange, disabled }) => (
  <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 10, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>제공된 서비스({index})</span>
      <input disabled={disabled} value={value.service} onChange={e => onChange({ ...value, service: e.target.value })} style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit', padding: '6px 10px' }} />
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 10, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>서비스 이용상태</span>
      <div style={{ display: 'flex', gap: 8, flex: 1 }}>
        {USE_STATES.map(s => <RadioOption key={s} label={s} checked={value.useState === s} onSelect={() => onChange({ ...value, useState: s })} disabled={disabled} />)}
      </div>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontSize: 10, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>이용하지 않는경우 원인</span>
      <input disabled={disabled} value={value.reason} onChange={e => onChange({ ...value, reason: e.target.value })} style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit', padding: '6px 10px' }} />
    </div>
  </div>
);

const EMPTY_REPORT = {
  date: '', method: '대면', methodDetail: '',
  serviceChecks: [{ service: '', useState: USE_STATES[0], reason: '' }] as ServiceCheck[],
  evaluation: '', nextCheckDate: '', note: '',
};

/* ── 우측: 사례관리 중간점검(모니터링) 보고서 - monitoring.json에 새 회차 추가 ── */
export const MidCheckReportCard: React.FC<{
  editMode: boolean;
  studentLabel: string;
  nextRound: number;
  onSave: (rec: Omit<MonitoringRecord, 'id' | 'userId' | 'studentId' | 'round'>) => Promise<void> | void;
}> = ({ editMode, studentLabel, nextRound, onSave }) => {
  const [form, setForm] = useState(EMPTY_REPORT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const setService = (i: number, v: ServiceCheck) =>
    setForm(prev => ({ ...prev, serviceChecks: prev.serviceChecks.map((s, idx) => idx === i ? v : s) }));
  const addService = () => setForm(prev => ({ ...prev, serviceChecks: [...prev.serviceChecks, { service: '', useState: USE_STATES[0], reason: '' }] }));
  const removeService = () => setForm(prev => ({ ...prev, serviceChecks: prev.serviceChecks.slice(0, -1) }));

  const handleSave = async () => {
    if (!form.date) { setError('중간점검일을 입력해주세요.'); return; }
    setError('');
    setSaving(true);
    try {
      await onSave(form);
      setForm(EMPTY_REPORT);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ ...cardS, gap: 14 }}>
      <div style={{ fontSize: 16, fontWeight: 800, textAlign: 'center', color: 'var(--text)', padding: '4px 0 2px' }}>
        사례관리 중간점검(모니터링) 보고서
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
        <FieldLabel>회차</FieldLabel>
        <div style={{ ...grayBoxS, background: 'var(--surface)', fontSize: 10, fontWeight: 600, padding: '6px 10px', marginBottom: 5 }}>{nextRound} 회차</div>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr', gap: 12 }}>
        <div><FieldLabel>학생명(학년/반)</FieldLabel><div style={{ ...grayBoxS, background: 'var(--surface)', minHeight: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600 }}>{studentLabel}</div></div>
        <div><FieldLabel>중간점검일</FieldLabel><input disabled={!editMode} type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', minHeight: 34, width: '100%', fontSize: 10, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></div>
        <div>
          <FieldLabel>점검 방법</FieldLabel>
          <div style={{ display: 'flex', gap: 8 }}>
            <select disabled={!editMode} value={form.method} onChange={e => setForm(p => ({ ...p, method: e.target.value }))} style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit', cursor: editMode ? 'pointer' : 'default' }}>
              <option>대면</option><option>비대면</option>
            </select>
            <input disabled={!editMode} value={form.methodDetail} onChange={e => setForm(p => ({ ...p, methodDetail: e.target.value }))} style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit' }} />
          </div>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', textAlign: 'right', marginTop: 2 }}>방법 or 장소</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <FieldLabel>2. 서비스 점검</FieldLabel>
          <div style={{ display: 'flex', gap: 6, marginBottom: 5 }}>
            <button disabled={!editMode} onClick={addService} style={pillBtn(true)}>추가</button>
            <button disabled={!editMode || form.serviceChecks.length <= 1} onClick={removeService} style={pillBtn(false)}>삭제</button>
          </div>
        </div>
        {form.serviceChecks.map((s, i) => <ServiceCheckBlock key={i} index={i + 1} value={s} onChange={v => setService(i, v)} disabled={!editMode} />)}
      </div>

      <div>
        <FieldLabel>중간점검 평가</FieldLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 8 }}>
          <div><FieldLabel>전체 평가</FieldLabel><input disabled={!editMode} value={form.evaluation} onChange={e => setForm(p => ({ ...p, evaluation: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', minHeight: 34, width: '100%', fontSize: 10, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></div>
          <div><FieldLabel>다음 점검일</FieldLabel><input disabled={!editMode} type="date" value={form.nextCheckDate} onChange={e => setForm(p => ({ ...p, nextCheckDate: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', minHeight: 34, width: '100%', fontSize: 10, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></div>
        </div>
        <textarea
          disabled={!editMode}
          value={form.note} onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
          placeholder={'• (사례관리 개입 후 학생에게 나타난 주요변화와 긍정적 성과 작성 )\n• (추후 점검 일정, 필요한 사후 지원 조치 또는 담임교사 전달사항 기재)'}
          style={{ ...grayBoxS, width: '100%', minHeight: 120, background: 'var(--surface)', fontSize: 10, lineHeight: 1.7, resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
        {error && <span style={{ fontSize: 9.5, color: 'var(--danger)' }}>{error}</span>}
        <ActionButton variant="primary" onClick={handleSave} disabled={saving || !editMode}>{saving ? '저장 중...' : '저장'}</ActionButton>
      </div>
    </div>
  );
};

const pillBtn = (primary: boolean): React.CSSProperties => ({
  padding: '3px 12px', borderRadius: 14, fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  border: `1px solid ${primary ? 'var(--primary)' : 'var(--border)'}`,
  background: primary ? 'var(--primary)' : 'var(--surface-2)', color: primary ? 'var(--surface)' : 'var(--text-muted)',
});
