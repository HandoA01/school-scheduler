import React, { useState, useEffect, useRef, useMemo } from 'react';
import { auth } from '../../firebase';
import { readData, writeData } from '../../lib/storage';
import type { CounselingRecord, Student } from '../../types';
import {
  RELATION_OPTIONS, EMPTY_COUNSELING_FORM,
  COUNSELING_TYPE_OPTIONS, TYPE_DETAIL_PARENT, COUNSELING_TYPE_DETAIL_OPTIONS,
  PERIOD_OPTIONS, PERIOD_CUSTOM,
} from '../../constants/counseling';
import CalendarPicker from '../ui/CalendarPicker';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import ConfirmDialog from '../ui/ConfirmDialog';
import StudentSearchAdd, { type StudentLike } from './StudentSearchAdd';
import { loadTeacherRoster } from '../../lib/teacherRoster';
import { loadStaffRoster, staffForYear } from '../../lib/staffRoster';
import { currentSchoolYear } from '../../lib/schoolYear';
import type { StaffEntry, TeacherRosterEntry } from '../../types';

interface Props {
  onClose: () => void;
  onSaved: () => void;
  allRecords: CounselingRecord[];
  students: Student[];
  editingRecord?: CounselingRecord;
  /** 학생 세부정보에서 연 경우, 보고 있던 학생을 미리 채워 둔다 */
  initialStudent?: { name: string; grade?: string; cls?: string; num?: string };
}

// HH:MM → 총 분
const toMins = (t: string) => {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

// 상담 시간 계산 (종료 - 시작)
const calcDuration = (from: string, to: string) => {
  const a = toMins(from), b = toMins(to);
  if (a === null || b === null || b <= a) return null;
  return b - a;
};

// ─── 커스텀 시간 피커 ────────────────────────────────────────────────────────

const HOURS   = Array.from({ length: 12 }, (_, i) => i + 1); // 1~12
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5); // 0,5,...55

// 지금 시각을 5분 단위로 반올림한 "HH:MM" (24h, 분 선택 그리드가 5분 단위라 여기에 맞춘다)
function nowHHMM(): string {
  const d = new Date();
  const h = d.getHours();
  const m = Math.round(d.getMinutes() / 5) * 5;
  const carry = m === 60;
  return `${String(carry ? (h + 1) % 24 : h).padStart(2, '0')}:${String(carry ? 0 : m).padStart(2, '0')}`;
}

interface TimePickerProps {
  value: string;
  onChange: (v: string) => void;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  iS: React.CSSProperties;
}

