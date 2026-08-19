import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS } from './common';

// 데이터 연결은 별도 작업이라 화면 구성만 담당한다.

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
    <div style={{ width: 3, height: 13, background: '#2A6EF0', borderRadius: 2 }} />
    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
  </div>
);

const ValueBox: React.FC<{ children?: React.ReactNode; sub?: string }> = ({ children, sub }) => (
  <div style={{ ...grayBoxS, background: '#fff', minHeight: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
    {children}
    {sub && <span style={{ fontSize: 10.5, fontWeight: 400, color: 'var(--text-muted)' }}>{sub}</span>}
  </div>
);

/* ── 2. 사례 진행 사항 ── */
export const CaseProgressCard: React.FC = () => {
  const [status, setStatus] = useState('진행중');
  return (
    <div style={cardS}>
      <CardTitle right={
        <div style={{ display: 'flex', gap: 14 }}>
          {['진행중', '종  결'].map(v => {
            const on = status === v;
            return (
              <label key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none' }}>
                <input type="checkbox" checked={on} onChange={() => setStatus(v)} style={{ width: 15, height: 15, accentColor: '#2A6EF0', cursor: 'pointer', margin: 0 }} />
                <span style={{ fontSize: 13, fontWeight: on ? 700 : 400, color: on ? '#2A6EF0' : 'var(--text)' }}>{v}</span>
              </label>
            );
          })}
        </div>
      }>2. 사례 진행 사항</CardTitle>
    </div>
  );
};

/* ── 종결 보고서 작성 참고 자료 ── */
/** fill: 남는 세로 공간을 표가 채운다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const ProgressReferenceCard: React.FC<{ fill?: boolean }> = ({ fill = false }) => (
  <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
    <CardTitle>종결 보고서 작성 참고 자료</CardTitle>
    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>서비스 제공/연계 및 모니터링 (Progress &amp; Monitoring Case)</div>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
      <colgroup><col style={{ width: 96 }} /><col style={{ width: 70 }} /><col /><col style={{ width: '22%' }} /><col style={{ width: '18%' }} /></colgroup>
      <thead><tr>
        <th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>개입 및 모니터링 내용</th><th style={thL}>학생/가정 변화, 평가</th><th style={thL}>비고</th>
      </tr></thead>
      <tbody>{emptyRows(9).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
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

export const CloseReportCard: React.FC = () => {
  const [reason, setReason] = useState(CLOSE_REASONS[0].label);
  return (
    <div style={{ ...cardS, gap: 14 }}>
      <CardTitle>3. 사례관리 종결 보고서</CardTitle>

      <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 19, fontWeight: 800, textAlign: 'center', color: 'var(--text)' }}>사례관리 종결 보고서</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1.2fr', gap: 12 }}>
          <div><FieldLabel>학생명(학년/반)</FieldLabel><ValueBox /></div>
          <div><FieldLabel>종결일</FieldLabel><ValueBox /></div>
          <div><FieldLabel>초기 등록일</FieldLabel><ValueBox sub="(총 개입기간:      )" /></div>
        </div>

        <div>
          <FieldLabel>종결사유</FieldLabel>
          <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
            {CLOSE_REASONS.map(r => {
              const on = reason === r.label;
              return (
                <div key={r.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', userSelect: 'none' }}>
                    <input type="checkbox" checked={on} onChange={() => setReason(r.label)} style={{ width: 15, height: 15, accentColor: '#2A6EF0', cursor: 'pointer', margin: 0 }} />
                    <span style={{ fontSize: 13, fontWeight: on ? 700 : 400, color: on ? '#2A6EF0' : 'var(--text)', whiteSpace: 'nowrap' }}>{r.label}</span>
                  </label>
                  {r.field && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>({r.field}</span>
                      <input style={{ flex: 1, border: 'none', borderBottom: '1px solid #E7E7ED', fontSize: 13, outline: 'none', fontFamily: 'inherit', padding: '2px 4px', background: 'transparent' }} />
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>)</span>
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
              <th style={{ ...thL, whiteSpace: 'normal' }}>단기 목표<div style={{ fontSize: 10, fontWeight: 400 }}>(학생과 함께 측정 가능한 합의된 목표 설정)</div></th>
              <th style={thL}>달성도 % / 상 중 하</th>
              <th style={thL}>비고</th>
            </tr></thead>
            <tbody>{emptyRows(3).map(i => (
              <tr key={i}>
                <td style={{ ...tdL, fontWeight: 700, background: '#F9FAFC' }}>목표 {i + 1}</td>
                <td style={{ ...tdL, height: 34 }} /><td style={tdL} /><td style={tdL} />
              </tr>
            ))}</tbody>
          </table>
        </div>

        <div>
          <FieldLabel>종합 평가 및 향후 계획</FieldLabel>
          <textarea
            placeholder={'• (사례관리 개입 후 학생에게 나타난 주요변화와 긍정적 성과 작성 )\n• (종결 후 추후 점검 일정, 필요한 사후 지원 조치 또는 담임교사 전달사항 기재)'}
            style={{ ...grayBoxS, width: '100%', minHeight: 130, background: '#fff', fontSize: 13, lineHeight: 1.7, resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text)' }}>
          <span>20</span><span style={{ color: 'var(--text-muted)' }}>년</span>
          <span style={{ color: 'var(--text-muted)' }}>월</span>
          <span style={{ color: 'var(--text-muted)' }}>일</span>
          <span style={{ marginLeft: 16 }}>작성자:</span>
          <span style={{ letterSpacing: 4 }}>ㅇㅇㅇ</span><span style={{ color: 'var(--text-muted)' }}>(인)</span>
        </div>
      </div>
    </div>
  );
};
