import React, { useEffect, useMemo, useState } from 'react';
import { Home, Pencil, Plus } from 'lucide-react';
import { auth } from '../../firebase';
import { readData, readAttachmentBytes } from '../../lib/storage';
import type { HomeVisitRecord, Student } from '../../types';
import { currentSchoolYear } from '../../lib/schoolYear';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import HomeVisitDetail from '../HomeVisitDetail';
import { VisitSections, OtherVisits } from './HomeVisitSections';
import { ownerKey } from '../../lib/studentLink';
import {
  StatTable, StatFilterRow, FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, TextBox, Section, Rows,
  EmptyDetail, Pill, filterSelect, fmtDate, ymdOf, schoolYearOfDate, MONTH_OPTIONS, type Tint, useListKeys,
} from './common';

// 컬러 디자인 가정방문 (#511): 왼쪽 방문 목록 + 오른쪽 고른 방문 내용. 등록·수정은 기존 방문 기록지(HomeVisitDetail),
// 여러 건 삭제·월별 그래프(기존 HomeVisitPage)는 컬러 화면에 두지 않는다.

const PAGE_SIZE = 15;
const VISIT_TYPES = ['초기방문', '재방문', '장기결석'] as const;
const TYPE_TINT: Record<string, Tint> = { 초기방문: { cat: 'program' }, 재방문: { cat: 'counsel' }, 장기결석: { cat: 'homevisit' } };
const targetsOf = (r: HomeVisitRecord) => r.interviewTargets.map(t => t === '기타' && r.interviewTargetOther ? r.interviewTargetOther : t).join(' · ');
const placeOf = (r: HomeVisitRecord) => r.location === '기타' && r.locationOther ? r.locationOther : r.location;
const timeOf = (r: HomeVisitRecord) => [r.timeFrom, r.timeTo].filter(Boolean).join('~');

const Photo: React.FC<{ path: string }> = ({ path }) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let revoke: string | null = null;
    readAttachmentBytes(path).then(bytes => {
      if (!bytes) return;
      revoke = URL.createObjectURL(new Blob([bytes as BlobPart]));
      setUrl(revoke);
    });
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
  }, [path]);
  return <div style={{ height: 72, borderRadius: 'var(--r-8)', background: url ? `center / cover no-repeat url("${url}")` : 'var(--surface-2)', border: '1px solid var(--border)' }} />;
};

interface Props {
  openRecordId?: string | null; // 학생 세부정보 "가정방문 기록지 > 이동"으로 들어오면 그 기록을 연다
  onOpened?: () => void;
}

