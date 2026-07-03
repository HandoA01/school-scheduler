import React, { useState, useMemo, useEffect } from 'react';
import { Users } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Student } from '../types';
import { ALL_COLS } from '../constants/student';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import StudentFilters, { FilterState } from '../components/student/StudentFilters';
import StudentTable from '../components/student/StudentTable';
import StudentFormModal from './StudentFormModal';
import type { StudentFormData } from '../types';
import PageTitle from '../components/PageTitle';

// 가구유형 필터키 → Student 필드명 매핑
const WELFARE_FIELD_MAP: Record<string, string> = {
  생계: 'welfare_생계', 의료: 'welfare_의료', 주거: 'welfare_주거', 교육: 'welfare_교육',
  한부모: 'welfare_한부모', 차상위: 'welfare_차상위',
};

// ─── 공통 UI ─────────────────────────────────────────────────────────────────


const HeaderBtn: React.FC<{ primary?: boolean; dark?: boolean; onClick?: () => void; children: React.ReactNode }> = ({ primary, dark, onClick, children }) => (
  <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none', background: primary ? '#2A6EF0' : dark ? '#1a1a2e' : 'var(--surface-2)', color: (primary || dark) ? '#fff' : 'var(--text)' }}>
    {children}
  </button>
);

const Section: React.FC<{ title: string; action?: React.ReactNode; noPad?: boolean; children: React.ReactNode }> = ({ title, action, noPad, children }) => (
  <div style={{ background: 'var(--surface)', border: '0.5px solid var(--border)', borderRadius: 10, marginBottom: 14 }}>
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

const StatGroup: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '8px 10px', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7 }}>
      <div style={{ width: 4, height: 14, background: '#2A6EF0', borderRadius: 2 }} />
      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
    </div>
    <div style={{ display: 'flex', gap: 5 }}>{children}</div>
  </div>
);

const StatCard: React.FC<{ label: string; value: number; width?: number }> = ({ label, value, width = 60 }) => (
  <div style={{ width, flexShrink: 0, border: '1px solid #E7E7ED', borderRadius: 10, overflow: 'hidden' }}>
    <div style={{ padding: '5px 4px', background: '#F8F9FB', textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'pre-line', lineHeight: 1.3, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 36 }}>{label}</div>
    <div style={{ borderTop: '1px solid #E7E7ED', background: '#fff', padding: '6px 4px', textAlign: 'center' }}>
      <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>{value}</span>
    </div>
  </div>
);

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

