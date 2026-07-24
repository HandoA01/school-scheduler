import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronRight, Plus, X, Search, User, FileText } from 'lucide-react';
import { readData, writeData, saveAttachment, openAttachment } from '../lib/storage';
import { printSections } from '../lib/print';
import { auth } from '../firebase';
import type { Student } from '../types';
import { CATEGORIES, DIVISION_OPTIONS, S1, S2, EMPTY_FORM, EMPTY_COUNCIL, COUNCIL_MAJOR_COLORS, COUNCIL_MIDDLE_SHORT, isWelfare, isExpiredFromList } from '../constants/program';
import type { ProgramRecord, ProgramFile, AdultParticipant, CouncilRecord } from '../constants/program';
import AttendanceModal from '../components/AttendanceModal';
import CouncilModal from '../components/CouncilModal';
import CalendarPicker from '../components/CalendarPicker';
import ActionButton from '../components/ActionButton';

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  selectedId: string;
  onSelectId: (id: string | null) => void;
  onProgramsChange: (programs: ProgramRecord[]) => void;
  onClose: () => void;
}

const inputS: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid #E7E7ED',
  borderRadius: 7, fontSize: 16, color: 'var(--text)', background: '#fff',
  outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
const labelS: React.CSSProperties = { fontSize: 14, color: 'var(--text-muted)', marginBottom: 4, display: 'block' };

const FillTextarea: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <textarea
    value={value}
    onChange={e => onChange(e.target.value)}
    style={{ ...inputS, resize: 'none', lineHeight: 1.6, flex: 1, minHeight: 0, height: '100%' }}
  />
);
const fieldBox = (flex?: number | string): React.CSSProperties => ({ display: 'flex', flexDirection: 'column', flex: flex ?? 1, minWidth: 0 });
const thLight: React.CSSProperties = { padding: '12px 10px', background: '#F0F2F5', color: 'var(--text-muted)', fontSize: 14, fontWeight: 500, textAlign: 'center', border: '1px solid #E7E7ED' };
const tdLight: React.CSSProperties = { border: '1px solid #E7E7ED', fontSize: 14, textAlign: 'center', color: 'var(--text)', padding: 0 };

const Donut: React.FC<{ percent: number }> = ({ percent }) => {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div style={{ position: 'relative', width: 136, height: 136, borderRadius: '50%', background: `conic-gradient(#22c55e ${p * 3.6}deg, #E7E7ED 0deg)`, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: 22, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 700, color: 'var(--text)' }}>
        {p}%
      </div>
    </div>
  );
};

const budgetRowLabelS: React.CSSProperties = { fontSize: 14, color: 'var(--text-muted)', flexShrink: 0 };
const budgetRowValueS: React.CSSProperties = { fontSize: 14.5, fontWeight: 700, color: 'var(--text)' };

