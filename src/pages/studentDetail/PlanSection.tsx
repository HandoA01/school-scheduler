import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS, FileUploadField } from './common';
import { saveAttachment, openAttachment } from '../../lib/storage';
import { SERVICE_CATEGORY_OPTIONS, serviceCategoriesOf } from '../../constants/resource';
import type { ResourceRecord } from '../../constants/resource';
import type { StudentDetailExtra, CaseConferenceRecord, MonitoringRecord, ProcessLogRecord, PlanGoal } from '../../types';

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

type SetDetail = <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;

/* ── 진행중 / 종료 상태 뱃지 ── */
const StatusPills: React.FC<{ value: string; onChange: (v: string) => void; editMode: boolean }> = ({ value, onChange, editMode }) => (
  <div style={{ display: 'flex', gap: 6 }}>
    {['진행중', '종료'].map(v => (
      <button key={v} disabled={!editMode} onClick={() => onChange(v)} style={{
        padding: '3px 12px', borderRadius: 14, fontSize: 9, fontWeight: 700, cursor: editMode ? 'pointer' : 'default',
        fontFamily: 'inherit', border: `1px solid ${value === v ? 'var(--primary)' : 'var(--border)'}`,
        background: value === v ? '#EAF1FE' : 'var(--surface-2)', color: value === v ? 'var(--primary)' : 'var(--text-muted)',
      }}>{v}</button>
    ))}
  </div>
);

/* ── 체크박스 한 칸 ── */
const CheckOption: React.FC<{ label: string; checked: boolean; onToggle: () => void; editMode: boolean }> = ({ label, checked, onToggle, editMode }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: editMode ? 'pointer' : 'default', userSelect: 'none' }}>
    <input type="checkbox" checked={checked} disabled={!editMode} onChange={onToggle} style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: editMode ? 'pointer' : 'default', margin: 0 }} />
    <span style={{ fontSize: 10, fontWeight: checked ? 700 : 400, color: checked ? 'var(--primary)' : 'var(--text)' }}>{label}</span>
  </label>
);

/* ── 2. 동의 여부 ── */
export const ConsentCard: React.FC<{ detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail }> = ({ detail, editMode, setDetail }) => {
  // 질문과 동의/미동의를 붙여 한 덩어리로 두고, 질문은 문장 중간에서 접히지 않게 한다.
  // 폭이 모자라면 덩어리 단위로 줄바꿈되므로 질문이 두 줄로 쪼개지지 않는다.
  const item = (q: string, v: string, key: 'planConsentGuardian' | 'planConsentStudent') => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 10, color: 'var(--text)', whiteSpace: 'nowrap' }}>{q}</span>
      <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
        <CheckOption label="동의"   checked={v === '동의'}   onToggle={() => setDetail(key, v === '동의' ? '' : '동의')} editMode={editMode} />
        <CheckOption label="미동의" checked={v === '미동의'} onToggle={() => setDetail(key, v === '미동의' ? '' : '미동의')} editMode={editMode} />
      </div>
    </div>
  );
  return (
    <div style={cardS}>
      <CardTitle>2. 동의 여부</CardTitle>
      <div style={{ display: 'flex', alignItems: 'center', gap: 26, flexWrap: 'wrap', rowGap: 10 }}>
        {item('보호자가 동의 하였나요?', detail.planConsentGuardian, 'planConsentGuardian')}
        {item('학생에게 지원의 목적과 과정을 충분히 설명하였는가?', detail.planConsentStudent, 'planConsentStudent')}
      </div>
    </div>
  );
};

/* ── 첨부파일 ── */
export const PlanAttachmentCard: React.FC<{ detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail }> = ({ detail, editMode, setDetail }) => {
  const handleAdd = async (file: { name: string; path: string }) => {
    const saved = await saveAttachment(file.path);
    if (!saved) return;
    setDetail('planAttachments', [...detail.planAttachments, { id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath }]);
  };
  const handleRemove = (id: string) => setDetail('planAttachments', detail.planAttachments.filter(f => f.id !== id));
  return (
    <div style={cardS}>
      <CardTitle>첨부파일 <span style={{ fontWeight: 400, fontSize: 9, color: 'var(--text-muted)' }}>(사례관리 개별양식 사용시 파일로 첨부)</span></CardTitle>
      <FileUploadField files={detail.planAttachments} editable={editMode} onAdd={handleAdd} onRemove={handleRemove} onOpen={f => openAttachment(f.storedPath)} />
    </div>
  );
};