export default function HomeVisitBright({ openRecordId, onOpened }: Props) {
  const [records, setRecords] = useState<HomeVisitRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ editing?: HomeVisitRecord } | null>(null);

  const [query, setQuery] = useState('');
  const [year, setYear] = useState<string>(String(currentSchoolYear()));
  const [month, setMonth] = useState('');
  const [type, setType] = useState('');
  const [enroll, setEnroll] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');
  const [page, setPage] = useState(1);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [all, allStudents] = await Promise.all([
      readData<HomeVisitRecord>('homeVisit.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(all.filter(r => r.userId === uid).sort((a, b) => b.date.localeCompare(a.date) || (b.timeFrom || '').localeCompare(a.timeFrom || '')));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setLoaded(true);
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!openRecordId || !loaded) return;
    const target = records.find(r => r.id === openRecordId);
    if (target) { setYear(''); setSelectedId(target.id); setModal({ editing: target }); }
    onOpened?.();
  }, [openRecordId, loaded]);

  // 학생별 몇 번째 방문인지 (날짜순)
  const rounds = useMemo(() => {
    const groups: Record<string, HomeVisitRecord[]> = {};
    // 이름 없는 기록은 누구 방문인지 몰라 회차를 세지 않는다
    records.forEach(r => { if (r.studentName) (groups[ownerKey(r, students)] ??= []).push(r); });
    const map: Record<string, number> = {};
    Object.values(groups).forEach(list => [...list].sort((a, b) => a.date.localeCompare(b.date)).forEach((r, i) => { map[r.id] = i + 1; }));
    return map;
  }, [records, students]);

  const years = useMemo(() => {
    const set = new Set(records.map(r => schoolYearOfDate(r.date)).filter((y): y is number => y !== null));
    set.add(currentSchoolYear());
    return [...set].sort((a, b) => b - a);
  }, [records]);

  const filtered = useMemo(() => records.filter(r => {
    if (enroll === 'enrolled' && r.enrolled === false) return false;
    if (enroll === 'transfer' && r.enrolled !== false) return false;
    if (year && String(schoolYearOfDate(r.date)) !== year) return false;
    if (month && String(ymdOf(r.date)?.m) !== month) return false;
    if (type && r.visitType !== type) return false;
    const q = query.trim();
    if (q && !`${r.studentName} ${r.purpose}`.includes(q)) return false;
    return true;
  }), [records, enroll, year, month, type, query]);

  useEffect(() => { setPage(1); }, [enroll, year, month, type, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find(r => r.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(r => r.id), selected?.id, setSelectedId, { enabled: !modal, pageSize: PAGE_SIZE, onPage: setPage });

  const now = new Date();
  const thisMonth = filtered.filter(r => { const p = ymdOf(r.date); return p?.y === now.getFullYear() && p.m === now.getMonth() + 1; }).length;

  const photos = (selected?.sitePhotos ?? []).filter((p): p is NonNullable<typeof p> => !!p);

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="가정방문" breadcrumb={['학생관리', '가정방문']}
          actions={<span data-tour="visit-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setModal({})}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />방문 등록</ActionButton></span>} />

        <StatFilterRow stats={<StatTable items={[
            { label: '총 방문', value: `${filtered.length}건`, tint: { cat: 'counsel' } },
            { label: '방문 학생', value: `${new Set(filtered.map(r => r.studentName).filter(Boolean)).size}명`, tint: { cat: 'program' } },
            { label: '이번 달', value: `${thisMonth}건`, tint: { cat: 'council' } },
            { label: '장기결석 방문', value: `${filtered.filter(r => r.visitType === '장기결석').length}건`, tint: { cat: 'homevisit' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="학생 이름 또는 방문 목적 검색" />
            <Labeled label="기간"><Select value={year} onChange={setYear} style={filterSelect} options={[{ value: '', label: '전체' }, ...years.map(y => ({ value: String(y), label: `${y}학년도` }))]} /></Labeled>
            <Labeled label="월"><Select value={month} onChange={setMonth} style={filterSelect} options={[{ value: '', label: '전체' }, ...MONTH_OPTIONS.map(m => ({ value: String(m), label: `${m}월` }))]} /></Labeled>
            <Labeled label="방문유형"><Select value={type} onChange={setType} style={filterSelect} options={[{ value: '', label: '전체' }, ...VISIT_TYPES.map(t => ({ value: t as string, label: t }))]} /></Labeled>
            <Labeled label="재학상태"><Select value={enroll} onChange={setEnroll} style={filterSelect} options={[{ value: 'enrolled' as const, label: '재학' }, { value: 'transfer' as const, label: '전학' }, { value: 'all' as const, label: '전체' }]} /></Labeled>
          </FilterBar>
        </StatFilterRow>

        <ListDetail
          list={<>
            <ListCount n={filtered.length} />
            <Table>
              <thead><tr>{['날짜', '시간', '학생', '방문유형', '면담대상', '장소', '동행'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <Tr key={r.id} selected={selected?.id === r.id} active={cursorId === r.id} onClick={() => setSelectedId(r.id)}>
                    <Td>{fmtDate(r.date)}</Td>
                    <Td>{timeOf(r) || '-'}</Td>
                    <Td><b>{r.studentName || (r.grade ? '' : '-')}</b>{r.grade && <span style={{ marginLeft: 5, fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{[r.grade, r.classNum, r.number].filter(Boolean).join('-')}</span>}</Td>
                    <Td><Pill tint={TYPE_TINT[r.visitType] ?? { tone: 'neutral' }}>{r.visitType}</Pill></Td>
                    <Td>{targetsOf(r) || '-'}</Td>
                    <Td>{placeOf(r) || '-'}</Td>
                    <Td>{r.companionCount ? `${r.companionCount.trim().replace(/명$/, "")}명` : '-'}</Td>
                  </Tr>
                ))}
                {rows.length === 0 && <EmptyRow colSpan={7}>조건에 맞는 방문 기록이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>}
          detail={selected ? <>
            <DetailHero icon={<Home {...heroIcon} />}
              title={`${selected.studentName || (selected.grade ? `${selected.grade}-${selected.classNum}`.replace(/-$/, '') : '이름 없는')} 가정방문${rounds[selected.id] ? ` · ${rounds[selected.id]}회차` : ''}`}
              date={fmtDate(selected.date)}
              badges={<>
                <Pill big tint={TYPE_TINT[selected.visitType] ?? { tone: 'neutral' }}>{selected.visitType}</Pill>
                {placeOf(selected) && <Pill big tint={{ tone: 'neutral' }}>{placeOf(selected)}</Pill>}
                {targetsOf(selected) && <Pill big tint={{ cat: 'resource' }}>{targetsOf(selected)}</Pill>}
                {selected.companionCount && <Pill big tint={{ tone: 'neutral' }}>동행 {selected.companionCount.trim().replace(/명$/, "")}명</Pill>}
              </>}
              action={<ActionButton variant="secondary" onClick={() => setModal({ editing: selected })}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />기록지 열기</ActionButton>} />
            <Section title="방문 정보" icon={<Home size={14} />}>
              <Rows>
              <DetailRow label="학생">{selected.studentName ? `${selected.studentName}${selected.grade ? ` (${selected.grade}학년 ${selected.classNum}반${selected.number ? ` ${selected.number}번` : ''})` : ''}` : ''}</DetailRow>
              <DetailRow label="일시">{[fmtDate(selected.date), timeOf(selected), placeOf(selected), selected.companionNames && `동행 ${selected.companionNames}`].filter(Boolean).join(' · ')}</DetailRow>
              <DetailRow label="주소">{selected.address}</DetailRow>
              <DetailRow label="방문 목적">{selected.purpose}</DetailRow>
              </Rows>
            </Section>
            <VisitSections r={selected} />
            {(selected.resultActions?.length || selected.nextVisitDate) ? (
              <TextBox title="결과 조치" tint={{ cat: 'program' }}>
                {[selected.resultActions?.join(', '), selected.nextVisitDate && `다음 방문 ${fmtDate(selected.nextVisitDate)}`].filter(Boolean).join(' · ')}
              </TextBox>
            ) : null}
            {photos.length > 0 && (
              <Section title="현장 사진">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--sp-8)' }}>
                  {photos.slice(0, 4).map(p => <Photo key={p.id} path={p.storedPath} />)}
                </div>
              </Section>
            )}
            <OtherVisits all={filtered} students={students} current={selected} rounds={rounds} typeTint={TYPE_TINT} onPick={setSelectedId} />
          </> : <EmptyDetail text="방문 기록을 고르면 내용이 여기에 보여요." />}
        />
      </div>

      {modal && (
        <HomeVisitDetail onClose={() => setModal(null)} onSaved={load} students={students} allRecords={records} editingRecord={modal.editing} />
      )}
    </div>
  );
}
