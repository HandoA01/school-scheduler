import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import PageTitle from '../components/PageTitle';
import LabelBox from '../components/LabelBox';
import ActionButton from '../components/ActionButton';
import { CheckBtn, SearchInput } from '../components/search/SearchControls';
import RegionResourceTable from '../components/regionResource/RegionResourceTable';
import { normalizeRegion } from '../lib/normalize';
import {
  subscribeRegionCategories, addRegionCategory,
  subscribeRegionResources, addRegionResource, updateRegionResource, deleteRegionResource,
} from '../lib/regionResource';
import {
  RESOURCE_KIND_OPTIONS, EMPTY_REGION_RESOURCE, periodIncludesMonth,
  type RegionResourceKind, type RegionResourceCategory, type RegionResourceRecord,
} from '../constants/regionResource';
import type { UserProfile } from '../types';

interface Props {
  profile: UserProfile;
}

const statTh: React.CSSProperties = {
  padding: '8px 10px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: 13.5, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const statTd: React.CSSProperties = {
  padding: '10px 12px', border: '1px solid #E7E7ED',
  fontSize: 18, textAlign: 'center', color: 'var(--text)', fontWeight: 700, background: '#fff',
};
const inputS: React.CSSProperties = {
  padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 7,
  fontSize: 13, fontFamily: 'inherit', outline: 'none', color: 'var(--text)',
};

