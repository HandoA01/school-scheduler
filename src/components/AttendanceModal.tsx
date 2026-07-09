import React, { useState } from 'react';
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
  fontSize: 11, fontWeight: 600, background: '#F4F6FA', color: '#6B7280', whiteSpace: 'nowrap',
};
const tdS: React.CSSProperties = {
  border: '1px solid #E7E7ED', padding: '5px 3px', textAlign: 'center',
  fontSize: 11, color: '#374151',
};

const AttendanceModal: React.FC<Props> = ({ draft, participants, onClose, onChange }) => {
  const MAX = Math.max(1, Math.min(30, parseInt(draft.operationSessions || '') || 12));

  const [sessionDates, setSessionDates] = useState<string[]>(() => {
    const d = draft.sessionDates ?? [];
    return [...d, ...Array(Math.max(0, MAX - d.length)).fill('')].slice(0, MAX);
  });
  const [attendance, setAttendance] = useState<Record<string, boolean[]>>(() => {
    const base = draft.attendance ?? {};
    const result: Record<string, boolean[]> = {};
    participants.forEach(s => {
      const arr = base[s.id] ?? [];
      result[s.id] = [...arr, ...Array(Math.max(0, MAX - arr.length)).fill(false)].slice(0, MAX);
    });
    return result;
  });
  const [notes, setNotes] = useState<Record<string, string>>(draft.attendanceNotes ?? {});

  const category = CATEGORIES.find(c => c.id === draft.categoryId);

  const toggle = (sid: string, i: number) =>
    setAttendance(prev => ({ ...prev, [sid]: prev[sid].map((v, j) => j === i ? !v : v) }));

  const handleSave = () => {
    onChange({ ...draft, sessionDates, attendance, attendanceNotes: notes });
    onClose();
  };

  const sorted = [...participants].sort((a, b) => {
    const gd = (Number(a.grade) || 0) - (Number(b.grade) || 0);
    if (gd) return gd;
    const cd = (Number(a.cls) || 0) - (Number(b.cls) || 0);
    if (cd) return cd;
    return a.name.localeCompare(b.name, 'ko');
  });

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 1400, maxHeight: '95vh', overflowY: 'auto', padding: '20px 28px', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>

        {/* 제목 + 저장/닫기 버튼 */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: 17, fontWeight: 700, color: '#1a1a2e' }}>
            [{category?.label ?? ''}] {draft.name} 학생 출석부
          </span>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button onClick={handleSave}
              style={{ padding: '7px 18px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              저장
            </button>
            <button onClick={onClose}
              style={{ padding: '7px 16px', background: '#fff', color: '#374151', border: '1px solid #E7E7ED', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
              닫기
            </button>
          </div>
        </div>

        {/* 운영일시 / 강사명 정보 박스 */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <div style={{ flex: 2 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#6B7280', marginBottom: 4 }}>프로그램 운영일시</div>
            <div style={{ padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 12, color: '#374151', background: '#F8F9FB', minHeight: 30, display: 'flex', alignItems: 'center' }}>
              {draft.operationPeriod || draft.operationSchedule || '-'}
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#6B7280', marginBottom: 4 }}>강사</div>
            <div style={{ padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 12, color: '#374151', background: '#F8F9FB', minHeight: 30, display: 'flex', alignItems: 'center' }}>
              {draft.instructor || '-'}
            </div>
          </div>
        </div>

        {/* 테이블 */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', minWidth: 900 }}>
            <colgroup>
              <col style={{ width: 32 }} />
              <col style={{ width: 36 }} />
              <col style={{ width: 36 }} />
              <col style={{ width: 58 }} />
              <col style={{ width: 36 }} />
              <col style={{ width: 64 }} />
              <col style={{ width: 90 }} />
              {Array.from({ length: MAX }, (_, i) => <col key={i} style={{ width: 46 }} />)}
              <col style={{ width: 80 }} />
            </colgroup>
            <thead>
              <tr>
                {['순번','학년','반','이름','성별','대상구분','전화번호'].map(h => (
                  <th key={h} style={thS} rowSpan={2}>{h}</th>
                ))}
                {Array.from({ length: MAX }, (_, i) => (
                  <th key={i} style={thS}>{i + 1}회기</th>
                ))}
                <th style={thS} rowSpan={2}>비고</th>
              </tr>
              <tr>
                {Array.from({ length: MAX }, (_, i) => (
                  <th key={i} style={{ ...thS, fontWeight: 400, background: '#EBEDF0' }}>
                    <input
                      value={sessionDates[i]}
                      onChange={e => setSessionDates(prev => prev.map((d, j) => j === i ? e.target.value : d))}
                      style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 10, outline: 'none', fontFamily: 'inherit', padding: 0 }}
                      placeholder="날짜"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((s, idx) => {
                const att = attendance[s.id] ?? Array(MAX).fill(false);
                const phone = (s as any).guardianPhone || (s as any).studentPhone || '';
                return (
                  <tr key={s.id}>
                    <td style={tdS}>{idx + 1}</td>
                    <td style={tdS}>{s.grade}</td>
                    <td style={tdS}>{s.cls}</td>
                    <td style={{ ...tdS, textAlign: 'left', paddingLeft: 5 }}>{s.name}</td>
                    <td style={tdS}>{s.gender}</td>
                    <td style={tdS}>{isWelfare(s) ? '대상' : '일반'}</td>
                    <td style={{ ...tdS, fontSize: 10 }}>{phone}</td>
                    {att.map((v, i) => (
                      <td key={i} onClick={() => toggle(s.id, i)}
                        style={{ ...tdS, cursor: 'pointer', fontWeight: 700, fontSize: 13, userSelect: 'none' }}>
                        {v ? 'O' : ''}
                      </td>
                    ))}
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={notes[s.id] ?? ''} onChange={e => setNotes(prev => ({ ...prev, [s.id]: e.target.value }))}
                        style={{ width: '100%', border: 'none', padding: '5px 5px', fontSize: 10, outline: 'none', fontFamily: 'inherit', background: 'transparent' }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
};

export default AttendanceModal;
