import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Pencil, Plus, User, TrendingUp } from 'lucide-react';
import { auth } from '../../firebase';
import { readData } from '../../lib/storage';
import type { CounselingRecord, Student } from '../../types';
import { COUNSELING_TYPE_OPTIONS, RELATION_OPTIONS } from '../../constants/counseling';
import { currentSchoolYear } from '../../lib/schoolYear';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../../components/ui/Table';
import AddCounselingModal from '../../components/student/AddCounselingModal';
import CounselingImport from '../../components/student/CounselingImport';
import CounselingFlow, { sessionMap } from '../../components/student/CounselingFlow';
import {
  StatTable, StatFilterRow, FilterBar, FilterBreak, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, Section, Rows, BodyText, Muted,
  EmptyDetail, Pill, filterSelect, fmtDate, ymdOf, schoolYearOfDate, MONTH_OPTIONS, type Tint, useListKeys,
} from './common';

// 컬러 디자인 상담일지 (#511): 왼쪽 상담 목록 + 오른쪽 고른 상담 내용. 등록·수정은 기존 상담 입력 창,
// 엑셀 내보내기·여러 건 삭제·월별 그래프(기존 CounselingPage)는 컬러 화면에 두지 않는다. 엑셀 불러오기는 둔다.

const PAGE_SIZE = 15;
const REL_TINT: Record<string, Tint> = {
  학생본인: { cat: 'counsel' }, 보호자: { cat: 'resource' }, 교사: { cat: 'program' }, 유관기관: { cat: 'caseconf' }, 기타: { tone: 'neutral' },
};
const TYPE_TINT = (t: string): Tint =>
  t.startsWith('[사례관리]') ? { cat: 'caseconf' } : t === '위기상담' ? { cat: 'homevisit' } : t === '경제적지원' ? { cat: 'resource' }
  : t === '정보제공' ? { cat: 'council' } : t === '프로그램 안내' ? { tone: 'neutral' } : { cat: 'program' };
const typeLabel = (r: CounselingRecord) => r.counselingType.replace('[사례관리]', '사례관리 ');
const timeOf = (r: CounselingRecord) => r.period || [r.timeFrom, r.timeTo].filter(Boolean).join('~');