const RegionResourcePage: React.FC<Props> = ({ profile }) => {
  const region = normalizeRegion(profile.region ?? '');

  const [categories, setCategories] = useState<RegionResourceCategory[]>([]);
  const [records, setRecords] = useState<RegionResourceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!region) { setLoading(false); return; }
    setLoading(true);
    const unsubCats = subscribeRegionCategories(region, setCategories);
    const unsubRecs = subscribeRegionResources(region, list => { setRecords(list); setLoading(false); });
    return () => { unsubCats(); unsubRecs(); };
  }, [region]);

  // 검색 - 구분 체크박스는 기본값이 전체 선택, 사용자가 안 보고 싶은 것만 해제하는 방식
  const [kindFilter, setKindFilter] = useState<Set<RegionResourceKind>>(new Set(RESOURCE_KIND_OPTIONS));
  const [orgQuery, setOrgQuery] = useState('');
  const [authorQuery, setAuthorQuery] = useState('');
  const [yearQuery, setYearQuery] = useState('');

  const toggleKind = (k: RegionResourceKind) => setKindFilter(prev => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });

  const kindOf = (categoryId: string) => categories.find(c => c.id === categoryId)?.kind;

  const filtered = useMemo(() => records.filter(r => {
    // 아직 구분(카테고리)을 안 고른 새 행은 필터와 무관하게 항상 보여준다
    const kind = kindOf(r.categoryId);
    if (kind && !kindFilter.has(kind)) return false;
    if (orgQuery.trim() && !r.orgName.includes(orgQuery.trim())) return false;
    if (authorQuery.trim() && !r.createdBy.includes(authorQuery.trim())) return false;
    if (yearQuery && !r.createdAt.startsWith(yearQuery)) return false;
    return true;
  }), [records, categories, kindFilter, orgQuery, authorQuery, yearQuery]);

  // 상단 통계 (연도 기준)
  const now = new Date();
  const year = now.getFullYear();
  const thisMonth = now.getMonth() + 1;
  const nextMonth = thisMonth === 12 ? 1 : thisMonth + 1;

  const stats = useMemo(() => {
    const newThisMonth = records.filter(r => {
      const d = new Date(r.createdAt);
      return d.getFullYear() === year && d.getMonth() + 1 === thisMonth;
    }).length;
    const availableThisMonth = records.filter(r => r.status === '진행중' && periodIncludesMonth(r.period, thisMonth)).length;
    const availableNextMonth = records.filter(r => r.status === '진행중' && periodIncludesMonth(r.period, nextMonth)).length;
    return { newThisMonth, availableThisMonth, availableNextMonth };
  }, [records, year, thisMonth, nextMonth]);

  const yearOptions = useMemo(() => Array.from({ length: 10 }, (_, i) => String(year - i)), [year]);

  // 구분 구성
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [newCategoryKind, setNewCategoryKind] = useState<RegionResourceKind>('현금');

  const handleAddCategory = async () => {
    const label = newCategoryLabel.trim();
    if (!label || !region) return;
    await addRegionCategory(region, label, newCategoryKind);
    setNewCategoryLabel('');
    setNewCategoryKind('현금');
    setShowAddCategory(false);
  };

  // 표
  const [editMode, setEditMode] = useState(false);

  const handleAddRow = async () => {
    if (!region) return;
    await addRegionResource(EMPTY_REGION_RESOURCE(region, profile.name));
  };

  const handleCellChange = async (id: string, patch: Partial<RegionResourceRecord>) => {
    const current = records.find(r => r.id === id);
    if (!current) return;
    const full: Partial<RegionResourceRecord> = { ...patch, updatedAt: new Date().toISOString(), updatedBy: profile.name };
    if (patch.content !== undefined && patch.content !== current.content) {
      full.contentUpdatedAt = new Date().toISOString();
    }
    await updateRegionResource(id, full);
  };

  const handleDeleteRow = async (id: string) => {
    if (!confirm('이 자원을 삭제할까요? 같은 지역의 모든 담당자에게 영향을 줍니다.')) return;
    await deleteRegionResource(id);
  };

  if (!region) {
    return (
      <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
        <PageTitle title="지역 공유자원" breadcrumb={['네트워크', '지역 공유자원']} />
        <div style={{ marginTop: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
          내 프로필에 지역 정보가 없어 지역 공유자원을 불러올 수 없습니다. 설정 화면에서 지역을 입력해주세요.
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="지역 공유자원" breadcrumb={['네트워크', '지역 공유자원']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 16, marginTop: 16, marginBottom: 16, alignItems: 'start' }}>
        {/* 왼쪽: 연도별 통계 */}
        <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{year}년도 지역 자원</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={statTh}>이번달 신규 입력</th>
                <th style={statTh}>이번달 이용가능 자원</th>
                <th style={statTh}>다음달 이용가능 자원</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={statTd}>{stats.newThisMonth}건</td>
                <td style={statTd}>{stats.availableThisMonth}건</td>
                <td style={statTd}>{stats.availableNextMonth}건</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 오른쪽: 검색창 */}
        <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>지역자원 검색창</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <LabelBox>구분</LabelBox>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {RESOURCE_KIND_OPTIONS.map(k => (
                  <CheckBtn key={k} active={kindFilter.has(k)} onClick={() => toggleKind(k)}>{k}</CheckBtn>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <LabelBox>세부검색</LabelBox>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', flexShrink: 0 }}>기관명</span>
                <SearchInput value={orgQuery} onChange={setOrgQuery} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', flexShrink: 0 }}>입력자</span>
                <SearchInput value={authorQuery} onChange={setAuthorQuery} />
                <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', flexShrink: 0 }}>년도</span>
                <select value={yearQuery} onChange={e => setYearQuery(e.target.value)} style={{ ...inputS, cursor: 'pointer', flexShrink: 0 }}>
                  <option value="">전체</option>
                  {yearOptions.map(y => <option key={y} value={y}>{y}년</option>)}
                </select>
                <ActionButton variant="primary" onClick={() => { /* 필터는 실시간 반영됨 */ }} style={{ flexShrink: 0 }}>
                  <Search size={13} /> 조회
                </ActionButton>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 구분 구성 */}
      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', flexShrink: 0 }}>구분</span>
        <button onClick={() => setShowAddCategory(p => !p)}
          style={{ width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #E7E7ED', borderRadius: 6, background: '#fff', cursor: 'pointer', color: 'var(--text-muted)', flexShrink: 0 }}>
          <Plus size={13} />
        </button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1 }}>
          {categories.map(c => (
            <span key={c.id} style={{ padding: '4px 10px', borderRadius: 14, fontSize: 12.5, border: '1px solid #E7E7ED', color: 'var(--text)', background: '#F8F9FB' }}>
              [{c.label}]
            </span>
          ))}
        </div>
        {showAddCategory && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', borderTop: '1px solid #E7E7ED', paddingTop: 10, marginTop: 4 }}>
            <input value={newCategoryLabel} onChange={e => setNewCategoryLabel(e.target.value)} placeholder="새 구분 이름 (예: 장학금)" style={{ ...inputS, width: 180 }} />
            <select value={newCategoryKind} onChange={e => setNewCategoryKind(e.target.value as RegionResourceKind)} style={{ ...inputS, cursor: 'pointer' }}>
              {RESOURCE_KIND_OPTIONS.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
            <ActionButton variant="primary" onClick={handleAddCategory} disabled={!newCategoryLabel.trim()}>추가</ActionButton>
            <ActionButton variant="secondary" onClick={() => { setShowAddCategory(false); setNewCategoryLabel(''); }}>취소</ActionButton>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 14, padding: '40px 0' }}>불러오는 중...</div>
      ) : (
        <RegionResourceTable
          rows={filtered}
          categories={categories}
          editMode={editMode}
          onToggleEdit={() => setEditMode(p => !p)}
          onCellChange={handleCellChange}
          onDeleteRow={handleDeleteRow}
          onAddRow={handleAddRow}
        />
      )}
    </div>
  );
};

export default RegionResourcePage;
