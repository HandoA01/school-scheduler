import { useGradeCount } from '../store/schoolStore';
import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, Users } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import { useListKeys } from './bright/common';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { CounselingRecord, Student } from '../types';
import { RELATION_OPTIONS } from '../constants/counseling';
import AddCounselingModal from '../components/student/AddCounselingModal';
import { CheckBtn, SearchInput } from '../components/search/SearchControls';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import CounselingImport from '../components/student/CounselingImport';

// ─── 서브 컴포넌트 ────────────────────────────────────────────────────────────

const StatCard: React.FC<{ label: string; value: number; unit: string; icon: React.ReactNode }> = ({ label, value, unit, icon }) => (
  <div style={{ background: 'var(--primary)', borderRadius: 16, padding: '20px 24px', color: 'var(--on-primary)', flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 160 }}>
    <span style={{ fontSize: 12, opacity: 0.85 }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 35, fontWeight: 800, letterSpacing: -1 }}>
        {value}<span style={{ fontSize: 15, fontWeight: 600, marginLeft: 2 }}>{unit}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', color: 'var(--on-primary)' }}>{icon}</span>
    </div>
  </div>
);

const RelationBadge: React.FC<{ rel: string }> = ({ rel }) => {
  const opt = RELATION_OPTIONS.find(o => o.key === rel);
  if (!opt) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, fontSize: 10, fontWeight: 700, background: opt.bg, color: opt.color }}>
      {opt.short}
    </span>
  );
};

// ─── 상수 ────────────────────────────────────────────────────────────────────

const MONTHS = ['3월','4월','5월','6월','7월','8월','9월','10월','11월','12월','1월','2월'];

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

