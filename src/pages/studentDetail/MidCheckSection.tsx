import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS } from './common';

// 데이터 연결은 별도 작업이라 화면 구성만 담당한다.

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* 보고서 안에서 쓰는 파란 세로줄 소제목 */
const FieldLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
    <div style={{ width: 3, height: 13, background: '#2A6EF0', borderRadius: 2 }} />
    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
  </div>
);

const ValueBox: React.FC<{ children?: React.ReactNode; center?: boolean }> = ({ children, center = true }) => (
  <div style={{ ...grayBoxS, background: '#fff', minHeight: 34, display: 'flex', alignItems: 'center', justifyContent: center ? 'center' : 'flex-start', fontSize: 13, fontWeight: 600 }}>
    {children}
  </div>
);

const RadioOption: React.FC<{ label: string; checked: boolean; onSelect: () => void }> = ({ label, checked, onSelect }) => (
  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none', flex: 1, minWidth: 0 }}>
    <input type="checkbox" checked={checked} onChange={onSelect} style={{ width: 15, height: 15, accentColor: '#2A6EF0', cursor: 'pointer', margin: 0, flexShrink: 0 }} />
    <span style={{ fontSize: 12.5, whiteSpace: 'nowrap', fontWeight: checked ? 700 : 400, color: checked ? '#2A6EF0' : 'var(--text)' }}>{label}</span>
  </label>
);

/* ── 좌측: 모니터링 회차 정보 ── */
/** fill: 남는 세로 공간을 표가 채운다 (옆 열이 더 길 때 빈 공간이 남지 않도록) */
export const MonitoringRoundCard: React.FC<{ fill?: boolean }> = ({ fill = false }) => (
  <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
    <CardTitle>모니터링 회차 정보</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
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

/* ── 제공된 서비스 한 블록 ── */
const USE_STATES = ['적극 이용 중', '불규칙적 이용', '이용중단', '거부'];

const ServiceCheckBlock: React.FC<{ index: number }> = ({ index }) => {
  const [state, setState] = useState(USE_STATES[0]);
  return (
    <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>제공된 서비스({index})</span>
        <input style={{ ...grayBoxS, flex: 1, background: '#fff', fontSize: 13, outline: 'none', fontFamily: 'inherit', padding: '6px 10px' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>서비스 이용상태</span>
        <div style={{ display: 'flex', gap: 8, flex: 1 }}>
          {USE_STATES.map(s => <RadioOption key={s} label={s} checked={state === s} onSelect={() => setState(s)} />)}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, width: 142, flexShrink: 0, whiteSpace: 'nowrap' }}>이용하지 않는경우 원인</span>
        <input style={{ ...grayBoxS, flex: 1, background: '#fff', fontSize: 13, outline: 'none', fontFamily: 'inherit', padding: '6px 10px' }} />
      </div>
    </div>
  );
};

/* ── 우측: 사례관리 중간점검(모니터링) 보고서 ── */
export const MidCheckReportCard: React.FC = () => {
  const [count, setCount] = useState(3);
  return (
    <div style={{ ...cardS, gap: 14 }}>
      <div style={{ fontSize: 19, fontWeight: 800, textAlign: 'center', color: 'var(--text)', padding: '4px 0 2px' }}>
        사례관리 중간점검(모니터링) 보고서
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
        <FieldLabel>회차</FieldLabel>
        <select style={{ ...grayBoxS, background: '#fff', fontSize: 13, fontWeight: 600, padding: '6px 10px', cursor: 'pointer', fontFamily: 'inherit', marginBottom: 5 }}>
          {[1, 2, 3, 4, 5].map(n => <option key={n}>{n} 회차</option>)}
        </select>
      </div>

      <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr', gap: 12 }}>
        <div><FieldLabel>학생명(학년/반)</FieldLabel><ValueBox /></div>
        <div><FieldLabel>중간점검일</FieldLabel><ValueBox /></div>
        <div>
          <FieldLabel>점검 방법</FieldLabel>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ flex: 1 }}><ValueBox>대면, 비대면</ValueBox></div>
            <div style={{ flex: 1 }}><ValueBox /></div>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textAlign: 'right', marginTop: 2 }}>방법 or 장소</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <FieldLabel>2. 서비스 점검</FieldLabel>
          <div style={{ display: 'flex', gap: 6, marginBottom: 5 }}>
            <button onClick={() => setCount(c => Math.min(c + 1, 10))} style={pillBtn(true)}>추가</button>
            <button onClick={() => setCount(c => Math.max(c - 1, 1))} style={pillBtn(false)}>삭제</button>
          </div>
        </div>
        {emptyRows(count).map(i => <ServiceCheckBlock key={i} index={i + 1} />)}
      </div>

      <div>
        <FieldLabel>중간점검 평가</FieldLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 8 }}>
          <div><FieldLabel>전체 평가</FieldLabel><ValueBox /></div>
          <div><FieldLabel>다음 점검일</FieldLabel><ValueBox /></div>
        </div>
        <textarea
          placeholder={'• (사례관리 개입 후 학생에게 나타난 주요변화와 긍정적 성과 작성 )\n• (추후 점검 일정, 필요한 사후 지원 조치 또는 담임교사 전달사항 기재)'}
          style={{ ...grayBoxS, width: '100%', minHeight: 120, background: '#fff', fontSize: 13, lineHeight: 1.7, resize: 'vertical', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text)' }}>
        <span>20</span><span style={{ color: 'var(--text-muted)' }}>년</span>
        <span style={{ color: 'var(--text-muted)' }}>월</span>
        <span style={{ color: 'var(--text-muted)' }}>일</span>
        <span style={{ marginLeft: 16 }}>작성자:</span>
        <span style={{ letterSpacing: 4 }}>ㅇㅇㅇ</span><span style={{ color: 'var(--text-muted)' }}>(인)</span>
      </div>
    </div>
  );
};

const pillBtn = (primary: boolean): React.CSSProperties => ({
  padding: '3px 12px', borderRadius: 14, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
  border: `1px solid ${primary ? '#2A6EF0' : '#E7E7ED'}`,
  background: primary ? '#2A6EF0' : '#F8F9FB', color: primary ? '#fff' : 'var(--text-muted)',
});
