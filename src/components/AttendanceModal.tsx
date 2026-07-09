import React, { useState, useMemo, useRef } from 'react';
import type { Student } from '../types';
import { CATEGORIES, isWelfare } from '../constants/program';
import type { ProgramRecord } from '../constants/program';

interface Props {
  draft: ProgramRecord;
  participants: Student[];
  onClose: () => void;
  onChange: (updated: ProgramRecord) => void;
}

const thS: React.CSSProperties = {
  border: '1px solid #E7E7ED', padding: '5px 3px', textAlign: 'center',
  fontSize: 13, fontWeight: 600, background: '#F4F6FA', color: '#6B7280', whiteSpace: 'nowrap',
};
const tdS: React.CSSProperties = {
  border: '1px solid #E7E7ED', padding: '5px 3px', textAlign: 'center',
  fontSize: 13, color: '#374151',
};

const PAGE_SIZE = 12;

// 숫자만 입력된 경우 자동으로 "월/일" 형태로 슬래시 삽입 (앞 2자리 월, 뒤 2자리 일 고정)
const formatSessionDate = (raw: string) => {
  if (!/^\d+$/.test(raw)) return raw;
  const digits = raw.slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

interface Row {
  id: string;
  kind: 'adult' | 'student';
  name: string;
  gradeCls: string;
  groupLabel: string;
}

const AttendanceModal: React.FC<Props> = ({ draft, participants, onClose, onChange }) => {
  const MAX = Math.max(1, Math.min(60, parseInt(draft.operationSessions || '') || 12));
  const totalPages = Math.max(1, Math.ceil(MAX / PAGE_SIZE));
  const [page, setPage] = useState(0);
  const pageStart = page * PAGE_SIZE;
  const pageLen = Math.min(PAGE_SIZE, MAX - pageStart);

  const [sessionDates, setSessionDates] = useState<string[]>(() => {
    const d = draft.sessionDates ?? [];
    return [...d, ...Array(Math.max(0, MAX - d.length)).fill('')].slice(0, MAX);
  });
  const dateInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const focusDateInput = (i: number, cursorAt: 'start' | 'end') => {
    const el = dateInputRefs.current[i];
    if (!el) return;
    el.focus();
    const pos = cursorAt === 'start' ? 0 : el.value.length;
    el.setSelectionRange(pos, pos);
  };

  const handleDateKeyDown = (i: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    if (e.key === 'ArrowLeft' && el.selectionStart === 0 && el.selectionEnd === 0) {
      e.preventDefault();
      focusDateInput(i - 1, 'end');
    } else if (e.key === 'ArrowRight' && el.selectionStart === el.value.length && el.selectionEnd === el.value.length) {
      e.preventDefault();
      focusDateInput(i + 1, 'start');
    }
  };

  const rows: Row[] = useMemo(() => {
    const sortedStudents = [...participants].sort((a, b) => {
      const gd = (Number(a.grade) || 0) - (Number(b.grade) || 0);
      if (gd) return gd;
      const cd = (Number(a.cls) || 0) - (Number(b.cls) || 0);
      if (cd) return cd;
      return a.name.localeCompare(b.name, 'ko');
    });
    const targetStudents = sortedStudents.filter(s => isWelfare(s));
    const regularStudents = sortedStudents.filter(s => !isWelfare(s));
    return [
      ...draft.adultParticipants.map(a => ({ id: a.id, kind: 'adult' as const, name: a.name, gradeCls: '', groupLabel: '성인' })),
      ...targetStudents.map(s => ({ id: s.id, kind: 'student' as const, name: s.name, gradeCls: `${s.grade}-${s.cls}`, groupLabel: '대상' })),
      ...regularStudents.map(s => ({ id: s.id, kind: 'student' as const, name: s.name, gradeCls: `${s.grade}-${s.cls}`, groupLabel: '일반' })),
    ];
  }, [participants, draft.adultParticipants]);

  const [attendance, setAttendance] = useState<Record<string, boolean[]>>(() => {
    const base = draft.attendance ?? {};
    const result: Record<string, boolean[]> = {};
    rows.forEach(r => {
      const arr = base[r.id] ?? [];
      result[r.id] = [...arr, ...Array(Math.max(0, MAX - arr.length)).fill(false)].slice(0, MAX);
    });
    return result;
  });
  const [notes, setNotes] = useState<Record<string, string>>(draft.attendanceNotes ?? {});
  const [instructor, setInstructor] = useState(draft.instructor ?? '');
  const [instructorContact, setInstructorContact] = useState(draft.instructorContact ?? '');
  const [instructorFee, setInstructorFee] = useState(draft.instructorFee ?? '');

  const category = CATEGORIES.find(c => c.id === draft.categoryId);

  const toggle = (rid: string, i: number) =>
    setAttendance(prev => ({ ...prev, [rid]: prev[rid].map((v, j) => j === i ? !v : v) }));

  const handleSave = () => {
    onChange({ ...draft, sessionDates, attendance, attendanceNotes: notes, instructor, instructorContact, instructorFee });
    onClose();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 1400, maxHeight: '95vh', overflowY: 'auto', padding: '20px 28px', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>

        {/* 제목 + 저장/닫기 버튼 */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 19, fontWeight: 700, color: '#1a1a2e' }}>
            [{category?.label ?? ''}] {draft.name} 학생 출석부
          </span>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button onClick={handleSave}
              style={{ padding: '7px 18px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              저장
            </button>
            <button onClick={onClose}
              style={{ padding: '7px 16px', background: '#fff', color: '#374151', border: '1px solid #E7E7ED', borderRadius: 8, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>
              닫기
            </button>
          </div>
        </div>

        {/* 강사 정보 박스 */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#6B7280', marginBottom: 4 }}>강사명</div>
            <input value={instructor} onChange={e => setInstructor(e.target.value)}
              style={{ width: '100%', padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 14, color: '#374151', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#6B7280', marginBottom: 4 }}>강사 연락처</div>
            <input value={instructorContact} onChange={e => setInstructorContact(e.target.value)} placeholder="010-0000-0000"
              style={{ width: '100%', padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 14, color: '#374151', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#6B7280', marginBottom: 4 }}>강사비</div>
            <input value={instructorFee} onChange={e => setInstructorFee(e.target.value)} placeholder="1회기 당 00,000원"
              style={{ width: '100%', padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 14, color: '#374151', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </div>
        </div>

        {/* 테이블 */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', minWidth: 700 }}>
            <colgroup>
              <col style={{ width: 40 }} />
              <col style={{ width: 124 }} />
              <col style={{ width: 92 }} />
              {Array.from({ length: pageLen }, (_, i) => <col key={i} style={{ width: 50 }} />)}
              <col />
            </colgroup>
            <thead>
              <tr>
                {['순번', '이름', '대상구분'].map(h => (
                  <th key={h} style={thS} rowSpan={2}>{h}</th>
                ))}
                {Array.from({ length: pageLen }, (_, i) => (
                  <th key={i} style={thS}>{pageStart + i + 1}회기</th>
                ))}
                <th style={thS} rowSpan={2}>비고</th>
              </tr>
              <tr>
                {Array.from({ length: pageLen }, (_, i) => {
                  const idx = pageStart + i;
                  return (
                    <th key={i} style={{ ...thS, fontWeight: 400, background: '#EBEDF0' }}>
                      <input
                        ref={el => { dateInputRefs.current[i] = el; }}
                        value={sessionDates[idx]}
                        onChange={e => { const v = formatSessionDate(e.target.value); setSessionDates(prev => prev.map((d, j) => j === idx ? v : d)); }}
                        onKeyDown={handleDateKeyDown(i)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 12, outline: 'none', fontFamily: 'inherit', padding: 0 }}
                        placeholder="00/00"
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const att = attendance[r.id] ?? Array(MAX).fill(false);
                return (
                  <tr key={r.id}>
                    <td style={tdS}>{idx + 1}</td>
                    <td style={{ ...tdS, textAlign: 'left', paddingLeft: 6 }}>
                      <div style={{ fontSize: 10, color: '#9ca3af', lineHeight: 1.3 }}>{r.gradeCls || ' '}</div>
                      {r.name}
                    </td>
                    <td style={tdS}>{r.groupLabel}</td>
                    {Array.from({ length: pageLen }, (_, i) => {
                      const sessionIdx = pageStart + i;
                      const v = att[sessionIdx];
                      return (
                        <td key={sessionIdx} onClick={() => toggle(r.id, sessionIdx)}
                          style={{ ...tdS, cursor: 'pointer', fontWeight: 700, fontSize: 15, userSelect: 'none' }}>
                          {v ? 'O' : ''}
                        </td>
                      );
                    })}
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={notes[r.id] ?? ''} onChange={e => setNotes(prev => ({ ...prev, [r.id]: e.target.value }))}
                        style={{ width: '100%', border: 'none', padding: '5px 5px', fontSize: 12, outline: 'none', fontFamily: 'inherit', background: 'transparent' }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {Array.from({ length: totalPages }, (_, i) => {
              const from = i * PAGE_SIZE + 1;
              const to = Math.min(MAX, (i + 1) * PAGE_SIZE);
              const active = page === i;
              return (
                <button key={i} onClick={() => setPage(i)}
                  style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid', borderColor: active ? '#2A6EF0' : '#E7E7ED', background: active ? '#2A6EF0' : '#fff', color: active ? '#fff' : '#374151', fontSize: 13, fontWeight: active ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {from}~{to}회기
                </button>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
};

export default AttendanceModal;
