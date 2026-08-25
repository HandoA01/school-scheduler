import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, inputS } from './common';

// 데이터 연결은 별도 작업이라 이 파일은 화면 구성만 담당한다.

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── 구분과 하위 유형 ───────────────────────────────────────────────────────── */

export const CONF_KINDS = ['슈퍼비전', '연수', '교내 사례회의', '통합 사례회의'] as const;
export type ConfKind = typeof CONF_KINDS[number];

const SUB_TYPES: Partial<Record<ConfKind, string[]>> = {
  '슈퍼비전': ['슈퍼비전(학생)', '슈퍼비전(사업)'],
  '연수': ['사업연관 연수', '개인관심 연수', '내부연수'],
};

// 사업 슈퍼비전과 연수는 특정 학생과 무관하므로 관련 학생을 받지 않는다
const needsStudent = (kind: ConfKind, sub: string) =>
  kind === '교내 사례회의' || kind === '통합 사례회의' || sub === '슈퍼비전(학생)';

const isMeeting = (kind: ConfKind) => kind === '교내 사례회의' || kind === '통합 사례회의';

const METHODS = ['대면', '비대면', '혼합'];

/* ── 시안의 둥근 칸 배치 ────────────────────────────────────────────────────── */

// 폼 전체를 [라벨][입력][라벨][입력] 4열 그리드로 깔아, 줄이 바뀌어도
// 오른쪽 라벨(구분·유형·회의방식·관련기관 등)이 항상 같은 세로선에 오도록 한다.
const LABEL_W = 108;
const GAP = 8;
const GRID_COLS = `${LABEL_W}px minmax(0,1fr) ${LABEL_W}px minmax(0,1fr)`;

const labelBox: React.CSSProperties = {
  background: '#F4F6FA', border: '1px solid #E7E7ED', borderRadius: 8,
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
  fontSize: 13, fontWeight: 600, color: 'var(--text)', padding: '9px 6px', textAlign: 'center', lineHeight: 1.3,
};
const boxS: React.CSSProperties = {
  ...inputS, borderRadius: 8, border: '1px solid #E7E7ED', background: '#fff',
  fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none', fontFamily: 'inherit',
};

const Label: React.FC<{ children: React.ReactNode; sub?: string }> = ({ children, sub }) => (
  <div style={labelBox}>
    <span>{children}</span>
    {sub && <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>{sub}</span>}
  </div>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: readonly string[]; placeholder?: string }> = ({ value, onChange, options, placeholder }) => (
  <select value={value} onChange={e => onChange(e.target.value)}
    style={{ ...boxS, cursor: 'pointer', textAlign: 'right', fontWeight: 600 }}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(o => <option key={o}>{o}</option>)}
  </select>
);

/* ── 사례회의 목록 (상단 우측) ───────────────────────────────────────────────── */