/* ── 4. 개입 계획 ── */
export const InterventionPlanCard: React.FC<{ detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail }> = ({ detail, editMode, setDetail }) => {
  const setGoal = (i: number, key: keyof PlanGoal, value: string) => {
    const goals = detail.planGoals.map((g, idx) => idx === i ? { ...g, [key]: value } : g);
    setDetail('planGoals', goals);
  };
  return (
    <div style={{ ...cardS, border: '1.5px solid var(--primary)' }}>
      <CardTitle right={<StatusPills value={detail.planStatus} onChange={v => setDetail('planStatus', v as StudentDetailExtra['planStatus'])} editMode={editMode} />}>4. 개입 계획 (Case Management Plan)</CardTitle>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
          <div style={{ ...grayBoxS, width: 110, flexShrink: 0, fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>장기 목표</div>
          <input disabled={!editMode} value={detail.planLongTermGoal} onChange={e => setDetail('planLongTermGoal', e.target.value)}
            placeholder="안정적인 식생활 확보 및 등교율 향상을 통한 학교 적응력 증대" style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
          <div style={{ ...grayBoxS, width: 110, flexShrink: 0, fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>개입 기간</div>
          <input disabled={!editMode} value={detail.planPeriod} onChange={e => setDetail('planPeriod', e.target.value)}
            style={{ ...grayBoxS, flex: 1, background: 'var(--surface)', fontSize: 10, outline: 'none', fontFamily: 'inherit' }} />
        </div>
      </div>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', marginTop: 4 }}>
        <colgroup><col style={{ width: 52 }} /><col style={{ width: '26%' }} /><col /><col style={{ width: '20%' }} /><col style={{ width: 64 }} /></colgroup>
        <thead>
          <tr>
            <th style={thL}>No</th>
            <th style={{ ...thL, whiteSpace: 'normal' }}>단기 목표<div style={{ fontSize: 9, fontWeight: 400 }}>(학생과 함께 측정 가능한 합의된 목표 설정)</div></th>
            <th style={thL}>실천계획 / 세부 개입 내용 / 서비스</th>
            <th style={thL}>연계기관/담당자</th>
            <th style={thL}>주기</th>
          </tr>
        </thead>
        <tbody>
          {detail.planGoals.map((g, i) => (
            <tr key={i}>
              <td style={{ ...tdL, fontWeight: 700, background: '#F9FAFC' }}>목표 {i + 1}</td>
              <td style={{ ...tdL, height: 34, padding: 2 }}><input disabled={!editMode} value={g.shortGoal} onChange={e => setGoal(i, 'shortGoal', e.target.value)} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={{ ...tdL, padding: 2 }}><input disabled={!editMode} value={g.actionPlan} onChange={e => setGoal(i, 'actionPlan', e.target.value)} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={{ ...tdL, padding: 2 }}><input disabled={!editMode} value={g.agency} onChange={e => setGoal(i, 'agency', e.target.value)} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={{ ...tdL, padding: 2 }}><input disabled={!editMode} value={g.cycle} onChange={e => setGoal(i, 'cycle', e.target.value)} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ── 3. 교내, 교외 서비스 지원 횟수 (resources.json 집계, 읽기 전용) ── */
const SERVICE_COUNT_COLS = [...SERVICE_CATEGORY_OPTIONS];

export const ServiceCountCard: React.FC<{ resources: ResourceRecord[] }> = ({ resources }) => (
  <div style={cardS}>
    <CardTitle>3. 교내, 교외 서비스 지원 횟수</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <thead><tr>{SERVICE_COUNT_COLS.map(c => <th key={c} style={{ ...thL, whiteSpace: 'normal' }}>{c}</th>)}</tr></thead>
      <tbody><tr>{SERVICE_COUNT_COLS.map(c => (
        <td key={c} style={{ ...tdL, height: 32, fontWeight: 700 }}>{resources.filter(r => serviceCategoriesOf(r).includes(c)).length}</td>
      ))}</tr></tbody>
    </table>
  </div>
);

/* ── 5. 과정 기록지 (processlog.json) ── */
export const PROCESS_SUMMARY_COLS = ['학습 및 진로', '문화체험', '심리정서', '보건의료', '생활지원', '가족지원', '경제지원', '지역자원연계', '기타'];

const EMPTY_LOG = { date: '', category: PROCESS_SUMMARY_COLS[0], content: '', note: '' };

/** fill: 남는 세로 공간을 표가 채우게 한다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const ProcessLogCard: React.FC<{
  fill?: boolean;
  detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail;
  records: ProcessLogRecord[];
  onAdd: (rec: Omit<ProcessLogRecord, 'id' | 'userId' | 'studentId'>) => Promise<void> | void;
  onDelete: (id: string) => void;
}> = ({ fill = false, detail, editMode, setDetail, records, onAdd, onDelete }) => {
  const [draft, setDraft] = useState(EMPTY_LOG);
  const canAdd = draft.date && draft.content;
  const handleAdd = async () => {
    if (!canAdd) return;
    await onAdd(draft);
    setDraft(EMPTY_LOG);
  };
  const counts = PROCESS_SUMMARY_COLS.map(c => records.filter(r => r.category === c).length);
  return (
    <div style={{ ...cardS, border: '1.5px solid var(--primary)', ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
      <CardTitle right={<StatusPills value={detail.processLogStatus} onChange={v => setDetail('processLogStatus', v as StudentDetailExtra['processLogStatus'])} editMode={editMode} />}>5. 과정 기록지 (Process Log)</CardTitle>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1, overflowY: 'auto', display: 'block' } : null) }}>
        <colgroup><col style={{ width: 96 }} /><col style={{ width: 84 }} /><col /><col style={{ width: '22%' }} /><col style={{ width: 24 }} /></colgroup>
        <thead><tr><th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>서비스지원 및 모니터링 내용</th><th style={thL}>비고</th><th style={thL} /></tr></thead>
        <tbody>
          {editMode && (
            <tr>
              <td style={{ ...tdL, padding: 2 }}><input type="date" value={draft.date} onChange={e => setDraft(d => ({ ...d, date: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9, padding: '4px 2px', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={{ ...tdL, padding: 2 }}>
                <select value={draft.category} onChange={e => setDraft(d => ({ ...d, category: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9, padding: '4px 2px', outline: 'none', fontFamily: 'inherit', cursor: 'pointer' }}>
                  {PROCESS_SUMMARY_COLS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </td>
              <td style={{ ...tdL, padding: 2 }}><input placeholder="입력" value={draft.content} onChange={e => setDraft(d => ({ ...d, content: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, padding: '4px 6px', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={{ ...tdL, padding: 2 }}><input value={draft.note} onChange={e => setDraft(d => ({ ...d, note: e.target.value }))} style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, padding: '4px 6px', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} /></td>
              <td style={tdL}>
                <button disabled={!canAdd} onClick={handleAdd} title="추가"
                  style={{ border: 'none', background: 'none', color: canAdd ? 'var(--primary)' : 'var(--border-strong)', fontSize: 15, fontWeight: 700, cursor: canAdd ? 'pointer' : 'default', lineHeight: 1, padding: 0 }}>＋</button>
              </td>
            </tr>
          )}
          {records.length === 0 ? emptyRows(4).map(i => (
            <tr key={i}><td style={{ ...tdL, height: 26 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
          )) : records.map(r => (
            <tr key={r.id}>
              <td style={tdL}>{r.date}</td><td style={tdL}>{r.category}</td>
              <td style={{ ...tdL, textAlign: 'left' }}>{r.content}</td><td style={{ ...tdL, textAlign: 'left' }}>{r.note}</td>
              <td style={tdL}>{editMode && <button onClick={() => onDelete(r.id)} title="삭제" style={{ border: 'none', background: 'none', color: 'var(--text-ghost)', cursor: 'pointer', padding: 0 }}>✕</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', marginTop: 10 }}>
        <thead><tr>{PROCESS_SUMMARY_COLS.map(c => <th key={c} style={{ ...thL, whiteSpace: 'normal', fontSize: 9 }}>{c}</th>)}</tr></thead>
        <tbody><tr>{counts.map((n, i) => <td key={PROCESS_SUMMARY_COLS[i]} style={{ ...tdL, height: 30, fontWeight: 700 }}>{n}</td>)}</tr></tbody>
      </table>
    </div>
  );
};

/* ── 중간점검(모니터링) 요약표 - monitoring.json 읽기 전용 미러 ── */
export const MonitoringSummaryCard: React.FC<{ records: MonitoringRecord[] }> = ({ records }) => (
  <div style={cardS}>
    <CardTitle>중간점검(모니터링)</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 110 }} /><col style={{ width: 66 }} /><col style={{ width: 90 }} /><col style={{ width: 106 }} /><col /></colgroup>
      <thead><tr>
        <th style={thL}>날짜(점검일)</th><th style={thL}>회차</th><th style={thL}>평가</th><th style={thL}>다음점검일</th><th style={thL}>모니터링 &amp; 평가</th>
      </tr></thead>
      <tbody>{records.length === 0 ? emptyRows(6).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      )) : records.map(r => (
        <tr key={r.id}>
          <td style={tdL}>{r.date}</td><td style={tdL}>{r.round}</td><td style={tdL}>{r.evaluation}</td>
          <td style={tdL}>{r.nextCheckDate}</td><td style={{ ...tdL, textAlign: 'left' }}>{r.note}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 3. 사례회의 진행 여부 - caseconference.json 읽기 전용 미러 ── */
const CONF_KIND_COLORS: Record<string, { bg: string; color: string }> = {
  교내:     { bg: '#E6F4EA', color: '#2e7d32' },
  수퍼비전: { bg: '#EAF1FE', color: 'var(--primary)' },
  통합:     { bg: '#EDEBFB', color: '#5b4bd6' },
};

export const CaseConferenceCard: React.FC<{
  detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail;
  records: CaseConferenceRecord[];
}> = ({ detail, editMode, setDetail, records }) => (
  <div style={cardS}>
    <CardTitle right={
      <div style={{ display: 'flex', gap: 12 }}>
        {(['진행함', '진행 예정', '진행하지 않음'] as const).map(v => (
          <CheckOption key={v} label={v} checked={detail.caseConfProgress === v} onToggle={() => setDetail('caseConfProgress', detail.caseConfProgress === v ? '' : v)} editMode={editMode} />
        ))}
      </div>
    }>3. 사례회의 진행 여부</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 92 }} /><col style={{ width: 74 }} /><col style={{ width: 56 }} /><col /><col style={{ width: 74 }} /><col style={{ width: 84 }} /></colgroup>
      <thead><tr>
        <th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>회기</th><th style={thL}>회의 주제</th><th style={thL}>참여인원</th><th style={thL}>장소</th>
      </tr></thead>
      <tbody>{records.length === 0 ? emptyRows(5).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      )) : records.map(r => (
        <tr key={r.id}>
          <td style={tdL}>{r.date}</td><td style={tdL}>{r.sub || r.kind}</td><td style={tdL}>—</td>
          <td style={{ ...tdL, textAlign: 'left' }}>{r.topic}</td>
          <td style={tdL}>{r.participantStudentIds.length + r.participantAdults.length}</td>
          <td style={tdL}>{r.location}</td>
        </tr>
      ))}</tbody>
    </table>
    <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
      {Object.entries(CONF_KIND_COLORS).map(([label, c]) => (
        <span key={label} style={{ padding: '2px 10px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: c.bg, color: c.color }}>{label}</span>
      ))}
      <span style={{ fontSize: 9, color: 'var(--text-muted)', alignSelf: 'center' }}>구분 표기</span>
    </div>
  </div>
);
