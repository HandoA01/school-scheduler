import React, { useEffect, useMemo, useState } from 'react';
import { TitleBar } from '../components/ui/TitleMark';
import { schoolYearRange } from '../lib/schoolYear';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import SectionCard from '../components/ui/SectionCard';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { CheckBtn, SearchInput } from '../components/search/SearchControls';
import RangePicker from '../components/ui/RangePicker';
import RegionResourceTable from '../components/regionResource/RegionResourceTable';
import RegionResourceTrashModal from '../components/regionResource/RegionResourceTrashModal';
import { normalizeRegion, normalizeDistrictGu, normalizeDistrictDong } from '../lib/normalize';
import {
  subscribeRegionResources, backfillRegionResourceProvince, purgeExpiredRegionResources,
  addRegionResource, updateRegionResource, deleteRegionResource,
  softDeleteRegionResource, restoreRegionResource,
} from '../lib/regionResource';
import { loadWelfareServiceItems, groupByCategory } from '../lib/welfareServiceItems';
import { SERVICE_CATEGORY_OPTIONS } from '../constants/resource';
import { EMPTY_REGION_RESOURCE, periodIncludesMonth, type RegionResourceRecord } from '../constants/regionResource';
import { auth } from '../firebase';
import type { DateRange, UserProfile } from '../types';
import { useTheme } from '../store/themeStore';
import Select from '../components/ui/Select';
import { StatTable, StatFilterRow, FilterBar, FilterBreak, SearchBox, Labeled, filterSelect } from './bright/common';

interface Props {
  profile: UserProfile;
}

const statTh: React.CSSProperties = {
  padding: '8px 12px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const statTd: React.CSSProperties = {
  padding: '8px 12px', border: '1px solid var(--border)',
  fontSize: 11, textAlign: 'center', color: 'var(--text)', fontWeight: 700, background: 'var(--surface)',
};
const inputS: React.CSSProperties = {
  padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7,
  fontSize: 14, fontFamily: 'inherit', outline: 'none', color: 'var(--text)',
};