const TimePicker: React.FC<TimePickerProps> = ({ value, onChange, open, onOpen, onClose, iS }) => {
  // value = "HH:MM" (24h)
  const raw = value ? value.split(':').map(Number) : [9, 0];
  const h24 = raw[0], mm = raw[1];
  const isPM = h24 >= 12;
  const h12  = h24 === 0 ? 12 : h24 > 12 ? h24 - 12 : h24;

  const display = value
    ? `${isPM ? '오후' : '오전'} ${h12}:${String(mm).padStart(2,'0')}`
    : '--:--';

  const apply = (newH12: number, newMm: number, newPM: boolean) => {
    let h = newH12 % 12;
    if (newPM) h += 12;
    onChange(`${String(h).padStart(2,'0')}:${String(newMm).padStart(2,'0')}`);
  };

  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative', flex: 1 }}>
      <button onClick={() => { if (!open && !value) onChange(nowHHMM()); onOpen(); }}
        style={{ ...iS, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: open ? 'var(--program-tint)' : 'var(--surface)', borderColor: open ? 'var(--program)' : 'var(--border)' }}>
        <span style={{ fontSize: 12, color: value ? 'var(--dark)' : 'var(--text-light)' }}>{display}</span>
        <span style={{ fontSize: 11, color: 'var(--text-light)' }}>🕐</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200, padding: 14, width: 220 }}>
          {/* 오전/오후 */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {['오전', '오후'].map(label => {
              const active = label === '오후' ? isPM : !isPM;
              return (
                <button key={label} onClick={() => apply(h12, mm, label === '오후')}
                  style={{ flex: 1, padding: '7px', borderRadius: 8, border: `1.5px solid ${active ? 'var(--program)' : 'var(--border)'}`, background: active ? 'var(--program)' : 'var(--surface-2)', color: active ? 'var(--surface)' : 'var(--text-muted)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {label}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {/* 시 */}
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-light)', marginBottom: 6, textAlign: 'center' }}>시</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {HOURS.map(h => (
                  <button key={h} onClick={() => apply(h, mm, isPM)}
                    style={{ padding: '6px 0', borderRadius: 6, border: 'none', background: h12 === h ? 'var(--program)' : 'var(--gray-100)', color: h12 === h ? 'var(--surface)' : 'var(--gray-700)', fontSize: 11, fontWeight: h12 === h ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {h}
                  </button>
                ))}
              </div>
            </div>
            {/* 분 */}
            <div>
              <div style={{ fontSize: 10, color: 'var(--text-light)', marginBottom: 6, textAlign: 'center' }}>분</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {MINUTES.map(m => (
                  <button key={m} onClick={() => { apply(h12, m, isPM); onClose(); }}
                    style={{ padding: '6px 0', borderRadius: 6, border: 'none', background: mm === m ? 'var(--program)' : 'var(--gray-100)', color: mm === m ? 'var(--surface)' : 'var(--gray-700)', fontSize: 11, fontWeight: mm === m ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {String(m).padStart(2,'0')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function AddCounselingModal({ onClose, onSaved, allRecords, students: studentsProp, editingRecord, initialStudent }: Props) {
  // 이 창에서 "새 학생"으로 방금 추가한 학생 - 부모 컴포넌트의 students 목록이 갱신되기 전까지 병합해서 쓴다
  const [extraStudents, setExtraStudents] = useState<Student[]>([]);
  const students = useMemo(() => [...studentsProp, ...extraStudents], [studentsProp, extraStudents]);
  // 학생 세부정보에서 연 팝업이면 그 학생을 미리 채운다(수정 중일 때는 레코드 값이 우선)
  const prefill = initialStudent && !editingRecord
    ? {
        studentName: initialStudent.name,
        grade: String(initialStudent.grade ?? ''),
        classNum: String(initialStudent.cls ?? ''),
        number: String(initialStudent.num ?? ''),
      }
    : {};
  // 기존 레코드에는 typeDetail이 없을 수 있으므로 빈 폼 위에 덮어써 기본값을 채운다
  const [form, setForm] = useState({ ...EMPTY_COUNSELING_FORM, ...prefill, ...editingRecord });
  const [initialForm, setInitialForm] = useState(form);
  // "추가" 버튼으로 저장 후 폼을 리셋하면 더 이상 editingRecord(원래 수정 대상)를 가리키지 않으므로 따로 추적
  const [currentRecordId, setCurrentRecordId] = useState(editingRecord?.id);
  const [saving, setSaving] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<CounselingRecord | null>(null);
  const [savedForm, setSavedForm] = useState<typeof form | null>(null);
  const [savedSearchQuery, setSavedSearchQuery] = useState<string | null>(null);

  // 학생 검색 (사이드바에서 기존 기록을 볼 때 검색어를 복원/보관하는 데만 쓰임)
  const [searchQuery, setSearchQuery] = useState(editingRecord?.studentName ?? initialStudent?.name ?? '');
  const searchRef = useRef<HTMLDivElement>(null);

  const selectStudent = (s: { name: string; grade?: string; cls?: string; num?: string }) => {
    setForm(prev => ({
      ...prev,
      studentName: s.name,
      grade: String(s.grade ?? ''),
      classNum: String(s.cls ?? ''),
      number: String(s.num ?? ''),
      // 등록된 학생을 고르면 상담대상을 아직 안 골랐을 때 '학생본인'으로 (보호자 상담이면 이미 골라 둔 걸 그대로 둔다)
      relations: prev.relations.length ? prev.relations : ['학생본인'],
    }));
    setSearchQuery(s.name);
  };

  // 담임교사·교직원(교장, 교감 등)도 이름 검색에 나오게: 상담 날짜의 학년도 명단, 없으면 가장 최근 연도 명단
  const [roster, setRoster] = useState<TeacherRosterEntry[]>([]);
  const [staff, setStaff] = useState<StaffEntry[]>([]);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (uid) loadTeacherRoster(uid).then(setRoster).catch(() => setRoster([]));
    if (uid) loadStaffRoster(uid).then(setStaff).catch(() => setStaff([]));
  }, []);
  const teachers = useMemo<StudentLike[]>(() => {
    const d = /^(\d{4})\D(\d{1,2})/.exec(form.date || '');
    const year = d ? (+d[2] >= 3 ? +d[1] : +d[1] - 1) : currentSchoolYear();
    const years = [...new Set(roster.map(e => e.year))].filter(y => y <= year).sort((a, b) => b - a);
    const useYear = years[0];
    const homeroom = roster.filter(e => e.year === useYear && e.teacher)
      .map(e => ({ id: `teacher:${e.id}`, name: e.teacher, grade: String(e.grade), cls: String(e.cls), badge: `교사 · ${e.grade}학년 ${e.cls}반 담임`, pickDetail: `${e.grade}학년 ${e.cls}반 담임` }));
    const others = staffForYear(staff, year).rows.filter(e => e.name)
      .map(e => ({ id: `teacher:${e.id}`, name: e.name, grade: '', cls: '', badge: `교직원 · ${e.role}`, pickDetail: e.role }));
    return [...homeroom, ...others];
  }, [roster, staff, form.date]);

  const pickFromSearch = (s: StudentLike) => {
    if (!s.id.startsWith('teacher:')) { selectStudent(s); return; }
    // 교사를 고르면 상담대상 '교사', 대상상세는 'n학년 n반 담임' 또는 직책(교장 등)
    setForm(prev => ({ ...prev, studentName: s.name, grade: '', classNum: '', number: '', relations: ['교사'], targetDetail: s.pickDetail ?? '' }));
    setSearchQuery(s.name);
  };

  const set = (key: string, value: any) => setForm(prev => ({ ...prev, [key]: value }));

  // 직접입력이면 교시 대신 시간 범위로 기록한다.
  // 교시 없이 시간만 저장된 기존 레코드도 시간이 가려지지 않도록 함께 펼친다.
  const periodCustom =
    form.period === PERIOD_CUSTOM || (!form.period && !!(form.timeFrom || form.timeTo));

  const changePeriod = (value: string) => {
    setForm(prev => ({
      ...prev,
      period: value,
      // 교시를 고르면 시간 입력이 숨겨지므로, 보이지 않는 값이 저장되지 않게 비운다
      ...(value === PERIOD_CUSTOM ? {} : { timeFrom: '', timeTo: '' }),
    }));
  };

  // 서비스연계가 아닌 유형으로 바꾸면 구분내용은 의미가 없으므로 함께 비운다
  const changeCounselingType = (value: string) => {
    setForm(prev => ({
      ...prev,
      counselingType: value,
      typeDetail: value === TYPE_DETAIL_PARENT ? prev.typeDetail : '',
    }));
  };

  // 상담대상이 학생본인/보호자면 학생 명단에서 골라야 하고, 교사·유관기관·기타면 학생과
  // 무관한 상담(사업·프로그램 안내 등)이라 이름을 자유 입력한다.
  const relationNeedsStudent = (rel?: string) => !rel || rel === '학생본인' || rel === '보호자';
  const studentMode = relationNeedsStudent(form.relations[0]);

  // 상담대상은 중복 선택 없이 하나만 고를 수 있음 (같은 걸 다시 누르면 선택 해제)
  const toggleRelation = (key: string) => {
    setForm(prev => {
      const relations = prev.relations.includes(key) ? [] : [key];
      // 비학생 대상으로 바꾸면 학년·반·번호는 의미가 없으므로 비운다
      return relationNeedsStudent(relations[0])
        ? { ...prev, relations }
        : { ...prev, relations, grade: '', classNum: '', number: '' };
    });
  };

  // 피커 열림 상태
  const [openPicker, setOpenPicker] = useState<'from' | 'to' | null>(null);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);

  // 저장 검증 + 실제 쓰기. 성공하면 true.
  const saveToStorage = async (): Promise<boolean> => {
    if (!form.studentName || !form.date) { setValidationAlert('날짜와 이름은 필수입니다.'); return false; }
    // relations가 비어있으면 상담일지 목록 필터에서 걸러져 저장은 됐는데 안 보이는 것처럼 느껴짐 - 필수값으로 막는다
    if (form.relations.length === 0) { setValidationAlert('상담대상을 선택해주세요.'); return false; }
    if (form.content.trim().length < 10) { setValidationAlert('상세 일지는 10자 이상 입력해야 저장할 수 있습니다.'); return false; }
    // 학생본인/보호자 상담일 때만 학생 명단에 있는 이름이어야 한다. 교사·유관기관·기타는 자유 입력 허용.
    if (studentMode && !students.some(s => s.name === form.studentName)) {
      setValidationAlert('학생정보에 등록되지 않은 학생입니다.\n학생 검색 목록에서 학생을 선택해주세요.');
      return false;
    }
    const uid = auth.currentUser?.uid;
    if (!uid) return false;
    setSaving(true);
    try {
      const all = await readData<CounselingRecord>('counseling.json');
      if (currentRecordId) {
        await writeData('counseling.json', all.map(r => r.id === currentRecordId ? { ...form, id: currentRecordId, userId: uid } : r));
      } else {
        const newRecord: CounselingRecord = { ...form, id: Date.now().toString(), userId: uid };
        await writeData('counseling.json', [...all, newRecord]);
      }
      onSaved();
      return true;
    } catch (e) {
      console.error(e);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (await saveToStorage()) onClose();
  };

  // 같은 학생을 대상으로 상담대상(관계)만 바꿔가며 여러 건을 연달아 입력할 때 쓰는 버튼.
  // 저장은 하되 창은 닫지 않고, 학생명(+학년·반·번호)만 남기고 나머지 입력칸을 리셋한다.
  const handleSaveAndAddAnother = async () => {
    if (!(await saveToStorage())) return;
    const reset = { ...EMPTY_COUNSELING_FORM, studentName: form.studentName, grade: form.grade, classNum: form.classNum, number: form.number };
    setForm(reset);
    setInitialForm(reset);
    setCurrentRecordId(undefined);
  };

  const iS: React.CSSProperties = {
    width: '100%', padding: '9px 12px', border: '1.5px solid var(--border)',
    borderRadius: 8, fontSize: 12, fontFamily: 'inherit', outline: 'none',
    background: 'var(--surface)', boxSizing: 'border-box' as const,
  };
  const selS: React.CSSProperties = {
    ...iS, appearance: 'none' as const,
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: 28,
  };
  const lS: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6, display: 'block' };

  // 다른 기록을 "보는 중"일 때는 화면에 보이는 게 내가 쓰던 초안이 아니라 savedForm에 따로 보관돼 있음
  const effectiveForm = viewingRecord ? (savedForm ?? initialForm) : form;
  const isDirty = JSON.stringify(effectiveForm) !== JSON.stringify(initialForm);
  const [showCloseWarn, setShowCloseWarn] = useState(false);
  const handleClose = () => {
    if (isDirty) { setShowCloseWarn(true); return; }
    onClose();
  };

  return (
    <>
    <Modal onClose={handleClose} title={editingRecord ? '상담기록 수정' : '상담기록'} barColor="var(--program)" headerActions={<>
      <ActionButton variant="primary" onClick={handleSave} disabled={saving || !!viewingRecord}>{saving ? '저장 중...' : '저장'}</ActionButton>
      <ActionButton variant="secondary" onClick={handleSaveAndAddAnother} disabled={saving || !!viewingRecord} title="저장하고 같은 학생으로 새 상담 입력">+ 추가</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
        {/* 바디 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16, padding: '0 24px 24px' }}>
          <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* 학생명 검색 + 상담대상 + 대상상세 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.18fr 0.82fr', gap: 12 }}>
              <div ref={searchRef}>
                <label style={lS}><span style={{ color: '#e11d48' }}>*</span> 이름</label>
                {viewingRecord ? (
                  <div style={iS}>{form.studentName || '—'}</div>
                ) : studentMode ? (
                  <StudentSearchAdd students={form.relations.length ? students : [...students, ...teachers]} onPick={pickFromSearch}
                    placeholder={form.relations.length ? '이름으로 검색' : '학생·담임 이름으로 검색'}
                    initialQuery={form.studentName}
                    onCreated={s => setExtraStudents(prev => [...prev, s])} />
                ) : (
                  <input value={form.studentName} onChange={e => set('studentName', e.target.value)}
                    placeholder="상담한 사람 이름" style={iS} />
                )}
                {form.studentName && (
                  <div style={{ marginTop: 6, fontSize: 11, color: 'var(--program)', fontWeight: 600 }}>
                    {form.studentName}{form.grade ? ` · ${form.grade}학년 ${form.classNum}반 ${form.number}번` : ''}
                  </div>
                )}
                {!viewingRecord && form.relations.length === 0 && (
                  <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text-muted)' }}>
                    교사·유관기관·기타인 경우<br />상담대상 부터 클릭해주세요
                  </div>
                )}
              </div>

              <div>
                <label style={lS}><span style={{ color: '#e11d48' }}>*</span> 상담대상</label>
                <div style={{ display: 'flex', gap: 5 }}>
                  {RELATION_OPTIONS.map(opt => {
                    const active = form.relations.includes(opt.key);
                    return (
                      <button key={opt.key} onClick={() => toggleRelation(opt.key)}
                        style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '4px 8px', borderRadius: 16, fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? opt.color : 'var(--border)'}`, background: active ? opt.bg : 'var(--surface-2)', color: active ? opt.color : 'var(--text-light)', transition: 'all 0.15s', whiteSpace: 'nowrap' as const }}>
                        <span style={{ width: 13, height: 13, borderRadius: 3, background: opt.bg, color: opt.color, fontSize: 9, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          {opt.short}
                        </span>
                        {opt.key}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label style={lS}>대상상세</label>
                <input value={form.targetDetail} onChange={e => set('targetDetail', e.target.value)}
                  placeholder="부,모,조모,00복지관 등" style={iS} />
              </div>
            </div>

            {/* 일시 + 교시 */}
            <div style={{ display: 'grid', gridTemplateColumns: '0.7fr 1.3fr', gap: 24 }}>
              <div>
                <label style={lS}><span style={{ color: '#e11d48' }}>*</span> 날짜</label>
                <CalendarPicker singleDate defaultToday value={form.date} onChange={v => set('date', v)} style={iS} />
              </div>

              <div>
                <label style={lS}>교시</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <select value={form.period} onChange={e => changePeriod(e.target.value)}
                    style={{ ...selS, flex: periodCustom ? '0 0 150px' : '1 1 auto' }}>
                    <option value="" />
                    {PERIOD_OPTIONS.map(p => <option key={p}>{p}</option>)}
                    <option>{PERIOD_CUSTOM}</option>
                  </select>

                  {/* 직접입력일 때만 시간 입력 노출 */}
                  {periodCustom && (
                    <>
                      <TimePicker
                        value={form.timeFrom}
                        onChange={v => set('timeFrom', v)}
                        open={openPicker === 'from'}
                        onOpen={() => setOpenPicker(openPicker === 'from' ? null : 'from')}
                        onClose={() => setOpenPicker(null)}
                        iS={iS}
                      />
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>부터</span>
                      <TimePicker
                        value={form.timeTo}
                        onChange={v => set('timeTo', v)}
                        open={openPicker === 'to'}
                        onOpen={() => setOpenPicker(openPicker === 'to' ? null : 'to')}
                        onClose={() => setOpenPicker(null)}
                        iS={iS}
                      />
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>까지</span>
                      {/* 상담 시간 계산 표시 */}
                      {(() => {
                        const dur = calcDuration(form.timeFrom, form.timeTo);
                        return (
                          <div style={{ padding: '9px 12px', background: dur !== null ? 'var(--program)' : 'var(--border)', color: dur !== null ? 'var(--surface)' : 'var(--text-light)', borderRadius: 7, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0, minWidth: 56, textAlign: 'center' }}>
                            {dur !== null ? `${dur}분` : '--분'}
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* 상담유형 / 상담방법 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, alignItems: 'start' }}>
              <div>
                <label style={lS}>상담유형</label>
                <select value={form.counselingType} onChange={e => changeCounselingType(e.target.value)} style={selS}>
                  <option value="" />
                  {COUNSELING_TYPE_OPTIONS.map(t => <option key={t}>{t}</option>)}
                </select>
                {/* 서비스연계일 때만 구분내용 노출 */}
                {form.counselingType === TYPE_DETAIL_PARENT && (
                  <select value={form.typeDetail} onChange={e => set('typeDetail', e.target.value)}
                    style={{ ...selS, width: '75%', marginTop: 8, marginLeft: '25%' }}>
                    <option value="" />
                    {COUNSELING_TYPE_DETAIL_OPTIONS.map(t => <option key={t}>{t}</option>)}
                  </select>
                )}
              </div>
              <div>
                <label style={lS}>상담방법</label>
                <select value={form.method} onChange={e => set('method', e.target.value)} style={selS}>
                  <option value="" /><option>대면</option><option>전화</option><option>교내메신저</option><option>카카오톡</option><option>E-mail</option><option>화상</option>
                </select>
              </div>
            </div>

            {/* 상세 일지 */}
            <div>
              <label style={lS}>상세 일지</label>
              <textarea value={form.content}
                onChange={e => { set('content', e.target.value); e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px'; }}
                ref={el => { if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }}
                placeholder={"상담 사유(계기)\n주요 대화 및 관찰 내용(객관적 사실)\n개입·지원 내용\n추후 조치"}
                style={{ ...iS, minHeight: 80, height: 'auto', resize: 'none', lineHeight: 1.6, overflow: 'hidden' }} />
            </div>

            {/* 비고 */}
            <div>
              <label style={lS}>비고</label>
              <textarea value={form.note} onChange={e => set('note', e.target.value)} rows={2}
                style={{ ...iS, resize: 'vertical', lineHeight: 1.6 }} />
            </div>
          </div>

          {/* 우측 최근 상담일지 */}
          {(() => {
            const sidebarName = viewingRecord ? (savedForm?.studentName ?? form.studentName) : form.studentName;
            const studentRecords = allRecords
              .filter(r => r.studentName === sidebarName && r.id !== currentRecordId)
              .sort((a, b) => {
                const dc = b.date.localeCompare(a.date);
                return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
              })
              .slice(0, 10);

            const handleSelectRecent = (rec: CounselingRecord) => {
              if (viewingRecord?.id === rec.id) {
                setViewingRecord(null);
                if (savedForm) setForm(savedForm);
                if (savedSearchQuery !== null) setSearchQuery(savedSearchQuery);
                setSavedForm(null);
                setSavedSearchQuery(null);
              } else {
                if (!viewingRecord) {
                  setSavedForm({ ...form });
                  setSavedSearchQuery(searchQuery);
                }
                setViewingRecord(rec);
                setForm({ ...EMPTY_COUNSELING_FORM, ...rec });
                setSearchQuery(rec.studentName);
              }
            };

            return (
              <div style={{ background: 'var(--surface)', borderRadius: 14, padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-700)', marginBottom: 4 }}>최근 상담일지</span>
                {viewingRecord && (
                  <div style={{ fontSize: 10, color: 'var(--program)', background: 'var(--program-tint)', borderRadius: 6, padding: '5px 8px' }}>
                    보는 중 · 다시 누르면 복귀
                  </div>
                )}
                {Array.from({ length: 10 }, (_, i) => {
                  const rec = studentRecords[i];
                  const isSelected = !!rec && viewingRecord?.id === rec.id;
                  return (
                    <div key={i} onClick={() => rec && handleSelectRecent(rec)}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: rec ? 'pointer' : 'default' }}>
                      <input type="radio" name="recent" checked={isSelected} readOnly
                        style={{ marginTop: 6, accentColor: 'var(--program)', flexShrink: 0, cursor: 'inherit', pointerEvents: 'none' }} />
                      <div style={{ flex: 1, border: `1.5px solid ${isSelected ? 'var(--program)' : 'var(--border)'}`, borderRadius: 8, padding: '8px 10px', minHeight: 50, fontSize: 10, lineHeight: 1.5, background: isSelected ? 'var(--program-tint)' : 'var(--surface)', transition: 'background 0.15s' }}>
                        {rec && (
                          <>
                            <div style={{ fontWeight: 700, color: 'var(--dark)', marginBottom: 2 }}>{rec.date}</div>
                            <div style={{ color: 'var(--text-muted)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any }}>{rec.content}</div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      <ConfirmDialog open={showCloseWarn} title="상담기록" barColor="var(--program)" confirmVariant="primary"
        message={'저장하지 않은 변경사항이 있습니다.\n닫으시겠습니까?'}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
      <ConfirmDialog open={validationAlert !== null} title="상담기록" hideCancel confirmVariant="primary"
        message={validationAlert ?? ''} onConfirm={() => setValidationAlert(null)} />
    </Modal>
    </>
  );
}