const CounselingPage: React.FC = () => {
  const [records, setRecords]     = useState<CounselingRecord[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CounselingRecord | null>(null);
  const [statusTab, setStatusTab] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const gradeCount = useGradeCount();
  const gradeList = Array.from({ length: gradeCount }, (_, i) => String(i + 1));
  const [offGrades, setOffGrades] = useState<Record<string, boolean>>({});   // 꺼 둔 학년만 true
  const [filterName, setFilterName]         = useState('');
  const [filterRelations, setFilterRelations] = useState<Record<string, boolean>>(
    Object.fromEntries(RELATION_OPTIONS.map(o => [o.key, true]))
  );
  const [filterMonth, setFilterMonth] = useState<number | null>(null);

  const loadData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const [allCounseling, allStudents] = await Promise.all([
      readData<CounselingRecord>('counseling.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allCounseling.filter(r => r.userId === uid).sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
    }));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const filtered = useMemo(() => records.filter(r => {
    const isEnrolled = r.enrolled !== false;
    if (statusTab === 'enrolled' && !isEnrolled) return false;
    if (statusTab === 'transfer' && isEnrolled)  return false;
    const activeGrades = gradeList.filter(g => !offGrades[g]);
    // 학년이 없는 기록(교사·유관기관 등 학생 무관 상담)은 학년 필터로 거르지 않는다
    if (r.grade && activeGrades.length && !activeGrades.includes(r.grade)) return false;
    if (filterName && !r.studentName.includes(filterName)) return false;
    const activeRels = Object.entries(filterRelations).filter(([,v]) => v).map(([k]) => k);
    // 상담대상이 아예 비어있는(예전) 기록은 어떤 필터에도 걸리지 않아 영영 안 보이게 되므로 항상 통과시킴
    if (r.relations.length > 0 && activeRels.length && !activeRels.some(rel => r.relations.includes(rel))) return false;
    if (filterMonth !== null && new Date(r.date).getMonth() + 1 !== filterMonth) return false;
    return true;
  }), [records, statusTab, offGrades, gradeCount, filterName, filterRelations, filterMonth]);

  const totalCount  = filtered.length;
  const totalPeople = new Set(filtered.map(r => r.studentName).filter(Boolean)).size;
  const monthCounts = MONTHS.map(m => {
    const mon = m.replace('월', '');
    return records.filter(r => {
      const isEnrolled = r.enrolled !== false;
      if (statusTab === 'enrolled' && !isEnrolled) return false;
      if (statusTab === 'transfer' && isEnrolled)  return false;
      return String(new Date(r.date).getMonth() + 1) === mon;
    }).length;
  });
  const maxCount = Math.max(...monthCounts, 1);
  const curMon = new Date().getMonth() + 1;
  const sessionCountMap = useMemo(() => {
    // 상담 상대가 학생(본인/보호자)일 때만 회기를 센다. 교사·유관기관·기타는 세지 않음.
    // (relations가 빈 예전 기록은 학생 상담으로 간주)
    const isStudentCounsel = (r: CounselingRecord) =>
      r.relations.length === 0 || r.relations.some(x => x === '학생본인' || x === '보호자');

    // 상담기록을 학생 명단의 id로 묶는다: 이름이 유일하면 그 id(학년이 바뀌어도 누적),
    // 동명이인이면 기록의 학년+번호(현재 또는 과거 학년정보)로 구분, 명단에 없으면 이름으로 폴백.
    const keyFor = (r: CounselingRecord) => {
      const named = students.filter(s => s.name === r.studentName);
      if (named.length === 1) return `id:${named[0].id}`;
      if (named.length > 1) {
        const g = String(r.grade), n = String(r.number);
        const hit = named.find(s => {
          if (String(s.grade) === g && String(s.num) === n) return true;
          const gd = (s as any).detail?.gradeData as Record<string, { number: number | null }> | undefined;
          return !!gd && Object.entries(gd).some(([gr, gi]) => gr === g && String(gi?.number ?? '') === n);
        });
        return hit ? `id:${hit.id}` : `nm:${r.studentName}|${g}|${n}`;
      }
      return `nm:${r.studentName}`;
    };

    const byKey: Record<string, CounselingRecord[]> = {};
    // 이름 없는 기록은 누구 상담인지 몰라 회기를 세지 않는다 (서로 다른 학생이 한 명으로 묶이지 않게)
    records.forEach(r => { if (r.studentName && isStudentCounsel(r)) (byKey[keyFor(r)] ??= []).push(r); });
    const map: Record<string, number> = {};
    Object.values(byKey).forEach(recs =>
      [...recs]
        .sort((a, b) => a.date.localeCompare(b.date) || (a.timeFrom || '').localeCompare(b.timeFrom || ''))
        .forEach((r, i) => { map[r.id] = i + 1; })
    );
    return map;
  }, [records, students]);
  const counts = { enrolled: records.filter(r => r.enrolled !== false).length, transfer: records.filter(r => r.enrolled === false).length, all: records.length };

  const thS: React.CSSProperties = { padding: '5px 4px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
  const tdS: React.CSSProperties = { padding: '6px 8px', border: '1px solid var(--border)', fontSize: 10, textAlign: 'center', verticalAlign: 'middle' };

  const closeModal = () => { setShowModal(false); setEditingRecord(null); };

  const toggleSelect = (id: string) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const cancelSelectMode = () => { setSelectMode(false); setSelectedIds([]); };
  const deleteSelected = async () => {
    const all = await readData<CounselingRecord>('counseling.json');
    await writeData('counseling.json', all.filter(r => !selectedIds.includes(r.id)));
    setConfirmDelete(false);
    cancelSelectMode();
    await loadData();
  };

  // ↑↓로 줄을 옮기고 Enter로 그 기록을 연다 (컬러 모드와 같은 키)
  const cursorId = useListKeys(filtered.map(r => r.id), undefined, id => { const r = filtered.find(x => x.id === id); if (r) setEditingRecord(r); },
    { enabled: !showModal && !editingRecord && !selectMode && !confirmDelete, pageSize: Math.max(1, filtered.length), onPage: () => {} });

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="상담일지" breadcrumb={['학생관리', '상담일지']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* 왼쪽: 통계 + 조건검색 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 1. 상담내역 */}
          <SectionCard title="상담내역">
            <div style={{ display: 'flex', gap: 12 }}>
              <StatCard label="총 상담 건수" value={totalCount} unit="건" icon={<BarChart3 size={28} color="#fff" />} />
              <StatCard label="총 상담인원" value={totalPeople} unit="명" icon={<Users size={28} color="#fff" />} />
            </div>
          </SectionCard>

          {/* 2. 조건검색 */}
          <SectionCard title="조건검색">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LabelBox>학년</LabelBox>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {gradeList.map(g => (
                    <CheckBtn key={g} active={!offGrades[g]} onClick={() => setOffGrades(p => ({ ...p, [g]: !p[g] }))}>
                      {g}학년
                    </CheckBtn>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LabelBox>재학상태</LabelBox>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {([['enrolled', '재학중'], ['transfer', '전학, 유예'], ['all', '전체']] as const).map(([key, label]) => (
                    <CheckBtn key={key} active={statusTab === key} onClick={() => setStatusTab(key)}>
                      {label}({counts[key]})
                    </CheckBtn>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LabelBox>이름</LabelBox>
                <div style={{ width: 120 }}>
                  <SearchInput value={filterName} onChange={setFilterName} placeholder="이름" />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' as const }}>
                <LabelBox>대상</LabelBox>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' as const }}>
                  {RELATION_OPTIONS.map(opt => {
                    const active = filterRelations[opt.key];
                    return (
                      <button key={opt.key} onClick={() => setFilterRelations(p => ({ ...p, [opt.key]: !p[opt.key] }))}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 6, fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${active ? opt.color : 'rgba(17,17,17,0.32)'}`, background: active ? opt.bg : 'var(--surface)', color: active ? opt.color : 'var(--text)', whiteSpace: 'nowrap' as const }}>
                        <span style={{ width: 13, height: 13, borderRadius: 3, background: opt.bg, color: opt.color, fontSize: 9, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{opt.short}</span>
                        {opt.key}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* 오른쪽: 월별 차트 */}
        <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '18px 20px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'auto' }}>
            <tbody>
              <tr>
                {MONTHS.map((m, i) => {
                  const h = monthCounts[i] === 0 ? 8 : Math.max(16, (monthCounts[i] / maxCount) * 160);
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  const isCurrent = mon === curMon;
                  return (
                    <td key={m} style={{ verticalAlign: 'bottom', padding: '0 3px', height: 168, border: 'none' }}>
                      <div style={{ width: '100%', height: h, borderRadius: 4, background: isSelected ? '#1a4fa0' : isCurrent ? 'var(--primary)' : '#c5d0f0', transition: 'height 0.3s' }} />
                    </td>
                  );
                })}
              </tr>
              <tr>
                {MONTHS.map(m => {
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  return (
                    <th key={m} onClick={() => setFilterMonth(isSelected ? null : mon)}
                      style={{ border: '1px solid var(--border)', padding: '5px 2px', fontSize: 10, textAlign: 'center', fontWeight: isSelected ? 700 : 500, color: isSelected ? 'var(--primary)' : 'var(--text-muted)', background: isSelected ? 'var(--accent-light)' : 'var(--surface-2)', cursor: 'pointer', userSelect: 'none' as const }}>
                      {m}
                    </th>
                  );
                })}
              </tr>
              <tr>
                {MONTHS.map((m, i) => {
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  return (
                    <td key={m} onClick={() => setFilterMonth(isSelected ? null : mon)}
                      style={{ border: '1px solid var(--border)', padding: '6px 2px', fontSize: 10, textAlign: 'center', color: 'var(--text)', height: 32, cursor: 'pointer', background: isSelected ? 'var(--accent-light)' : '' }}>
                      {monthCounts[i] || ''}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. 최근 상담내역 */}
      <SectionCard title="최근 상담내역" action={
        selectMode ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton variant="secondary" onClick={cancelSelectMode}>취소</ActionButton>
            <ActionButton variant="danger" onClick={() => setConfirmDelete(true)} disabled={selectedIds.length === 0}>
              선택 삭제{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </ActionButton>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <span data-tour="counsel-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setShowModal(true)}>추가</ActionButton></span>
            <CounselingImport students={students} onSaved={loadData} />
            <ActionButton variant="secondary" onClick={() => setSelectMode(true)}>삭제</ActionButton>
          </div>
        )
      }>
        <div style={{ overflow: 'auto', maxHeight: '62vh' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              {selectMode && <col style={{ width: '4%' }} />}
              <col style={{ width: '7%' }} />{/* 날짜 */}
              <col style={{ width: '5%' }} />{/* 교시 */}
              <col style={{ width: '6%' }} />{/* 이름 */}
              <col style={{ width: '4%' }} />{/* 관계 */}
              <col style={{ width: '4%' }} />{/* 회기 */}
              <col style={{ width: '6%' }} />{/* 대상상세 */}
              <col style={{ width: '6%' }} />{/* 상담방법 */}
              <col style={{ width: '7%' }} />{/* 상담유형 */}
              <col style={{ width: '47%' }} />{/* 상담내용 */}
              <col style={{ width: '8%' }} />{/* 비고 */}
            </colgroup>
            <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
              <tr>
                {selectMode && <th style={thS} rowSpan={2} />}
                <th style={thS} rowSpan={2}>날짜</th>
                <th style={thS} rowSpan={2}>교시</th>
                <th style={thS} colSpan={1}>내담자</th>
                <th style={thS} colSpan={3}>상담 대상 정보</th>
                <th style={thS} rowSpan={2}>상담방법</th>
                <th style={thS} rowSpan={2}>상담유형</th>
                <th style={thS} rowSpan={2}>상담내용</th>
                <th style={thS} rowSpan={2}>비고</th>
              </tr>
              <tr>
                <th style={thS}>이름</th>
                <th style={thS}>관계</th>
                <th style={thS}>회기</th>
                <th style={thS}>대상상세</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={selectMode ? 11 : 10} style={{ ...tdS, padding: 32, color: 'var(--text-muted)' }}>불러오는 중...</td></tr>
              ) : (
                <>
                  {filtered.map(r => (
                    <tr key={r.id} data-active={cursorId === r.id || undefined}
                      style={{ cursor: 'pointer', outline: cursorId === r.id ? '2px solid var(--primary)' : undefined, outlineOffset: -2 }}
                      onClick={() => selectMode ? toggleSelect(r.id) : setEditingRecord(r)}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8f9ff')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      {selectMode && (
                        <td style={tdS}>
                          <input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => toggleSelect(r.id)} onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} />
                        </td>
                      )}
                      <td style={{ ...tdS, fontSize: 10 }}>{r.date}</td>
                      <td style={{ ...tdS, fontSize: 10 }}>{r.period || `${r.timeFrom}${r.timeTo ? `~${r.timeTo}` : ''}`}</td>
                      <td style={{ ...tdS }}>
                        {(r.grade || r.classNum) && (
                          <div style={{ fontSize: 9, color: 'var(--text-muted)', lineHeight: 1.3, marginBottom: 2 }}>
                            {r.grade}{r.classNum ? ` - ${r.classNum}` : ''}
                          </div>
                        )}
                        <div style={{ fontWeight: 600 }}>{r.studentName}</div>
                      </td>
                      <td style={tdS}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>{r.relations.map(rel => <RelationBadge key={rel} rel={rel} />)}</div></td>
                      <td style={tdS}>{sessionCountMap[r.id] ?? ''}</td>
                      <td style={tdS}>{r.targetDetail}</td>
                      <td style={tdS}>{r.method}</td>
                      <td style={tdS}>{r.counselingType}</td>
                      <td style={{ ...tdS, textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-all' as const }}>{r.content}</td>
                      <td style={tdS}>{r.note}</td>
                    </tr>
                  ))}
                  {Array.from({ length: Math.max(0, 10 - filtered.length) }, (_, i) => (
                    <tr key={`empty-${i}`}>{Array.from({ length: selectMode ? 11 : 10 }, (__, j) => <td key={j} style={{ ...tdS, height: 40 }} />)}</tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {(showModal || editingRecord) && (
        <AddCounselingModal
          onClose={closeModal}
          onSaved={loadData}
          allRecords={records}
          students={students}
          editingRecord={editingRecord ?? undefined}
        />
      )}
      <ConfirmDialog open={confirmDelete} title="상담일지"
        message={`선택한 상담기록 ${selectedIds.length}건을 삭제할까요?`}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDelete(false)} />
    </div>
  );
};

export default CounselingPage;
