import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS } from './common';
import { SERVICE_CATEGORY_OPTIONS } from '../../constants/resource';

// 데이터 연결은 별도 작업이라, 이 파일은 화면 구성만 담당한다.
// 입력값을 실제로 저장하지 않으므로 표는 빈 행으로 그려 둔다.

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── 진행중 / 종료 상태 뱃지 ── */
const StatusPills: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div style={{ display: 'flex', gap: 6 }}>
    {['진행중', '종료'].map(v => (
      <button key={v} onClick={() => onChange(v)} style={{
        padding: '3px 12px', borderRadius: 14, fontSize: 12, fontWeight: 700, cursor: 'pointer',
        fontFamily: 'inherit', border: `1px solid ${value === v ? '#2A6EF0' : '#E7E7ED'}`,
        background: value === v ? '#EAF1FE' : '#F8F9FB', color: value === v ? '#2A6EF0' : 'var(--text-muted)',
      }}>{v}</button>
    ))}
  </div>
);

/* ── 체크박스 한 칸 ── */
const CheckOption: React.FC<{ label: string; checked: boolean; onToggle: () => void }> = ({ label, checked, onToggle }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none' }}>
    <input type="checkbox" checked={checked} onChange={onToggle} style={{ width: 15, height: 15, accentColor: '#2A6EF0', cursor: 'pointer', margin: 0 }} />
    <span style={{ fontSize: 13, fontWeight: checked ? 700 : 400, color: checked ? '#2A6EF0' : 'var(--text)' }}>{label}</span>
  </label>
);

/* ── 2. 동의 여부 ── */
export const ConsentCard: React.FC = () => {
  const [guardian, setGuardian] = useState('동의');
  const [student, setStudent] = useState('동의');
  // 질문과 동의/미동의를 붙여 한 덩어리로 두고, 질문은 문장 중간에서 접히지 않게 한다.
  // 폭이 모자라면 덩어리 단위로 줄바꿈되므로 질문이 두 줄로 쪼개지지 않는다.
  const item = (q: string, v: string, set: (s: string) => void) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 13, color: 'var(--text)', whiteSpace: 'nowrap' }}>{q}</span>
      <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
        <CheckOption label="동의"   checked={v === '동의'}   onToggle={() => set(v === '동의' ? '' : '동의')} />
        <CheckOption label="미동의" checked={v === '미동의'} onToggle={() => set(v === '미동의' ? '' : '미동의')} />
      </div>
    </div>
  );
  return (
    <div style={cardS}>
      <CardTitle>2. 동의 여부</CardTitle>
      <div style={{ display: 'flex', alignItems: 'center', gap: 26, flexWrap: 'wrap', rowGap: 10 }}>
        {item('보호자가 동의 하였나요?', guardian, setGuardian)}
        {item('학생에게 지원의 목적과 과정을 충분히 설명하였는가?', student, setStudent)}
      </div>
    </div>
  );
};

/* ── 첨부파일 ── */
export const PlanAttachmentCard: React.FC = () => (
  <div style={cardS}>
    <CardTitle>첨부파일 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(사례관리 개별양식 사용시 파일로 첨부)</span></CardTitle>
    <div style={{
      border: '1.5px dashed #C7CBD6', borderRadius: 10, padding: '9px 0', textAlign: 'center',
      background: '#FBFCFE', cursor: 'pointer',
    }}>
      <div style={{ fontSize: 15, color: '#9aa3b2', lineHeight: 1 }}>⬆</div>
      <div style={{ fontSize: 12.5, color: 'var(--text)', marginTop: 3 }}>클릭하여 업로드하거나 드래그 앤 드롭</div>
      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>PDF, JPG, PNG · 최대 20MB</div>
    </div>
  </div>
);