export const CaseConfListCard: React.FC<{ fill?: boolean }> = ({ fill = false }) => (
  <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
    <CardTitle>사례회의</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
      <colgroup><col style={{ width: 108 }} /><col style={{ width: 116 }} /><col style={{ width: 66 }} /><col style={{ width: 76 }} /><col /></colgroup>
      <thead><tr>
        <th style={thL}>날짜(점검일)</th><th style={thL}>구분</th><th style={thL}>회차</th><th style={thL}>참여자</th><th style={thL}>주제</th>
      </tr></thead>
      <tbody>{emptyRows(5).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 26 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 참여자 목록 (우측 패널) ─────────────────────────────────────────────────── */

export const ParticipantPanel: React.FC = () => {
  const [tab, setTab] = useState('성인');
  const [query, setQuery] = useState('');
  return (
    <div style={{ ...cardS, gap: 12 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: 'none', background: '#2A6EF0', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>저장</button>
        <button style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: '1px solid #E7E7ED', background: '#fff', color: 'var(--text)', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>닫기</button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>참여자 목록</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>대상 0명 · 일반 0명</div>
        </div>
        <button style={{ padding: '3px 12px', borderRadius: 14, border: '1px solid #E7E7ED', background: '#F8F9FB', color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>수정</button>
      </div>

      <div style={{ display: 'flex', background: '#F4F6FA', borderRadius: 8, padding: 3 }}>
        {['학생', '성인'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ flex: 1, padding: '7px 0', borderRadius: 6, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              fontSize: 13, fontWeight: 700, background: tab === t ? '#fff' : 'transparent', color: tab === t ? 'var(--text)' : 'var(--text-muted)' }}>
            {t}
          </button>
        ))}
      </div>

      <input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍  이름 검색..."
        style={{ ...inputS, fontSize: 13, padding: '8px 12px' }} />

      <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '28px 0' }}>
        참여자를 추가하면 여기에 표시됩니다.
      </div>
    </div>
  );
};

/* ── 입력 폼 ────────────────────────────────────────────────────────────────── */

export const CaseConfFormCard: React.FC = () => {
  const [kind, setKind] = useState<ConfKind>('교내 사례회의');
  const [sub, setSub] = useState('');
  const [method, setMethod] = useState('');

  const subs = SUB_TYPES[kind];
  const meeting = isMeeting(kind);
  const showStudent = needsStudent(kind, sub);
  // 슈퍼비전은 수퍼바이저, 연수는 진행자/강사명을 적는다
  const hostLabel = kind === '연수' ? '진행자/강사명' : '수퍼바이저';

  const changeKind = (v: string) => { setKind(v as ConfKind); setSub(''); };

  // 사례회의는 관련학생을 둘째 줄(안건 옆)에, 슈퍼비전·연수는 첫째 줄(구분 옆)에 둔다
  const studentInFirstRow = showStudent && !meeting;

  return (
    <div style={{ ...cardS, gap: GAP }}>
      <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: GAP, alignItems: 'stretch' }}>

        {/* 1줄: 일자 · 구분 · (슈퍼비전이면 관련 학생) */}
        <Label>일자</Label>
        <input type="date" style={boxS} />
        <Label>구분(필수)</Label>
        {studentInFirstRow ? (
          <div style={{ display: 'flex', gap: GAP, minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}><Select value={kind} onChange={changeKind} options={CONF_KINDS} /></div>
            <div style={{ ...labelBox, width: 88, flexShrink: 0 }}>관련 학생</div>
            <div style={{ flex: 1, minWidth: 0 }}><input placeholder="학년,반,이름" style={{ ...boxS, textAlign: 'right' }} /></div>
          </div>
        ) : (
          <Select value={kind} onChange={changeKind} options={CONF_KINDS} />
        )}

        {/* 2줄: 안건(주제) · 관련학생(사례회의) 또는 유형(슈퍼비전·연수) */}
        <Label>{meeting ? '안건' : '주제'}</Label>
        <input placeholder="입력" style={boxS} />
        {meeting ? (
          <>
            <Label>관련학생(필수)</Label>
            <input placeholder="학년,반,이름" style={{ ...boxS, textAlign: 'right' }} />
          </>
        ) : (
          <>
            <Label sub="(필수)">{kind === '연수' ? '연수 유형' : '슈퍼비전 유형'}</Label>
            <Select value={sub} onChange={setSub} options={subs ?? []} placeholder={kind === '연수' ? '연수유형' : '슈퍼비전 유형'} />
          </>
        )}

        {/* 3줄: 장소 · 회의방식 */}
        <Label>장소</Label>
        <input placeholder="입력" style={boxS} />
        <Label>회의방식</Label>
        <Select value={method} onChange={setMethod} options={METHODS} placeholder="대면/비대면/혼합" />

        {/* 서술 두 칸 */}
        <Label>{meeting ? '협의 내용' : '주요 내용'}</Label>
        <div style={{ gridColumn: 'span 3', display: 'flex' }}>
          <textarea placeholder="입력" style={{ ...boxS, minHeight: 150, resize: 'vertical', lineHeight: 1.6 }} />
        </div>
        <Label>{meeting ? '회의 결과' : '업무적용'}</Label>
        <div style={{ gridColumn: 'span 3', display: 'flex' }}>
          <textarea placeholder="입력" style={{ ...boxS, minHeight: 120, resize: 'vertical', lineHeight: 1.6 }} />
        </div>

        {/* 추가 입력 - 라벨은 두 줄에 걸치고, 오른쪽 라벨은 위 줄들과 같은 세로선을 쓴다 */}
        <div style={{ ...labelBox, gridRow: 'span 2' }}>
          <span>추가 입력</span>
          <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>(선택입력사항)</span>
        </div>
        <div style={{ display: 'flex', gap: GAP, minWidth: 0 }}>
          <div style={{ ...labelBox, width: 96, flexShrink: 0 }}>{meeting ? '관련 공문' : hostLabel}</div>
          <div style={{ flex: 1, minWidth: 0 }}><input placeholder="입력" style={boxS} /></div>
        </div>
        <Label>{meeting ? '관련 기관' : '진행시간'}</Label>
        <input placeholder={meeting ? '입력' : '60분'} style={boxS} />

        <div style={{ gridColumn: 'span 3', display: 'flex', gap: GAP, minWidth: 0 }}>
          <div style={{ ...labelBox, width: 96, flexShrink: 0 }}>비고</div>
          <div style={{ flex: 1, minWidth: 0 }}><input placeholder="입력" style={boxS} /></div>
        </div>
      </div>

      {/* 첨부 */}
      <div style={{ border: '1.5px dashed #C7CBD6', borderRadius: 10, padding: '16px 0', textAlign: 'center', background: '#FBFCFE', cursor: 'pointer', marginTop: 4 }}>
        <div style={{ fontSize: 16, color: '#9aa3b2', lineHeight: 1 }}>⬆</div>
        <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 5 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</div>
      </div>
    </div>
  );
};
