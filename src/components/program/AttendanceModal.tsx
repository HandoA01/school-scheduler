import React, { useState, useMemo, useRef, useEffect } from 'react';
import { TitleBar } from '../ui/TitleMark';
import type { Student } from '../../types';
import { CATEGORIES } from '../../constants/program';
import type { ProgramRecord, InstructorLogRow } from '../../constants/program';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import ConfirmDialog, { discardProps } from '../ui/ConfirmDialog';
import { printSection } from '../../lib/print';

interface Props {
  draft: ProgramRecord;
  participants: Student[];
  onClose: () => void;
  onChange: (updated: ProgramRecord) => void;
  inline?: boolean; // 사업 총괄표(컬러) 왼쪽 칸: 창 없이 그 자리에 그리고, 고치면 바로 저장한다(저장 버튼 없음)
}

const thS: React.CSSProperties = {
  border: '1px solid var(--border)', padding: '5px 3px', textAlign: 'center',
  fontSize: 10, fontWeight: 600, background: 'var(--surface-th)', color: 'var(--text-muted)', whiteSpace: 'nowrap',
};
const tdS: React.CSSProperties = {
  border: '1px solid var(--border)', padding: '5px 3px', textAlign: 'center',
  fontSize: 10, color: 'var(--gray-700)',
};

const PAGE_SIZE = 12;
const INSTRUCTOR_SESSIONS = 20; // 강사 출근부는 운영회기와 무관하게 20회 고정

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
  contact: string;
}

