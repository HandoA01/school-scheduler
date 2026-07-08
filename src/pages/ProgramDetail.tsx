import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronRight, Plus, X, Search, User } from 'lucide-react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import { CATEGORIES, STATUS_OPTIONS, DIVISION_OPTIONS, S1, S2, EMPTY_FORM, isWelfare } from '../constants/program';
import type { ProgramRecord } from '../constants/program';
import AttendanceModal from '../components/AttendanceModal';
import CalendarPicker from '../components/CalendarPicker';

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  selectedId: string;
  onSelectId: (id: string | null) => void;
  onProgramsChange: (programs: ProgramRecord[]) => void;
}

const inputS: React.CSSProperties = {
  width: '100%', padding: '7px 10px', border: '1px solid #E7E7ED',
  borderRadius: 7, fontSize: 13, color: 'var(--text)', background: '#fff',
  outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
const labelS: React.CSSProperties = { fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block' };

const AutoTextarea: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={e => onChange(e.target.value)}
      rows={1}
      style={{ ...inputS, resize: 'none', overflow: 'hidden', lineHeight: 1.6 }}
    />
  );
};
const fieldBox = (flex?: number | string): React.CSSProperties => ({ display: 'flex', flexDirection: 'column', flex: flex ?? 1, minWidth: 0 });
const thLight: React.CSSProperties = { padding: '7px 10px', background: '#F0F2F5', color: 'var(--text-muted)', fontSize: 12, fontWeight: 500, textAlign: 'center', border: '1px solid #E7E7ED' };
const tdLight: React.CSSProperties = { border: '1px solid #E7E7ED', fontSize: 12, textAlign: 'center', color: 'var(--text)', padding: 0 };

