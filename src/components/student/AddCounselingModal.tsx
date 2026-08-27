import React, { useState, useEffect, useRef, useMemo } from 'react';
import { auth } from '../../firebase';
import { readData, writeData } from '../../lib/storage';
import type { CounselingRecord, Student } from '../../types';
import {
  RELATION_OPTIONS, EMPTY_COUNSELING_FORM,
  COUNSELING_TYPE_OPTIONS, TYPE_DETAIL_PARENT, COUNSELING_TYPE_DETAIL_OPTIONS,
  PERIOD_OPTIONS, PERIOD_CUSTOM,
} from '../../constants/counseling';
import CalendarPicker from '../CalendarPicker';
import ActionButton from '../ActionButton';
import Modal from '../Modal';
import ConfirmDialog from '../ConfirmDialog';
import QuickAddStudentModal from './QuickAddStudentModal';

interface Props {
  onClose: () => void;
  onSaved: () => void;
  allRecords: CounselingRecord[];
  students: Student[];
  editingRecord?: CounselingRecord;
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
        style={{ ...iS, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: open ? '#eef2ff' : '#fff', borderColor: open ? '#3b5bdb' : '#e5e7eb' }}>
        <span style={{ fontSize: 15, color: value ? '#1a1a2e' : '#9ca3af' }}>{display}</span>
        <span style={{ fontSize: 14, color: '#9ca3af' }}>🕐</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, background: '#fff', border: '1.5px solid #e5e7eb', borderRadius: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', zIndex: 200, padding: 14, width: 220 }}>
          {/* 오전/오후 */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {['오전', '오후'].map(label => {
              const active = label === '오후' ? isPM : !isPM;
              return (
                <button key={label} onClick={() => apply(h12, mm, label === '오후')}
                  style={{ flex: 1, padding: '7px', borderRadius: 8, border: `1.5px solid ${active ? '#3b5bdb' : '#e5e7eb'}`, background: active ? '#3b5bdb' : '#f9fafb', color: active ? '#fff' : '#6b7280', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {label}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {/* 시 */}
            <div>
              <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 6, textAlign: 'center' }}>시</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {HOURS.map(h => (
                  <button key={h} onClick={() => apply(h, mm, isPM)}
                    style={{ padding: '6px 0', borderRadius: 6, border: 'none', background: h12 === h ? '#3b5bdb' : '#f3f4f6', color: h12 === h ? '#fff' : '#374151', fontSize: 14, fontWeight: h12 === h ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {h}
                  </button>
                ))}
              </div>
            </div>
            {/* 분 */}
            <div>
              <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 6, textAlign: 'center' }}>분</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {MINUTES.map(m => (
                  <button key={m} onClick={() => { apply(h12, m, isPM); onClose(); }}
                    style={{ padding: '6px 0', borderRadius: 6, border: 'none', background: mm === m ? '#3b5bdb' : '#f3f4f6', color: mm === m ? '#fff' : '#374151', fontSize: 14, fontWeight: mm === m ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit' }}>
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

export default function AddCounselingModal({ onClose, onSaved, allRecords, students: studentsProp, editingRecord }: Props) {
  // 이 창에서 "새 학생"으로 방금 추가한 학생 - 부모 컴포넌트의 students 목록이 갱신되기 전까지 병합해서 쓴다
  const [extraStudents, setExtraStudents] = useState<Student[]>([]);
  const [quickAdd, setQuickAdd] = useState(false);
  const students = useMemo(() => [...studentsProp, ...extraStudents], [studentsProp, extraStudents]);
  // 기존 레코드에는 typeDetail이 없을 수 있으므로 빈 폼 위에 덮어써 기본값을 채운다
  const [form, setForm] = useState({ ...EMPTY_COUNSELING_FORM, ...editingRecord });
  const [initialForm, setInitialForm] = useState(form);
  // "추가" 버튼으로 저장 후 폼을 리셋하면 더 이상 editingRecord(원래 수정 대상)를 가리키지 않으므로 따로 추적
  const [currentRecordId, setCurrentRecordId] = useState(editingRecord?.id);
  const [saving, setSaving] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<CounselingRecord | null>(null);
  const [savedForm, setSavedForm] = useState<typeof form | null>(null);
  const [savedSearchQuery, setSavedSearchQuery] = useState<string | null>(null);

  // 학생 검색
  const [searchQuery, setSearchQuery] = useState(editingRecord?.studentName ?? '');
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node))
        setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredStudents = searchQuery
    ? students.filter(s => s.name?.includes(searchQuery)).slice(0, 8)
    : [];

  const selectStudent = (s: Student) => {
    setForm(prev => ({
      ...prev,
      studentName: s.name,
      grade: String(s.grade ?? ''),
      classNum: String(s.cls ?? ''),
      number: String(s.num ?? ''),
    }));
    setSearchQuery(s.name);
    setShowDropdown(false);
  };

  const handleQuickCreated = (s: Student) => {
    setExtraStudents(prev => [...prev, s]);
    selectStudent(s);
    setQuickAdd(false);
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

  // 상담대상은 중복 선택 없이 하나만 고를 수 있음 (같은 걸 다시 누르면 선택 해제)
  const toggleRelation = (key: string) => {
    setForm(prev => ({ ...prev, relations: prev.relations.includes(key) ? [] : [key] }));
  };

  // 피커 열림 상태
  const [openPicker, setOpenPicker] = useState<'from' | 'to' | null>(null);
  const [validationAlert, setValidationAlert] = useState<string | null>(null);

  // 저장 검증 + 실제 쓰기. 성공하면 true.
  const saveToStorage = async (): Promise<boolean> => {
    if (!form.studentName || !form.date) { setValidationAlert('날짜와 이름은 필수입니다.'); return false; }
    if (!students.some(s => s.name === form.studentName)) {
      setValidationAlert('학생정보에 등록되지 않은 학생입니다.\n학생 검색 목록에서 학생을 선택해주세요.');
      return false;
    }
    // relations가 비어있으면 상담일지 목록 필터에서 걸러져 저장은 됐는데 안 보이는 것처럼 느껴짐 - 필수값으로 막는다
    if (form.relations.length === 0) { setValidationAlert('상담대상을 선택해주세요.'); return false; }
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
    width: '100%', padding: '9px 12px', border: '1.5px solid #e5e7eb',
    borderRadius: 8, fontSize: 15, fontFamily: 'inherit', outline: 'none',
    background: '#fff', boxSizing: 'border-box' as const,
  };
  const selS: React.CSSProperties = {
    ...iS, appearance: 'none' as const,
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', paddingRight: 28,
  };
  const lS: React.CSSProperties = { fontSize: 15, fontWeight: 600, color: '#374151', marginBottom: 6, display: 'block' };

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
    <Modal onClose={handleClose} title={editingRecord ? '상담기록 수정' : '상담기록'} barColor="#3b5bdb" headerActions={<>
      <ActionButton variant="primary" onClick={handleSave} disabled={saving || !!viewingRecord}>{saving ? '저장 중...' : '저장'}</ActionButton>
      <ActionButton variant="secondary" onClick={handleSaveAndAddAnother} disabled={saving || !!viewingRecord} title="저장하고 같은 학생으로 새 상담 입력">+ 추가</ActionButton>
      <ActionButton variant="secondary" onClick={handleClose}>닫기</ActionButton>
    </>}>
        {/* 바디 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 330px', gap: 16, padding: '0 24px 24px' }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* 학생명 검색 + 상담대상 + 대상상세 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr 0.55fr', gap: 20 }}>
              <div ref={searchRef}>
                <label style={lS}>
                  <span style={{ color: '#e11d48' }}>*</span> 학생명
                  {!viewingRecord && (
                    <span onClick={() => setQuickAdd(true)}
                      style={{ marginLeft: 8, fontSize: 13, color: '#2A6EF0', fontWeight: 600, cursor: 'pointer' }}>
                      + 새 학생
                    </span>
                  )}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); set('studentName', e.target.value); }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder="이름으로 검색"
                    style={iS}
                  />
                  {showDropdown && filteredStudents.length > 0 && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1.5px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.1)', zIndex: 50, maxHeight: 220, overflowY: 'auto' }}>
                      {filteredStudents.map(s => (
                        <div key={s.id} onClick={() => selectStudent(s)}
                          style={{ padding: '9px 14px', fontSize: 15, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid #f3f4f6' }}
                          onMouseEnter={e => (e.currentTarget.style.background = '#f0f4ff')}
                          onMouseLeave={e => (e.currentTarget.style.background = '')}>
                          <span style={{ fontWeight: 700, color: '#1a1a2e' }}>{s.name}</span>
                          <span style={{ fontSize: 14, color: '#6b7280' }}>
                            {s.grade}학년 {s.cls}반 {s.num}번
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {form.grade && (
                    <div style={{ marginTop: 6, fontSize: 14, color: '#3b5bdb', fontWeight: 600 }}>
                      {form.grade}학년 {form.classNum}반 {form.number}번
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label style={lS}><span style={{ color: '#e11d48' }}>*</span> 상담대상</label>
                <div style={{ display: 'flex', gap: 5 }}>
                  {RELATION_OPTIONS.map(opt => {
                    const active = form.relations.includes(opt.key);
                    return (
                      <button key={opt.key} onClick={() => toggleRelation(opt.key)}
                        style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '4px 8px', borderRadius: 16, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? opt.color : '#e5e7eb'}`, background: active ? opt.bg : '#f9fafb', color: active ? opt.color : '#9ca3af', transition: 'all 0.15s', whiteSpace: 'nowrap' as const }}>
                        <span style={{ width: 13, height: 13, borderRadius: 3, background: opt.bg, color: opt.color, fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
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
                      <span style={{ fontSize: 14, color: '#6b7280', whiteSpace: 'nowrap' }}>부터</span>
                      <TimePicker
                        value={form.timeTo}
                        onChange={v => set('timeTo', v)}
                        open={openPicker === 'to'}
                        onOpen={() => setOpenPicker(openPicker === 'to' ? null : 'to')}
                        onClose={() => setOpenPicker(null)}
                        iS={iS}
                      />
                      <span style={{ fontSize: 14, color: '#6b7280', whiteSpace: 'nowrap' }}>까지</span>
                      {/* 상담 시간 계산 표시 */}
                      {(() => {
                        const dur = calcDuration(form.timeFrom, form.timeTo);
                        return (
                          <div style={{ padding: '9px 12px', background: dur !== null ? '#3b5bdb' : '#e5e7eb', color: dur !== null ? '#fff' : '#9ca3af', borderRadius: 7, fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0, minWidth: 56, textAlign: 'center' }}>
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
              <textarea value={form.content} onChange={e => set('content', e.target.value)}
                style={{ ...iS, minHeight: 180, resize: 'vertical', lineHeight: 1.6 }} />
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
              <div style={{ background: '#fff', borderRadius: 14, padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#374151', marginBottom: 4 }}>최근 상담일지</span>
                {viewingRecord && (
                  <div style={{ fontSize: 13, color: '#3b5bdb', background: '#eef2ff', borderRadius: 6, padding: '5px 8px' }}>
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
                        style={{ marginTop: 6, accentColor: '#3b5bdb', flexShrink: 0, cursor: 'inherit', pointerEvents: 'none' }} />
                      <div style={{ flex: 1, border: `1.5px solid ${isSelected ? '#3b5bdb' : '#e5e7eb'}`, borderRadius: 8, padding: '8px 10px', minHeight: 50, fontSize: 13, lineHeight: 1.5, background: isSelected ? '#eef2ff' : '#fff', transition: 'background 0.15s' }}>
                        {rec && (
                          <>
                            <div style={{ fontWeight: 700, color: '#1a1a2e', marginBottom: 2 }}>{rec.date}</div>
                            <div style={{ color: '#6b7280', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any }}>{rec.content}</div>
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
      <ConfirmDialog open={showCloseWarn} title="상담기록" barColor="#3b5bdb" confirmVariant="primary"
        message={'저장하지 않은 변경사항이 있습니다.\n닫으시겠습니까?'}
        onConfirm={() => { setShowCloseWarn(false); onClose(); }}
        onCancel={() => setShowCloseWarn(false)} />
      <ConfirmDialog open={validationAlert !== null} title="상담기록" hideCancel
        message={validationAlert ?? ''} onConfirm={() => setValidationAlert(null)} />
    </Modal>
    {quickAdd && (
      <QuickAddStudentModal
        initialName={searchQuery}
        onClose={() => setQuickAdd(false)}
        onCreated={handleQuickCreated}
      />
    )}
    </>
  );
}