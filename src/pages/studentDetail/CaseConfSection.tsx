import React, { useState } from 'react';
import ActionButton from '../../components/ActionButton';
import RemoveButton from '../../components/RemoveButton';
import type { CaseConferenceRecord } from '../../types';
import { cardS, CardTitle, thL, tdL, inputS, TagList } from './common';

export interface ParticipantStudentRef { id: string; name: string; grade: string; cls: string }

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── 구분과 하위 유형 ───────────────────────────────────────────────────────── */

export const CONF_KINDS = ['슈퍼비전', '연수', '교내 사례회의', '통합 사례회의'] as const;
export type ConfKind = typeof CONF_KINDS[number];

const SUB_TYPES: Partial<Record<ConfKind, string[]>> = {
  '슈퍼비전': ['슈퍼비전(학생)', '슈퍼비전(사업)'],
  '연수': ['사업연관 연수', '개인관심 연수', '내부연수'],
};

const isMeeting = (kind: ConfKind) => kind === '교내 사례회의' || kind === '통합 사례회의';

const METHODS = ['대면', '비대면', '혼합'];

/* ── 시안의 둥근 칸 배치 ────────────────────────────────────────────────────── */

const LABEL_W = 108;
const GAP = 8;

const labelBox: React.CSSProperties = {
  width: LABEL_W, flexShrink: 0, background: '#F4F6FA', border: '1px solid #E7E7ED', borderRadius: 8,
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2,
  fontSize: 13, fontWeight: 600, color: 'var(--text)', padding: '9px 6px', textAlign: 'center', lineHeight: 1.3,
};
const boxS: React.CSSProperties = {
  ...inputS, borderRadius: 8, border: '1px solid #E7E7ED', background: '#fff',
  fontSize: 13, padding: '9px 12px', width: '100%', outline: 'none', fontFamily: 'inherit',
};

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', gap: GAP, alignItems: 'stretch' }}>{children}</div>
);

/** 라벨 + 입력칸 한 쌍 */
const Pair: React.FC<{ label: React.ReactNode; flex?: number; labelWidth?: number; children: React.ReactNode }> = ({ label, flex = 1, labelWidth = LABEL_W, children }) => (
  <div style={{ display: 'flex', gap: GAP, flex, minWidth: 0 }}>
    <div style={{ ...labelBox, width: labelWidth }}>{label}</div>
    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'stretch' }}>{children}</div>
  </div>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: readonly string[]; placeholder?: string; disabled?: boolean }> = ({ value, onChange, options, placeholder, disabled }) => (
  <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)}
    style={{ ...boxS, cursor: disabled ? 'default' : 'pointer', textAlign: 'right', fontWeight: 600 }}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(o => <option key={o}>{o}</option>)}
  </select>
);

/* ── 사례회의 목록 (상단 우측) ───────────────────────────────────────────────── */

