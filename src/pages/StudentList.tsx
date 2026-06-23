import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import type { Student } from '../types';
import { ALL_COLS } from '../constants/student';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import StudentFilters, { FilterState } from '../components/student/StudentFilters';
import StudentTable from '../components/student/StudentTable';
import StudentFormModal from './StudentFormModal';
import type { StudentFormData } from '../types';

// ─── 공통 UI ─────────────────────────────────────────────────────────────────

const PageHeader: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, paddingBottom: 14, borderBottom: '0.5px solid var(--border)' }}>
    <span style={{ fontSize: 20, fontWeight: 500, color: 'var(--text)' }}>{title}</span>
    <div style={{ display: 'flex', gap: 8 }}>{children}</div>
  </div>
);

const HeaderBtn: React.FC<{ primary?: boolean; dark?: boolean; onClick?: () => void; children: React.ReactNode }> = ({ primary, dark, onClick, children }) => (
  <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none', background: primary ? '#2A6EF0' : dark ? '#1a1a2e' : 'var(--surface-2)', color: (primary || dark) ? '#fff' : 'var(--text)' }}>
    {children}
  </button>
);

const Section: React.FC<{ title: string; action?: React.ReactNode; noPad?: boolean; children: React.ReactNode }> = ({ title, action, noPad, children }) => (
  <div style={{ background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 10, marginBottom: 14, overflow: 'hidden' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 14px', borderBottom: '0.5px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
        <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>{title}</span>
      </div>
      {action}
    </div>
    <div style={noPad ? {} : { padding: '12px 14px' }}>{children}</div>
  </div>
);

// ─── 타입 ─────────────────────────────────────────────────────────────────────

const thS: React.CSSProperties = { padding: '6px 4px', background: '#EBF2FF', color: '#0C447C', border: '0.5px solid #b5d4f4', textAlign: 'center', fontWeight: 500, fontSize: 11 };
const tdS: React.CSSProperties = { padding: '4px 4px', border: '0.5px solid var(--border)', textAlign: 'center', fontSize: 11, color: 'var(--text)' };

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

const StudentList: React.FC = () => {
  const [students, setStudents]   = useState<Student[]>([]);

  const loadStudents = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const all = await readData<Student & { userId: string }>('students.json');
      setStudents(all.filter(s => s.userId === uid || s.userId === ''));
    } catch {
      setStudents([]);
    }
  };

  useEffect(() => { loadStudents(); }, []);
  const [editMode, setEditMode]   = useState(false);
  const [editDraft, setEditDraft] = useState<Student[]>([]);
  const [statusTab, setStatusTab] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');
  const [colPanelOpen, setColPanelOpen] = useState(false);
  const [visibleCols, setVisibleCols]   = useState<Set<string>>(new Set(ALL_COLS.map(c => c.key)));
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    grade: '', cls: '', name: '', genderM: true, genderF: true,
    household: { 생계: false, 의료: false, 주거: false, 교육: false, 한부모: false, 차상위: false, 기타60이하: false, 기타60이상: false },
    manage: { wer: false, agt: false, pm: false },
    scholarship: { yes: false, no: false },
    casecare: { yes: false, no: false },
  });

  const filtered = useMemo(() => students.filter(s => {
    if (statusTab === 'enrolled' && !s.enrolled) return false;
    if (statusTab === 'transfer' && s.enrolled)  return false;
    if (filters.grade && s.grade !== filters.grade.replace('학년', '')) return false;
    if (filters.cls   && s.cls   !== filters.cls.replace('반', ''))     return false;
    if (filters.name  && !s.name.includes(filters.name))                return false;
    if (!filters.genderM && s.gender === '남') return false;
    if (!filters.genderF && s.gender === '여') return false;
    return true;
  }), [students, statusTab, filters]);

  const counts = { enrolled: students.filter(s => s.enrolled).length, transfer: students.filter(s => !s.enrolled).length, all: students.length };
  const activeCols = ALL_COLS.filter(c => visibleCols.has(c.key));
  const displayData = editMode ? editDraft : filtered;

  const startEdit  = () => { setEditDraft(students.map(s => ({ ...s }))); setEditMode(true); };
  const saveEdit   = async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      const all = await readData<Student & { userId: string }>('students.json');
      const others = all.filter(s => s.userId !== uid);
      await writeData('students.json', [...others, ...editDraft.map(s => ({ ...s, userId: uid }))]);
    }
    setStudents(editDraft);
    setEditMode(false);
  };
  const cancelEdit = () => setEditMode(false);

  const handleCellChange = (id: string, key: string, value: string) => {
    setEditDraft(prev => prev.map(s => {
      if (s.id !== id) return s;
      const cast: any = { ...s };
      cast[key] = typeof cast[key] === 'boolean' ? value === 'true' : value;
      return cast;
    }));
  };

  const addRow = () => setEditDraft(prev => [...prev, {
    id: `s${Date.now()}`, grade: '', cls: '', num: '', name: '', gender: '남',
    manageType: '', householdQual: '', incomeRatio: '',
    welfare_생계: false, welfare_의료: false, welfare_주거: false, welfare_교육: false,
    welfare_한부모: false, welfare_차상위: false, welfare_다문화: false,
    welfare_조손: false, welfare_특수: false, welfare_기국: false,
    risk_미달: false, risk_정서: false, risk_스마트폰: false, risk_인터넷: false,
    risk_가족수: '', risk_형제수: '', risk_SR: false, risk_기타: false,
    siblings: '', scholarship: false, programCount: '',
    afterSchool: '', homeVisit: '', summary: '', enrolled: true,
  }]);

  const deleteRow = (id: string) => setEditDraft(prev => prev.filter(s => s.id !== id));
  const toggleCol = (key: string) => setVisibleCols(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  const exportExcel = () => {
    const headers = activeCols.map(c => c.label);
    const rows = filtered.map(s => activeCols.map(c => { const v = (s as any)[c.key]; return typeof v === 'boolean' ? (v ? 'O' : '') : (v ?? ''); }));
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '학생목록');
    XLSX.writeFile(wb, '학생목록.xlsx');
  };

  const handlePrint = () => {
    const el = document.getElementById('student-print-area');
    if (!el) return;
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(`<html><head><title>학생목록</title><style>body{font-family:'Noto Sans KR',sans-serif;font-size:10px}table{border-collapse:collapse;width:100%}th,td{border:0.5px solid #999;padding:4px 3px;text-align:center}th{background:#EBF2FF;color:#0C447C}@page{size:A4 landscape;margin:10mm}</style></head><body><h3 style="margin-bottom:8px">학생 목록</h3>${el.innerHTML}</body></html>`);
    win.document.close(); win.focus(); win.print(); win.close();
  };

  const handleSaved = () => {
    loadStudents();
    setSelectedStudent(null);
    setShowCreateModal(false);
  };

  return (
    <div style={{ padding: 16, background: 'var(--bg)', minHeight: '100%' }}>
      <PageHeader title="학생관리">
        <HeaderBtn onClick={() => setShowCreateModal(true)}>+ 신규 입력</HeaderBtn>
        <HeaderBtn dark onClick={handlePrint}>프린터</HeaderBtn>
        <HeaderBtn primary onClick={exportExcel}>엑셀저장</HeaderBtn>
      </PageHeader>

      {/* 1. 학생현황 */}
      <Section title="1. 2026학년도 학생현황">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, tableLayout: 'fixed' }}>
            <thead>
              <tr>
                <th rowSpan={2} style={thS}>총<br />학생수</th>
                <th colSpan={6} style={thS}>2025학년도 교육복지우선지원사업 학생현황</th>
                <th rowSpan={2} style={thS}>60%<br />초과</th>
                <th colSpan={2} style={thS}>남학생</th>
                <th colSpan={2} style={thS}>여학생</th>
              </tr>
              <tr>
                {['기초생활수급', '법정 한부모', '법정 차상위', '중위소득 60%이하', '담임추천', '계(B)', '일반', '우선지원', '일반', '우선지원'].map(h => (
                  <th key={h} style={thS}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...tdS, height: 32 }}>{students.length}</td>
                {Array.from({ length: 11 }).map((_, i) => <td key={i} style={{ ...tdS, height: 32 }} />)}
              </tr>
            </tbody>
          </table>
        </div>
      </Section>

      {/* 2. 조건검색 */}
      <Section title="2. 조건검색">
        <StudentFilters filters={filters} onChange={patch => setFilters(f => ({ ...f, ...patch }))} />
      </Section>

      {/* 재학중 탭 */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
        {([['enrolled', '재학중'], ['transfer', '전학, 유예'], ['all', '전체']] as const).map(([key, label]) => {
          const active = statusTab === key;
          return (
            <button key={key} onClick={() => setStatusTab(key)}
              style={{ padding: '8px 20px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', border: 'none', borderRadius: 8, background: active ? '#2A6EF0' : 'transparent', color: active ? '#fff' : 'var(--text-muted)', fontWeight: active ? 500 : 400, transition: 'all 0.15s' }}>
              {label}({counts[key]})
            </button>
          );
        })}
      </div>

      {/* 3. 학생 목록 */}
      <Section title="3. 학생 목록" noPad action={
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', paddingRight: 14 }}>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setColPanelOpen(p => !p)} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 12, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>
              열 설정
            </button>
            {colPanelOpen && (
              <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 10, padding: 14, zIndex: 50, width: 280, boxShadow: '0 4px 16px rgba(0,0,0,.1)' }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text)', marginBottom: 10 }}>표시할 열 선택</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  {ALL_COLS.filter(c => !c.always).map(c => (
                    <label key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, cursor: 'pointer', color: 'var(--text)' }}>
                      <input type="checkbox" checked={visibleCols.has(c.key)} onChange={() => toggleCol(c.key)} style={{ accentColor: '#2A6EF0' }} />
                      {c.label}
                    </label>
                  ))}
                </div>
                <button onClick={() => setColPanelOpen(false)} style={{ width: '100%', marginTop: 10, padding: '6px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontWeight: 500 }}>닫기</button>
              </div>
            )}
          </div>
          {editMode ? (
            <>
              <button onClick={addRow} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 12, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>+ 행 추가</button>
              <HeaderBtn onClick={cancelEdit}>취소</HeaderBtn>
              <HeaderBtn primary onClick={saveEdit}>저장</HeaderBtn>
            </>
          ) : (
            <HeaderBtn primary onClick={startEdit}>수정</HeaderBtn>
          )}
        </div>
      }>
        <StudentTable
          displayData={displayData}
          activeCols={activeCols}
          editMode={editMode}
          onCellChange={handleCellChange}
          onDeleteRow={deleteRow}
          onRowClick={s => setSelectedStudent(s)}
        />
      </Section>

      {/* 편집모드 안내 토스트 */}
      {editMode && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, background: '#1a1a2e', color: '#fff', padding: '10px 18px', borderRadius: 10, fontSize: 12, display: 'flex', gap: 12, alignItems: 'center', zIndex: 100 }}>
          <span>✏️ 편집 모드 — 셀을 직접 수정하세요</span>
          <button onClick={saveEdit} style={{ padding: '5px 14px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontWeight: 500 }}>저장</button>
          <button onClick={cancelEdit} style={{ padding: '5px 14px', background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}>취소</button>
        </div>
      )}

      {/* 모달 */}
      {selectedStudent && (() => {
        const s = selectedStudent;
        return (
          <StudentFormModal
            mode="edit"
            initialData={{ id: s.id, name: s.name, gender: s.gender, birthDate: '', guardianType: '', familyType: '', currentGrade: Number(s.grade), gradeData: { [Number(s.grade)]: { class: Number(s.cls), number: Number(s.num), householdQualification: s.householdQual, caseManagement: false, contact: '', guardianPhone: '', studentPhone: '', address: '', riskLevel: '', strengths: '', difficulties: '', scholarships: '', opinion: '', memo: '' } } } as StudentFormData}
            onClose={() => setSelectedStudent(null)}
            onSaved={handleSaved}
            onDelete={async () => {
              const uid = auth.currentUser?.uid;
              if (!uid) return;
              const all = await readData<Student & { userId: string }>('students.json');
              await writeData('students.json', all.filter(st => st.id !== s.id));
              loadStudents();
              setSelectedStudent(null);
            }}
          />
        );
      })()}
      {showCreateModal && (
        <StudentFormModal mode="create" onClose={() => setShowCreateModal(false)} onSaved={handleSaved} />
      )}
    </div>
  );
};

export default StudentList;