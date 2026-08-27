import React, { useState, useEffect, useMemo } from 'react';
import { readData, writeData, saveAttachment } from '../lib/storage';
import { printSections } from '../lib/print';
import { auth } from '../firebase';
import type { Student } from '../types';
import { CATEGORIES, EMPTY_FORM, EMPTY_COUNCIL, isWelfare } from '../constants/program';
import type { ProgramRecord, ProgramFile, AdultParticipant, CouncilRecord } from '../constants/program';
import AttendanceModal from '../components/AttendanceModal';
import CouncilModal from '../components/CouncilModal';
import ActionButton from '../components/ActionButton';
import { FileUploadField } from './programDetail/common';
import ProgramSidebar from './programDetail/ProgramSidebar';
import BasicInfoBudgetCard from './programDetail/BasicInfoBudgetCard';
import BudgetCouncilCard from './programDetail/BudgetCouncilCard';
import ParticipantsPanel from './programDetail/ParticipantsPanel';
import StudentDetail from './StudentDetail';
import QuickAddStudentModal from '../components/student/QuickAddStudentModal';
import type { FullStudent } from './studentDetail/common';
import ConfirmDialog from '../components/ConfirmDialog';

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  selectedId: string;
  onSelectId: (id: string | null) => void;
  onProgramsChange: (programs: ProgramRecord[]) => void;
  onStudentsChange: (students: Student[]) => void;
  onClose: () => void;
}