const RegionResourcePage: React.FC<Props> = ({ profile }) => {
  const province = normalizeRegion(profile.province ?? '');
  const region = normalizeRegion(profile.region ?? '');

  const [records, setRecords] = useState<RegionResourceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [subCategoryOptions, setSubCategoryOptions] = useState<{ label: string; items: string[]; description?: string }[]>([]);
  const [trashOpen, setTrashOpen] = useState(false);
  const isBright = useTheme(t => t.theme) === 'bright';
  // 컬러 모드 검색은 체크박스 대신 드롭다운 하나씩 ('' = 전체)
  const [catPick, setCatPick] = useState('');
  const [guPick, setGuPick] = useState('');

  useEffect(() => {
    if (!province || !region) { setLoading(false); return; }
    setLoading(true);
    let unsub = () => {};
    let cancelled = false;
    // province 필드가 없던 예전 기록을 먼저 이 도로 채운 뒤 구독한다.
    // 지역 이름만으로 찾아서 규칙상 어드민만 할 수 있다(firestore.rules). 막혀도 구독은 그대로
    (profile.role === 'admin' ? backfillRegionResourceProvince(region, province) : Promise.resolve()).catch(() => {}).finally(() => {
      if (cancelled) return;
      unsub = subscribeRegionResources(province, region, list => { setRecords(list); setLoading(false); });
    });
    return () => { cancelled = true; unsub(); };
  }, [province, region]);

  const active = useMemo(() => records.filter(r => !r.deletedAt), [records]);
  const trashed = useMemo(() => records.filter(r => r.deletedAt), [records]);

  // 백엔드 스케줄러가 없어서, 페이지를 여는 사람이 만료된 휴지통 기록을 완전 삭제한다.
  useEffect(() => { if (records.length) purgeExpiredRegionResources(records); }, [records]);

  // 구분(중분류) 선택지는 "필요 서비스 현황"에서 관리하는 항목을 그대로 재사용한다.
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    loadWelfareServiceItems(uid).then(items => setSubCategoryOptions(groupByCategory(items)));
  }, []);

  // 검색 - 구분(대분류) 체크박스는 기본값이 전체 선택. 고정 5종이라 구성이 안 바뀐다.
  const [majorCategoryFilter, setMajorCategoryFilter] = useState<Set<string>>(new Set(SERVICE_CATEGORY_OPTIONS));
  const toggleMajorCategory = (c: string) => setMajorCategoryFilter(prev => {
    const next = new Set(prev);
    if (next.has(c)) next.delete(c); else next.add(c);
    return next;
  });

  // 소재지(구) 체크박스는 기본값이 전체 선택. 기록에 새 구가 입력되면 자동으로 체크박스가 늘어난다
  // (제외 목록만 들고 있으므로, 새로 나타난 구는 항상 기본 체크 상태로 시작한다).
  const [excludedDistricts, setExcludedDistricts] = useState<Set<string>>(new Set());
  const [orgQuery, setOrgQuery] = useState('');
  const [authorQuery, setAuthorQuery] = useState('');
  // 기록일(createdAt) 구간 필터. null이면 전체.
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const districts = useMemo(
    () => Array.from(new Set(active.map(r => r.districtGu).filter(Boolean))).sort(),
    [active],
  );
  const toggleDistrict = (gu: string) => setExcludedDistricts(prev => {
    const next = new Set(prev);
    if (next.has(gu)) next.delete(gu); else next.add(gu);
    return next;
  });

  const filtered = useMemo(() => active.filter(r => {
    // 대분류가 없거나 현행 선택지에 없는 구 카테고리명은 필터와 무관하게 항상 보여준다
    if (r.majorCategory && SERVICE_CATEGORY_OPTIONS.includes(r.majorCategory as never) && !majorCategoryFilter.has(r.majorCategory)) return false;
    if (r.districtGu && excludedDistricts.has(r.districtGu)) return false;
    if (catPick && r.majorCategory !== catPick) return false;
    if (guPick && r.districtGu !== guPick) return false;
    if (orgQuery.trim() && !(r.orgName || '').includes(orgQuery.trim())) return false;
    if (authorQuery.trim() && !(r.createdBy || '').includes(authorQuery.trim())) return false;
    if (dateRange) {
      const d = new Date(r.createdAt);
      const from = new Date(dateRange.startYear, dateRange.startMonth - 1, dateRange.startDay, 0, 0, 0);
      const to = new Date(dateRange.endYear, dateRange.endMonth - 1, dateRange.endDay, 23, 59, 59);
      if (d < from || d > to) return false;
    }
    return true;
  // Firestore는 무작위 문서 ID 순으로 돌려줘서 새 행이 중간에 끼었다. 등록일(ISO) 최신순으로 새 행을 맨 위에 둔다
  }).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
  [active, majorCategoryFilter, excludedDistricts, catPick, guPick, orgQuery, authorQuery, dateRange]);

  // 상단 통계 (연도 기준)
  const now = new Date();
  const year = now.getFullYear();
  const thisMonth = now.getMonth() + 1;
  const nextMonth = thisMonth === 12 ? 1 : thisMonth + 1;

  const stats = useMemo(() => {
    const newThisMonth = active.filter(r => {
      const d = new Date(r.createdAt);
      return d.getFullYear() === year && d.getMonth() + 1 === thisMonth;
    }).length;
    const availableThisMonth = active.filter(r => periodIncludesMonth(r.period, thisMonth)).length;
    const availableNextMonth = active.filter(r => periodIncludesMonth(r.period, nextMonth)).length;
    return { newThisMonth, availableThisMonth, availableNextMonth };
  }, [active, year, thisMonth, nextMonth]);

  const rangeForPicker: DateRange = dateRange ?? schoolYearRange();

  // 표
  const [editMode, setEditMode] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleAddRow = async () => {
    if (!province || !region) return;
    await addRegionResource(EMPTY_REGION_RESOURCE(province, region, profile.name));
    setEditMode(true); // 추가하자마자 바로 입력할 수 있게 수정 모드로 전환
  };

  const handleCellChange = async (id: string, patch: Partial<RegionResourceRecord>) => {
    const current = records.find(r => r.id === id);
    if (!current) return;
    const now = new Date().toISOString();
    const full: Partial<RegionResourceRecord> = { ...patch, updatedAt: now, updatedBy: profile.name };
    if (patch.content !== undefined && patch.content !== current.content) full.contentUpdatedAt = now;
    if (patch.districtGu !== undefined) full.districtGu = normalizeDistrictGu(patch.districtGu);
    if (patch.districtDong !== undefined) full.districtDong = normalizeDistrictDong(patch.districtDong);
    await updateRegionResource(id, full);
  };

  const startDeleteMode  = () => { setSelectedForDelete(new Set()); setDeleteMode(true); };
  const cancelDeleteMode = () => { setSelectedForDelete(new Set()); setDeleteMode(false); };
  const toggleSelectForDelete = (id: string) => setSelectedForDelete(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  // 기관명·사업명이 둘 다 비어 있으면(사실상 빈 행) 휴지통을 거치지 않고 바로 완전 삭제.
  const isBlankRow = (r?: RegionResourceRecord) => !!r && !(r.orgName || '').trim() && !(r.projectName || '').trim();

  const deleteSelected = async () => {
    await Promise.all([...selectedForDelete].map(id => {
      const r = records.find(x => x.id === id);
      return isBlankRow(r) ? deleteRegionResource(id) : softDeleteRegionResource(id, profile.name);
    }));
    setConfirmDeleteOpen(false);
    cancelDeleteMode();
  };

  const deleteMessage = () => {
    const sel = [...selectedForDelete].map(id => records.find(r => r.id === id)).filter(Boolean) as RegionResourceRecord[];
    const blank = sel.filter(isBlankRow).length;
    const trash = sel.length - blank;
    const affects = '\n같은 지역의 모든 담당자에게 영향을 줍니다.';
    if (blank === sel.length) {
      return `선택한 자원 ${sel.length}건은 기관명·사업명이 입력되지 않아\n휴지통에 이동하지 않고 바로 삭제됩니다.${affects}`;
    }
    if (blank === 0) {
      return `선택한 자원 ${sel.length}건을 삭제할까요?\n휴지통으로 이동하며 30일 후 완전히 삭제됩니다.${affects}`;
    }
    return `선택한 ${sel.length}건 중 ${trash}건은 휴지통으로 이동(30일 후 완전 삭제)되고,\n${blank}건은 기관명·사업명이 없어 휴지통에 이동하지 않고 바로 삭제됩니다.${affects}`;
  };

  if (!province || !region) {
    return (
      <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
        <PageTitle title="[공유] 지역자원 풀(Pool)" breadcrumb={['자원관리', '[공유] 지역자원 풀(Pool)']} />
        <div style={{ marginTop: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 15 }}>
          내 프로필에 지역 정보(도/시)가 없어 지역 공유자원을 불러올 수 없습니다. 설정 화면에서 지역을 입력해주세요.
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <div data-tour="region-pool-actions"><PageTitle title="[공유] 지역자원 풀(Pool)" breadcrumb={['자원관리', '[공유] 지역자원 풀(Pool)']} actions={
        <span data-tour="region-pool-trash"><ActionButton variant="secondary" onClick={() => setTrashOpen(true)}>
          휴지통{trashed.length > 0 ? ` (${trashed.length})` : ''}
        </ActionButton></span>
      } /></div>

      {/* 도우미를 안 보고 바로 적는 사람도 보게, 공유된다는 것과 개인정보 금지를 화면에 늘 띄운다 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', marginBottom: 'var(--sp-12)', padding: 'var(--sp-8) var(--sp-12)', background: 'var(--surface)', border: '1px solid var(--warning-border)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-11)', color: 'var(--text)' }}>
        <span aria-hidden>⚠</span>
        <span><b>같은 지역 선생님들이 모두 함께 보는 목록이에요.</b> 적거나 고치면 다른 선생님 화면에도 바로 바뀌어요. <b style={{ color: 'var(--danger)' }}>학생 이름 같은 개인정보는 적지 마세요.</b></span>
      </div>

      {isBright ? (
        <div style={{ marginBottom: 12 }}>
          <StatFilterRow stats={<StatTable items={[
            { label: '전체 자원', value: `${active.length}건`, tint: { cat: 'counsel' } },
            { label: '이번달 신규', value: `${stats.newThisMonth}건`, tint: { cat: 'resource' } },
            { label: '이번달 이용가능', value: `${stats.availableThisMonth}건`, tint: { cat: 'program' } },
            { label: '다음달 이용가능', value: `${stats.availableNextMonth}건`, tint: { cat: 'council' } },
          ]} />}>
            <FilterBar>
              <SearchBox value={orgQuery} onChange={setOrgQuery} placeholder="기관명 검색" width={220} />
              <SearchBox value={authorQuery} onChange={setAuthorQuery} placeholder="입력자" width={140} />
              <FilterBreak />
              <Labeled label="구분"><Select value={catPick} onChange={setCatPick} style={filterSelect} options={[{ value: '', label: '전체' }, ...SERVICE_CATEGORY_OPTIONS.map(c => ({ value: c as string, label: c }))]} /></Labeled>
              <Labeled label="소재지"><Select value={guPick} onChange={setGuPick} style={filterSelect} options={[{ value: '', label: '전체' }, ...districts.map(g => ({ value: g, label: g }))]} /></Labeled>
              <Labeled label="기록일">
                <RangePicker light align="left" dateRange={rangeForPicker}
                  onChange={setDateRange} open={datePickerOpen} onToggle={() => setDatePickerOpen(o => !o)} />
                {dateRange && <ActionButton variant="secondary" onClick={() => setDateRange(null)}>전체</ActionButton>}
              </Labeled>
            </FilterBar>
          </StatFilterRow>
        </div>
      ) : (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 16, marginBottom: 16, alignItems: 'stretch' }}>
        {/* 왼쪽: 연도별 통계 */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <TitleBar>{year}년도 지역 자원</TitleBar>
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
        <SectionCard title="지역자원 검색창">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <LabelBox>구분</LabelBox>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {SERVICE_CATEGORY_OPTIONS.map((c, i) => (
                  <CheckBtn key={c} active={majorCategoryFilter.has(c)} onClick={() => toggleMajorCategory(c)}>{i + 1}. {c}</CheckBtn>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <LabelBox>소재지</LabelBox>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {districts.length === 0 ? (
                  <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>등록된 소재지가 없습니다</span>
                ) : districts.map(gu => (
                  <CheckBtn key={gu} active={!excludedDistricts.has(gu)} onClick={() => toggleDistrict(gu)}>{gu}</CheckBtn>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <LabelBox>세부검색</LabelBox>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>기관명</span>
                <div style={{ width: 150, flexShrink: 0 }}><SearchInput value={orgQuery} onChange={setOrgQuery} /></div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>입력자</span>
                <div style={{ width: 120, flexShrink: 0 }}><SearchInput value={authorQuery} onChange={setAuthorQuery} /></div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>기록일</span>
                <RangePicker light align="left" dateRange={rangeForPicker}
                  onChange={setDateRange} open={datePickerOpen} onToggle={() => setDatePickerOpen(o => !o)} />
                {dateRange && (
                  <button onClick={() => setDateRange(null)}
                    style={{ ...inputS, cursor: 'pointer', flexShrink: 0, fontSize: 14 }}>전체</button>
                )}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 15, padding: '40px 0' }}>불러오는 중...</div>
      ) : (
        <RegionResourceTable
          rows={filtered}
          subCategoryOptions={subCategoryOptions}
          editMode={editMode}
          onToggleEdit={() => setEditMode(p => !p)}
          onCellChange={handleCellChange}
          onAddRow={handleAddRow}
          deleteMode={deleteMode}
          selectedForDelete={selectedForDelete}
          onStartDeleteMode={startDeleteMode}
          onCancelDeleteMode={cancelDeleteMode}
          onToggleSelectForDelete={toggleSelectForDelete}
          onConfirmDelete={() => setConfirmDeleteOpen(true)}
          bright={isBright}
        />
      )}
      <ConfirmDialog open={confirmDeleteOpen} title="지역 공유자원"
        message={deleteMessage()}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDeleteOpen(false)} />
      {trashOpen && (
        <RegionResourceTrashModal
          rows={trashed}
          onRestore={id => restoreRegionResource(id)}
          onClose={() => setTrashOpen(false)}
        />
      )}
    </div>
  );
};

export default RegionResourcePage;
