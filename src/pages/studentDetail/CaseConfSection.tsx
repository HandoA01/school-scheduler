import React, { useState } from 'react';
import { cardS, CardTitle, thL, tdL, grayBoxS, inputS } from './common';

// 데이터 연결은 별도 작업이라 이 파일은 화면 구성만 담당한다.

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── 구분과 하위 선택 ───────────────────────────────────────────────────────── */

export const CONF_KINDS = ['슈퍼비전', '연수', '교내 사례회의', '통합 사례회의'] as const;
export type ConfKind = typeof CONF_KINDS[number];

// 구분을 고르면 이어서 정하는 세부 유형
const SUB_TYPES: Partial<Record<ConfKind, string[]>> = {
  '슈퍼비전': ['슈퍼비전(학생)', '슈퍼비전(사업)'],
  '연수': ['사업연관 연수', '개인관심 연수', '내부연수'],
};

// 관련 학생을 입력받는 경우 (사업 슈퍼비전과 연수는 특정 학생과 무관하다)
const needsStudent = (kind: ConfKind, sub: string) =>
  kind === '교내 사례회의' || kind === '통합 사례회의' || sub === '슈퍼비전(학생)';

// 사례회의 계열이면 협의 서식, 슈퍼비전·연수 계열이면 연수 서식
const isMeeting = (kind: ConfKind) => kind === '교내 사례회의' || kind === '통합 사례회의';

const METHODS = ['대면', '비대면', '혼합'];

/* ── 공용 조각 ──────────────────────────────────────────────────────────────── */

const labelCell: React.CSSProperties = {
  ...grayBoxS, background: '#F4F6FA', borderRadius: 0, display: 'flex', alignItems: 'center',
  justifyContent: 'center', fontSize: 13, fontWeight: 600, flexShrink: 0,
};
const fieldS: React.CSSProperties = { ...inputS, borderRadius: 0, border: 'none', fontSize: 13, padding: '9px 12px', width: '100%' };

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', borderBottom: '1px solid #E7E7ED' }}>{children}</div>
);

const Field: React.FC<{ label: string; width?: number; children: React.ReactNode; flex?: number }> = ({ label, width = 108, children, flex = 1 }) => (
  <>
    <div style={{ ...labelCell, width, borderRight: '1px solid #E7E7ED' }}>{label}</div>
    <div style={{ flex, minWidth: 0, borderRight: '1px solid #E7E7ED', display: 'flex', alignItems: 'center' }}>{children}</div>
  </>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: readonly string[]; placeholder?: string }> = ({ value, onChange, options, placeholder }) => (
  <select value={value} onChange={e => onChange(e.target.value)}
    style={{ ...fieldS, cursor: 'pointer', textAlign: 'right', fontWeight: 600, background: '#fff', fontFamily: 'inherit', outline: 'none' }}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(o => <option key={o}>{o}</option>)}
  </select>
);

const TextArea: React.FC<{ minHeight?: number }> = ({ minHeight = 140 }) => (
  <textarea placeholder="입력" style={{ ...fieldS, minHeight, resize: 'vertical', lineHeight: 1.6, fontFamily: 'inherit', outline: 'none' }} />
);

/* ── 사례회의 목록 (상단 우측) ───────────────────────────────────────────────── */