export const CaseConfListCard: React.FC<{
  records: CaseConferenceRecord[];
  studentDirectory: ParticipantStudentRef[];
  onDelete: (id: string) => void;
  editMode: boolean;
  fill?: boolean;
}> = ({ records, studentDirectory, onDelete, editMode, fill = false }) => {
  const participantLabel = (r: CaseConferenceRecord) => {
    const names = r.participantStudentIds.map(id => studentDirectory.find(s => s.id === id)?.name).filter(Boolean);
    const all = [...names, ...r.participantAdults];
    return all.length ? all.join(', ') : '—';
  };
  return (
    <div style={{ ...cardS, ...(fill ? { flex: 1, minHeight: 0 } : null) }}>
      <CardTitle>사례회의</CardTitle>
      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', ...(fill ? { flex: 1, height: 1 } : null) }}>
        <colgroup><col style={{ width: 108 }} /><col style={{ width: 116 }} /><col style={{ width: 66 }} /><col style={{ width: 76 }} /><col /><col style={{ width: 26 }} /></colgroup>
        <thead><tr>
          <th style={thL}>날짜(점검일)</th><th style={thL}>구분</th><th style={thL}>회차</th><th style={thL}>참여자</th><th style={thL}>주제</th><th style={thL} />
        </tr></thead>
        <tbody>{records.length === 0 ? emptyRows(5).map(i => (
          <tr key={i}><td style={{ ...tdL, height: 26 }} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /><td style={tdL} /></tr>
        )) : records.map(r => (
          <tr key={r.id}>
            <td style={tdL}>{r.date}</td>
            <td style={tdL}>{r.sub || r.kind}</td>
            <td style={tdL}>—</td>
            <td style={tdL}>{participantLabel(r)}</td>
            <td style={{ ...tdL, textAlign: 'left' }}>{r.topic}</td>
            <td style={tdL}>{editMode && <RemoveButton onClick={() => onDelete(r.id)} title="삭제" />}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
};

/* ── 참여자 목록 (우측 패널) ─────────────────────────────────────────────────── */

export const ParticipantPanel: React.FC<{
  studentDirectory: ParticipantStudentRef[];
  studentIds: string[];
  onChangeStudentIds: (ids: string[]) => void;
  adults: string[];
  onChangeAdults: (names: string[]) => void;
  editMode: boolean;
}> = ({ studentDirectory, studentIds, onChangeStudentIds, adults, onChangeAdults, editMode }) => {
  const [tab, setTab] = useState<'학생' | '성인'>('학생');
  const [query, setQuery] = useState('');

  const selected = studentIds.map(id => studentDirectory.find(s => s.id === id)).filter((s): s is ParticipantStudentRef => !!s);
  const matches = editMode && query.trim()
    ? studentDirectory.filter(s => s.name.includes(query.trim()) && !studentIds.includes(s.id)).slice(0, 8)
    : [];
  const addStudent = (id: string) => { onChangeStudentIds([...studentIds, id]); setQuery(''); };
  const removeStudent = (id: string) => onChangeStudentIds(studentIds.filter(x => x !== id));

  return (
    <div style={{ ...cardS, gap: 12 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>참여자 목록</div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>대상 {studentIds.length}명 · 일반 {adults.length}명</div>
      </div>

      <div style={{ display: 'flex', background: '#F4F6FA', borderRadius: 8, padding: 3 }}>
        {(['학생', '성인'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ flex: 1, padding: '7px 0', borderRadius: 6, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              fontSize: 13, fontWeight: 700, background: tab === t ? '#fff' : 'transparent', color: tab === t ? 'var(--text)' : 'var(--text-muted)' }}>
            {t}
          </button>
        ))}
      </div>

      {tab === '학생' ? (
        <>
          <div style={{ position: 'relative' }}>
            <input value={query} disabled={!editMode} onChange={e => setQuery(e.target.value)} placeholder="🔍  이름 검색..."
              style={{ ...inputS, fontSize: 13, padding: '8px 12px', width: '100%', boxSizing: 'border-box' }} />
            {matches.length > 0 && (
              <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, zIndex: 10, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', maxHeight: 180, overflowY: 'auto' }}>
                {matches.map(s => (
                  <div key={s.id} onClick={() => addStudent(s.id)} style={{ padding: '7px 10px', fontSize: 13, cursor: 'pointer' }}>
                    {s.name} ({s.grade}학년 {s.cls}반)
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {selected.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>참여 학생을 검색해서 추가하세요.</div>
            ) : selected.map(s => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: '#F8F9FB', borderRadius: 8, fontSize: 13 }}>
                <span>{s.name} ({s.grade}학년 {s.cls}반)</span>
                {editMode && <RemoveButton onClick={() => removeStudent(s.id)} />}
              </div>
            ))}
          </div>
        </>
      ) : (
        <TagList tags={adults} editable={editMode} onChange={onChangeAdults} />
      )}
    </div>
  );
};

/* ── 입력 폼 ────────────────────────────────────────────────────────────────── */

const EMPTY_FORM = {
  date: '', kind: '교내 사례회의' as ConfKind, sub: '', topic: '', location: '', method: '',
  content: '', result: '', extra1: '', extra2: '', note: '',
};

export const CaseConfFormCard: React.FC<{
  editMode: boolean;
  participantStudentIds: string[];
  participantAdults: string[];
  onSave: (rec: Omit<CaseConferenceRecord, 'id' | 'userId'>) => Promise<void> | void;
  onAfterSave: () => void;
}> = ({ editMode, participantStudentIds, participantAdults, onSave, onAfterSave }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof EMPTY_FORM>(key: K, value: typeof EMPTY_FORM[K]) => setForm(prev => ({ ...prev, [key]: value }));

  const { kind, sub, method } = form;
  const subs = SUB_TYPES[kind];
  const meeting = isMeeting(kind);
  // 슈퍼비전은 수퍼바이저, 연수는 진행자/강사명을 적는다
  const hostLabel = kind === '연수' ? '진행자/강사명' : '수퍼바이저';

  const changeKind = (v: string) => setForm(prev => ({ ...prev, kind: v as ConfKind, sub: '' }));

  const handleSave = async () => {
    if (!form.date) { setError('일자를 입력해주세요.'); return; }
    if (subs && !sub) { setError(`${kind === '연수' ? '연수' : '슈퍼비전'} 유형을 선택해주세요.`); return; }
    setError('');
    setSaving(true);
    try {
      await onSave({ ...form, participantStudentIds, participantAdults });
      setForm(EMPTY_FORM);
      onAfterSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ ...cardS, gap: GAP }}>
      {/* 일자 · 구분 (참여 학생/성인은 오른쪽 참여자패널에서 선택) */}
      <Row>
        <Pair label="일자" flex={1.5}>
          <input type="date" disabled={!editMode} value={form.date} onChange={e => set('date', e.target.value)} style={boxS} />
        </Pair>
        <Pair label="구분(필수)" flex={1.1}>
          <Select value={kind} onChange={changeKind} options={CONF_KINDS} disabled={!editMode} />
        </Pair>
      </Row>

      {/* 안건(주제) · 유형 */}
      <Row>
        <Pair label={meeting ? '안건' : '주제'} flex={subs ? 1.5 : 1}>
          <input disabled={!editMode} value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={boxS} />
        </Pair>
        {subs && (
          <Pair label={<span>{kind === '연수' ? '연수' : '슈퍼비전'} 유형<br />(필수)</span>} flex={1.1}>
            <Select value={sub} onChange={v => set('sub', v)} options={subs} placeholder={kind === '연수' ? '연수유형' : '슈퍼비전 유형'} disabled={!editMode} />
          </Pair>
        )}
      </Row>

      {/* 장소 · 회의방식 */}
      <Row>
        <Pair label="장소" flex={1.5}>
          <input disabled={!editMode} value={form.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={boxS} />
        </Pair>
        <Pair label="회의방식" flex={1.1}>
          <Select value={method} onChange={v => set('method', v)} options={METHODS} placeholder="대면/비대면/혼합" disabled={!editMode} />
        </Pair>
      </Row>

      {/* 서술 두 칸 */}
      <Row>
        <Pair label={meeting ? '협의 내용' : '주요 내용'}>
          <textarea disabled={!editMode} value={form.content} onChange={e => set('content', e.target.value)} placeholder="입력" style={{ ...boxS, minHeight: 150, resize: 'vertical', lineHeight: 1.6 }} />
        </Pair>
      </Row>
      <Row>
        <Pair label={meeting ? '회의 결과' : '업무적용'}>
          <textarea disabled={!editMode} value={form.result} onChange={e => set('result', e.target.value)} placeholder="입력" style={{ ...boxS, minHeight: 120, resize: 'vertical', lineHeight: 1.6 }} />
        </Pair>
      </Row>

      {/* 추가 입력 */}
      <div style={{ display: 'flex', gap: GAP, alignItems: 'stretch' }}>
        <div style={{ ...labelBox, flexDirection: 'column', gap: 1 }}>
          <span>추가 입력</span>
          <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>(선택입력사항)</span>
        </div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: GAP }}>
          <Row>
            <Pair label={meeting ? '관련 공문' : hostLabel} labelWidth={104} flex={1}>
              <input disabled={!editMode} value={form.extra1} onChange={e => set('extra1', e.target.value)} placeholder="입력" style={boxS} />
            </Pair>
            <Pair label={meeting ? '관련 기관' : '진행시간'} labelWidth={92} flex={1}>
              <input disabled={!editMode} value={form.extra2} onChange={e => set('extra2', e.target.value)} placeholder={meeting ? '입력' : '60분'} style={boxS} />
            </Pair>
          </Row>
          <Row>
            <Pair label="비고" labelWidth={104}>
              <input disabled={!editMode} value={form.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={boxS} />
            </Pair>
          </Row>
        </div>
      </div>

      {/* 첨부 - 아직 미연결 */}
      <div style={{ border: '1.5px dashed #C7CBD6', borderRadius: 10, padding: '16px 0', textAlign: 'center', background: '#FBFCFE', cursor: 'not-allowed', marginTop: 4, opacity: 0.6 }}>
        <div style={{ fontSize: 16, color: '#9aa3b2', lineHeight: 1 }}>⬆</div>
        <div style={{ fontSize: 13, color: 'var(--text)', marginTop: 5 }}>첨부는 추후 지원 예정입니다</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
        {error && <span style={{ fontSize: 12.5, color: '#ef4444' }}>{error}</span>}
        <ActionButton variant="primary" onClick={handleSave} disabled={saving || !editMode}>{saving ? '저장 중...' : '저장'}</ActionButton>
      </div>
    </div>
  );
};
