import React, { useState, useEffect, useMemo, useRef } from 'react';
import { readData, writeData, saveAttachment } from '../lib/storage';
import { printSections } from '../lib/print';
import * as XLSX from 'xlsx';
import { auth } from '../firebase';
import type { Student } from '../types';
import { CATEGORIES, EMPTY_FORM, EMPTY_COUNCIL, isWelfare, CASE_SEED_KEY, CASE_SEED_NAME } from '../constants/program';
import type { ProgramRecord, ProgramFile, AdultParticipant, CouncilRecord, UnitActivity, ParticipantView } from '../constants/program';
import AttendanceModal from '../components/program/AttendanceModal';
import CouncilModal from '../components/program/CouncilModal';
import ActionButton from '../components/ui/ActionButton';
import { FileUploadField } from './programDetail/common';
import ProgramSidebar from './programDetail/ProgramSidebar';
import BasicInfoBudgetCard from './programDetail/BasicInfoBudgetCard';
import BudgetCouncilCard, { type ProgramSubTab } from './programDetail/BudgetCouncilCard';
import ParticipantsPanel from './programDetail/ParticipantsPanel';
import StudentDetail from './StudentDetail';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import type { FullStudent } from './studentDetail/common';
import ConfirmDialog, { discardProps } from '../components/ui/ConfirmDialog';
import FocusStudentBright from './bright/FocusStudentBright';
import NetworkCouncilView from './programDetail/NetworkCouncilView';
import { withExpenses, monthlyFromExpenses, spentOf, UNCATEGORIZED_LABEL } from '../lib/programExpense';
import { useBudgetItems } from '../hooks/useBudgetItems';
import { baseOf, hasChanges, lastRound, lastYearOf } from '../lib/budgetRounds';
import type { ExpenseRow } from '../constants/program';

// 화면에 띄울 모양: 빈 칸 채우기 + 예전 월 합계를 건별 내역으로 (isDirty 비교도 같은 걸 거친다)
const toDraft = (p: ProgramRecord): ProgramRecord => withExpenses({ ...EMPTY_FORM(), ...p });

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  selectedId: string;
  onSelectId: (id: string | null) => void;
  onProgramsChange: (programs: ProgramRecord[]) => void;
  onStudentsChange: (students: Student[]) => void;
  onCopyProgram: (sourceIds: string[], year: string) => void;
  onClose: () => void;
  /** 사업 총괄표(컬러)의 '출석부' 버튼으로 들어오면 출석부를 바로 열고, 출석부를 닫으면 상세도 닫고 돌아간다 */
  openAttendance?: boolean;
  initialSubTab?: ProgramSubTab; // 예산·협의회·공동추진·단위사업 중 처음 열 탭
  initialBudgetView?: 'month' | 'list'; // 예산 탭을 지출 내역부터 열기 (예산관리에서 들어올 때)
}

// 상세정보 상단 "복사" — 지금 보고 있는 프로그램을 지정한 년도로 바로 복제한다.
const CopyThisButton: React.FC<{ onCopy: (year: string) => void }> = ({ onCopy }) => {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear() + 1));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <ActionButton variant="secondary" onClick={() => setOpen(o => !o)}>복사</ActionButton>
      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 6, zIndex: 200, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: '0 6px 24px rgba(0,0,0,0.13)', padding: 14, width: 220 }}>
          <div style={{ fontSize: 9.5, fontWeight: 700, marginBottom: 8, color: 'var(--text)' }}>이 프로그램 복사</div>
          <label style={{ fontSize: 9, color: 'var(--text-muted)' }}>복사본 년도</label>
          <input value={year} inputMode="numeric" onChange={e => setYear(e.target.value.replace(/[^0-9]/g, ''))}
            style={{ width: '100%', margin: '4px 0 10px', padding: '7px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 10, fontFamily: 'inherit', outline: 'none' }} />
          <ActionButton variant="primary" onClick={() => { if (year.trim()) { onCopy(year.trim()); setOpen(false); } }} disabled={!year.trim()} style={{ width: '100%', justifyContent: 'center' }}>복사</ActionButton>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 7, lineHeight: 1.5 }}>
            프로그램명·구분·운영회기·메모·예산만 복사됩니다.
          </div>
        </div>
      )}
    </div>
  );
};

