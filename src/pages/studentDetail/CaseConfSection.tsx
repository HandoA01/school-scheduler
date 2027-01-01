import React, { useState } from 'react';
import { User } from 'lucide-react';
import ActionButton from '../../components/ui/ActionButton';
import RemoveButton from '../../components/ui/RemoveButton';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import type { CaseConferenceRecord } from '../../types';
import type { FullStudent } from './common';
import { cardS, CardTitle, thL, tdL, inputS } from './common';
import UiSelect from '../../components/ui/Select';

export interface ParticipantStudentRef { id: string; name: string; grade: string; cls: string }

const emptyRows = (n: number) => Array.from({ length: n }, (_, i) => i);

/* ── 구분과 하위 유형 ───────────────────────────────────────────────────────── */

export const CONF_KINDS = ['슈퍼비전', '연수', '교내 사례회의', '통합 사례회의'] as const;
export type ConfKind = typeof CONF_KINDS[number];

const SUB_TYPES: Partial<Record<ConfKind, string[]>> = {
  '슈퍼비전': ['슈퍼비전(학생)', '슈퍼비전(사업)'],
  '연수': ['사업연관 연수', '개인관심 연수', '내부연수'],
};

// 사업 슈퍼비전과 연수는 특정 학생을 다루는 자리가 아니므로 대상 학생을 받지 않는다
export const needsStudent = (kind: ConfKind, sub: string) =>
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
  background: 'var(--surface-th)', border: '1px solid var(--border)', borderRadius: 8,
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
  fontSize: 10, fontWeight: 600, color: 'var(--text)', padding: '9px 6px', textAlign: 'center', lineHeight: 1.3,
};
const boxS: React.CSSProperties = {
  ...inputS, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)',
  fontSize: 10, padding: '9px 12px', width: '100%', outline: 'none', fontFamily: 'inherit',
};

const Label: React.FC<{ children: React.ReactNode; sub?: string }> = ({ children, sub }) => (
  <div style={labelBox}>
    <span>{children}</span>
    {sub && <span style={{ fontSize: 9, fontWeight: 400, color: 'var(--text-muted)' }}>{sub}</span>}
  </div>
);

const Select: React.FC<{ value: string; onChange: (v: string) => void; options: readonly string[]; placeholder?: string; disabled?: boolean }> = ({ value, onChange, options, placeholder, disabled }) => (
  <UiSelect value={value} disabled={disabled} onChange={onChange} style={{ fontWeight: 600 }}
    options={[...(placeholder ? [{ value: '', label: placeholder }] : []), ...options.map(o => ({ value: o, label: o }))]} />
);