const AttendanceModal: React.FC<Props> = ({ draft, participants, onClose, onChange, inline }) => {
  // 이미 적힌 날짜가 운영회기보다 많으면 그만큼 보여 준다 (저장할 때 뒤 회차가 잘려 나가지 않게)
  const MAX = Math.max(1, parseInt(draft.operationSessions || '') || 12, draft.sessionDates?.length ?? 0);
  const [activeTab, setActiveTab] = useState<'student' | 'instructor'>('student');
  const effectiveMax = activeTab === 'instructor' ? INSTRUCTOR_SESSIONS : MAX;
  const totalPages = Math.max(1, Math.ceil(effectiveMax / PAGE_SIZE));
  const [page, setPage] = useState(0);
  const pageStart = page * PAGE_SIZE;
  const pageLen = Math.min(PAGE_SIZE, effectiveMax - pageStart);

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
    // 연락처: 최신 값은 현재 학년 gradeData에 있고, 예전 데이터는 평탄화된 최상위 필드에만 있을 수 있어 둘 다 확인 (학생 → 보호자 순)
    const tel = (s: Student) => {
      const gd = (s as any).gradeData?.[(s as any).currentGrade];
      return gd?.studentPhone || s.studentPhone || gd?.guardianPhone || s.contact || '';
    };
    return [
      ...draft.adultParticipants.map(a => ({ id: a.id, kind: 'adult' as const, name: a.name, gradeCls: '', contact: '' })),
      ...sortedStudents.map(s => ({ id: s.id, kind: 'student' as const, name: s.name, gradeCls: `${s.grade}-${s.cls}`, contact: tel(s) })),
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

  const [instructorLog, setInstructorLog] = useState<InstructorLogRow[]>(() => {
    const d = draft.instructorLog ?? [];
    const empty = (): InstructorLogRow => ({ date: '', timeFrom: '', timeTo: '', hours: '', content: '' });
    return [...d, ...Array.from({ length: Math.max(0, INSTRUCTOR_SESSIONS - d.length) }, empty)].slice(0, INSTRUCTOR_SESSIONS);
  });
  const setLogField = (i: number, key: keyof InstructorLogRow, value: string) =>
    setInstructorLog(prev => prev.map((r, j) => j === i ? { ...r, [key]: value } : r));
  const totalHours = instructorLog.reduce((sum, r) => sum + (parseFloat(r.hours) || 0), 0);
  const totalHoursLabel = totalHours ? (Number.isInteger(totalHours) ? String(totalHours) : totalHours.toFixed(1)) : '';

  const category = CATEGORIES.find(c => c.id === draft.categoryId);
  const titleText = activeTab === 'student'
    ? `[${category?.label ?? ''}] ${draft.name} 학생 출석부`
    : `[${category?.label ?? ''}] ${draft.name} [강사 출근부 및 일지]`;

  const toggle = (rid: string, i: number) =>
    setAttendance(prev => ({ ...prev, [rid]: prev[rid].map((v, j) => j === i ? !v : v) }));

  const handleSave = () => {
    onChange({ ...draft, sessionDates, attendance, attendanceNotes: notes, instructor, instructorContact, instructorFee, instructorLog });
    onClose();
  };

  const initialSnapshot = useRef(JSON.stringify({ sessionDates, attendance, notes, instructor, instructorContact, instructorFee, instructorLog }));
  const isDirty = JSON.stringify({ sessionDates, attendance, notes, instructor, instructorContact, instructorFee, instructorLog }) !== initialSnapshot.current;
  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const handleClose = () => {
    if (isDirty) { setShowCloseWarn(true); return; }
    onClose();
  };

  // inline: 고친 뒤 0.4초 쉬면 저장하고, 그 전에 닫히면(칸이 사라지면) 바로 저장한다
  const latest = useRef<ProgramRecord | null>(null);
  useEffect(() => {
    if (!inline || !isDirty) return;
    latest.current = { ...draft, sessionDates, attendance, attendanceNotes: notes, instructor, instructorContact, instructorFee, instructorLog };
    const t = setTimeout(() => { if (latest.current) { onChange(latest.current); latest.current = null; } }, 400);
    return () => clearTimeout(t);
  }, [inline, sessionDates, attendance, notes, instructor, instructorContact, instructorFee, instructorLog]);
  useEffect(() => () => { if (latest.current) onChange(latest.current); }, []);

  const body = (
        <div id="attendance-modal-print-area" style={{ background: 'var(--surface)', borderRadius: 'var(--r-14)', padding: inline ? 0 : '20px 24px 24px', margin: inline ? 0 : '0 24px 24px', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>

        {/* 학생출석부 / 강사출석부 탭 (inline이면 오른쪽에 강사 출석부 프린트) */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', background: 'var(--surface-th)', borderRadius: 8, padding: 2 }}>
            {(['student', 'instructor'] as const).map(t => (
              <button key={t} onClick={() => { setActiveTab(t); setPage(0); }}
                style={{ padding: '6px 14px', fontSize: 10, fontWeight: activeTab === t ? 700 : 400, borderRadius: 6, border: 'none', cursor: 'pointer', fontFamily: 'inherit', background: activeTab === t ? 'var(--surface)' : 'transparent', color: activeTab === t ? 'var(--primary)' : 'var(--text)' }}>
                {t === 'student' ? '학생 출석부' : '강사 출석부'}
              </button>
            ))}
          </div>
          {inline && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: 'var(--text-muted)' }}>
            칸을 누르거나 적으면 바로 저장돼요
            {activeTab === 'instructor' && <ActionButton variant="secondary" onClick={() => printSection('attendance-modal-print-area', titleText)}>프린트</ActionButton>}
          </span>}
        </div>

        {activeTab === 'student' ? (
          /* 강사 정보 박스 */
          <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>강사명</div>
              <input value={instructor} onChange={e => setInstructor(e.target.value)}
                style={{ width: '100%', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, color: 'var(--gray-700)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>강사 연락처</div>
              <input value={instructorContact} onChange={e => setInstructorContact(e.target.value)} placeholder="010-0000-0000"
                style={{ width: '100%', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, color: 'var(--gray-700)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>강사비</div>
              <input value={instructorFee} onChange={e => setInstructorFee(e.target.value)} placeholder="1회기 당 00,000원"
                style={{ width: '100%', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, color: 'var(--gray-700)', background: 'var(--surface)', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            </div>
          </div>
        ) : (
          /* 표 제목 + 강사명 */
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TitleBar>{titleText}</TitleBar>
            </div>
            <span style={{ fontSize: 11, color: 'var(--gray-700)' }}>강사 : {instructor || '-'}</span>
          </div>
        )}

        {/* 테이블 */}
        {activeTab === 'student' ? (
        <div style={{ overflowX: 'auto' }}>
          {/* inline(총괄표 왼쪽 칸): 가로 스크롤 없이 칸 폭에 맞추고, 이름·연락처 칸을 내용만큼 좁게 */}
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', minWidth: inline ? undefined : 700 }}>
            <colgroup>
              <col style={{ width: inline ? 28 : 40 }} />
              <col style={{ width: inline ? 76 : 124 }} />
              <col style={{ width: inline ? 74 : 92 }} />
              {Array.from({ length: pageLen }, (_, i) => <col key={i} style={inline ? undefined : { width: 50 }} />)}
              <col style={inline ? { width: 56 } : undefined} />
            </colgroup>
            <thead>
              <tr>
                {['순번', '이름', '연락처'].map(h => (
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
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 9, outline: 'none', fontFamily: 'inherit', padding: 0 }}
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
                    <td style={{ ...tdS, textAlign: 'left', paddingLeft: 6, ...(inline ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : {}) }} title={inline ? `${r.gradeCls} ${r.name}` : undefined}>
                      {inline ? <>{r.gradeCls && <span style={{ fontSize: 9, color: 'var(--text-light)', marginRight: 3 }}>{r.gradeCls}</span>}{r.name}</> : <>
                      <div style={{ fontSize: 9, color: 'var(--text-light)', lineHeight: 1.3 }}>{r.gradeCls || ' '}</div>
                      {r.name}</>}
                    </td>
                    <td style={{ ...tdS, fontSize: 9, whiteSpace: 'nowrap' }}>{inline ? r.contact.replace(/^010-?/, '') : r.contact}</td>
                    {Array.from({ length: pageLen }, (_, i) => {
                      const sessionIdx = pageStart + i;
                      const v = att[sessionIdx];
                      return (
                        <td key={sessionIdx} onClick={() => toggle(r.id, sessionIdx)}
                          style={{ ...tdS, cursor: 'pointer', fontWeight: 700, fontSize: inline ? 11 : 12, userSelect: 'none', ...(inline ? { padding: '3px 1px' } : {}) }}>
                          {v ? 'O' : ''}
                        </td>
                      );
                    })}
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={notes[r.id] ?? ''} onChange={e => setNotes(prev => ({ ...prev, [r.id]: e.target.value }))}
                        style={{ width: '100%', border: 'none', padding: '5px 5px', fontSize: 9, outline: 'none', fontFamily: 'inherit', background: 'transparent' }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed', minWidth: inline ? undefined : 900 }}>
            <colgroup>
              <col style={{ width: inline ? 30 : 50 }} />
              <col style={{ width: inline ? 84 : 130 }} />
              <col style={{ width: inline ? 50 : 80 }} />
              <col style={{ width: inline ? 50 : 80 }} />
              <col style={{ width: inline ? 44 : 70 }} />
              <col />
              <col style={{ width: inline ? 60 : 90 }} />
              <col style={{ width: inline ? 60 : 90 }} />
            </colgroup>
            <thead>
              <tr>
                <th style={thS}>순번</th>
                <th style={thS}>날짜(요일)</th>
                <th style={thS} colSpan={3}>근무시간</th>
                <th style={thS}>활동내용</th>
                <th style={thS} colSpan={2}>확인 (싸인)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...tdS, fontStyle: 'italic', color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>예시</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>24. 7. 23. (화)</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>시작</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>종료</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>총시수</td>
                <td style={{ ...tdS, textAlign: 'left', paddingLeft: 8, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>삼각형의 외심, 일반 삼각형의 변의 길이</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>본인(강사)</td>
                <td style={{ ...tdS, color: 'var(--text-muted)', fontWeight: 600, background: 'var(--surface-th)' }}>담당자</td>
              </tr>
              {instructorLog.map((row, idx) => {
                return (
                  <tr key={idx}>
                    <td style={tdS}>{idx + 1}</td>
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={row.date} onChange={e => setLogField(idx, 'date', e.target.value)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 10, fontWeight: 600, outline: 'none', fontFamily: 'inherit', padding: '5px 3px', color: 'var(--primary)', boxSizing: 'border-box' }} />
                    </td>
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={row.timeFrom} onChange={e => setLogField(idx, 'timeFrom', e.target.value)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 10, fontWeight: 600, outline: 'none', fontFamily: 'inherit', padding: '5px 3px', color: 'var(--primary)', boxSizing: 'border-box' }} />
                    </td>
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={row.timeTo} onChange={e => setLogField(idx, 'timeTo', e.target.value)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 10, fontWeight: 600, outline: 'none', fontFamily: 'inherit', padding: '5px 3px', color: 'var(--primary)', boxSizing: 'border-box' }} />
                    </td>
                    <td style={{ ...tdS, padding: 0 }}>
                      <input value={row.hours} onChange={e => setLogField(idx, 'hours', e.target.value)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'center', fontSize: 10, fontWeight: 700, outline: 'none', fontFamily: 'inherit', padding: '5px 3px', color: 'var(--primary)', boxSizing: 'border-box' }} />
                    </td>
                    <td style={{ ...tdS, padding: 0, textAlign: 'left' }}>
                      <input value={row.content} onChange={e => setLogField(idx, 'content', e.target.value)}
                        style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left', fontSize: 10, outline: 'none', fontFamily: 'inherit', padding: '5px 8px', color: 'var(--primary)', boxSizing: 'border-box' }} />
                    </td>
                    <td style={tdS} />
                    <td style={tdS} />
                  </tr>
                );
              })}
              <tr>
                <td style={{ ...tdS, fontWeight: 700, background: 'var(--surface-2)' }} colSpan={2}>계</td>
                <td style={{ ...tdS, background: 'var(--surface-2)' }} />
                <td style={{ ...tdS, background: 'var(--surface-2)' }} />
                <td style={{ ...tdS, fontWeight: 700, background: 'var(--surface-2)', color: 'var(--primary)' }}>{totalHoursLabel}</td>
                <td style={{ ...tdS, background: 'var(--surface-2)' }} />
                <td style={{ ...tdS, background: 'var(--surface-2)' }} />
              </tr>
            </tbody>
          </table>
        </div>
        )}

        {activeTab === 'student' && totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {Array.from({ length: totalPages }, (_, i) => {
              const from = i * PAGE_SIZE + 1;
              const to = Math.min(MAX, (i + 1) * PAGE_SIZE);
              const active = page === i;
              return (
                <button key={i} onClick={() => setPage(i)}
                  style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid', borderColor: active ? 'var(--primary)' : 'var(--border)', background: active ? 'var(--primary)' : 'var(--surface)', color: active ? 'var(--surface)' : 'var(--gray-700)', fontSize: 10, fontWeight: active ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {from}~{to}회기
                </button>
              );
            })}
          </div>
        )}

        </div>
  );
  if (inline) return body;

  return (
    <Modal onClose={handleClose} title={titleText} barColor="var(--program)" headerActions={<>
      {activeTab === 'instructor' ? (
        <ActionButton variant="primary" onClick={() => printSection('attendance-modal-print-area', titleText)}>프린트</ActionButton>
      ) : (
        <ActionButton variant="primary" onClick={handleSave}>저장</ActionButton>
      )}
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
      {body}
      <ConfirmDialog open={showCloseWarn} title="출석부" barColor="var(--program)" {...discardProps('닫기')}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
    </Modal>
  );
};

export default AttendanceModal;
