import React from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS } from './common';
import type { StudentDetailExtra, ProcessLogRecord } from '../../types';

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

type SetDetail = <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;

const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
    <div style={{ width: 3, height: 13, background: 'var(--primary)', borderRadius: 2 }} />
    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
  </div>
);

const ValueInput: React.FC<{ value: string; onChange?: (v: string) => void; disabled?: boolean; type?: string; sub?: string }> = ({ value, onChange, disabled, type, sub }) => (
  <div style={{ ...grayBoxS, background: 'var(--surface)', minHeight: 34, display: 'flex', alignItems: 'center', gap: 6 }}>
    {onChange ? (
      <input type={type} value={value} disabled={disabled} onChange={e => onChange(e.target.value)}
        style={{ border: 'none', outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 10, fontWeight: 600, width: '100%', textAlign: 'center' }} />
    ) : (
      <span style={{ fontSize: 10, fontWeight: 600, width: '100%', textAlign: 'center' }}>{value}</span>
    )}
    {sub && <span style={{ fontSize: 9, fontWeight: 400, color: 'var(--text-muted)', flexShrink: 0 }}>{sub}</span>}
  </div>
);

/* ── 2. 사례 진행 사항 ── */
export const CaseProgressCard: React.FC<{ detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail }> = ({ detail, editMode, setDetail }) => (
  <div style={cardS}>
    <CardTitle right={
      <div style={{ display: 'flex', gap: 14 }}>
        {(['진행중', '종  결'] as const).map(v => {
          const on = detail.caseStatus === v;
          return (
            <label key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: editMode ? 'pointer' : 'default', userSelect: 'none' }}>
              <input type="checkbox" checked={on} disabled={!editMode} onChange={() => setDetail('caseStatus', v)} style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: editMode ? 'pointer' : 'default', margin: 0 }} />
              <span style={{ fontSize: 10, fontWeight: on ? 700 : 400, color: on ? 'var(--primary)' : 'var(--text)' }}>{v}</span>
            </label>
          );
        })}
      </div>
    }>2. 사례 진행 사항</CardTitle>
  </div>
);

/* ── 종결 보고서 작성 참고 자료 - 과정기록지(processlog.json)를 그대로 보여주는 참고용 뷰 ── */
/** fill: 남는 세로 공간을 표가 채운다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const ProgressReferenceCard: React.FC<{ records: ProcessLogRecord[]; fill?: boolean }> = ({ records, fill = false }) => (
  <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
    <CardTitle>종결 보고서 작성 참고 자료</CardTitle>
    <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)' }}>서비스 제공/연계 및 모니터링 (Progress &amp; Monitoring Case)</div>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
      <colgroup><col style={{ width: 96 }} /><col style={{ width: 70 }} /><col /><col style={{ width: '18%' }} /></colgroup>
      <thead><tr>
        <th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>개입 및 모니터링 내용</th><th style={thL}>비고</th>
      </tr></thead>
      <tbody>{records.length === 0 ? emptyRows(9).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      )) : records.map(r => (
        <tr key={r.id}>
          <td style={tdL}>{r.date}</td><td style={tdL}>{r.category}</td>
          <td style={{ ...tdL, textAlign: 'left' }}>{r.content}</td><td style={{ ...tdL, textAlign: 'left' }}>{r.note}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 3. 사례관리 종결 보고서 ── */
const CLOSE_REASONS = [
  { label: '목표달성 (설정한 목표를 대부분 충족함)', field: '' },
  { label: '전학', field: '전학 학교명:' },
  { label: '졸업', field: '진급 학교명:' },
  { label: '학업 중단', field: '' },
  { label: '학생 및 보호자 거부 / 중도포기', field: '' },
  { label: '기타', field: '사유:' },
];

