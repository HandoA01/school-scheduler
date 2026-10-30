import React, { useEffect, useMemo, useState } from 'react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import { EMPTY_RESOURCE_FORM, RESOURCE_CATEGORIES, SERVICE_CATEGORY_OPTIONS, type ResourceRecord, type ResourceCategoryId } from '../constants/resource';
import { computeResourceStats, computeServiceCategoryCounts } from '../lib/resourceStats';
import { byGradeClsNumName } from '../lib/sortOrder';
import { loadWelfareServiceItems, groupByCategory } from '../lib/welfareServiceItems';
import type { WelfareServiceCategoryGroup } from './studentDetail/common';
import PageTitle from '../components/ui/PageTitle';
import ResourceFilters from '../components/resource/ResourceFilters';
import ResourceTable from '../components/resource/ResourceTable';
import ResourceModal from '../components/resource/ResourceModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';

const statTh: React.CSSProperties = {
  padding: '8px 12px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const statTd: React.CSSProperties = {
  padding: '8px 12px', border: '1px solid var(--border)',
  fontSize: 11, textAlign: 'center', color: 'var(--text)', fontWeight: 400, background: 'var(--surface)',
};


const ResourceLinkagePage: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [serviceGroups, setServiceGroups] = useState<WelfareServiceCategoryGroup[]>([]);
  const [modalState, setModalState] = useState<{ record: ResourceRecord; isNew: boolean } | null>(null);

  const [periodRange, setPeriodRange] = useState('');
  const [catFilter, setCatFilter] = useState<Record<ResourceCategoryId, boolean>>(
    () => Object.fromEntries(RESOURCE_CATEGORIES.map(c => [c.id, true])) as Record<ResourceCategoryId, boolean>,
  );
  const [orgSearch, setOrgSearch] = useState('');
  const [nameSearch, setNameSearch] = useState('');

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadAll = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allRes, allStudents, serviceItems] = await Promise.all([
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<Student & { userId: string }>('students.json'),
      loadWelfareServiceItems(uid),
    ]);
    setServiceGroups(groupByCategory(serviceItems));
    setRecords(allRes.filter(r => r.userId === uid || r.userId === ''));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };

  useEffect(() => { loadAll(); }, []);

  const stat = useMemo(() => computeResourceStats(records), [records]);
  const serviceCounts = useMemo(() => computeServiceCategoryCounts(records), [records]);

  const filtered = useMemo(() => records.filter(r => {
    if (!catFilter[r.categoryId]) return false;
    if (orgSearch.trim() && !r.orgName.includes(orgSearch.trim())) return false;
    if (nameSearch.trim() && !r.name.includes(nameSearch.trim())) return false;
    return true;
  // 신청일(YYYY.MM.DD) 최근순, 같은 날이면 학년>반>이름 순. 신청일 없는 건 맨 아래
  }).sort(byGradeClsNumName(r => ({ grade: r.grade, cls: r.cls, name: r.name })))
    .sort((a, b) => (b.appliedDate || '').localeCompare(a.appliedDate || '')),
  [records, catFilter, orgSearch, nameSearch]);

  const handleOpenNew = () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setModalState({ record: { ...EMPTY_RESOURCE_FORM(), id: `res-${Date.now()}`, userId: uid }, isNew: true });
  };

  const handleRowClick = (row: ResourceRecord) => setModalState({ record: row, isNew: false });

  const handleSaveModal = async (saved: ResourceRecord[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    const ids = new Set(saved.map(r => r.id));
    await writeData('resources.json', [...all.filter(r => !ids.has(r.id)), ...saved.map(r => ({ ...r, userId: uid }))]);
    setModalState(null);
    await loadAll();
  };

  const handleDeleteModal = async () => {
    if (!modalState) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    await writeData('resources.json', all.filter(r => r.id !== modalState.record.id));
    setModalState(null);
    await loadAll();
  };

  const togglePerformance = async (id: string, next: boolean) => {
    setRecords(prev => prev.map(r => (r.id === id ? { ...r, countsForPerformance: next } : r)));
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    await writeData('resources.json', all.map(r => (r.id === id ? { ...r, countsForPerformance: next } : r)));
  };

  const toggleCat = (id: ResourceCategoryId) => setCatFilter(prev => ({ ...prev, [id]: !prev[id] }));

  const startSelectMode  = () => { setSelectedIds(new Set()); setSelectMode(true); };
  const cancelSelectMode = () => { setSelectedIds(new Set()); setSelectMode(false); };
  const toggleSelect = (id: string) => setSelectedIds(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });
  const deleteSelected = async () => {
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    await writeData('resources.json', all.filter(r => !selectedIds.has(r.id)));
    setConfirmDeleteOpen(false);
    cancelSelectMode();
    await loadAll();
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="자원 연계" breadcrumb={['자원관리', '자원 연계']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 16, marginBottom: 16, alignItems: 'start' }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
            <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{new Date().getFullYear()}년도 자원연계 지원금</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={statTh}>금전지원</th><th style={statTh}>물품지원</th><th style={statTh}>대응투자</th>
                <th style={statTh}>기관연계</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={statTd}>{stat.cash.toLocaleString()}</td>
                <td style={statTd}>{stat.goods.toLocaleString()}</td>
                <td style={statTd}>{stat.invest.toLocaleString()}</td>
                <td style={statTd}>{stat.networkCount}건</td>
              </tr>
              <tr>
                <td style={{ ...statTd, fontWeight: 500, background: 'var(--surface-2)' }}>총 합계</td>
                <td style={statTd} colSpan={2}>{stat.grandTotal.toLocaleString()} 원</td>
                <td style={{ ...statTd, fontWeight: 500 }}>총인원 {stat.totalHeadcount}명</td>
              </tr>
            </tbody>
          </table>
        </div>

        <ResourceFilters
          periodRange={periodRange} onPeriodRangeChange={setPeriodRange}
          catFilter={catFilter} onToggleCat={toggleCat}
          orgSearch={orgSearch} onOrgSearchChange={setOrgSearch}
          nameSearch={nameSearch} onNameSearchChange={setNameSearch}
        />
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
          <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>교내, 교외 서비스 지원 횟수</span>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {SERVICE_CATEGORY_OPTIONS.map(cat => <th key={cat} style={statTh}>{cat}</th>)}
            </tr>
          </thead>
          <tbody>
            <tr>
              {SERVICE_CATEGORY_OPTIONS.map(cat => <td key={cat} style={statTd}>{serviceCounts[cat] ?? 0}회</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      <ResourceTable
        rows={filtered}
        onRowClick={handleRowClick}
        onTogglePerformance={togglePerformance}
        onAddClick={handleOpenNew}
        selectMode={selectMode}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onStartSelectMode={startSelectMode}
        onCancelSelectMode={cancelSelectMode}
        onConfirmDelete={() => setConfirmDeleteOpen(true)}
      />

      {modalState && (
        <ResourceModal
          record={modalState.record}
          isNew={modalState.isNew}
          students={students}
          serviceGroups={serviceGroups}
          onSave={handleSaveModal}
          onDelete={handleDeleteModal}
          onClose={() => setModalState(null)}
        />
      )}
      <ConfirmDialog open={confirmDeleteOpen} title="자원연계"
        message={`선택한 자원연계 기록 ${selectedIds.size}건을 삭제할까요?`}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDeleteOpen(false)} />
    </div>
  );
};

export default ResourceLinkagePage;
