import React, { useEffect, useMemo, useState } from 'react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import { RESOURCE_CATEGORIES, EMPTY_RESOURCE_FORM, type ResourceRecord, type ResourceCategoryId } from '../constants/resource';
import { computeResourceStats } from '../lib/resourceStats';
import PageTitle from '../components/PageTitle';
import ResourceFilters from '../components/resource/ResourceFilters';
import ResourceTable from '../components/resource/ResourceTable';

const HeaderBtn: React.FC<{ primary?: boolean; onClick?: () => void; children: React.ReactNode }> = ({ primary, onClick, children }) => (
  <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none', background: primary ? '#2A6EF0' : 'var(--surface-2)', color: primary ? '#fff' : 'var(--text)' }}>
    {children}
  </button>
);

const statTh: React.CSSProperties = {
  padding: '8px 12px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: 12, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const statTd: React.CSSProperties = {
  padding: '10px 12px', border: '1px solid #E7E7ED',
  fontSize: 14, textAlign: 'center', color: 'var(--text)', fontWeight: 400, background: '#fff',
};

const SEED_ROWS = (userId: string): ResourceRecord[] => [
  { ...EMPTY_RESOURCE_FORM(), id: 'seed-1', userId, studentId: 'seed-1', grade: '1', cls: '1', name: '김사랑', householdQual: '생계', categoryId: 'cat-network', orgName: '햇빛지역아동센터', content: '지역아동센터 연계', linked: 'O' },
  { ...EMPTY_RESOURCE_FORM(), id: 'seed-2', userId, studentId: 'seed-2', grade: '2', cls: '3', name: '이햇살', householdQual: '주거', categoryId: 'cat-cash', orgName: '월드비전', content: '위기아동지원사업', linked: 'O', amount: '1000000' },
  { ...EMPTY_RESOURCE_FORM(), id: 'seed-3', userId, studentId: 'seed-3', grade: '3', cls: '6', name: '김따뜻', householdQual: '교육', categoryId: 'cat-goods', orgName: '코네이버스', content: '소녀생각 KIT', linked: 'X', amount: '550000' },
  { ...EMPTY_RESOURCE_FORM(), id: 'seed-4', userId, studentId: 'seed-4', grade: '2', cls: '3', name: '박기쁨', householdQual: '중위소득', categoryId: 'cat-invest', orgName: '코네이버스', content: '나만산성 가족나들이', amount: '100000' },
];

const ResourceLinkagePage: React.FC = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [editDraft, setEditDraft] = useState<ResourceRecord[]>([]);

  const [periodRange, setPeriodRange] = useState('');
  const [catFilter, setCatFilter] = useState<Record<ResourceCategoryId, boolean>>({
    'cat-cash': true, 'cat-goods': true, 'cat-invest': true, 'cat-network': true,
  });
  const [orgSearch, setOrgSearch] = useState('');
  const [nameSearch, setNameSearch] = useState('');

  const loadAll = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allRes, allStudents] = await Promise.all([
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    const mine = allRes.filter(r => r.userId === uid || r.userId === '');
    if (mine.length === 0) {
      const seeded = SEED_ROWS(uid);
      await writeData('resources.json', [...allRes, ...seeded]);
      setRecords(seeded);
    } else {
      setRecords(mine);
    }
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };

  useEffect(() => { loadAll(); }, []);

  const stat = useMemo(() => computeResourceStats(records), [records]);

  const filtered = useMemo(() => (editMode ? editDraft : records).filter(r => {
    if (!catFilter[r.categoryId]) return false;
    if (orgSearch.trim() && !r.orgName.includes(orgSearch.trim())) return false;
    if (nameSearch.trim() && !r.name.includes(nameSearch.trim())) return false;
    return true;
  }), [editMode, editDraft, records, catFilter, orgSearch, nameSearch]);

  const startEdit = () => { setEditDraft(records.map(r => ({ ...r }))); setEditMode(true); };
  const cancelEdit = () => setEditMode(false);

  const saveEdit = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    const editedIds = new Set(editDraft.map(r => r.id));
    const rest = all.filter(r => !(editedIds.has(r.id) && (r.userId === uid || r.userId === '')));
    await writeData('resources.json', [...rest, ...editDraft.map(r => ({ ...r, userId: uid }))]);
    setEditMode(false);
    await loadAll();
  };

  const addRow = () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setEditDraft(prev => [...prev, { ...EMPTY_RESOURCE_FORM(), id: `res-${Date.now()}`, userId: uid }]);
  };

  const deleteRow = (id: string) => setEditDraft(prev => prev.filter(r => r.id !== id));

  const handleCellChange = (id: string, patch: Partial<ResourceRecord>) =>
    setEditDraft(prev => prev.map(r => (r.id === id ? { ...r, ...patch } : r)));

  const togglePerformance = async (id: string, next: boolean) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setRecords(prev => prev.map(r => (r.id === id ? { ...r, countsForPerformance: next } : r)));
    if (editMode) setEditDraft(prev => prev.map(r => (r.id === id ? { ...r, countsForPerformance: next } : r)));
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    await writeData('resources.json', all.map(r => (r.id === id ? { ...r, countsForPerformance: next } : r)));
  };

  const toggleCat = (id: ResourceCategoryId) => setCatFilter(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="자원연계" breadcrumb={['학생관리', '자원연계']} actions={
        editMode ? (
          <>
            <HeaderBtn onClick={cancelEdit}>취소</HeaderBtn>
            <HeaderBtn primary onClick={saveEdit}>저장</HeaderBtn>
          </>
        ) : (
          <HeaderBtn primary onClick={startEdit}>수정</HeaderBtn>
        )
      } />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 16, marginBottom: 16, alignItems: 'start' }}>
        <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 16, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{new Date().getFullYear()}년도 자원연계 지원금</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={statTh}>현금</th><th style={statTh}>현물</th><th style={statTh}>대응투자</th>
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
                <td style={{ ...statTd, fontWeight: 500, background: '#F8F9FB' }}>총 합계</td>
                <td style={statTd} colSpan={2}>{stat.grandTotal.toLocaleString()} 원</td>
                <td style={{ ...statTd, fontSize: 12, fontWeight: 500 }}>총인원 {stat.totalHeadcount}명</td>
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

      {editMode && (
        <div style={{ marginBottom: 12 }}>
          <button onClick={addRow} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '5px 12px', border: '0.5px solid var(--border)', borderRadius: 7, fontSize: 12, cursor: 'pointer', background: 'var(--surface-2)', color: 'var(--text)' }}>
            + 행 추가
          </button>
        </div>
      )}

      <ResourceTable
        rows={filtered}
        editMode={editMode}
        students={students}
        onCellChange={handleCellChange}
        onTogglePerformance={togglePerformance}
        onDeleteRow={deleteRow}
      />
    </div>
  );
};

export default ResourceLinkagePage;