const ProgramDetail: React.FC<Props> = ({ programs, students, selectedId, onSelectId, onProgramsChange }) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)));
  const [addingCatId, setAddingCatId] = useState<string | null>(null);
  const [newName, setNewName]         = useState('');
  const [draft, setDraft]             = useState<ProgramRecord | null>(null);
  const [savedMsg, setSavedMsg]       = useState(false);
  const [showUnsavedWarn, setShowUnsavedWarn] = useState(false);
  const [stuSearch, setStuSearch]     = useState('');
  const [showStuDrop, setShowStuDrop] = useState(false);
  const [editParticipants, setEditParticipants] = useState(false);
  const [showStatusDrop, setShowStatusDrop]     = useState(false);
  const [activeTab, setActiveTab]     = useState<'detail' | 'sub'>('detail');
  const [showAttendance, setShowAttendance] = useState(false);

  useEffect(() => {
    const p = programs.find(x => x.id === selectedId);
    if (p) { setDraft({ ...p }); setShowUnsavedWarn(false); }
  }, [selectedId]);

  const isDirty = useMemo(() => {
    if (!draft || !selectedId) return false;
    const orig = programs.find(p => p.id === selectedId);
    return !orig || JSON.stringify(draft) !== JSON.stringify(orig);
  }, [draft, programs, selectedId]);

  const set = <K extends keyof ProgramRecord>(key: K, value: ProgramRecord[K]) =>
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);
  const setExp = (month: string, val: string) =>
    setDraft(prev => prev ? { ...prev, monthlyExpenses: { ...prev.monthlyExpenses, [month]: val } } : prev);

  const handleSave = async () => {
    if (!draft) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ProgramRecord>('programs.json');
    const saved = { ...draft, userId: uid };
    await writeData('programs.json', [...all.filter(p => p.id !== draft.id), saved]);
    onProgramsChange([...programs.filter(p => p.id !== draft.id), saved]);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 1600);
  };

  const handleClose = () => {
    if (isDirty) { setShowUnsavedWarn(true); return; }
    onSelectId(null); setDraft(null); setShowUnsavedWarn(false);
  };

  const handleForceClose = () => {
    onSelectId(null); setDraft(null); setShowUnsavedWarn(false);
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
  };

  const toggleExpand = (id: string) =>
    setExpandedIds(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  const catPrograms = (catId: string) => programs.filter(p => p.categoryId === catId);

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

  const totalExp  = useMemo(() => Object.values(draft?.monthlyExpenses ?? {}).reduce((s, v) => s + (parseFloat(v) || 0), 0), [draft]);
  const budgetNum = parseFloat(draft?.budget || '0') || 0;
  const execRate  = budgetNum > 0 ? Math.round((totalExp / budgetNum) * 100) : 0;
  const balance   = budgetNum - totalExp;
  const curMonth  = (new Date().getMonth() + 1).toString();

  if (!draft) return null;

  return (
    <>
      {/* 사이드바 */}
      <aside style={{ width: 190, minWidth: 190, background: '#F4F6FA', borderRight: '1px solid #E7E7ED', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '16px 16px 10px', fontSize: 15, fontWeight: 700, color: 'var(--text)', borderBottom: '1px solid #E7E7ED', flexShrink: 0 }}>
          프로그램 목록
        </div>
        <div style={{ overflowY: 'auto', flex: 1, padding: '10px 0' }}>
          <div style={{ padding: '4px 16px 8px', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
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
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{cat.label}</span>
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
                      onClick={() => { onSelectId(prog.id); setDraft({ ...prog }); setShowUnsavedWarn(false); }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px 5px 38px', fontSize: 12,
                        cursor: draggedId === prog.id ? 'grabbing' : 'pointer',
                        color: selectedId === prog.id ? '#2A6EF0' : 'var(--text-muted)',
                        background: selectedId === prog.id ? '#dce8ff' : 'transparent',
                        fontWeight: selectedId === prog.id ? 600 : 400,
                        opacity: draggedId === prog.id ? 0.4 : 1,
                        borderTop: dragOverId === prog.id && draggedId !== prog.id ? '2px solid #2A6EF0' : '2px solid transparent',
                      }}
                      onMouseEnter={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = '#e8edf5'; }}
                      onMouseLeave={e => { if (selectedId !== prog.id) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}>
                      <span style={{ color: 'var(--text-light)', fontSize: 11 }}>–</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prog.name}</span>
                    </div>
                  ))}
                  {addingCatId === cat.id && (
                    <div style={{ padding: '6px 12px 6px 38px', display: 'flex', gap: 4 }}>
                      <input autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddProgram(cat.id); if (e.key === 'Escape') { setAddingCatId(null); setNewName(''); } }}
                        placeholder="프로그램 이름"
                        style={{ flex: 1, fontSize: 12, padding: '4px 8px', border: '1.5px solid #2A6EF0', borderRadius: 6, outline: 'none', background: '#fff', minWidth: 0 }} />
                      <button onClick={() => handleAddProgram(cat.id)}
                        style={{ padding: '3px 8px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>추가</button>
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

      {/* 폼 영역 */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#F4F6FA' }}>
        {/* 탭 헤더 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid #E7E7ED', flexShrink: 0, height: 48, background: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', paddingRight: 20 }}>프로그램</span>
            {(['detail', 'sub'] as const).map((tab, i) => {
              const labels = ['프로그램 상세정보', '세부 프로그램'];
              const active = activeTab === tab;
              return (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  style={{ padding: '0 16px', height: 48, fontSize: 13, fontWeight: active ? 600 : 400, cursor: 'pointer', background: 'none', border: 'none', color: active ? '#2A6EF0' : 'var(--text-muted)', borderBottom: active ? '2px solid #2A6EF0' : '2px solid transparent', fontFamily: 'inherit' }}>
                  {labels[i]}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={{ padding: '6px 16px', border: 'none', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: '#2A6EF0', color: '#fff', fontFamily: 'inherit', fontWeight: 600 }}>프린터</button>
            <button style={{ padding: '6px 16px', border: 'none', borderRadius: 8, fontSize: 13, cursor: 'pointer', background: '#2A6EF0', color: '#fff', fontFamily: 'inherit', fontWeight: 600 }}>엑셀저장</button>
          </div>
        </div>

        {/* 미저장 경고 */}
        {showUnsavedWarn && (
          <div style={{ background: '#fff7ed', borderBottom: '1px solid #fed7aa', padding: '10px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <span style={{ fontSize: 13, color: '#c2410c', fontWeight: 600 }}>⚠️ 저장되지 않은 변경 사항이 있습니다!</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={async () => { await handleSave(); handleForceClose(); }}
                style={{ padding: '5px 14px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>저장 후 닫기</button>
              <button onClick={handleForceClose}
                style={{ padding: '5px 14px', background: '#fff', color: '#c2410c', border: '1px solid #fed7aa', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>그냥 닫기</button>
              <button onClick={() => setShowUnsavedWarn(false)}
                style={{ padding: '5px 10px', background: 'none', color: 'var(--text-muted)', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>취소</button>
            </div>
          </div>
        )}

        {/* 폼 본문 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 20 }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>

            {/* 왼쪽 */}
            <div style={{ flex: 1, minWidth: 0 }}>
              {/* 기본 정보 */}
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                  <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>프로그램 기본 정보</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={fieldBox()}><label style={labelS}>프로그램 명</label><input value={draft.name} onChange={e => set('name', e.target.value)} style={inputS} /></div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={fieldBox(2)}>
                      <label style={labelS}>진행상황</label>
                      <div style={{ position: 'relative' }}>
                        <button onClick={() => setShowStatusDrop(p => !p)} style={{ ...inputS, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                          <span>{draft.status}</span><ChevronDown size={14} color="var(--text-muted)" />
                        </button>
                        {showStatusDrop && (
                          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 7, zIndex: 20, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden', marginTop: 2 }}>
                            {STATUS_OPTIONS.map(s => (
                              <div key={s} onClick={() => { set('status', s); setShowStatusDrop(false); }}
                                style={{ padding: '8px 12px', fontSize: 13, cursor: 'pointer', color: 'var(--text)', background: draft.status === s ? '#EBF2FF' : '#fff' }}
                                onMouseEnter={e => { if (draft.status !== s) (e.currentTarget as HTMLDivElement).style.background = '#f5f5f5'; }}
                                onMouseLeave={e => { if (draft.status !== s) (e.currentTarget as HTMLDivElement).style.background = '#fff'; }}>
                                {s}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={fieldBox(2)}><label style={labelS}>구분</label><select value={draft.division} onChange={e => set('division', e.target.value)} style={{ ...inputS, cursor: 'pointer' }}><option value="" />{DIVISION_OPTIONS.map(o => <option key={o}>{o}</option>)}</select></div>
                    <div style={fieldBox(1)}><label style={labelS}>년도</label><input value={draft.year} onChange={e => set('year', e.target.value)} style={inputS} /></div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={fieldBox(1)}><label style={labelS}>참여인원</label><input value={draft.participants} onChange={e => set('participants', e.target.value)} style={inputS} placeholder="예: 10명" /></div>
                    <div style={fieldBox(1)}><label style={labelS}>강사명</label><input value={draft.instructor} onChange={e => set('instructor', e.target.value)} style={inputS} /></div>
                    <div style={fieldBox(2)}><label style={labelS}>강사연락처</label><input value={draft.instructorContact} onChange={e => set('instructorContact', e.target.value)} style={inputS} placeholder="010-0000-0000" /></div>
                    <div style={fieldBox(2)}><label style={labelS}>강사비</label><input value={draft.instructorFee} onChange={e => set('instructorFee', e.target.value)} style={inputS} placeholder="1회기 당 00,000원" /></div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={fieldBox(2)}><label style={labelS}>운영기간</label><CalendarPicker value={draft.operationPeriod} onChange={v => set('operationPeriod', v)} style={inputS} /></div>
                    <div style={fieldBox(2)}><label style={labelS}>운영일시</label><input value={draft.operationSchedule} onChange={e => set('operationSchedule', e.target.value)} style={inputS} /></div>
                    <div style={fieldBox(1)}><label style={labelS}>운영회기</label><input value={draft.operationSessions} onChange={e => set('operationSessions', e.target.value)} style={inputS} /></div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <div style={fieldBox()}><label style={labelS}>프로그램 내용</label><AutoTextarea value={draft.content} onChange={v => set('content', v)} /></div>
                    <div style={fieldBox()}><label style={labelS}>메모</label><AutoTextarea value={draft.memo} onChange={v => set('memo', v)} /></div>
                  </div>
                </div>
              </div>

              {/* 월별 지출액 */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>월별 지출액</span>
                </div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                  {[
                    { label: '예산(총액)\n단위 : 천원', node: <input value={draft.budget} onChange={e => set('budget', e.target.value)} style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 13, textAlign: 'center', outline: 'none', fontFamily: 'inherit', color: 'var(--text)', padding: '12px 8px', boxSizing: 'border-box' }} placeholder="0" /> },
                    { label: '집행률',   node: <div style={{ padding: '12px 8px', fontSize: 13, textAlign: 'center', color: 'var(--text)' }}>{budgetNum > 0 ? `${execRate}%` : ''}</div> },
                    { label: '당월집행', node: <input value={draft.monthlyExpenses[curMonth] || ''} onChange={e => setExp(curMonth, e.target.value)} style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 13, textAlign: 'center', outline: 'none', fontFamily: 'inherit', color: 'var(--text)', padding: '12px 8px', boxSizing: 'border-box' }} placeholder="0" /> },
                    { label: '잔액',     node: <div style={{ padding: '12px 8px', fontSize: 13, textAlign: 'center', color: 'var(--text)' }}>{budgetNum > 0 ? balance.toString() : ''}</div> },
                  ].map((card, i) => (
                    <div key={i} style={{ flex: 1, border: '1px solid #E7E7ED', borderRadius: 10, overflow: 'hidden', minHeight: 90 }}>
                      <div style={{ padding: '10px 8px', background: '#F8F9FB', textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'pre-line', lineHeight: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 58 }}>{card.label}</div>
                      <div style={{ borderTop: '1px solid #E7E7ED', background: '#fff' }}>{card.node}</div>
                    </div>
                  ))}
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
                            <input value={draft.monthlyExpenses[m] || ''} onChange={e => setExp(m, e.target.value)}
                              style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 12, textAlign: 'center', outline: 'none', fontFamily: 'inherit', color: 'var(--text)', padding: '8px 4px', boxSizing: 'border-box' }} placeholder="0" />
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                ))}
              </div>
            </div>

            {/* 오른쪽: 저장/닫기 + 참여자 목록 */}
            <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={handleSave}
                  style={{ flex: 1, padding: '9px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                  {savedMsg ? '저장됨 ✓' : '저장'}
                </button>
                <button onClick={handleClose}
                  style={{ flex: 1, padding: '9px', background: '#fff', color: 'var(--text)', border: '1px solid #E7E7ED', borderRadius: 8, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                  닫기
                </button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>
                참여자 목록 대상 : <strong style={{ color: '#2A6EF0' }}>{welfareCnt}</strong>&nbsp;&nbsp;일반 : <strong>{regularCnt}</strong>
              </div>

              <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, background: '#fff', padding: '14px 14px 8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
                  <button onClick={() => setEditParticipants(p => !p)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 12, background: editParticipants ? '#EBF2FF' : '#fff', color: editParticipants ? '#2A6EF0' : 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <User size={12} />수정
                  </button>
                </div>
                <div style={{ position: 'relative', marginBottom: 10 }}>
                  <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                  <input value={stuSearch} onChange={e => { setStuSearch(e.target.value); setShowStuDrop(true); }} onFocus={() => setShowStuDrop(true)}
                    placeholder="이름 검색..." style={{ ...inputS, paddingLeft: 30, fontSize: 12 }} />
                  {showStuDrop && searchResults.length > 0 && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
                      {searchResults.map(s => (
                        <div key={s.id} onClick={() => addParticipant(s.id)}
                          style={{ padding: '7px 12px', fontSize: 12, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text)' }}
                          onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#EBF2FF'}
                          onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}>
                          <span style={{ fontWeight: 500 }}>{s.name}</span>
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{s.grade}-{s.cls}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{ maxHeight: 240, overflowY: 'auto' }}>
                  {participants.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
                  ) : (
                    participants.map(s => (
                      <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                        <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <User size={18} color="#fff" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                        </div>
                        {(s as any).contact && <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>{(s as any).contact}</span>}
                        {editParticipants && (
                          <button onClick={() => removeParticipant(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button style={{ flex: 1, padding: '8px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>계획서</button>
                <button style={{ flex: 1, padding: '8px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600 }}>결과보고서</button>
              </div>
              <button onClick={() => setShowAttendance(true)} style={{ width: '100%', padding: '9px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>출석부</button>
              <button onClick={() => handleDeleteProgram(draft.id)}
                style={{ width: '100%', padding: '7px', background: 'none', border: '1px solid #fecaca', borderRadius: 8, fontSize: 12, cursor: 'pointer', color: '#ef4444', fontFamily: 'inherit' }}>
                프로그램 삭제
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

      {(showStatusDrop || showStuDrop) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10 }} onClick={() => { setShowStatusDrop(false); setShowStuDrop(false); }} />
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
    </>
  );
};

export default ProgramDetail;