/* ── 4. 개입 계획 ── */
export const InterventionPlanCard: React.FC = () => {
  const [status, setStatus] = useState('진행중');
  return (
    <div style={{ ...cardS, border: '1.5px solid #2A6EF0' }}>
      <CardTitle right={<StatusPills value={status} onChange={setStatus} />}>4. 개입 계획 (Case Management Plan)</CardTitle>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {[['장기 목표', '안정적인 식생활 확보 및 등교율 향상을 통한 학교 적응력 증대'], ['개입 기간', '']].map(([label, ph]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
            <div style={{ ...grayBoxS, width: 110, flexShrink: 0, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{label}</div>
            <input placeholder={ph} style={{ ...grayBoxS, flex: 1, background: '#fff', fontSize: 13, outline: 'none', fontFamily: 'inherit' }} />
          </div>
        ))}
      </div>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', marginTop: 4 }}>
        <colgroup><col style={{ width: 52 }} /><col style={{ width: '26%' }} /><col /><col style={{ width: '20%' }} /><col style={{ width: 64 }} /></colgroup>
        <thead>
          <tr>
            <th style={thL}>No</th>
            <th style={{ ...thL, whiteSpace: 'normal' }}>단기 목표<div style={{ fontSize: 10, fontWeight: 400 }}>(학생과 함께 측정 가능한 합의된 목표 설정)</div></th>
            <th style={thL}>실천계획 / 세부 개입 내용 / 서비스</th>
            <th style={thL}>연계기관/담당자</th>
            <th style={thL}>주기</th>
          </tr>
        </thead>
        <tbody>
          {emptyRows(3).map(i => (
            <tr key={i}>
              <td style={{ ...tdL, fontWeight: 700, background: '#F9FAFC' }}>목표 {i + 1}</td>
              <td style={{ ...tdL, height: 34 }} />
              <td style={tdL} />
              <td style={tdL} />
              <td style={tdL} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ── 3. 교내, 교외 서비스 지원 횟수 ── */
const SERVICE_COUNT_COLS = [...SERVICE_CATEGORY_OPTIONS];

export const ServiceCountCard: React.FC = () => (
  <div style={cardS}>
    <CardTitle>3. 교내, 교외 서비스 지원 횟수</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <thead><tr>{SERVICE_COUNT_COLS.map(c => <th key={c} style={{ ...thL, whiteSpace: 'normal' }}>{c}</th>)}</tr></thead>
      <tbody><tr>{SERVICE_COUNT_COLS.map(c => <td key={c} style={{ ...tdL, height: 32 }} />)}</tr></tbody>
    </table>
  </div>
);

/* ── 5. 과정 기록지 ── */
const PROCESS_SUMMARY_COLS = ['학습 및 진로', '문화체험', '심리정서', '보건의료', '생활지원', '가족지원', '경제지원', '지역자원연계', '기타'];

/** fill: 남는 세로 공간을 표가 채우게 한다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const ProcessLogCard: React.FC<{ fill?: boolean }> = ({ fill = false }) => {
  const [status, setStatus] = useState('진행중');
  return (
    <div style={{ ...cardS, border: '1.5px solid #2A6EF0', ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
      <CardTitle right={<StatusPills value={status} onChange={setStatus} />}>5. 과정 기록지 (Process Log)</CardTitle>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
        <colgroup><col style={{ width: 96 }} /><col style={{ width: 84 }} /><col /><col style={{ width: '26%' }} /></colgroup>
        <thead><tr><th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>서비스지원 및 모니터링 내용</th><th style={thL}>비고</th></tr></thead>
        <tbody>{emptyRows(9).map(i => (
          <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
        ))}</tbody>
      </table>

      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', marginTop: 10 }}>
        <thead><tr>{PROCESS_SUMMARY_COLS.map(c => <th key={c} style={{ ...thL, whiteSpace: 'normal', fontSize: 11 }}>{c}</th>)}</tr></thead>
        <tbody><tr>{PROCESS_SUMMARY_COLS.map(c => <td key={c} style={{ ...tdL, height: 30 }} />)}</tr></tbody>
      </table>
    </div>
  );
};

/* ── 중간점검(모니터링) 요약표 ── */
export const MonitoringSummaryCard: React.FC = () => (
  <div style={cardS}>
    <CardTitle>중간점검(모니터링)</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 110 }} /><col style={{ width: 66 }} /><col style={{ width: 90 }} /><col style={{ width: 106 }} /><col /></colgroup>
      <thead><tr>
        <th style={thL}>날짜(점검일)</th><th style={thL}>회차</th><th style={thL}>평가</th><th style={thL}>다음점검일</th><th style={thL}>모니터링 &amp; 평가</th>
      </tr></thead>
      <tbody>{emptyRows(6).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 3. 사례회의 진행 여부 ── */
const CONF_KIND_COLORS: Record<string, { bg: string; color: string }> = {
  교내:     { bg: '#E6F4EA', color: '#2e7d32' },
  수퍼비전: { bg: '#EAF1FE', color: '#2A6EF0' },
  통합:     { bg: '#EDEBFB', color: '#5b4bd6' },
};

export const CaseConferenceCard: React.FC = () => {
  const [progress, setProgress] = useState('진행함');
  return (
    <div style={cardS}>
      <CardTitle right={
        <div style={{ display: 'flex', gap: 12 }}>
          {['진행함', '진행 예정', '진행하지 않음'].map(v => (
            <CheckOption key={v} label={v} checked={progress === v} onToggle={() => setProgress(v)} />
          ))}
        </div>
      }>3. 사례회의 진행 여부</CardTitle>
      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
        <colgroup><col style={{ width: 92 }} /><col style={{ width: 74 }} /><col style={{ width: 56 }} /><col /><col style={{ width: 74 }} /><col style={{ width: 84 }} /></colgroup>
        <thead><tr>
          <th style={thL}>일자</th><th style={thL}>구분</th><th style={thL}>회기</th><th style={thL}>회의 주제</th><th style={thL}>참여인원</th><th style={thL}>장소</th>
        </tr></thead>
        <tbody>{emptyRows(5).map(i => (
          <tr key={i}><td style={{ ...tdL, height: 30 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
        ))}</tbody>
      </table>
      <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
        {Object.entries(CONF_KIND_COLORS).map(([label, c]) => (
          <span key={label} style={{ padding: '2px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: c.bg, color: c.color }}>{label}</span>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text-muted)', alignSelf: 'center' }}>구분 표기</span>
      </div>
    </div>
  );
};