const FileUploadField: React.FC<{
  label: string;
  files: ProgramFile[];
  onAdd: (file: { name: string; path: string }) => void;
  onRemove: (id: string) => void;
}> = ({ label, files, onAdd, onRemove }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    Array.from(fileList).forEach(f => {
      const p = (f as any).path;
      if (p) onAdd({ name: f.name, path: p });
    });
  };
  const rowS: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', fontSize: 14 };
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <label style={{ ...labelS, fontSize: 14 }}><span style={{ color: '#ef4444' }}>*</span>{label}</label>
      <div style={{ border: '1px solid #E7E7ED', borderRadius: 8, overflow: 'hidden', background: '#F7F9FC' }}>
        {files.length === 0 ? (
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            style={{ ...rowS, cursor: 'pointer', color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileText size={13} />첨부된 파일 없음</span>
            <span>파일 끌어놓기 / 업로드</span>
          </div>
        ) : (
          files.map((f, i) => (
            <div key={f.id}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
              style={{ ...rowS, color: 'var(--text)', borderTop: i > 0 ? '1px solid #E7E7ED' : 'none' }}>
              <span onClick={() => openAttachment(f.storedPath)}
                style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <FileText size={13} style={{ flexShrink: 0 }} />{f.name}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                <span onClick={() => inputRef.current?.click()} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>파일 끌어놓기 / 업로드</span>
                <button onClick={() => onRemove(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: 0, display: 'flex' }}>
                  <X size={12} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
    </div>
  );
};

const ProgramDetail: React.FC<Props> = ({ programs, students, selectedId, onSelectId, onProgramsChange, onClose }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)));
  const [addingCatId, setAddingCatId] = useState<string | null>(null);
  const [newName, setNewName]         = useState('');
  const [draft, setDraft]             = useState<ProgramRecord | null>(null);
  const [savedMsg, setSavedMsg]       = useState(false);
  const [showUnsavedWarn, setShowUnsavedWarn] = useState(false);
  const [stuSearch, setStuSearch]     = useState('');
  const [showStuDrop, setShowStuDrop] = useState(false);
  const [editParticipants, setEditParticipants] = useState(false);
  const [activeTab, setActiveTab]     = useState<'detail' | 'sub'>('detail');
  const [showAttendance, setShowAttendance] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'budget' | 'council'>('budget');
  const [participantView, setParticipantView] = useState<'student' | 'adult'>('student');
  const [adultNameInput, setAdultNameInput] = useState('');
  const [councilModal, setCouncilModal] = useState<{ record: CouncilRecord; isNew: boolean } | null>(null);
  const [councils, setCouncils] = useState<CouncilRecord[]>([]);
  const [councilSelectMode, setCouncilSelectMode] = useState(false);
  const [selectedCouncilIds, setSelectedCouncilIds] = useState<string[]>([]);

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
  const handleDeleteSelectedCouncils = async () => {
    if (selectedCouncilIds.length === 0) return;
    if (!confirm(`선택한 협의회 ${selectedCouncilIds.length}건을 삭제할까요?`)) return;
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

  const handleDeleteProgram = async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (!confirm('이 프로그램을 삭제할까요?')) return;
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', all.filter(p => p.id !== id));
    onProgramsChange(programs.filter(p => p.id !== id));
    onSelectId(null); setDraft(null);
    onClose();
  };

  const toggleExpand = (id: string) =>
    setExpandedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const catPrograms = (catId: string) => programs.filter(p => p.categoryId === catId && !isExpiredFromList(p.operationPeriod));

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
      {/* 사이드바 */}
      <aside style={{ width: 240, minWidth: 240, background: '#F4F6FA', borderRight: '1px solid #E7E7ED', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '16px 16px 10px', fontSize: 17, fontWeight: 700, color: 'var(--text)', borderBottom: '1px solid #E7E7ED', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          프로그램 목록
          <button onClick={handleQuickAdd} title="새 프로그램 추가"
            style={{ width: 22, height: 22, borderRadius: 5, border: '1px solid #E7E7ED', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
            <Plus size={13} color="var(--text-muted)" />
          </button>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 0' }}>
          <div style={{ padding: '4px 16px 8px', fontSize: 14, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <ChevronDown size={13} /> 사업 분류
          </div>
          {CATEGORIES.map(cat => (
            <div key={cat.id}>
              <div
                onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                onDrop={handleDropOnCategory(cat.id)}
                style={{ display: 'flex', alignItems: 'center', padding: '5px 12px 5px 20px', gap: 4 }}>
                <button onClick={() => toggleExpand(cat.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', flex: 1, textAlign: 'left', padding: 0 }}>
                  {expandedIds.has(cat.id) ? <ChevronDown size={13} color="var(--text-muted)" /> : <ChevronRight size={13} color="var(--text-muted)" />}
                  <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{cat.label}</span>
                </button>
                <button onClick={() => { setAddingCatId(cat.id); setNewName(''); setExpandedIds(prev => { const s = new Set(prev); s.add(cat.id); return s; }); }}
                  style={{ width: 20, height: 20, borderRadius: 4, border: '1px solid #E7E7ED', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
                  <Plus size={11} color="var(--text-muted)" />
                </button>
              </div>
              {expandedIds.has(cat.id) && (
                <div
                  onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
                  onDrop={handleDropOnCategory(cat.id)}
                  style={{ minHeight: 4 }}>
                  {catPrograms(cat.id).map(prog => (
                    <div key={prog.id}
                      draggable
                      onDragStart={e => {
                        setDraggedId(prog.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', prog.id);
                      }}
                      onDragEnd={handleDragEnd}
                      onDragOver={e => {
                        e.preventDefault(); e.stopPropagation();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== prog.id) setDragOverId(prog.id);
                      }}
                      onDragLeave={() => setDragOverId(prev => prev === prog.id ? null : prev)}
                      onDrop={handleDropBeforeProgram(prog)}
                      onClick={() => { onSelectId(prog.id); setDraft({ ...EMPTY_FORM(), ...prog }); setShowUnsavedWarn(false); }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px 5px 38px', fontSize: 14,
                        cursor: draggedId === prog.id ? 'grabbing' : 'pointer',
                        color: selectedId === prog.id ? '#2A6EF0' : 'var(--text-muted)',
                        background: selectedId === prog.id ? '#dce8ff' : 'transparent',
                        fontWeight: selectedId === prog.id ? 600 : 400,
                        opacity: draggedId === prog.id ? 0.4 : 1,
                        borderTop: dragOverId === prog.id && draggedId !== prog.id ? '2px solid #2A6EF0' : '2px solid transparent',
                      }}
                      onMouseEnter={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = '#e8edf5'; }}
                      onMouseLeave={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}>
                      <span style={{ color: 'var(--text-light)', fontSize: 13 }}>–</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prog.name}</span>
                    </div>
                  ))}
                  {addingCatId === cat.id && (
                    <div style={{ padding: '6px 12px 6px 38px', display: 'flex', gap: 4 }}>
                      <input autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddProgram(cat.id); if (e.key === 'Escape') { setAddingCatId(null); setNewName(''); } }}
                        placeholder="프로그램 이름"
                        style={{ flex: 1, fontSize: 14, padding: '4px 8px', border: '1.5px solid #2A6EF0', borderRadius: 6, outline: 'none', background: '#fff', minWidth: 0 }} />
                      <button onClick={() => handleAddProgram(cat.id)}
                        style={{ padding: '3px 8px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>추가</button>
                      <button onClick={() => { setAddingCatId(null); setNewName(''); }}
                        style={{ padding: '3px 5px', background: 'none', border: '1px solid #E7E7ED', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                        <X size={11} color="var(--text-muted)" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </aside>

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
            <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', paddingRight: 20 }}>프로그램</span>
            {(['detail', 'sub'] as const).map((tab, i) => {
              const labels = ['프로그램 상세정보', '세부 프로그램'];
              const active = activeTab === tab;
              return (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  style={{ padding: '0 16px', height: 48, fontSize: 15, fontWeight: active ? 600 : 400, cursor: 'pointer', background: 'none', border: 'none', color: active ? '#2A6EF0' : 'var(--text-muted)', borderBottom: active ? '2px solid #2A6EF0' : '2px solid transparent', fontFamily: 'inherit' }}>
                  {labels[i]}
                </button>
              );
            })}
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
              {/* 기본 정보 + 예산 현황 카드 */}
              <div id="program-basic-print" style={{ background: '#fff', borderRadius: 12, padding: 20 }}>
              <div style={{ display: 'flex', gap: 20, alignItems: 'stretch' }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                    <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
                    <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>프로그램 기본 정보</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, border: '1px solid #E7E7ED', borderRadius: 12, padding: 16, flex: 1, minHeight: 0 }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={fieldBox(3)}><label style={labelS}>프로그램 명</label><input value={draft.name} onChange={e => set('name', e.target.value)} style={inputS} /></div>
                      <div style={fieldBox(1)}><label style={labelS}>구분</label><select value={CATEGORIES.find(c => c.id === draft.categoryId)?.label ?? ''} onChange={e => handleDivisionChange(e.target.value)} style={{ ...inputS, cursor: 'pointer' }}>{DIVISION_OPTIONS.map(o => <option key={o}>{o}</option>)}</select></div>
                      <div style={fieldBox(0.7)}><label style={labelS}>년도</label><input value={draft.year} onChange={e => set('year', e.target.value)} style={inputS} /></div>
                    </div>
                    <div style={{ display: 'flex', gap: 24 }}>
                      <div style={fieldBox(1.7)}><label style={labelS}>운영기간</label><CalendarPicker value={draft.operationPeriod} onChange={v => set('operationPeriod', v)} style={inputS} /></div>
                      <div style={{ ...fieldBox(), flex: '0 0 70px' }}><label style={labelS}>운영회기</label><input value={draft.operationSessions} onChange={e => set('operationSessions', e.target.value)} style={inputS} /></div>
                      <div style={fieldBox(2.6)}>
                        <label style={labelS}>참여인원(실인원)</label>
                        <div style={{ display: 'flex', gap: 8, minWidth: 0 }}>
                          {[['대상', welfareCnt], ['일반', regularCnt], ['성인', draft.adultParticipants.length]].map(([lbl, n]) => (
                            <div key={lbl as string} style={{ flex: '0 1 72px', minWidth: 0, textAlign: 'center', padding: '8px 2px', border: '1px solid #E7E7ED', borderRadius: 7 }}>
                              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{lbl}</div>
                              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{n}명</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div style={{ ...fieldBox(), minHeight: 90, maxWidth: '92%' }}><label style={labelS}>메모</label><FillTextarea value={draft.memo} onChange={v => set('memo', v)} /></div>
                  </div>
                </div>

                <div style={{ width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, border: '1px solid #E7E7ED', borderRadius: 12, padding: 16 }}>
                  <Donut percent={budgetNum > 0 ? execRate : 0} />
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid #E7E7ED', borderRadius: 10, padding: '10px 14px', background: '#fff' }}>
                      <span style={budgetRowLabelS}>예산</span>
                      <span style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                        <input value={budgetNum.toLocaleString()} onChange={e => set('budget', e.target.value.replace(/[^0-9]/g, ''))} placeholder="0"
                          style={{ ...budgetRowValueS, border: 'none', outline: 'none', fontFamily: 'inherit', width: 100, textAlign: 'right', padding: 0 }} />
                        <span style={budgetRowValueS}>원</span>
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid #E7E7ED', borderRadius: 10, padding: '10px 14px', background: '#fff' }}>
                      <span style={budgetRowLabelS}>집행액</span>
                      <span style={budgetRowValueS}>{totalExp.toLocaleString()}원</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid #E7E7ED', borderRadius: 10, padding: '10px 14px', background: '#fff' }}>
                      <span style={budgetRowLabelS}>잔액</span>
                      <span style={{ ...budgetRowValueS, color: '#2A6EF0' }}>{(budgetNum > 0 ? balance : 0).toLocaleString()}원</span>
                    </div>
                  </div>
                </div>
              </div>
              </div>

              {/* 계획서 / 결과보고서 (흰 배경 없이) */}
              <div style={{ display: 'flex', gap: 16 }}>
                <FileUploadField label="계획서" files={draft.planFiles} onAdd={f => handleAddFile('plan', f)} onRemove={id => handleRemoveFile('plan', id)} />
                <FileUploadField label="결과보고서" files={draft.resultFiles} onAdd={f => handleAddFile('result', f)} onRemove={id => handleRemoveFile('result', id)} />
              </div>

              {/* 예산 / 협의회 카드 */}
              <div id="program-budget-council-print" style={{ background: '#fff', borderRadius: 12, padding: 20 }}>
              <div>
                <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid #E7E7ED', marginBottom: 16 }}>
                  {([['budget', '예산'], ['council', '협의회']] as const).map(([tab, label]) => {
                    const active = activeSubTab === tab;
                    return (
                      <button key={tab} onClick={() => setActiveSubTab(tab)}
                        style={{ padding: '8px 14px', fontSize: 16, fontWeight: active ? 700 : 400, cursor: 'pointer', background: 'none', border: 'none', color: active ? '#2A6EF0' : 'var(--text-muted)', borderBottom: active ? '2px solid #2A6EF0' : '2px solid transparent', marginBottom: -1, fontFamily: 'inherit' }}>
                        {label}
                      </button>
                    );
                  })}
                </div>

                {activeSubTab === 'budget' && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid #E7E7ED', background: '#fff', borderRadius: 8, fontSize: 13.5, color: 'var(--text)' }}>
                        집행률&nbsp;<strong style={{ fontSize: 15, color: '#16a34a' }}>{budgetNum > 0 ? `${execRate}%` : '-'}</strong>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid #E7E7ED', background: '#fff', borderRadius: 8, fontSize: 13.5, color: 'var(--text)' }}>
                        잔액&nbsp;<strong style={{ fontSize: 15, color: '#2A6EF0' }}>{budgetNum > 0 ? balance.toLocaleString() : '-'}</strong>
                      </span>
                    </div>
                    {[{ label: '1학기', months: S1 }, { label: '2학기', months: S2 }].map(({ label, months }) => (
                      <table key={label} style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 6 }}>
                        <tbody>
                          <tr>
                            <td style={{ ...thLight, width: 60 }}>{label}</td>
                            {months.map(m => <td key={m} style={thLight}>{m}월</td>)}
                          </tr>
                          <tr>
                            <td style={{ ...tdLight, background: '#F8F9FB' }} />
                            {months.map(m => (
                              <td key={m} style={{ ...tdLight, background: m === curMonth ? '#f0f4ff' : '#fff' }}>
                                <input value={draft.monthlyExpenses[m] ? Number(draft.monthlyExpenses[m]).toLocaleString() : ''} onChange={e => setExp(m, e.target.value.replace(/[^0-9]/g, ''))}
                                  style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 15, fontWeight: 700, textAlign: 'center', outline: 'none', fontFamily: 'inherit', color: 'var(--text)', padding: '20px 4px', boxSizing: 'border-box' }} placeholder="0" />
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    ))}
                  </div>
                )}

                {activeSubTab === 'council' && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
                      {councilSelectMode ? (
                        <>
                          <ActionButton variant="secondary" onClick={() => { setCouncilSelectMode(false); setSelectedCouncilIds([]); }}>취소</ActionButton>
                          <ActionButton variant="danger" onClick={handleDeleteSelectedCouncils} disabled={selectedCouncilIds.length === 0}>
                            선택 삭제{selectedCouncilIds.length > 0 ? ` (${selectedCouncilIds.length})` : ''}
                          </ActionButton>
                        </>
                      ) : (
                        <>
                          <ActionButton variant="primary" onClick={handleOpenNewCouncil}>협의회 추가</ActionButton>
                          <ActionButton variant="secondary" onClick={() => setCouncilSelectMode(true)}>삭제</ActionButton>
                        </>
                      )}
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                      <colgroup>
                        {councilSelectMode && <col style={{ width: 36 }} />}
                        <col style={{ width: 128 }} /><col style={{ width: 105 }} /><col style={{ width: 140 }} /><col style={{ width: 135 }} />
                        <col /><col style={{ width: 140 }} /><col style={{ width: 135 }} />
                      </colgroup>
                      <thead>
                        <tr>
                          {councilSelectMode && <th style={thLight} />}
                          {['날짜', '대분류', '중분류', '소분류', '회의 주제', '참여인원', '장소'].map(h => (
                            <th key={h} style={thLight}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {councils.length === 0 ? (
                          <tr><td colSpan={councilSelectMode ? 8 : 7} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 협의회가 없습니다</td></tr>
                        ) : (
                          councils.map(c => {
                            const majorColor = COUNCIL_MAJOR_COLORS[c.majorCategory] ?? { bg: '#F0F2F5', color: 'var(--text-muted)' };
                            const participantCount = c.participants.split(/[,、\s]+/).filter(Boolean).length;
                            return (
                              <tr key={c.id} onClick={() => councilSelectMode ? toggleCouncilSelect(c.id) : handleOpenEditCouncil(c)} style={{ cursor: 'pointer' }}>
                                {councilSelectMode && (
                                  <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'center' }}>
                                    <input type="checkbox" checked={selectedCouncilIds.includes(c.id)} onChange={() => toggleCouncilSelect(c.id)} onClick={e => e.stopPropagation()} style={{ accentColor: '#2A6EF0' }} />
                                  </td>
                                )}
                                <td style={{ ...tdLight, padding: '10px 8px' }}>{c.date}</td>
                                <td style={{ ...tdLight, padding: '10px 8px' }}>
                                  <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: majorColor.color, color: '#fff' }}>{c.majorCategory}</span>
                                </td>
                                <td style={{ ...tdLight, padding: '10px 8px' }}>
                                  {c.minorCategory && (
                                    <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: '#fff', border: `1px solid ${majorColor.color}`, color: majorColor.color }}>
                                      {COUNCIL_MIDDLE_SHORT[c.minorCategory] ?? c.minorCategory}
                                    </span>
                                  )}
                                </td>
                                <td style={{ ...tdLight, padding: '10px 8px' }}>{c.subCategory}</td>
                                <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'left' }}>{c.topic}</td>
                                <td style={{ ...tdLight, padding: '10px 8px' }}>{participantCount > 0 ? `${participantCount}명` : '-'}</td>
                                <td style={{ ...tdLight, padding: '10px 8px' }}>{c.location || '-'}</td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              </div>
            </div>

            {/* 오른쪽: 저장/닫기 + 참여자 목록 */}
            <div style={{ width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={handleSave}
                  style={{ flex: 1, padding: '9px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {savedMsg ? '저장됨 ✓' : '저장'}
                </button>
                <button onClick={handleClose}
                  style={{ flex: 1, padding: '9px', background: '#fff', color: 'var(--text)', border: '1px solid #E7E7ED', borderRadius: 8, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>
                  닫기
                </button>
              </div>
              <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'right' }}>
                대상 : <strong style={{ color: '#2A6EF0' }}>{welfareCnt}</strong>&nbsp;&nbsp;일반 : <strong>{regularCnt}</strong>&nbsp;&nbsp;성인 : <strong>{draft.adultParticipants.length}</strong>
              </div>

              <div id="program-participants-print" style={{ border: '1px solid #E7E7ED', borderRadius: 12, background: '#fff', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
                  <button onClick={() => setEditParticipants(p => !p)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 14, background: editParticipants ? '#EBF2FF' : '#fff', color: editParticipants ? '#2A6EF0' : 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <User size={12} />수정
                  </button>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>대상 {welfareCnt}명 · 일반 {regularCnt}명</div>

                <div onClick={() => setParticipantView(v => v === 'adult' ? 'student' : 'adult')}
                  style={{ display: 'flex', background: '#F4F6FA', borderRadius: 8, padding: 2, marginBottom: 10, cursor: 'pointer' }}>
                  {([['adult', '성인'], ['student', '학생']] as const).map(([v, lbl]) => (
                    <div key={v}
                      style={{ flex: 1, padding: '5px 0', fontSize: 14, fontWeight: participantView === v ? 700 : 400, borderRadius: 6, textAlign: 'center', fontFamily: 'inherit', background: participantView === v ? '#fff' : 'transparent', color: participantView === v ? '#2A6EF0' : '#4B5563' }}>
                      {lbl}
                    </div>
                  ))}
                </div>

                {participantView === 'student' ? (
                  <>
                    <div style={{ position: 'relative', marginBottom: 10 }}>
                      <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                      <input value={stuSearch} onChange={e => { setStuSearch(e.target.value); setShowStuDrop(true); }} onFocus={() => setShowStuDrop(true)}
                        placeholder="이름 검색..." style={{ ...inputS, background: '#F4F6FA', border: '1px solid #F4F6FA', paddingLeft: 30, fontSize: 14 }} />
                      {showStuDrop && searchResults.length > 0 && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
                          {searchResults.map(s => (
                            <div key={s.id} onClick={() => addParticipant(s.id)}
                              style={{ padding: '7px 12px', fontSize: 14, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text)' }}
                              onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#EBF2FF'}
                              onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}>
                              <span style={{ fontWeight: 500 }}>{s.name}</span>
                              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{s.grade}-{s.cls}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                      {participants.length === 0 ? (
                        <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
                      ) : (
                        participants.map(s => (
                          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <User size={18} color="#fff" />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                            </div>
                            {(studentTel(s) || guardianTel(s)) && (
                              <div style={{ flexShrink: 0, textAlign: 'right', fontSize: 12 }}>
                                {studentTel(s) && (
                                  <div style={{ color: 'var(--text-muted)' }}>
                                    <span style={{ display: 'inline-block', width: 36, textAlign: 'right' }}>학생</span> : <span style={{ color: 'var(--text)' }}>{studentTel(s)}</span>
                                  </div>
                                )}
                                {guardianTel(s) && (
                                  <div style={{ color: 'var(--text-muted)' }}>
                                    <span style={{ display: 'inline-block', width: 36, textAlign: 'right' }}>보호자</span> : <span style={{ color: 'var(--text)' }}>{guardianTel(s)}</span>
                                  </div>
                                )}
                              </div>
                            )}
                            <span style={{ flexShrink: 0, padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: isWelfare(s) ? '#EBF2FF' : '#F0F2F5', color: isWelfare(s) ? '#2A6EF0' : 'var(--text-muted)' }}>
                              {isWelfare(s) ? '대상' : '일반'}
                            </span>
                            {editParticipants && (
                              <button onClick={() => removeParticipant(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                      <input value={adultNameInput} onChange={e => setAdultNameInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddAdult(); }}
                        placeholder="이름 입력 후 추가" style={{ ...inputS, background: '#F4F6FA', border: '1px solid #F4F6FA', fontSize: 14, flex: 1 }} />
                      <ActionButton variant="primary" onClick={handleAddAdult}>추가</ActionButton>
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                      {draft.adultParticipants.length === 0 ? (
                        <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
                      ) : (
                        draft.adultParticipants.map(a => (
                          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <User size={18} color="#fff" />
                            </div>
                            <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
                            {editParticipants && (
                              <button onClick={() => handleRemoveAdult(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>

              <ActionButton variant="primary" onClick={() => setShowAttendance(true)} style={{ width: '100%', flexShrink: 0, padding: '13px 16px' }}>출석부</ActionButton>
              <ActionButton variant="danger" onClick={() => handleDeleteProgram(draft.id)} style={{ width: '100%', flexShrink: 0 }}>프로그램 삭제</ActionButton>
            </div>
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
      </>
      )}
    </>
  );
};

export default ProgramDetail;