export default function CounselingBright() {
  const [records, setRecords] = useState<CounselingRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ editing?: CounselingRecord } | null>(null);

  const [query, setQuery] = useState('');
  const [year, setYear] = useState<string>(String(currentSchoolYear()));
  const [month, setMonth] = useState('');
  const [relation, setRelation] = useState('');
  const [type, setType] = useState('');
  const [enroll, setEnroll] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');
  const [page, setPage] = useState(1);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [all, allStudents] = await Promise.all([
      readData<CounselingRecord>('counseling.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(all.filter(r => r.userId === uid).sort((a, b) => b.date.localeCompare(a.date) || (b.timeFrom || '').localeCompare(a.timeFrom || '')));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, []);

  const sessions = useMemo(() => sessionMap(records), [records]);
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
    if (relation && !r.relations.includes(relation)) return false;
    if (type && r.counselingType !== type) return false;
    const q = query.trim();
    if (q && !`${r.studentName} ${r.content}`.includes(q)) return false;
    return true;
  }), [records, enroll, year, month, relation, type, query]);

  useEffect(() => { setPage(1); }, [enroll, year, month, relation, type, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find(r => r.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(r => r.id), selected?.id, setSelectedId, { enabled: !modal, pageSize: PAGE_SIZE, onPage: setPage });

  const now = new Date();
  const thisMonth = filtered.filter(r => { const p = ymdOf(r.date); return p?.y === now.getFullYear() && p.m === now.getMonth() + 1; }).length;

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="상담일지" breadcrumb={['학생관리', '상담일지']}
          actions={<><CounselingImport students={students} onSaved={load} /><span data-tour="counsel-add" style={{ display: 'inline-flex' }}><ActionButton variant="primary" onClick={() => setModal({})}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />상담 등록</ActionButton></span></>} />

        <StatFilterRow stats={<StatTable items={[
            { label: '총 상담', value: `${filtered.length}건`, tint: { cat: 'counsel' } },
            { label: '상담 인원', value: `${new Set(filtered.map(r => r.studentName).filter(Boolean)).size}명`, tint: { cat: 'program' } },
            { label: '이번 달', value: `${thisMonth}건`, tint: { cat: 'council' } },
            { label: '사례관리 상담', value: `${filtered.filter(r => r.counselingType.startsWith('[사례관리]')).length}건`, tint: { cat: 'caseconf' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="학생 이름 또는 상담 내용 검색" />
            <Labeled label="기간"><Select value={year} onChange={setYear} style={filterSelect} options={[{ value: '', label: '전체' }, ...years.map(y => ({ value: String(y), label: `${y}학년도` }))]} /></Labeled>
            <Labeled label="월"><Select value={month} onChange={setMonth} style={filterSelect} options={[{ value: '', label: '전체' }, ...MONTH_OPTIONS.map(m => ({ value: String(m), label: `${m}월` }))]} /></Labeled>
            <FilterBreak />
            <Labeled label="대상"><Select value={relation} onChange={setRelation} style={filterSelect} options={[{ value: '', label: '전체' }, ...RELATION_OPTIONS.map(o => ({ value: o.key, label: o.key }))]} /></Labeled>
            <Labeled label="상담유형"><Select value={type} onChange={setType} style={filterSelect} options={[{ value: '', label: '전체' }, ...COUNSELING_TYPE_OPTIONS.map(t => ({ value: t, label: t }))]} /></Labeled>
            <Labeled label="재학상태"><Select value={enroll} onChange={setEnroll} style={filterSelect} options={[{ value: 'enrolled' as const, label: '재학' }, { value: 'transfer' as const, label: '전학' }, { value: 'all' as const, label: '전체' }]} /></Labeled>
          </FilterBar>
        </StatFilterRow>

        <ListDetail
          list={<>
            <ListCount n={filtered.length} />
            <Table>
              <thead><tr>{['날짜', '교시', '학생', '대상', '방법', '상담유형', '회기'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <Tr key={r.id} selected={selected?.id === r.id} active={cursorId === r.id} onClick={() => setSelectedId(r.id)}>
                    <Td>{fmtDate(r.date)}</Td>
                    <Td>{timeOf(r) || '-'}</Td>
                    <Td><b>{r.studentName || (r.grade ? '' : '-')}</b>{r.grade && <span style={{ marginLeft: 5, fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{[r.grade, r.classNum, r.number].filter(Boolean).join('-')}</span>}</Td>
                    <Td><span style={{ display: 'inline-flex', gap: 3 }}>{r.relations.map(x => <Pill key={x} tint={REL_TINT[x] ?? { tone: 'neutral' }}>{x}</Pill>)}</span></Td>
                    <Td>{r.method || '-'}</Td>
                    <Td>{r.counselingType ? <Pill tint={TYPE_TINT(r.counselingType)}>{typeLabel(r)}</Pill> : '-'}</Td>
                    <Td>{sessions[r.id] ?? '-'}</Td>
                  </Tr>
                ))}
                {rows.length === 0 && <EmptyRow colSpan={7}>조건에 맞는 상담 기록이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>}
          detail={selected ? <>
            <DetailHero icon={<FileText {...heroIcon} />}
              title={`${selected.studentName || [selected.grade && `${selected.grade}-${selected.classNum}`.replace(/-$/, ''), selected.relations[0]].filter(Boolean).join(' ') || '이름 없는'} 상담`}
              date={fmtDate(selected.date)}
              badges={<>
                {sessions[selected.id] && <Pill big tint={{ tone: 'neutral' }}>{sessions[selected.id]}회기</Pill>}
                {selected.relations.map(x => <Pill big key={x} tint={REL_TINT[x] ?? { tone: 'neutral' }}>{x}</Pill>)}
                {selected.counselingType && <Pill big tint={TYPE_TINT(selected.counselingType)}>{typeLabel(selected)}</Pill>}
              </>}
              action={<ActionButton variant="secondary" onClick={() => setModal({ editing: selected })}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />수정</ActionButton>} />
            <Section title="상담 정보" icon={<User size={14} />}>
              <Rows cols={2}>
                <DetailRow label="학생">{selected.studentName ? `${selected.studentName}${selected.grade ? ` (${selected.grade}학년 ${selected.classNum}반${selected.number ? ` ${selected.number}번` : ''})` : ''}` : ''}</DetailRow>
                <DetailRow label="일시">{[fmtDate(selected.date), selected.period, [selected.timeFrom, selected.timeTo].filter(Boolean).join('~')].filter(Boolean).join(' · ')}</DetailRow>
                <DetailRow label="상담방법">{selected.method}</DetailRow>
                {selected.targetDetail && <DetailRow label="대상 상세">{selected.targetDetail}</DetailRow>}
                {selected.typeDetail && <DetailRow label="구분 내용">{selected.typeDetail}</DetailRow>}
              </Rows>
            </Section>
            <Section title="상담 내용" icon={<FileText size={14} />} grow>
              <BodyText>{selected.content || <Muted>상담 내용이 없습니다.</Muted>}</BodyText>
            </Section>
            {selected.note && <Section title="비고"><BodyText>{selected.note}</BodyText></Section>}
            <Section title="상담 흐름" icon={<TrendingUp size={14} />}>
              <CounselingFlow sessions={sessions} currentId={selected.id} onPick={r => setSelectedId(r.id)}
                records={selected.studentName ? records.filter(r => r.studentName === selected.studentName && r.grade === selected.grade && r.classNum === selected.classNum) : [selected]} />
            </Section>
          </> : <EmptyDetail text="상담 기록을 고르면 내용이 여기에 보여요." />}
        />
      </div>

      {modal && (
        <AddCounselingModal onClose={() => setModal(null)} onSaved={load} allRecords={records} students={students} editingRecord={modal.editing} />
      )}
    </div>
  );
}