const StudentList: React.FC = () => {
  const [students, setStudents]       = useState<Student[]>([]);
  const [programParticipants, setProgramParticipants] = useState<Record<string, number>>({});

  const loadStudents = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const [all, allProgs] = await Promise.all([
        readData<Student & { userId: string }>('students.json'),
        readData<{ participantStudentIds?: string[]; userId: string }>('programs.json'),
      ]);
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const deduped = new Map<string, typeof mine[0]>();
      for (const s of mine) {
        if (!deduped.has(s.id) || s.userId === uid) deduped.set(s.id, s);
      }
      setStudents([...deduped.values()].map(s => ({ ...s, enrolled: s.enrolled !== false })));

      // programs.json에서 각 학생의 참여 프로그램 수 계산
      const counts: Record<string, number> = {};
      allProgs.filter(p => p.userId === uid || p.userId === '').forEach(p => {
        (p.participantStudentIds ?? []).forEach(id => {
          counts[id] = (counts[id] ?? 0) + 1;
        });
      });
      setProgramParticipants(counts);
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

  const hasWelfare = (s: Student) =>
    s.welfare_생계 || s.welfare_한부모 || s.welfare_차상위 || s.welfare_의료 ||
    s.welfare_주거 || s.welfare_교육 || s.welfare_다문화 || s.welfare_조손 || s.welfare_특수 || s.welfare_기국;

  const stat = useMemo(() => {
    const en = students.filter(s => s.enrolled !== false);
    const hq = (s: Student) => (s.householdQual || '');
    const 기초 = en.filter(s => hq(s).includes('생계')).length;
    const 한부모 = en.filter(s => hq(s).includes('한부모')).length;
    const 차상위 = en.filter(s => hq(s).includes('차상위')).length;
    const 중위60 = en.filter(s => {
      if (hq(s).includes('생계') || hq(s).includes('한부모') || hq(s).includes('차상위')) return false;
      const r = parseFloat(s.incomeRatio); return !isNaN(r) && r <= 60;
    }).length;
    const 계 = 기초 + 한부모 + 차상위 + 중위60;
    const 담임 = en.filter(s => (s.manageType || '').includes('추천')).length;
    const 잠재적지원대상 = en.filter(s => { const r = parseFloat(s.incomeRatio); return !isNaN(r) && r > 60; }).length;
    const 남일반 = en.filter(s => s.gender === '남' && !hasWelfare(s)).length;
    const 남우선 = en.filter(s => s.gender === '남' && hasWelfare(s)).length;
    const 여일반 = en.filter(s => s.gender === '여' && !hasWelfare(s)).length;
    const 여우선 = en.filter(s => s.gender === '여' && hasWelfare(s)).length;
    const PM = en.filter(s => (s.manageType || '').includes('PM')).length;
    const Wer = en.filter(s => (s.manageType || '').includes("W'er")).length;
    const Agt = en.filter(s => (s.manageType || '').includes('Agt')).length;
    const hh한부모 = en.filter(s => s.household_한부모).length;
    const hh조부모 = en.filter(s => s.household_조부모).length;
    const hh다문화 = en.filter(s => s.household_다문화).length;
    const hh다자녀 = en.filter(s => s.household_다자녀).length;
    return { total: en.length, 기초, 한부모, 차상위, 중위60, 담임, 잠재적지원대상, 계, 남일반, 남우선, 여일반, 여우선, PM, Wer, Agt, hh한부모, hh조부모, hh다문화, hh다자녀 };
  }, [students]);

  const filtered = useMemo(() => students.filter(s => {
    if (statusTab === 'enrolled' && !s.enrolled) return false;
    if (statusTab === 'transfer' && s.enrolled)  return false;
    if (filters.grade && String(s.grade) !== filters.grade.replace('학년', '')) return false;
    if (filters.cls   && String((s as any).cls ?? (s as any).class ?? '') !== filters.cls.replace('반', '')) return false;
    if (filters.name  && !s.name.includes(filters.name)) return false;
    if (!filters.genderM && s.gender === '남') return false;
    if (!filters.genderF && s.gender === '여') return false;

    const activeHousehold = (Object.keys(filters.household) as Array<keyof typeof filters.household>).filter(k => filters.household[k]);
    if (activeHousehold.length > 0) {
      const passes = activeHousehold.some(k => {
        if (k === '기타60이하') { const r = parseFloat(s.incomeRatio); return !isNaN(r) && r <= 60; }
        if (k === '기타60이상') { const r = parseFloat(s.incomeRatio); return !isNaN(r) && r > 60; }
        const field = WELFARE_FIELD_MAP[k];
        return field ? Boolean((s as any)[field]) : false;
      });
      if (!passes) return false;
    }

    const activeManage = (Object.keys(filters.manage) as Array<keyof typeof filters.manage>).filter(k => filters.manage[k]);
    if (activeManage.length > 0) {
      const mt = s.manageType || '';
      const passes = activeManage.some(k => {
        if (k === 'wer') return mt.includes("W'er") || mt === 'W';
        if (k === 'agt') return mt.includes('Agt') || mt.includes('기관연계');
        if (k === 'pm')  return mt.includes('PM')  || mt.includes('프로그램');
        return false;
      });
      if (!passes) return false;
    }

    const activeSch = (Object.keys(filters.scholarship) as Array<keyof typeof filters.scholarship>).filter(k => filters.scholarship[k]);
    if (activeSch.length > 0) {
      const passes = activeSch.some(k => k === 'yes' ? s.scholarship === true : !s.scholarship);
      if (!passes) return false;
    }

    const activeCasecare = (Object.keys(filters.casecare) as Array<keyof typeof filters.casecare>).filter(k => filters.casecare[k]);
    if (activeCasecare.length > 0) {
      const cm = Boolean((s as any).caseManagement);
      const passes = activeCasecare.some(k => k === 'yes' ? cm : !cm);
      if (!passes) return false;
    }

    return true;
  }), [students, statusTab, filters]);

  const counts = { enrolled: students.filter(s => s.enrolled).length, transfer: students.filter(s => !s.enrolled).length, all: students.length };

  const sortStudents = (arr: Student[]) =>
    [...arr].sort((a, b) => {
      const ga = Number((a as any).grade ?? 0) || 0;
      const gb = Number((b as any).grade ?? 0) || 0;
      if (ga !== gb) return ga - gb;
      const ca = Number((a as any).cls ?? (a as any).class ?? 0) || 0;
      const cb = Number((b as any).cls ?? (b as any).class ?? 0) || 0;
      if (ca !== cb) return ca - cb;
      return a.name.localeCompare(b.name, 'ko');
    });

  const activeCols = ALL_COLS.filter(c => visibleCols.has(c.key));
  const displayData = sortStudents(editMode ? editDraft : filtered).map(s => ({
    ...s,
    programCount: (programParticipants[s.id] ?? 0).toString(),
  }));

  const startEdit  = () => { setEditDraft(filtered.map(s => ({ ...s }))); setEditMode(true); };
  const saveEdit   = async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      const all = await readData<Student & { userId: string }>('students.json');
      const editedIds = new Set(editDraft.map(s => s.id));
      // 수정된 학생의 기존 레코드만 제거하고 나머지는 유지
      const rest = all.filter(s => !(editedIds.has(s.id) && (s.userId === uid || s.userId === '')));
      const uniqueDraft = [...new Map(editDraft.map(s => [s.id, s])).values()];
      await writeData('students.json', [...rest, ...uniqueDraft.map(s => ({ ...s, userId: uid }))]);
      await loadStudents();
    }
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
    household_한부모: false, household_조부모: false, household_다문화: false, household_다자녀: false,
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
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="학생정보" breadcrumb={['학생관리', '학생정보']} actions={<>
        <HeaderBtn onClick={() => setShowCreateModal(true)}>+ 신규 입력</HeaderBtn>
        <HeaderBtn dark onClick={handlePrint}>프린터</HeaderBtn>
        <HeaderBtn primary onClick={exportExcel}>엑셀저장</HeaderBtn>
      </>} />

      {/* 1. 학생현황 */}
      <Section title="1. 2026학년도 학생현황">
        <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
          {/* 우선지원학생수 */}
          <div style={{ background: '#2A6EF0', borderRadius: 14, padding: '14px 22px', minWidth: 115, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#fff', gap: 6, flexShrink: 0 }}>
            <span style={{ fontSize: 15, fontWeight: 500, textAlign: 'center', lineHeight: 1.3 }}>우선지원학생수</span>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                <span style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>{stat.계}</span>
                <span style={{ fontSize: 15, fontWeight: 500 }}>명</span>
              </div>
              <Users size={18} color="rgba(255,255,255,0.85)" style={{ marginBottom: 3 }} />
            </div>
          </div>
          <StatGroup title="교육복지 우선지원사업 학생현황">
            <StatCard label={"기초생활\n수급"} value={stat.기초} />
            <StatCard label={"법정\n한부모"} value={stat.한부모} />
            <StatCard label={"법정\n차상위"} value={stat.차상위} />
            <StatCard label={"중위소득\n60% 이하"} value={stat.중위60} />
          </StatGroup>
          <StatGroup title="비법정대상자">
            <StatCard label={"학교장\n추천"} value={stat.담임} />
            <StatCard label={"잠재적\n지원대상"} value={stat.잠재적지원대상} />
          </StatGroup>
          <StatGroup title="가정유형(일반 포함)">
            <StatCard label={"한부모\n가정"} value={stat.hh한부모} />
            <StatCard label={"조부모\n가정"} value={stat.hh조부모} />
            <StatCard label={"다문화\n가정"} value={stat.hh다문화} />
            <StatCard label={"다자녀\n가정"} value={stat.hh다자녀} />
          </StatGroup>
          <StatGroup title="학생 관리 유형">
            <StatCard label={"PM\n(프로그램)"} value={stat.PM} width={74} />
            <StatCard label={"W'er"} value={stat.Wer} width={74} />
            <StatCard label={"Agt\n(기관연계)"} value={stat.Agt} width={74} />
          </StatGroup>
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