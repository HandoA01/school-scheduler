import React, { useEffect, useMemo, useState } from 'react';
import { Gift, Pencil, Plus } from 'lucide-react';
import { auth } from '../../firebase';
import { readData, writeData } from '../../lib/storage';
import type { Student } from '../../types';
import { EMPTY_RESOURCE_FORM, RESOURCE_CATEGORIES, LINK_STATUS_OPTIONS, amountValue, formatAmount, type ResourceRecord } from '../../constants/resource';
import { loadWelfareServiceItems, groupByCategory } from '../../lib/welfareServiceItems';
import type { WelfareServiceCategoryGroup } from '../studentDetail/common';
import { currentSchoolYear } from '../../lib/schoolYear';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import ResourceModal from '../../components/resource/ResourceModal';
import {
  StatTable, StatFilterRow, FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, TextBox, Section, Rows,
  EmptyDetail, Pill, filterSelect, fmtDate, schoolYearOfDate, type Tint, useListKeys,
} from './common';

// 컬러 디자인 자원 연계 (#511): 왼쪽 연계 목록 + 오른쪽 고른 연계 내용. 추가·수정은 기존 자원연계 입력 창(ResourceModal),
// 지원금·서비스 횟수 표, 실적 체크, 여러 건 삭제(기존 ResourceLinkagePage)는 컬러 화면에 두지 않는다.

const PAGE_SIZE = 15;
const CAT_TINT: Record<string, Tint> = {
  'cat-cash': { cat: 'program' }, 'cat-goods': { cat: 'resource' }, 'cat-invest': { cat: 'caseconf' }, 'cat-network': { tone: 'neutral' },
  'cat-human': { cat: 'counsel' }, 'cat-program': { cat: 'council' }, 'cat-etc': { tone: 'neutral' },
};
const STATUS_TINT: Record<string, Tint> = { 선정: { tone: 'success' }, 심사중: { tone: 'warning' }, 탈락: { tone: 'danger' } };
const catLabel = (id: string) => RESOURCE_CATEGORIES.find(c => c.id === id)?.label ?? '';