export const CloseReportCard: React.FC<{ detail: StudentDetailExtra; editMode: boolean; setDetail: SetDetail; studentLabel: string }> = ({ detail, editMode, setDetail, studentLabel }) => {
  const setAchievement = (i: number, key: 'achievement' | 'note', value: string) => {
    const list = detail.closeGoalAchievements.map((a, idx) => idx === i ? { ...a, [key]: value } : a);
    setDetail('closeGoalAchievements', list);
  };
  return (
    <div style={{ ...cardS, gap: 14 }}>
      <CardTitle>3. 사례관리 종결 보고서</CardTitle>

      <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 16, fontWeight: 800, textAlign: 'center', color: 'var(--text)' }}>사례관리 종결 보고서</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1.2fr', gap: 12 }}>
          <div><FieldLabel>학생명(학년/반)</FieldLabel><ValueInput value={studentLabel} /></div>
          <div><FieldLabel>종결일</FieldLabel><ValueInput type="date" value={detail.closeDate} disabled={!editMode} onChange={v => setDetail('closeDate', v)} /></div>
          <div><FieldLabel>초기 등록일</FieldLabel><ValueInput type="date" value={detail.closeInitialDate} disabled={!editMode} onChange={v => setDetail('closeInitialDate', v)} sub="(총 개입기간:      )" /></div>
        </div>

        <div>
          <FieldLabel>종결사유</FieldLabel>
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
            {CLOSE_REASONS.map(r => {
              const on = detail.closeReason === r.label;
              return (
                <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: editMode ? 'pointer' : 'default', userSelect: 'none' }}>
                    <input type="checkbox" checked={on} disabled={!editMode} onChange={() => setDetail('closeReason', r.label)} style={{ width: 15, height: 15, accentColor: 'var(--primary)', cursor: editMode ? 'pointer' : 'default', margin: 0 }} />
                    <span style={{ fontSize: 10, fontWeight: on ? 700 : 400, color: on ? 'var(--primary)' : 'var(--text)', whiteSpace: 'nowrap' }}>{r.label}</span>
                  </label>
                  {r.field && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                      <span style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>({r.field}</span>
                      <input disabled={!editMode} value={detail.closeReasonDetail} onChange={e => setDetail('closeReasonDetail', e.target.value)}
                        style={{ flex: 1, border: 'none', borderBottom: '1px solid var(--border)', fontSize: 10, outline: 'none', fontFamily: 'inherit', padding: '2px 4px', background: 'transparent' }} />
                      <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>)</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <FieldLabel>목표달성도 평가</FieldLabel>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: 62 }} /><col /><col style={{ width: '30%' }} /><col style={{ width: '24%' }} /></colgroup>
            <thead><tr>
              <th style={thL}>No</th>
              <th style={{ ...thL, whiteSpace: 'normal' }}>단기 목표<div style={{ fontSize: 9, fontWeight: 400 }}>(학생과 함께 측정 가능한 합의된 목표 설정)</div></th>
              <th style={thL}>달성도 % / 상 중 하</th>
              <th style={thL}>비고</th>
            </tr></thead>
            <tbody>{detail.planGoals.map((g, i) => (
              <tr key={i}>
                <td style={{ ...tdL, fontWeight: 700, background: '#F9FAFC' }}>목표 {i + 1}</td>
                <td style={{ ...tdL, height: 34, textAlign: 'left' }}>{g.shortGoal || '—'}</td>
                <td style={{ ...tdL, padding: 2 }}>
                  <input disabled={!editMode} value={detail.closeGoalAchievements[i]?.achievement ?? ''} onChange={e => setAchievement(i, 'achievement', e.target.value)}
                    style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box', textAlign: 'center' }} />
                </td>
                <td style={{ ...tdL, padding: 2 }}>
                  <input disabled={!editMode} value={detail.closeGoalAchievements[i]?.note ?? ''} onChange={e => setAchievement(i, 'note', e.target.value)}
                    style={{ ...grayBoxS, background: 'var(--surface)', border: 'none', width: '100%', fontSize: 9.5, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>

        <div>
          <FieldLabel>종합 평가 및 향후 계획</FieldLabel>
          <textarea
            disabled={!editMode}
            value={detail.closeSummary} onChange={e => setDetail('closeSummary', e.target.value)}
            placeholder={'• (사례관리 개입 후 학생에게 나타난 주요변화와 긍정적 성과 작성 )\n• (종결 후 추후 점검 일정, 필요한 사후 지원 조치 또는 담임교사 전달사항 기재)'}
            style={{ ...grayBoxS, width: '100%', minHeight: 130, background: 'var(--surface)', fontSize: 10, lineHeight: 1.7, resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
        </div>
      </div>
    </div>
  );
};