const ProgramDetail: React.FC<Props> = ({ programs, students, selectedId, onSelectId, onProgramsChange, onStudentsChange, onClose }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)));
  const [addingCatId, setAddingCatId] = useState<string | null>(null);
  const [newName, setNewName]         = useState('');
  const [draft, setDraft]             = useState<ProgramRecord | null>(null);
  const [savedMsg, setSavedMsg]       = useState(false);
  const [showUnsavedWarn, setShowUnsavedWarn] = useState(false);
  const [stuSearch, setStuSearch]     = useState('');
  const [showStuDrop, setShowStuDrop] = useState(false);
  const [editParticipants, setEditParticipants] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'budget' | 'council'>('budget');
  const [participantView, setParticipantView] = useState<'student' | 'adult'>('student');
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

  useEffect(() => {
    const p = programs.find(x => x.id === selectedId);
    if (p) { setDraft({ ...EMPTY_FORM(), ...p }); setShowUnsavedWarn(false); }
    setCouncilSelectMode(false);
    setSelectedCouncilIds([]);
    loadCouncils();
  }, [selectedId]);

  const isDirty = useMemo(() => {
    if (!draft || !selectedId) return false;
    const orig = programs.find(p => p.id === selectedId);
    return !orig || JSON.stringify(draft) !== JSON.stringify({ ...EMPTY_FORM(), ...orig });
  }, [draft, programs, selectedId]);

  const set = <K extends keyof ProgramRecord>(key: K, value: ProgramRecord[K]) =>
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);
  const setExp = (month: string, val: string) =>
    setDraft(prev => prev ? { ...prev, monthlyExpenses: { ...prev.monthlyExpenses, [month]: val } } : prev);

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

  const handleOpenNewCouncil = () =>
    setCouncilModal({ record: { id: `council-${Date.now()}`, ...EMPTY_COUNCIL(), programId: selectedId }, isNew: true });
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
  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);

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

  const handleClose = () => {
    if (isDirty) { setShowUnsavedWarn(true); return; }
    setDraft(null); setShowUnsavedWarn(false);
    onClose();
  };

  const handleForceClose = () => {
    setDraft(null); setShowUnsavedWarn(false);
    onClose();
  };

  const handleAddProgram = async (catId: string) => {
    if (!newName.trim()) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const newId = `prog-${Date.now()}`;
    const np: ProgramRecord = { id: newId, categoryId: catId, userId: uid, ...EMPTY_FORM(), name: newName.trim() };
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, np]);
    onProgramsChange([...programs, np]);
    onSelectId(newId);
    setDraft({ ...np });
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
    setDraft({ ...np });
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
    if (!dragged) { handleDragEnd(); return; }
    const without = programs.filter(p => p.id !== srcId);
    const idx = without.findIndex(p => p.id === target.id);
    const moved: ProgramRecord = { ...dragged, categoryId: target.categoryId };
    persistProgramOrder([...without.slice(0, idx), moved, ...without.slice(idx)]);
    handleDragEnd();
  };

  const handleDropOnCategory = (catId: string) => (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    const srcId = getDraggedProgramId(e);
    if (!srcId) return;
    const dragged = programs.find(p => p.id === srcId);
    if (!dragged) { handleDragEnd(); return; }
    const without = programs.filter(p => p.id !== srcId);
    const moved: ProgramRecord = { ...dragged, categoryId: catId };
    persistProgramOrder([...without, moved]);
    handleDragEnd();
  };

  const handleDivisionChange = (label: string) => {
    const cat = CATEGORIES.find(c => c.label === label);
    if (!cat || !draft) return;
    setDraft(prev => prev ? { ...prev, categoryId: cat.id, division: label } : prev);
    const saved = programs.find(p => p.id === draft.id);
    if (!saved) return;
    const without = programs.filter(p => p.id !== draft.id);
    persistProgramOrder([...without, { ...saved, categoryId: cat.id }]);
    setExpandedIds(prev => { const s = new Set(prev); s.add(cat.id); return s; });
  };

  const participants = useMemo(() =>
    students.filter(s => draft?.participantStudentIds.includes(s.id)), [draft, students]);
  const searchResults = useMemo(() => {
    if (!stuSearch.trim()) return [];
    return students.filter(s => s.name.includes(stuSearch) && !draft?.participantStudentIds.includes(s.id)).slice(0, 8);
  }, [stuSearch, students, draft]);

  const addParticipant    = (id: string) => { set('participantStudentIds', [...(draft?.participantStudentIds ?? []), id]); setStuSearch(''); setShowStuDrop(false); };
  const removeParticipant = (id: string) => set('participantStudentIds', (draft?.participantStudentIds ?? []).filter(x => x !== id));

  // 학생 명단에 없는 학생을 참여자로 추가할 때: 새 학생 입력창을 열고, 저장되면 전체 학생 명단과 참여자 목록에 함께 반영
  const handleAddNewStudent = () => setStudentOverlay({ id: null });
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
  const curMonth  = (new Date().getMonth() + 1).toString();

  return (
    <>
      <ProgramSidebar
        programs={programs} selectedId={selectedId} expandedIds={expandedIds} addingCatId={addingCatId} newName={newName}
        draggedId={draggedId} dragOverId={dragOverId}
        onSelectProgram={prog => { onSelectId(prog.id); setDraft({ ...EMPTY_FORM(), ...prog }); setShowUnsavedWarn(false); }}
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
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, background: '#F4F6FA' }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-muted)' }}>선택된 프로그램이 없습니다</span>
          <span style={{ fontSize: 14, color: 'var(--text-light)' }}>왼쪽 목록에서 프로그램을 선택하거나 + 버튼으로 새 프로그램을 추가해주세요</span>
        </div>
      ) : (
      <>
      {/* 폼 영역 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#F4F6FA', paddingTop: 24 }}>
        {/* 상단: 제목 + 탭 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid #E7E7ED', flexShrink: 0, height: 48 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', paddingRight: 20 }}>{draft.name ? `${draft.name} 상세정보` : '프로그램 상세정보'}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton variant="secondary" onClick={() => printSections(['program-basic-print', 'program-budget-council-print', 'program-participants-print'], `프로그램 - ${draft.name}`)}>프린터</ActionButton>
            <ActionButton variant="primary">엑셀저장</ActionButton>
          </div>
        </div>

        {/* 미저장 경고 */}
        {showUnsavedWarn && (
          <div style={{ background: '#fff7ed', borderBottom: '1px solid #fed7aa', padding: '10px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <span style={{ fontSize: 15, color: '#c2410c', fontWeight: 600 }}>⚠️ 저장되지 않은 변경 사항이 있습니다!</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <ActionButton variant="primary" onClick={async () => { await handleSave(); handleForceClose(); }}>저장 후 닫기</ActionButton>
              <ActionButton variant="warning" onClick={handleForceClose}>그냥 닫기</ActionButton>
              <ActionButton variant="secondary" onClick={() => setShowUnsavedWarn(false)}>취소</ActionButton>
            </div>
          </div>
        )}

        {/* 폼 본문 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 24, display: 'flex' }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'stretch', flex: 1 }}>

            {/* 왼쪽 */}
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <BasicInfoBudgetCard
                draft={draft} set={set} handleDivisionChange={handleDivisionChange}
                welfareCnt={welfareCnt} regularCnt={regularCnt} budgetNum={budgetNum} execRate={execRate} totalExp={totalExp} balance={balance}
              />

              {/* 계획서 / 결과보고서 (흰 배경 없이) */}
              <div style={{ display: 'flex', gap: 16 }}>
                <FileUploadField label="계획서" files={draft.planFiles} onAdd={f => handleAddFile('plan', f)} onRemove={id => handleRemoveFile('plan', id)} />
                <FileUploadField label="결과보고서" files={draft.resultFiles} onAdd={f => handleAddFile('result', f)} onRemove={id => handleRemoveFile('result', id)} />
              </div>

              <BudgetCouncilCard
                draft={draft} setExp={setExp} budgetNum={budgetNum} execRate={execRate} balance={balance} curMonth={curMonth}
                activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab}
                councils={councils} councilSelectMode={councilSelectMode}
                onEnterSelectMode={() => setCouncilSelectMode(true)}
                onCancelSelectMode={() => { setCouncilSelectMode(false); setSelectedCouncilIds([]); }}
                selectedCouncilIds={selectedCouncilIds} toggleCouncilSelect={toggleCouncilSelect}
                handleDeleteSelectedCouncils={handleDeleteSelectedCouncils}
                handleOpenNewCouncil={handleOpenNewCouncil} handleOpenEditCouncil={handleOpenEditCouncil}
              />
            </div>

            <ParticipantsPanel
              draft={draft} savedMsg={savedMsg} onSave={handleSave} onClose={handleClose}
              welfareCnt={welfareCnt} regularCnt={regularCnt} participants={participants}
              editParticipants={editParticipants} onToggleEditParticipants={() => setEditParticipants(p => !p)}
              participantView={participantView} onToggleParticipantView={() => setParticipantView(v => v === 'adult' ? 'student' : 'adult')}
              stuSearch={stuSearch} onStuSearchChange={setStuSearch} showStuDrop={showStuDrop} onShowStuDrop={() => setShowStuDrop(true)}
              searchResults={searchResults} addParticipant={addParticipant} removeParticipant={removeParticipant}
              onAddNewStudent={handleAddNewStudent} onOpenStudent={handleOpenStudent}
              studentTel={studentTel} guardianTel={guardianTel}
              adultNameInput={adultNameInput} onAdultNameInputChange={setAdultNameInput}
              handleAddAdult={handleAddAdult} handleRemoveAdult={handleRemoveAdult}
              onShowAttendance={() => setShowAttendance(true)} onDeleteProgram={() => handleDeleteProgram(draft.id)}
            />
          </div>
        </div>
      </div>

      {showStuDrop && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10 }} onClick={() => setShowStuDrop(false)} />
      )}
      {showAttendance && (
        <AttendanceModal
          draft={draft}
          participants={participants}
          onClose={() => setShowAttendance(false)}
          onChange={updated => {
            setDraft(updated);
            onProgramsChange(programs.map(p => p.id === updated.id ? updated : p));
          }}
        />
      )}
      {councilModal && (
        <CouncilModal
          record={councilModal.record}
          isNew={councilModal.isNew}
          onSave={handleSaveCouncil}
          onDelete={() => handleDeleteCouncil(councilModal.record.id)}
          onClose={() => setCouncilModal(null)}
        />
      )}
      {studentOverlay?.id === null && (
        <QuickAddStudentModal
          initialName={stuSearch}
          onClose={() => setStudentOverlay(null)}
          onCreated={saved => { handleStudentOverlaySaved(saved); setStudentOverlay(null); }}
        />
      )}
      {studentOverlay && studentOverlay.id !== null && (
        <StudentDetail
          studentId={studentOverlay.id}
          onBack={() => setStudentOverlay(null)}
          onUpdated={handleStudentOverlaySaved}
        />
      )}
      <ConfirmDialog open={!!confirmAction} title="프로그램" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
      </>
      )}
    </>
  );
};

export default ProgramDetail;