export default function ResourceBright() {
  const [records, setRecords] = useState<ResourceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [serviceGroups, setServiceGroups] = useState<WelfareServiceCategoryGroup[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ record: ResourceRecord; isNew: boolean } | null>(null);

  const [query, setQuery] = useState('');
  const [year, setYear] = useState<string>(String(currentSchoolYear()));
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [all, allStudents, items] = await Promise.all([
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<Student & { userId: string }>('students.json'),
      loadWelfareServiceItems(uid),
    ]);
    setServiceGroups(groupByCategory(items));
    setRecords(all.filter(r => r.userId === uid || r.userId === '').sort((a, b) => (b.appliedDate || '').localeCompare(a.appliedDate || '')));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, []);

  // 저장·삭제는 기존 자원연계 화면과 같은 방식
  const save = async (saved: ResourceRecord[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    const ids = new Set(saved.map(r => r.id));
    await writeData('resources.json', [...all.filter(r => !ids.has(r.id)), ...saved.map(r => ({ ...r, userId: uid }))]);
    setModal(null);
    setSelectedId(saved[0]?.id ?? null);
    await load();
  };
  const remove = async () => {
    if (!modal) return;
    const all = await readData<ResourceRecord & { userId: string }>('resources.json');
    await writeData('resources.json', all.filter(r => r.id !== modal.record.id));
    setModal(null);
    await load();
  };
  const openNew = () => {
    const uid = auth.currentUser?.uid;
    if (uid) setModal({ record: { ...EMPTY_RESOURCE_FORM(), id: `res-${Date.now()}`, userId: uid }, isNew: true });
  };

  const years = useMemo(() => {
    const set = new Set(records.map(r => schoolYearOfDate(r.appliedDate)).filter((y): y is number => y !== null));
    set.add(currentSchoolYear());
    return [...set].sort((a, b) => b - a);
  }, [records]);

  const filtered = useMemo(() => records.filter(r => {
    // 신청일이 없는 기록은 기간으로 거르지 않는다
    if (year && r.appliedDate && String(schoolYearOfDate(r.appliedDate)) !== year) return false;
    if (cat && r.categoryId !== cat) return false;
    if (status && r.linked !== status) return false;
    const q = query.trim();
    if (q && !`${r.name} ${r.orgName} ${r.content}`.includes(q)) return false;
    return true;
  }), [records, year, cat, status, query]);

  useEffect(() => { setPage(1); }, [year, cat, status, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find(r => r.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(r => r.id), selected?.id, setSelectedId, { enabled: !modal, pageSize: PAGE_SIZE, onPage: setPage });
  const total = filtered.filter(r => r.linked !== '탈락').reduce((s, r) => s + amountValue(r.amount), 0);

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="자원 연계" breadcrumb={['자원관리', '자원 연계']}
          actions={<span data-tour="resource-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={openNew}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />연계 추가</ActionButton></span>} />

        <StatFilterRow stats={<StatTable items={[
            { label: '총 연계', value: `${filtered.length}건`, tint: { cat: 'resource' } },
            { label: '연계 학생', value: `${new Set(filtered.map(r => r.studentId || r.name).filter(Boolean)).size}명`, tint: { cat: 'program' } },
            { label: '지원 금액', value: `${total.toLocaleString()}원`, tint: { cat: 'counsel' } },
            { label: '심사중', value: `${filtered.filter(r => r.linked === '심사중').length}건`, tint: { tone: 'warning' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="학생 이름, 기관, 연계 내용 검색" />
            <Labeled label="기간"><Select value={year} onChange={setYear} style={filterSelect} options={[{ value: '', label: '전체' }, ...years.map(y => ({ value: String(y), label: `${y}학년도` }))]} /></Labeled>
            <Labeled label="구분"><Select value={cat} onChange={setCat} style={filterSelect} options={[{ value: '', label: '전체' }, ...RESOURCE_CATEGORIES.map(c => ({ value: c.id as string, label: c.label }))]} /></Labeled>
            <Labeled label="연계여부"><Select value={status} onChange={setStatus} style={filterSelect} options={[{ value: '', label: '전체' }, ...LINK_STATUS_OPTIONS.map(s => ({ value: s as string, label: s }))]} /></Labeled>
          </FilterBar>
        </StatFilterRow>

        <ListDetail
          list={<>
            <ListCount n={filtered.length} />
            <Table>
              <thead><tr>{['신청일', '학생', '구분', '기관', '연계 내용', '연계', '금액'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <Tr key={r.id} selected={selected?.id === r.id} active={cursorId === r.id} onClick={() => setSelectedId(r.id)}>
                    <Td>{fmtDate(r.appliedDate) || '-'}</Td>
                    <Td><b>{r.name || '-'}</b>{r.grade && <span style={{ marginLeft: 5, fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{[r.grade, r.cls].filter(Boolean).join('-')}</span>}</Td>
                    <Td>{catLabel(r.categoryId) ? <Pill tint={CAT_TINT[r.categoryId] ?? { tone: 'neutral' }}>{catLabel(r.categoryId)}</Pill> : '-'}</Td>
                    <Td style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.orgName || '-'}</Td>
                    <Td style={{ textAlign: 'left', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.content || '-'}</Td>
                    <Td>{r.linked ? <Pill tint={STATUS_TINT[r.linked]}>{r.linked}</Pill> : '-'}</Td>
                    <Td style={{ textAlign: 'right' }}>{formatAmount(r.amount) || '-'}</Td>
                  </Tr>
                ))}
                {rows.length === 0 && <EmptyRow colSpan={7}>조건에 맞는 연계 기록이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>}
          detail={selected ? <>
            <DetailHero icon={<Gift {...heroIcon} />}
              title={[selected.name, selected.orgName].filter(Boolean).join(' · ') || '자원 연계'}
              date={fmtDate(selected.appliedDate)}
              badges={<>
                {catLabel(selected.categoryId) && <Pill big tint={CAT_TINT[selected.categoryId] ?? { tone: 'neutral' }}>{catLabel(selected.categoryId)}</Pill>}
                {selected.linked && <Pill big tint={STATUS_TINT[selected.linked]}>{selected.linked}</Pill>}
                {selected.householdQual && <Pill big tint={{ cat: 'homevisit' }}>{selected.householdQual}</Pill>}
                {formatAmount(selected.amount) && <Pill big tint={{ tone: 'warning' }}>{formatAmount(selected.amount)}원</Pill>}
              </>}
              action={<ActionButton variant="secondary" onClick={() => setModal({ record: selected, isNew: false })}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />수정</ActionButton>} />
            <Section title="연계 정보" icon={<Gift size={14} />}>
              <Rows>
              <DetailRow label="학생">{selected.name ? `${selected.name}${selected.grade ? ` (${selected.grade}학년 ${selected.cls}반)` : ''}${selected.householdQual ? ` · ${selected.householdQual}` : ''}` : ''}</DetailRow>
              <DetailRow label="기관">{[selected.orgName, catLabel(selected.categoryId), selected.serviceCategory].filter(Boolean).join(' · ')}</DetailRow>
              <DetailRow label="서비스">{(selected.serviceItems ?? []).join(', ')}</DetailRow>
              <DetailRow label="기간">{[
                selected.appliedDate && `신청 ${fmtDate(selected.appliedDate)}`,
                selected.announceDate && `발표 ${fmtDate(selected.announceDate)}`,
                (selected.linkStart || selected.linkEnd) && `연계 ${[fmtDate(selected.linkStart), fmtDate(selected.linkEnd)].filter(Boolean).join(' ~ ')}`,
              ].filter(Boolean).join(' → ')}</DetailRow>
              </Rows>
            </Section>
            <TextBox grow title="연계 내용">{selected.content || <span style={{ color: 'var(--text-muted)' }}>적힌 내용이 없습니다.</span>}</TextBox>
            {selected.note && <TextBox title="비고">{selected.note}</TextBox>}
          </> : <EmptyDetail text="연계 기록을 고르면 내용이 여기에 보여요." />}
        />
      </div>

      {modal && (
        <ResourceModal record={modal.record} isNew={modal.isNew} students={students} serviceGroups={serviceGroups}
          onSave={save} onDelete={remove} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