// 관련학생은 학생 세부정보에서 자동으로 채워지므로 직접 고치지 않고 보여주기만 한다
const StudentBox: React.FC<{ text: string }> = ({ text }) => (
  <div title={text} style={{ ...boxS, textAlign: 'right', fontWeight: 600, background: 'var(--surface-2)',
    color: text ? 'var(--text)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
    // 한 줄에 구분·관련학생이 같이 들어가는 자리도 있어 줄바꿈 대신 말줄임으로 처리한다
    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '9px 8px', fontSize: 9.5 }}>
    {text || '학생 정보 없음'}
  </div>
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
  onStudentCreated?: (s: FullStudent) => void;
}> = ({ studentDirectory, studentIds, onChangeStudentIds, adults, onChangeAdults, editMode, onStudentCreated }) => {
  const [tab, setTab] = useState<'전체' | '학생' | '성인'>('학생');
  const [adultInput, setAdultInput] = useState('');

  const selected = studentIds.map(id => studentDirectory.find(s => s.id === id)).filter((s): s is ParticipantStudentRef => !!s);
  const addStudent = (id: string) => { onChangeStudentIds([...studentIds, id]); };
  const removeStudent = (id: string) => onChangeStudentIds(studentIds.filter(x => x !== id));
  const addAdult = () => {
    const v = adultInput.trim();
    if (!v) return;
    onChangeAdults([...adults, v]);
    setAdultInput('');
  };

  return (
    <div style={{ ...cardS, gap: 12 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700 }}>참여자 목록</div>
        <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2 }}>대상 {studentIds.length}명 · 일반 {adults.length}명</div>
      </div>

      <div style={{ display: 'flex', background: 'var(--surface-th)', borderRadius: 'var(--r-8)', padding: 3 }}>
        {(['전체', '학생', '성인'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ flex: 1, padding: '7px 0', borderRadius: 'var(--r-6)', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              fontSize: 10, fontWeight: 700, background: tab === t ? 'var(--surface)' : 'transparent', color: tab === t ? 'var(--text)' : 'var(--text-muted)' }}>
            {t}
          </button>
        ))}
      </div>

      {/* 전체: 학생과 성인을 같이 보기만 (추가 입력은 학생·성인 탭에서) */}
      {tab !== '성인' && (
        <>
          {tab === '학생' && <StudentSearchAdd students={studentDirectory} excludeIds={studentIds}
            onPick={s => addStudent(s.id)} onCreated={onStudentCreated} disabled={!editMode} placeholder="이름 검색..." />}
          {tab === '전체' && <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>학생 {selected.length}명</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {selected.length === 0 ? (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>참여 학생을 검색해서 추가하세요.</div>
            ) : selected.map(s => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 8, fontSize: 10 }}>
                <span>{s.name} ({s.grade}학년 {s.cls}반)</span>
                {editMode && <RemoveButton onClick={() => removeStudent(s.id)} />}
              </div>
            ))}
          </div>
        </>
      )}
      {tab !== '학생' && (
        <>
          {tab === '성인' && <div style={{ display: 'flex', gap: 6 }}>
            <input value={adultInput} onChange={e => setAdultInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addAdult(); }}
              disabled={!editMode} placeholder="이름 입력 후 추가"
              style={{ ...inputS, background: 'var(--surface-th)', border: '1px solid var(--surface-th)', fontSize: 11, flex: 1 }} />
            <ActionButton variant="primary" onClick={addAdult}>추가</ActionButton>
          </div>}
          {tab === '전체' && <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)' }}>성인 {adults.length}명</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {adults.length === 0 ? (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', padding: '20px 0' }}>참여 성인을 입력해서 추가하세요.</div>
            ) : adults.map((name, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 8, fontSize: 10 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={13} color="#fff" />
                  </span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                </span>
                {editMode && <RemoveButton onClick={() => onChangeAdults(adults.filter((_, j) => j !== i))} />}
              </div>
            ))}
          </div>
        </>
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
  /** 이 회의가 다루는 학생. 학생 세부정보 안에서 여는 화면이라 자동으로 채워진다. */
  subjectStudent: ParticipantStudentRef | null;
  participantStudentIds: string[];
  participantAdults: string[];
  onSave: (rec: Omit<CaseConferenceRecord, 'id' | 'userId'>) => Promise<void> | void;
  onAfterSave: () => void;
}> = ({ editMode, subjectStudent, participantStudentIds, participantAdults, onSave, onAfterSave }) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof EMPTY_FORM>(key: K, value: typeof EMPTY_FORM[K]) => setForm(prev => ({ ...prev, [key]: value }));

  const { kind, sub, method } = form;
  const subs = SUB_TYPES[kind];
  const meeting = isMeeting(kind);
  const showStudent = needsStudent(kind, sub);
  // 사례회의는 관련학생을 둘째 줄(안건 옆)에, 슈퍼비전(학생)은 첫째 줄(구분 옆)에 둔다
  const studentInFirstRow = showStudent && !meeting;
  const studentLabel = subjectStudent
    ? `${subjectStudent.grade}학년 ${subjectStudent.cls}반 ${subjectStudent.name}`
    : '';
  // 첫 줄은 구분과 한 칸을 나눠 쓰므로 학년·반을 줄여 적는다
  const studentLabelShort = subjectStudent
    ? `${subjectStudent.grade}-${subjectStudent.cls} ${subjectStudent.name}`
    : '';
  // 슈퍼비전은 수퍼바이저, 연수는 진행자/강사명을 적는다
  const hostLabel = kind === '연수' ? '진행자/강사명' : '수퍼바이저';

  const changeKind = (v: string) => setForm(prev => ({ ...prev, kind: v as ConfKind, sub: '' }));

  const handleSave = async () => {
    if (!form.date) { setError('일자를 입력해주세요.'); return; }
    if (subs && !sub) { setError(`${kind === '연수' ? '연수' : '슈퍼비전'} 유형을 선택해주세요.`); return; }
    if (showStudent && !subjectStudent) { setError('관련학생을 확인할 수 없습니다.'); return; }
    setError('');
    setSaving(true);
    try {
      await onSave({
        ...form,
        // 학생을 다루지 않는 유형이면 대상 학생을 비워 둔다
        subjectStudentId: showStudent && subjectStudent ? subjectStudent.id : '',
        participantStudentIds, participantAdults,
      });
      setForm(EMPTY_FORM);
      onAfterSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-tour="caseconf-form" style={{ ...cardS, gap: GAP }}>
      <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: GAP, alignItems: 'stretch' }}>

        {/* 1줄: 일자 · 구분 · (슈퍼비전(학생)이면 관련 학생) */}
        <Label>일자</Label>
        <input type="date" disabled={!editMode} value={form.date} onChange={e => set('date', e.target.value)} style={boxS} />
        <Label>구분(필수)</Label>
        {studentInFirstRow ? (
          <div style={{ display: 'flex', gap: GAP, minWidth: 0 }}>
            {/* 구분 값("교내 사례회의")이 잘리지 않을 만큼은 고정폭을 주고, 남는 자리를 학생칸이 쓴다 */}
            <div style={{ width: 96, flexShrink: 0 }}><Select value={kind} onChange={changeKind} options={CONF_KINDS} disabled={!editMode} /></div>
            <div style={{ ...labelBox, width: 62, flexShrink: 0, padding: '9px 2px', fontSize: 9 }}>관련 학생</div>
            <div style={{ flex: 1, minWidth: 0 }}><StudentBox text={studentLabelShort} /></div>
          </div>
        ) : (
          <Select value={kind} onChange={changeKind} options={CONF_KINDS} disabled={!editMode} />
        )}

        {/* 2줄: 안건(주제) · 관련학생(사례회의) 또는 유형(슈퍼비전·연수) */}
        <Label>{meeting ? '안건' : '주제'}</Label>
        <input disabled={!editMode} value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={boxS} />
        {meeting ? (
          <>
            <Label>관련학생(필수)</Label>
            <StudentBox text={studentLabel} />
          </>
        ) : (
          <>
            <Label sub="(필수)">{kind === '연수' ? '연수 유형' : '슈퍼비전 유형'}</Label>
            <Select value={sub} onChange={v => set('sub', v)} options={subs ?? []} placeholder={kind === '연수' ? '연수유형' : '슈퍼비전 유형'} disabled={!editMode} />
          </>
        )}

        {/* 3줄: 장소 · 회의방식 */}
        <Label>장소</Label>
        <input disabled={!editMode} value={form.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={boxS} />
        <Label>회의방식</Label>
        <Select value={method} onChange={v => set('method', v)} options={METHODS} placeholder="대면/비대면/혼합" disabled={!editMode} />

        {/* 서술 두 칸 */}
        <Label>{meeting ? '협의 내용' : '주요 내용'}</Label>
        <div style={{ gridColumn: 'span 3', display: 'flex' }}>
          <textarea disabled={!editMode} value={form.content} onChange={e => set('content', e.target.value)} placeholder="입력" style={{ ...boxS, minHeight: 150, resize: 'vertical', lineHeight: 1.6 }} />
        </div>
        <Label>{meeting ? '회의 결과' : '업무적용'}</Label>
        <div style={{ gridColumn: 'span 3', display: 'flex' }}>
          <textarea disabled={!editMode} value={form.result} onChange={e => set('result', e.target.value)} placeholder="입력" style={{ ...boxS, minHeight: 120, resize: 'vertical', lineHeight: 1.6 }} />
        </div>

        {/* 추가 입력 - 라벨은 두 줄에 걸치고, 오른쪽 라벨은 위 줄들과 같은 세로선을 쓴다 */}
        <div style={{ ...labelBox, gridRow: 'span 2' }}>
          <span>추가 입력</span>
          <span style={{ fontSize: 9, fontWeight: 400, color: 'var(--text-muted)' }}>(선택입력사항)</span>
        </div>
        <div style={{ display: 'flex', gap: GAP, minWidth: 0 }}>
          <div style={{ ...labelBox, width: 96, flexShrink: 0 }}>{meeting ? '관련 공문' : hostLabel}</div>
          <div style={{ flex: 1, minWidth: 0 }}><input disabled={!editMode} value={form.extra1} onChange={e => set('extra1', e.target.value)} placeholder="입력" style={boxS} /></div>
        </div>
        <Label>{meeting ? '관련 기관' : '진행시간'}</Label>
        <input disabled={!editMode} value={form.extra2} onChange={e => set('extra2', e.target.value)} placeholder={meeting ? '입력' : '60분'} style={boxS} />

        <div style={{ gridColumn: 'span 3', display: 'flex', gap: GAP, minWidth: 0 }}>
          <div style={{ ...labelBox, width: 96, flexShrink: 0 }}>비고</div>
          <div style={{ flex: 1, minWidth: 0 }}><input disabled={!editMode} value={form.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={boxS} /></div>
        </div>
      </div>

      {/* 첨부 - 아직 미연결 */}
      <div style={{ border: '1.5px dashed var(--border-strong)', borderRadius: 10, padding: '16px 0', textAlign: 'center', background: '#FBFCFE', cursor: 'not-allowed', marginTop: 4, opacity: 0.6 }}>
        <div style={{ fontSize: 13, color: '#9aa3b2', lineHeight: 1 }}>⬆</div>
        <div style={{ fontSize: 10, color: 'var(--text)', marginTop: 5 }}>첨부는 추후 지원 예정입니다</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
        {error && <span style={{ fontSize: 9.5, color: 'var(--danger)' }}>{error}</span>}
        <ActionButton variant="primary" onClick={handleSave} disabled={saving || !editMode}>{saving ? '저장 중...' : '저장'}</ActionButton>
      </div>
    </div>
  );
};
