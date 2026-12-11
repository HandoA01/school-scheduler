import { useGradeCount } from '../store/schoolStore';
import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, Users } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import { useListKeys } from './bright/common';
import { CheckBtn, SearchInput } from '../components/search/SearchControls';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { HomeVisitRecord, Student } from '../types';
import HomeVisitDetail from './HomeVisitDetail';
import ConfirmDialog from '../components/ui/ConfirmDialog';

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

const TargetBadge: React.FC<{ target: string }> = ({ target }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px 8px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: '#e7edff', color: 'var(--program)' }}>
    {target}
  </span>
);

// ─── 상수 ────────────────────────────────────────────────────────────────────

const MONTHS = ['3월','4월','5월','6월','7월','8월','9월','10월','11월','12월','1월','2월'];

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

interface Props {
  openRecordId?: string | null;
  onOpened?: () => void;
}

const HomeVisitPage: React.FC<Props> = ({ openRecordId, onOpened }) => {
  const [records, setRecords]     = useState<HomeVisitRecord[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HomeVisitRecord | null>(null);
  const [statusTab, setStatusTab] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const gradeCount = useGradeCount();
  const gradeList = Array.from({ length: gradeCount }, (_, i) => String(i + 1));
  const [offGrades, setOffGrades] = useState<Record<string, boolean>>({});   // 꺼 둔 학년만 true
  const [filterName, setFilterName]   = useState('');
  const [filterMonth, setFilterMonth] = useState<number | null>(null);

  const loadData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const [allVisits, allStudents] = await Promise.all([
      readData<HomeVisitRecord>('homeVisit.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allVisits.filter(r => r.userId === uid).sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
    }));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  // 학생세부정보의 "가정방문 기록지 > 이동" 버튼으로 진입했을 때, 해당 기록을 자동으로 연다
  useEffect(() => {
    if (!openRecordId || loading) return;
    const target = records.find(r => r.id === openRecordId);
    if (target) setEditingRecord(target);
    onOpened?.();
  }, [openRecordId, loading, records]);

  const filtered = useMemo(() => records.filter(r => {
    const isEnrolled = r.enrolled !== false;
    if (statusTab === 'enrolled' && !isEnrolled) return false;
    if (statusTab === 'transfer' && isEnrolled)  return false;
    const activeGrades = gradeList.filter(g => !offGrades[g]);
    if (activeGrades.length && !activeGrades.includes(r.grade)) return false;
    if (filterName && !r.studentName.includes(filterName)) return false;
    if (filterMonth !== null && new Date(r.date).getMonth() + 1 !== filterMonth) return false;
    return true;
  }), [records, statusTab, offGrades, gradeCount, filterName, filterMonth]);

  const totalCount = filtered.length;
  const now = new Date();
  const monthCount = filtered.filter(r => {
    const d = new Date(r.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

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
  const counts = { enrolled: records.filter(r => r.enrolled !== false).length, transfer: records.filter(r => r.enrolled === false).length, all: records.length };

  const thS: React.CSSProperties = { padding: '5px 4px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
  const tdS: React.CSSProperties = { padding: '6px 8px', border: '1px solid var(--border)', fontSize: 10, textAlign: 'center', verticalAlign: 'middle' };

  const closeModal = () => { setShowModal(false); setEditingRecord(null); };

  const toggleSelect = (id: string) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const cancelSelectMode = () => { setSelectMode(false); setSelectedIds([]); };
  const deleteSelected = async () => {
    const all = await readData<HomeVisitRecord>('homeVisit.json');
    await writeData('homeVisit.json', all.filter(r => !selectedIds.includes(r.id)));
    setConfirmDelete(false);
    cancelSelectMode();
    await loadData();
  };

  // ↑↓로 줄을 옮기고 Enter로 그 기록을 연다 (컬러 모드와 같은 키)
  const cursorId = useListKeys(filtered.map(r => r.id), undefined, id => { const r = filtered.find(x => x.id === id); if (r) setEditingRecord(r); },
    { enabled: !showModal && !editingRecord && !selectMode && !confirmDelete, pageSize: Math.max(1, filtered.length), onPage: () => {} });

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="가정방문" breadcrumb={['학생관리', '가정방문']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* 왼쪽: 통계 + 조건검색 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 1. 상담내역 */}
          <SectionCard title="가정방문 현황">
            <div style={{ display: 'flex', gap: 12 }}>
              <StatCard label="총 가정방문 건수" value={totalCount} unit="건" icon={<BarChart3 size={28} color="#fff" />} />
              <StatCard label="이번달 가정방문 건수" value={monthCount} unit="건" icon={<Users size={28} color="#fff" />} />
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
                <div style={{ maxWidth: 160 }}>
                  <SearchInput value={filterName} onChange={setFilterName} placeholder="이름" />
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

      {/* 3. 가정방문 내역 */}
      <SectionCard title="가정방문 내역" action={
        selectMode ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton variant="secondary" onClick={cancelSelectMode}>취소</ActionButton>
            <ActionButton variant="danger" onClick={() => setConfirmDelete(true)} disabled={selectedIds.length === 0}>
              선택 삭제{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </ActionButton>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <span data-tour="visit-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setShowModal(true)}>추가</ActionButton></span>
            <ActionButton variant="secondary" onClick={() => setSelectMode(true)}>삭제</ActionButton>
          </div>
        )
      }>
        <div style={{ overflow: 'auto', maxHeight: '62vh' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              {selectMode && <col style={{ width: '4%' }} />}
              <col style={{ width: '10%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
            <thead style={{ position: 'sticky', top: 0, zIndex: 5 }}>
              <tr>
                {selectMode && <th style={thS} />}
                <th style={thS}>방문날짜</th>
                <th style={thS}>시간</th>
                <th style={thS}>내담자</th>
                <th style={thS}>면담대상</th>
                <th style={thS}>면담 장소</th>
                <th style={thS}>방문구분</th>
                <th style={thS}>방문목적</th>
                <th style={thS}>동행자</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={selectMode ? 9 : 8} style={{ ...tdS, padding: 32, color: 'var(--text-muted)' }}>불러오는 중...</td></tr>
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
                      <td style={{ ...tdS, fontSize: 10 }}>{r.date.slice(2)}</td>
                      <td style={{ ...tdS, fontSize: 10 }}>{r.timeFrom}{r.timeTo ? `~${r.timeTo}` : ''}</td>
                      <td style={tdS}>
                        {(r.grade || r.classNum) && (
                          <div style={{ fontSize: 9, color: 'var(--text-muted)', lineHeight: 1.3, marginBottom: 2 }}>
                            {r.grade}{r.classNum ? `-${r.classNum}` : ''}
                          </div>
                        )}
                        <div style={{ fontWeight: 600 }}>{r.studentName}</div>
                      </td>
                      <td style={tdS}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, justifyContent: 'center' }}>{r.interviewTargets.map(t => <TargetBadge key={t} target={t} />)}</div></td>
                      <td style={tdS}>{r.location}</td>
                      <td style={tdS}>{r.visitType}</td>
                      <td style={{ ...tdS, textAlign: 'left' }}>{r.purpose}</td>
                      <td style={tdS}>{r.companionNames}</td>
                    </tr>
                  ))}
                  {Array.from({ length: Math.max(0, 10 - filtered.length) }, (_, i) => (
                    <tr key={`empty-${i}`}>{Array.from({ length: selectMode ? 9 : 8 }, (__, j) => <td key={j} style={{ ...tdS, height: 40 }} />)}</tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {(showModal || editingRecord) && (
        <HomeVisitDetail
          onClose={closeModal}
          onSaved={loadData}
          students={students}
          allRecords={records}
          editingRecord={editingRecord ?? undefined}
        />
      )}
      <ConfirmDialog open={confirmDelete} title="가정방문"
        message={`선택한 가정방문 기록 ${selectedIds.length}건을 삭제할까요?`}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDelete(false)} />
    </div>
  );
};

export default HomeVisitPage;