export const CaseConfListCard: React.FC = () => (
  <div style={cardS}>
    <CardTitle>사례회의</CardTitle>
    <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 108 }} /><col style={{ width: 116 }} /><col style={{ width: 66 }} /><col style={{ width: 76 }} /><col /></colgroup>
      <thead><tr>
        <th style={thL}>날짜(점검일)</th><th style={thL}>구분</th><th style={thL}>회차</th><th style={thL}>참여자</th><th style={thL}>주제</th>
      </tr></thead>
      <tbody>{emptyRows(5).map(i => (
        <tr key={i}><td style={{ ...tdL, height: 28 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
      ))}</tbody>
    </table>
  </div>
);

/* ── 참여자 목록 (우측 패널) ─────────────────────────────────────────────────── */

const PARTICIPANT_TABS = ['학생', '성인'];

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
        {PARTICIPANT_TABS.map(t => (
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

  return (
    <div style={{ ...cardS, padding: 0, overflow: 'hidden' }}>
      <div style={{ border: '1px solid #E7E7ED', borderBottom: 'none' }}>

        {/* 일자 · 구분 · (관련 학생) */}
        <Row>
          <Field label="일자" flex={1.4}>
            <input type="date" style={{ ...fieldS, fontFamily: 'inherit', outline: 'none' }} />
          </Field>
          <Field label="구분(필수)" flex={showStudent ? 0.9 : 1.4}>
            <Select value={kind} onChange={changeKind} options={CONF_KINDS} />
          </Field>
          {showStudent && (
            <Field label="관련 학생" width={96} flex={0.9}>
              <input placeholder="학년,반,이름" style={{ ...fieldS, textAlign: 'right', outline: 'none' }} />
            </Field>
          )}
        </Row>

        {/* 세부 유형 (슈퍼비전 / 연수일 때만) */}
        {subs && (
          <Row>
            <Field label={kind === '연수' ? '연수 유형(필수)' : '슈퍼비전 유형(필수)'}>
              <div style={{ display: 'flex', gap: 8, padding: '7px 12px', flexWrap: 'wrap' }}>
                {subs.map(o => {
                  const on = sub === o;
                  return (
                    <button key={o} onClick={() => setSub(o)}
                      style={{ padding: '5px 14px', borderRadius: 14, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                        border: `1px solid ${on ? '#2A6EF0' : '#E7E7ED'}`, background: on ? '#EAF1FE' : '#F8F9FB', color: on ? '#2A6EF0' : 'var(--text-muted)' }}>
                      {o}
                    </button>
                  );
                })}
              </div>
            </Field>
          </Row>
        )}

        {/* 안건 / 주제 · 회의방식 */}
        <Row>
          <Field label={meeting ? '안건' : '주제'} flex={1.4}>
            <input placeholder="입력" style={{ ...fieldS, outline: 'none' }} />
          </Field>
          <Field label="회의방식" flex={1.4}>
            <Select value={method} onChange={setMethod} options={METHODS} placeholder="대면/비대면/혼합" />
          </Field>
        </Row>

        {/* 장소 */}
        <Row>
          <Field label="장소">
            <input placeholder="입력" style={{ ...fieldS, outline: 'none' }} />
          </Field>
        </Row>

        {/* 서술 두 칸 */}
        <Row>
          <Field label={meeting ? '협의 내용' : '주요 내용'}><TextArea /></Field>
        </Row>
        <Row>
          <Field label={meeting ? '회의 결과' : '업무적용'}><TextArea minHeight={110} /></Field>
        </Row>

        {/* 추가 입력 */}
        <div style={{ display: 'flex', borderBottom: '1px solid #E7E7ED' }}>
          <div style={{ ...labelCell, width: 108, borderRight: '1px solid #E7E7ED', flexDirection: 'column', gap: 2, lineHeight: 1.3 }}>
            <span>추가 입력</span>
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>(선택입력사항)</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', borderBottom: '1px solid #E7E7ED' }}>
              <Field label={meeting ? '관련 공문' : hostLabel} width={116} flex={1.2}>
                <input placeholder="입력" style={{ ...fieldS, outline: 'none' }} />
              </Field>
              <Field label={meeting ? '관련 기관' : '진행시간'} width={96} flex={1.2}>
                <input placeholder={meeting ? '입력' : '60분'} style={{ ...fieldS, outline: 'none' }} />
              </Field>
            </div>
            <div style={{ display: 'flex' }}>
              <Field label="비고" width={116} flex={1}>
                <input placeholder="입력" style={{ ...fieldS, outline: 'none' }} />
              </Field>
            </div>
          </div>
        </div>
      </div>

      {/* 첨부 */}
      <div style={{ padding: 14 }}>
        <div style={{ border: '1.5px dashed #C7CBD6', borderRadius: 10, padding: '16px 0', textAlign: 'center', background: '#FBFCFE', cursor: 'pointer' }}>
          <div style={{ fontSize: 16, color: '#9aa3b2', lineHeight: 1 }}>⬆</div>
          <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 5 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</div>
        </div>
      </div>
    </div>
  );
};