const ProgramDetail: React.FC<Props> = ({ programs, students, selectedId, onSelectId, onProgramsChange, onStudentsChange, onCopyProgram, onClose, openAttendance, initialSubTab, initialBudgetView }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)));
  const [addingCatId, setAddingCatId] = useState<string | null>(null);
  const [newName, setNewName]         = useState('');
  const [draft, setDraft]             = useState<ProgramRecord | null>(null);
  const [savedMsg, setSavedMsg]       = useState(false);
  const [editParticipants, setEditParticipants] = useState(false);
  const [showAttendance, setShowAttendance] = useState(!!openAttendance);
  const [activeSubTab, setActiveSubTab] = useState<ProgramSubTab>(initialSubTab ?? 'budget');
  const [participantView, setParticipantView] = useState<ParticipantView>('student');
  const [adultNameInput, setAdultNameInput] = useState('');
  const [councilModal, setCouncilModal] = useState<{ record: CouncilRecord; isNew: boolean } | null>(null);
  const [councils, setCouncils] = useState<CouncilRecord[]>([]);
  const [councilSelectMode, setCouncilSelectMode] = useState(false);
  const [selectedCouncilIds, setSelectedCouncilIds] = useState<string[]>([]);
  // null: 닫힘, { id: null }: 신규 학생 추가, { id: '기존id' }: 기존 학생 세부정보 보기
  const [studentOverlay, setStudentOverlay] = useState<{ id: string | null } | null>(null);

  const loadCouncils = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !selectedId) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    setCouncils(all.filter(c => (c.userId === uid || c.userId === '') && c.programId === selectedId));
  };

  // 프로그램 목록이 늦게 읽혀도(사업 총괄표에서 '상세 보기'로 바로 들어올 때) 읽히는 즉시 고른 프로그램을 띄운다
  const programsLoaded = programs.length > 0;
  useEffect(() => {
    const p = programs.find(x => x.id === selectedId);
    if (p) setDraft(toDraft(p));
    setCouncilSelectMode(false);
    setSelectedCouncilIds([]);
    loadCouncils();
  }, [selectedId, programsLoaded]);

  const isDirty = useMemo(() => {
    if (!draft || !selectedId) return false;
    const orig = programs.find(p => p.id === selectedId);
    return !orig || JSON.stringify(draft) !== JSON.stringify(toDraft(orig));
  }, [draft, programs, selectedId]);

  // 저장 안 한 편집이 있으면 사이드바 이동 시 App이 확인 팝업을 띄우도록 등록
  useUnsavedGuard(isDirty);

  const set = <K extends keyof ProgramRecord>(key: K, value: ProgramRecord[K]) =>
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);
  const setExp = (month: string, val: string) =>
    setDraft(prev => prev ? { ...prev, monthlyExpenses: { ...prev.monthlyExpenses, [month]: val } } : prev);
  // 건별 내역을 바꾸면 월 합계도 같이 바꿔 둔다 (도넛·집행률이 바로 맞고, 저장하면 실적표·총괄표도 맞는다)
  const setExpenses = (rows: ExpenseRow[]) =>
    setDraft(prev => prev ? { ...prev, expenses: rows, monthlyExpenses: monthlyFromExpenses(rows) } : prev);
  const budgetItems = useBudgetItems();

  const handleAddFile = async (kind: 'plan' | 'result', file: { name: string; path: string }) => {
    const saved = await saveAttachment(file.path);
    if (!saved) return;
    const newFile: ProgramFile = { id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath };
    const key = kind === 'plan' ? 'planFiles' : 'resultFiles';
    setDraft(prev => prev ? { ...prev, [key]: [...(prev[key] ?? []), newFile] } : prev);
  };
  const handleRemoveFile = (kind: 'plan' | 'result', id: string) => {
    const key = kind === 'plan' ? 'planFiles' : 'resultFiles';
    setDraft(prev => prev ? { ...prev, [key]: (prev[key] ?? []).filter(f => f.id !== id) } : prev);
  };

  const handleAddAdult = () => {
    const name = adultNameInput.trim();
    if (!name) return;
    const newAdult: AdultParticipant = { id: `adult-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name };
    set('adultParticipants', [...(draft?.adultParticipants ?? []), newAdult]);
    setAdultNameInput('');
  };
  const handleRemoveAdult = (id: string) =>
    set('adultParticipants', (draft?.adultParticipants ?? []).filter(a => a.id !== id));

  // 단위사업 추가: 목록에 넣고, 출석부의 첫 빈 회차에 날짜(MM/DD)를 넣는다. 회차가 다 찼으면 안내만 한다
  const handleAddUnit = (item: UnitActivity): string | void => {
    if (!draft) return;
    const max = Math.max(1, parseInt(draft.operationSessions || '') || 12); // AttendanceModal과 같은 회차 수
    const dates = [...(draft.sessionDates ?? []), ...Array(max).fill('')].slice(0, max);
    const slot = dates.findIndex(d => !d);
    if (slot !== -1) dates[slot] = `${item.date.slice(5, 7)}/${item.date.slice(8, 10)}`;
    setDraft(prev => prev ? { ...prev, unitActivities: [...(prev.unitActivities ?? []), item], ...(slot !== -1 ? { sessionDates: dates } : {}) } : prev);
    return slot === -1 ? `출석부 ${max}회차가 다 차서 출석부에는 날짜를 넣지 못했어요. 운영회기를 늘리면 넣을 수 있어요.` : `출석부 ${slot + 1}회차에 날짜를 넣었어요. 저장을 눌러야 반영돼요.`;
  };
  const handleRemoveUnit = (id: string) =>
    setDraft(prev => prev ? { ...prev, unitActivities: (prev.unitActivities ?? []).filter(u => u.id !== id) } : prev);

  // 공동추진 탭에서 추가하면 대분류 '공동', 중분류 '공동추진'으로 시작
  const handleOpenNewCouncil = (coop: boolean) =>
    setCouncilModal({ record: { id: `council-${Date.now()}`, ...EMPTY_COUNCIL(), ...(coop ? { majorCategory: '공동', minorCategory: '공동추진' } : {}), programId: selectedId }, isNew: true });
  const handleOpenEditCouncil = (record: CouncilRecord) =>
    setCouncilModal({ record, isNew: false });
  const handleSaveCouncil = async (record: CouncilRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    const rest = all.filter(c => c.id !== record.id);
    await writeData('councils.json', [...rest, { ...record, userId: uid }]);
    await loadCouncils();
    setCouncilModal(null);
  };
  const handleDeleteCouncil = async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', all.filter(c => c.id !== id));
    await loadCouncils();
    setCouncilModal(null);
  };
  const toggleCouncilSelect = (id: string) =>
    setSelectedCouncilIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void; unsaved?: '닫기' | '이동' } | null>(null);

  const handleDeleteSelectedCouncils = () => {
    if (selectedCouncilIds.length === 0) return;
    setConfirmAction({ message: `선택한 협의회 ${selectedCouncilIds.length}건을 삭제할까요?`, run: doDeleteSelectedCouncils });
  };
  const doDeleteSelectedCouncils = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', all.filter(c => !selectedCouncilIds.includes(c.id)));
    await loadCouncils();
    setSelectedCouncilIds([]);
    setCouncilSelectMode(false);
  };

  const handleSave = async () => {
    if (!draft) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ProgramRecord>('programs.json');
    const saved = { ...draft, userId: uid };
    const nextAll = all.some(p => p.id === draft.id)
      ? all.map(p => p.id === draft.id ? saved : p)
      : [...all, saved];
    await writeData('programs.json', nextAll);
    onProgramsChange(
      programs.some(p => p.id === draft.id)
        ? programs.map(p => p.id === draft.id ? saved : p)
        : [...programs, saved]
    );
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 1600);
  };

  // 출석부 저장은 프로그램 페이지의 저장 버튼과 상관없이 바로 파일에 반영한다.
  // 출석부가 다루는 항목만 저장된 프로그램에 덮어써서, 프로그램 폼에서 저장하지 않은 다른 편집은 건드리지 않는다.
  const handleSaveAttendance = async (updated: ProgramRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const { sessionDates, attendance, attendanceNotes, instructor, instructorContact, instructorFee, instructorLog, unitActivities } = updated;
    // 단위사업을 추가하면 출석부 회차에 날짜가 들어가므로 함께 저장한다 (날짜만 남고 단위사업이 사라지지 않게)
    const att = { sessionDates, attendance, attendanceNotes, instructor, instructorContact, instructorFee, instructorLog, unitActivities };
    const all = await readData<ProgramRecord>('programs.json');
    // 파일에 아직 없는 프로그램(새로 만든 직후)이면 지금 폼 전체를 저장한다
    const nextAll = all.some(p => p.id === updated.id)
      ? all.map(p => p.id === updated.id ? { ...p, ...att } : p)
      : [...all, { ...updated, userId: uid }];
    await writeData('programs.json', nextAll);
    onProgramsChange(programs.map(p => p.id === updated.id ? { ...p, ...att } : p));
    setDraft(prev => prev ? { ...prev, ...att } : prev);
  };

  const handleForceClose = () => {
    setDraft(null);
    onClose();
  };

  const handleClose = () => {
    if (isDirty) {
      setConfirmAction({ message: '', run: handleForceClose, unsaved: '닫기' });
      return;
    }
    handleForceClose();
  };

  // 같은 연도에 이름이 같은(띄어쓰기 무시) 프로그램이 있으면 분류가 달라도 확인창을 먼저 띄운다
  const handleAddProgram = (catId: string) => {
    const name = newName.trim();
    if (!name) return;
    const key = (s: string) => s.replace(/\s+/g, '');
    const year = EMPTY_FORM().year;
    const dup = programs.find(p => p.year === year && key(p.name || '') === key(name));
    if (dup) {
      const cat = CATEGORIES.find(c => c.id === dup.categoryId)?.label ?? '다른 분류';
      setConfirmAction({ message: `'${dup.name}' 프로그램이 이미 있습니다 (${cat}).\n그래도 추가할까요?`, run: () => addProgram(catId, name) });
      return;
    }
    addProgram(catId, name);
  };

  const addProgram = async (catId: string, name: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const newId = `prog-${Date.now()}`;
    const np: ProgramRecord = { id: newId, categoryId: catId, userId: uid, ...EMPTY_FORM(), name };
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, np]);
    onProgramsChange([...programs, np]);
    onSelectId(newId);
    setDraft(toDraft(np));
    setNewName(''); setAddingCatId(null);
  };

  const handleDeleteProgram = (id: string) => {
    setConfirmAction({
      message: '이 프로그램을 삭제할까요?',
      run: async () => {
        const uid = auth.currentUser?.uid;
        if (!uid) return;
        const all = await readData<ProgramRecord>('programs.json');
        await writeData('programs.json', all.filter(p => p.id !== id));
        onProgramsChange(programs.filter(p => p.id !== id));
        onSelectId(null); setDraft(null);
        onClose();
      },
    });
  };

  const toggleExpand = (id: string) =>
    setExpandedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const handleQuickAdd = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const catId = draft?.categoryId ?? CATEGORIES[0].id;
    const newId = `prog-${Date.now()}`;
    const np: ProgramRecord = { id: newId, categoryId: catId, userId: uid, ...EMPTY_FORM() };
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, np]);
    onProgramsChange([...programs, np]);
    onSelectId(newId);
    setDraft(toDraft(np));
    setExpandedIds(prev => { const s = new Set(prev); s.add(catId); return s; });
  };

  // ─── 프로그램 목록 드래그 순서 이동 ──────────────────────────────────────────
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const persistProgramOrder = async (next: ProgramRecord[]) => {
    onProgramsChange(next);
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ProgramRecord>('programs.json');
    const mineIds = new Set(programs.map(p => p.id));
    const others = all.filter(p => !mineIds.has(p.id));
    await writeData('programs.json', [...others, ...next.map(p => ({ ...p, userId: p.userId || uid }))]);
  };

  const handleDragEnd = () => { setDraggedId(null); setDragOverId(null); };

  const getDraggedProgramId = (e: React.DragEvent) => draggedId ?? e.dataTransfer.getData('text/plain') ?? null;

  const handleDropBeforeProgram = (target: ProgramRecord) => (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    const srcId = getDraggedProgramId(e);
    if (!srcId || srcId === target.id) { handleDragEnd(); return; }
    const dragged = programs.find(p => p.id === srcId);
    // 분류마다 상세 화면이 다를 수 있어(맞춤형 통합사례관리) 다른 분류로는 못 옮긴다. 같은 분류 안 순서만 바꾼다
    if (!dragged || dragged.categoryId !== target.categoryId) { handleDragEnd(); return; }
    const without = programs.filter(p => p.id !== srcId);
    const idx = without.findIndex(p => p.id === target.id);
    const moved: ProgramRecord = dragged;
    persistProgramOrder([...without.slice(0, idx), moved, ...without.slice(idx)]);
    handleDragEnd();
  };

  const handleDropOnCategory = (catId: string) => (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    const srcId = getDraggedProgramId(e);
    if (!srcId) return;
    const dragged = programs.find(p => p.id === srcId);
    if (!dragged || dragged.categoryId !== catId) { handleDragEnd(); return; }
    const without = programs.filter(p => p.id !== srcId);
    const moved: ProgramRecord = dragged;
    persistProgramOrder([...without, moved]);
    handleDragEnd();
  };

  const handleDivisionChange = (label: string) => {
    const cat = CATEGORIES.find(c => c.label === label);
    if (!cat || !draft) return;
    // 네트워크로 옮기면 월 합계를 직접 적으니 건별 내역은 버리고(월 합계는 남는다), 네트워크에서 나오면 월 합계를 건별로 바꾼다
    setDraft(prev => prev ? withExpenses({ ...prev, categoryId: cat.id, division: label, expenses: cat.id === 'cat-network' ? undefined : prev.expenses }) : prev);
    const saved = programs.find(p => p.id === draft.id);
    if (!saved) return;
    const without = programs.filter(p => p.id !== draft.id);
    persistProgramOrder([...without, { ...saved, categoryId: cat.id }]);
    setExpandedIds(prev => { const s = new Set(prev); s.add(cat.id); return s; });
  };

  const participants = useMemo(() =>
    students.filter(s => draft?.participantStudentIds.includes(s.id)), [draft, students]);
  const addParticipant    = (id: string) => set('participantStudentIds', [...(draft?.participantStudentIds ?? []), id]);
  const removeParticipant = (id: string) => set('participantStudentIds', (draft?.participantStudentIds ?? []).filter(x => x !== id));

  // 엑셀저장: 기본정보·월별 지출 시트 + 참여자·회기 출석 시트 + 지출 내역 시트(네트워크는 건별 내역이 없어 빠진다)
  const exportExcel = () => {
    if (!draft) return;
    const months = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '1', '2'];
    const info: (string | number)[][] = [
      ['프로그램명', draft.name], ['구분', draft.division], ['연도', draft.year],
      ['운영기간', draft.operationPeriod], ['운영회기', draft.operationSessions],
      ['강사', draft.instructor], ['강사 연락처', draft.instructorContact], ['강사비', draft.instructorFee],
      ['예산', Number(draft.budget) || 0], ['메모', draft.memo], [],
      ['월', '지출액'], ...months.map(m => [`${m}월`, Number(draft.monthlyExpenses?.[m]) || 0]),
    ];
    const dates = draft.sessionDates ?? [];
    const mark = (id: string) => dates.map((_, i) => (draft.attendance?.[id]?.[i] ? 'O' : ''));
    const people: (string | number)[][] = [
      ['구분', '학년', '반', '번호', '이름', ...dates.map((d, i) => d || `${i + 1}회기`)],
      ...participants.map(s => [isWelfare(s) ? '대상' : '일반', s.grade, s.cls, s.num, s.name, ...mark(s.id)]),
      ...draft.adultParticipants.map(a => ['성인', '', '', '', a.role ? `${a.name}(${a.role})` : a.name, ...mark(a.id)]),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), '기본정보');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(people), '참여자·출석');
    if (draft.expenses) {
      const label = (id: string) => budgetItems.items.find(i => i.id === id)?.label ?? UNCATEGORIZED_LABEL;
      const rows = [...draft.expenses].sort((a, b) => a.date.localeCompare(b.date));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
        ['날짜', '항목', '내용', '금액'],
        ...rows.map(r => [r.date, label(r.itemId), r.memo, r.amount]),
        ['합계', '', '', rows.reduce((s, r) => s + (r.amount || 0), 0)],
      ]), '지출 내역');
    }
    XLSX.writeFile(wb, `프로그램_${(draft.name || '이름없음').replace(/[\\/:*?"<>|]/g, '_')}.xlsx`);
  };

  const handleOpenStudent = (id: string) => setStudentOverlay({ id });
  const handleStudentOverlaySaved = (saved?: FullStudent) => {
    if (!saved) return;
    const isNewlyCreated = studentOverlay?.id === null;
    onStudentsChange(students.some(s => s.id === saved.id) ? students.map(s => s.id === saved.id ? saved : s) : [...students, saved]);
    if (isNewlyCreated) addParticipant(saved.id);
  };
  const welfareCnt = participants.filter(s => isWelfare(s)).length;
  const regularCnt = participants.length - welfareCnt;

  // 학생/보호자 연락처: 최신 값은 currentGrade의 gradeData에 있고, 목록 저장용으로 평탄화된 최상위 필드는 예전 데이터엔 없을 수 있어 둘 다 확인
  const studentTel = (s: Student) => {
    const gd = (s as any).gradeData?.[(s as any).currentGrade];
    return gd?.studentPhone || s.studentPhone || '';
  };
  const guardianTel = (s: Student) => {
    const gd = (s as any).gradeData?.[(s as any).currentGrade];
    return gd?.guardianPhone || s.contact || '';
  };

  const totalExp  = useMemo(() => Object.values(draft?.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0), [draft]);
  const budgetNum = parseFloat(draft?.budget || '0') || 0;
  const execRate  = budgetNum > 0 ? Math.round((totalExp / budgetNum) * 100) : 0;
  const balance   = budgetNum - totalExp;
  // 예산 칸 아래: 추경이 있으면 본예산·증감, 작년 같은 프로그램이 있으면 작년 예산 기록 (다음 해 예산 잡을 때 보라고)
  const won = (n: number) => n.toLocaleString();
  const lastYear = draft ? lastYearOf(draft, programs) : undefined;
  const budgetNotes = draft ? [
    hasChanges(draft) ? `본예산 ${won(baseOf(draft))} · ${lastRound([draft])}차 추경까지 ${budgetNum - baseOf(draft) >= 0 ? '+' : ''}${won(budgetNum - baseOf(draft))}` : '',
    lastYear ? `작년: 본예산 ${won(baseOf(lastYear))} → 최종 ${won(parseFloat(lastYear.budget || '') || 0)} · 사용 ${won(spentOf(lastYear))}` : '',
  ].filter(Boolean) : [];
  const curMonth  = (new Date().getMonth() + 1).toString();
  // 맞춤형 통합사례관리(계정마다 자동으로 생기는 사례관리 항목)는 프로그램 양식 대신 집중지원 학생 화면을 띄운다
  const isCaseHub = !!draft && draft.categoryId === 'cat-case'
    && (draft.id.startsWith(`prog-seed-${CASE_SEED_KEY}`) || draft.name.trim() === CASE_SEED_NAME);
  const isNetwork = !!draft && draft.categoryId === 'cat-network';

  return (
    <>
      <ProgramSidebar
        programs={programs} selectedId={selectedId} expandedIds={expandedIds} addingCatId={addingCatId} newName={newName}
        draggedId={draggedId} dragOverId={dragOverId}
        onSelectProgram={prog => {
          if (prog.id === selectedId) return;
          const go = () => { onSelectId(prog.id); setDraft(toDraft(prog)); };
          if (isDirty) setConfirmAction({ message: '', run: go, unsaved: '이동' });
          else go();
        }}
        onQuickAdd={handleQuickAdd}
        onToggleExpand={toggleExpand}
        onStartAdding={catId => { setAddingCatId(catId); setNewName(''); setExpandedIds(prev => { const s = new Set(prev); s.add(catId); return s; }); }}
        onNewNameChange={setNewName}
        onAddProgram={handleAddProgram}
        onCancelAdding={() => { setAddingCatId(null); setNewName(''); }}
        onDragStart={setDraggedId}
        onDragEnd={handleDragEnd}
        onDragOverProgram={setDragOverId}
        onDragLeaveProgram={id => setDragOverId(prev => prev === id ? null : prev)}
        onDropBeforeProgram={handleDropBeforeProgram}
        onDropOnCategory={handleDropOnCategory}
      />

      {!draft ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: 'var(--surface-th)' }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>선택된 프로그램이 없습니다</span>
          <span style={{ fontSize: 11, color: 'var(--text-light)' }}>왼쪽 목록에서 프로그램을 선택하거나 + 버튼으로 새 프로그램을 추가해주세요</span>
        </div>
      ) : (
      <>
      {/* 폼 영역 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--surface-th)', paddingTop: 24 }}>
        {/* 상단: 제목 + 탭 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid var(--border)', flexShrink: 0, height: 48 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)', paddingRight: 20 }}>{draft.name ? `${draft.name} 상세정보` : '프로그램 상세정보'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <CopyThisButton onCopy={year => onCopyProgram([draft.id], year)} />
            <ActionButton variant="secondary" onClick={() => printSections(['program-basic-print', 'program-budget-council-print', 'program-participants-print'], `프로그램 - ${draft.name}`)}>프린터</ActionButton>
            <span data-tour="program-export" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={exportExcel}>엑셀저장</ActionButton></span>
          </div>
        </div>

        {/* 폼 본문 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* ponytail: 집중지원 학생 안 '가정방문 기록 보기'는 프로그램 상세에서 페이지를 못 옮겨 아무 일도 안 한다. 필요하면 ProgramManagePage로 navigate를 내려준다 */}
          {isCaseHub && <FocusStudentBright key={draft.id} embedded onNavigateToHomeVisit={() => {}} />}
          {/* 맞춤형 통합사례관리는 집중지원 학생 화면만 (프로그램 양식 없음) */}
          {!isCaseHub && isNetwork && <div style={{ display: 'flex', gap: 20, alignItems: 'stretch' }}>
            <div style={{ flex: 1, minWidth: 460, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ flex: 'none' }}><BasicInfoBudgetCard
                draft={draft} set={set} handleDivisionChange={handleDivisionChange}
                welfareCnt={welfareCnt} regularCnt={regularCnt} budgetNum={budgetNum} execRate={execRate} totalExp={totalExp} balance={balance} budgetLocked={hasChanges(draft)} budgetNotes={budgetNotes}
                network
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 4 }}>
                  <FileUploadField label="계획서" files={draft.planFiles} onAdd={f => handleAddFile('plan', f)} onRemove={id => handleRemoveFile('plan', id)} />
                  <FileUploadField label="결과보고서" files={draft.resultFiles} onAdd={f => handleAddFile('result', f)} onRemove={id => handleRemoveFile('result', id)} />
                </div>
              </BasicInfoBudgetCard></div>
              <NetworkCouncilView
                key={draft.id}
                councils={councils}
                students={students}
                programId={draft.id}
                onSave={handleSaveCouncil}
                onDelete={handleDeleteCouncil}
              />
              <BudgetCouncilCard
                draft={draft} setExp={setExp} setExpenses={setExpenses} budgetItems={budgetItems.items} addBudgetItem={budgetItems.add} initialBudgetView={initialBudgetView} budgetNum={budgetNum} execRate={execRate} balance={balance} curMonth={curMonth}
                activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab}
                students={students} councils={councils} councilSelectMode={councilSelectMode}
                onEnterSelectMode={() => setCouncilSelectMode(true)}
                onCancelSelectMode={() => { setCouncilSelectMode(false); setSelectedCouncilIds([]); }}
                selectedCouncilIds={selectedCouncilIds} toggleCouncilSelect={toggleCouncilSelect}
                handleDeleteSelectedCouncils={handleDeleteSelectedCouncils}
                handleOpenNewCouncil={handleOpenNewCouncil} handleOpenEditCouncil={handleOpenEditCouncil}
                onAddUnit={handleAddUnit} onRemoveUnit={handleRemoveUnit}
                hideCouncilTab
              />
            </div>
            <ParticipantsPanel
              draft={draft} savedMsg={savedMsg} onSave={handleSave} onClose={handleClose}
              welfareCnt={welfareCnt} regularCnt={regularCnt} participants={participants}
              editParticipants={editParticipants} onToggleEditParticipants={() => setEditParticipants(p => !p)}
              participantView={participantView} onChangeParticipantView={setParticipantView}
              allStudents={students} addParticipant={addParticipant} removeParticipant={removeParticipant}
              onStudentCreated={s => onStudentsChange(students.some(x => x.id === s.id) ? students : [...students, s])}
              onOpenStudent={handleOpenStudent}
              studentTel={studentTel} guardianTel={guardianTel}
              adultNameInput={adultNameInput} onAdultNameInputChange={setAdultNameInput}
              handleAddAdult={handleAddAdult} handleRemoveAdult={handleRemoveAdult}
              onShowAttendance={() => setShowAttendance(true)} onDeleteProgram={() => handleDeleteProgram(draft.id)}
            />
          </div>}
          {!isCaseHub && !isNetwork && <div style={{ display: 'flex', gap: 20, alignItems: 'stretch', flex: 1 }}>

            {/* 왼쪽 */}
            {/* 이보다 좁아지면 글자가 찌그러지는 대신 가로 스크롤이 생긴다 */}
            <div style={{ flex: 1, minWidth: 460, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <BasicInfoBudgetCard
                draft={draft} set={set} handleDivisionChange={handleDivisionChange}
                welfareCnt={welfareCnt} regularCnt={regularCnt} budgetNum={budgetNum} execRate={execRate} totalExp={totalExp} balance={balance} budgetLocked={hasChanges(draft)} budgetNotes={budgetNotes}
              />

              {/* 계획서 / 결과보고서 (흰 배경 없이) */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                <FileUploadField label="계획서" files={draft.planFiles} onAdd={f => handleAddFile('plan', f)} onRemove={id => handleRemoveFile('plan', id)} />
                <FileUploadField label="결과보고서" files={draft.resultFiles} onAdd={f => handleAddFile('result', f)} onRemove={id => handleRemoveFile('result', id)} />
              </div>

              <BudgetCouncilCard
                draft={draft} setExp={setExp} setExpenses={setExpenses} budgetItems={budgetItems.items} addBudgetItem={budgetItems.add} initialBudgetView={initialBudgetView} budgetNum={budgetNum} execRate={execRate} balance={balance} curMonth={curMonth}
                activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab}
                students={students} councils={councils} councilSelectMode={councilSelectMode}
                onEnterSelectMode={() => setCouncilSelectMode(true)}
                onCancelSelectMode={() => { setCouncilSelectMode(false); setSelectedCouncilIds([]); }}
                selectedCouncilIds={selectedCouncilIds} toggleCouncilSelect={toggleCouncilSelect}
                handleDeleteSelectedCouncils={handleDeleteSelectedCouncils}
                handleOpenNewCouncil={handleOpenNewCouncil} handleOpenEditCouncil={handleOpenEditCouncil}
                onAddUnit={handleAddUnit} onRemoveUnit={handleRemoveUnit}
              />
            </div>

            <ParticipantsPanel
              draft={draft} savedMsg={savedMsg} onSave={handleSave} onClose={handleClose}
              welfareCnt={welfareCnt} regularCnt={regularCnt} participants={participants}
              editParticipants={editParticipants} onToggleEditParticipants={() => setEditParticipants(p => !p)}
              participantView={participantView} onChangeParticipantView={setParticipantView}
              allStudents={students} addParticipant={addParticipant} removeParticipant={removeParticipant}
              onStudentCreated={s => onStudentsChange(students.some(x => x.id === s.id) ? students : [...students, s])}
              onOpenStudent={handleOpenStudent}
              studentTel={studentTel} guardianTel={guardianTel}
              adultNameInput={adultNameInput} onAdultNameInputChange={setAdultNameInput}
              handleAddAdult={handleAddAdult} handleRemoveAdult={handleRemoveAdult}
              onShowAttendance={() => setShowAttendance(true)} onDeleteProgram={() => handleDeleteProgram(draft.id)}
            />
          </div>}
        </div>
      </div>

      {showAttendance && draft && (
        <AttendanceModal
          draft={draft}
          participants={participants}
          onClose={() => { setShowAttendance(false); if (openAttendance) handleClose(); }}
          onChange={handleSaveAttendance}
        />
      )}
      {councilModal && (
        <CouncilModal
          record={councilModal.record}
          isNew={councilModal.isNew}
          // 공동추진은 구분이 미리 정해져 있어 선택표를 숨기고, 협의회 탭은 구분이 비어 있으니 선택표를 보여 준다
          hideCategoryPicker={!!councilModal.record.majorCategory}
          onSave={handleSaveCouncil}
          onDelete={() => handleDeleteCouncil(councilModal.record.id)}
          onClose={() => setCouncilModal(null)}
        />
      )}
      {studentOverlay && studentOverlay.id !== null && (
        <StudentDetail
          studentId={studentOverlay.id}
          onBack={() => setStudentOverlay(null)}
          onUpdated={handleStudentOverlaySaved}
        />
      )}
      </>
      )}
      {/* 프로그램을 선택하지 않은 상태에서도 (중복 이름 경고 등) 뜰 수 있게 바깥에 둔다 */}
      {/* 저장 안 한 내용이면 [저장하고 닫기·이동]을 맨 앞 파란 버튼으로 (글을 안 읽고 눌러도 적은 게 남게) */}
      <ConfirmDialog open={!!confirmAction} title="프로그램"
        {...(confirmAction?.unsaved ? { ...discardProps(confirmAction.unsaved), extra: { label: `저장하고 ${confirmAction.unsaved}`, onClick: async () => { const a = confirmAction; setConfirmAction(null); await handleSave(); a.run(); } } } : { message: confirmAction?.message ?? '' })}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </>
  );
};

export default ProgramDetail;
