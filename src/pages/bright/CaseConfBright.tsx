import React, { useEffect, useMemo, useState } from 'react';
import { Users, Plus } from 'lucide-react';
import { auth } from '../../firebase';
import { readData } from '../../lib/storage';
import { currentSchoolYear } from '../../lib/schoolYear';
import type { CaseConferenceRecord, Student } from '../../types';
import PageTitle from '../../components/ui/PageTitle';
import ActionButton from '../../components/ui/ActionButton';
import Select from '../../components/ui/Select';
import { Table, Th, Td, Tr, EmptyRow, Pager, thStyle, tdStyle } from '../../components/ui/Table';
import { AddCaseConfModal } from '../CaseConferencePage';
import {
  FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, TextBox,
  EmptyDetail, Pill, card, filterSelect, fmtDate, ymdOf, schoolYearOfDate, MONTH_OPTIONS, type Tint, useListKeys,
} from './common';

// 컬러 디자인 사례 협의회 (#511): 위쪽 학년도 사례회의 현황표 + 왼쪽 회의 목록 + 오른쪽 고른 회의 내용.
// 기록은 학생 세부정보 사례회의 탭에서 쓰고 고친다(수정 입력 창은 아직 없다). 추가는 기존 화면의 추가 창을 그대로 쓴다.
// 연수는 연수·워크샵 몫이라 기존 화면처럼 뺀다.

type Kind = '교내 사례회의' | '통합 사례회의' | '슈퍼비전';
const KINDS: Kind[] = ['교내 사례회의', '통합 사례회의', '슈퍼비전'];
const KIND_TINT: Record<Kind, Tint> = { '교내 사례회의': { tone: 'success' }, '통합 사례회의': { tone: 'info' }, '슈퍼비전': { cat: 'caseconf' } };
const KIND_FG: Record<Kind, string> = { '교내 사례회의': 'var(--tone-success-fg)', '통합 사례회의': 'var(--tone-info-fg)', '슈퍼비전': 'var(--cat-caseconf-fg)' };
const PAGE_SIZE = 15;

export default function CaseConfBright() {
  const [records, setRecords] = useState<CaseConferenceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [kind, setKind] = useState<'' | Kind>('');
  const [topicQ, setTopicQ] = useState('');
  const [studentQ, setStudentQ] = useState('');
  const [year, setYear] = useState(String(currentSchoolYear()));
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allConfs, allStudents] = await Promise.all([
      readData<CaseConferenceRecord>('caseconference.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allConfs.filter(r => (r.userId === uid || r.userId === '') && r.kind !== '연수'));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
  };
  useEffect(() => { load(); }, []);

  const studentOf = (id: string) => students.find(s => s.id === id);
  const years = useMemo(() => {
    const set = new Set(records.map(r => schoolYearOfDate(r.date)).filter((y): y is number => y !== null));
    set.add(currentSchoolYear());
    return [...set].sort((a, b) => b - a);
  }, [records]);

  // 회차: 그 학생의 사례회의·슈퍼비전 중 몇 번째인지 (날짜순, 기존 화면과 같다)
  const roundOf = useMemo(() => {
    const map = new Map<string, number>();
    const byStudent = new Map<string, CaseConferenceRecord[]>();
    records.filter(r => r.subjectStudentId).forEach(r => byStudent.set(r.subjectStudentId, [...(byStudent.get(r.subjectStudentId) ?? []), r]));
    byStudent.forEach(list => [...list].sort((a, b) => fmtDate(a.date).localeCompare(fmtDate(b.date))).forEach((r, i) => map.set(r.id, i + 1)));
    return map;
  }, [records]);

  const yearRecords = useMemo(() => records.filter(r => !year || String(schoolYearOfDate(r.date)) === year), [records, year]);
  const filtered = useMemo(() => yearRecords.filter(r => {
    if (kind && r.kind !== kind) return false;
    if (month && ymdOf(r.date)?.m !== +month) return false;
    if (topicQ.trim() && !r.topic.includes(topicQ.trim())) return false;
    if (studentQ.trim() && !(studentOf(r.subjectStudentId)?.name ?? '').includes(studentQ.trim())) return false;
    return true;
  }).sort((a, b) => fmtDate(b.date).localeCompare(fmtDate(a.date))), [yearRecords, kind, month, topicQ, studentQ, students]);

  useEffect(() => { setPage(1); }, [kind, month, topicQ, studentQ, year]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected = filtered.find(r => r.id === selectedId) ?? filtered[0] ?? null;
  const cursorId = useListKeys(filtered.map(r => r.id), selected?.id, setSelectedId, { enabled: !adding, pageSize: PAGE_SIZE, onPage: setPage });
  const count = (k: Kind) => yearRecords.filter(r => r.kind === k).length;

  const st = selected ? studentOf(selected.subjectStudentId) : undefined;
  const meeting = selected?.kind !== '슈퍼비전';
  const people = selected ? selected.participantAdults.length + selected.participantStudentIds.length : 0;

  return (
    <div>
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="사례 협의회" breadcrumb={['통계·조회', '사례 협의회']}
          actions={<ActionButton variant="primary" onClick={() => setAdding(true)}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />사례회의 추가</ActionButton>} />

        {/* 조건 + 학년도 현황표 (기존 화면의 현황표를 그대로: 사례회의 교내·통합 / 슈퍼비전) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(360px, 460px)', gap: 12 }}>
          <FilterBar>
            <SearchBox value={topicQ} onChange={setTopicQ} placeholder="회의명 검색" width={240} />
            <SearchBox value={studentQ} onChange={setStudentQ} placeholder="학생 이름" width={160} />
            <Labeled label="기간"><Select value={year} onChange={setYear} style={filterSelect} options={[{ value: '', label: '전체' }, ...years.map(y => ({ value: String(y), label: `${y}학년도` }))]} /></Labeled>
            <Labeled label="분류"><Select value={kind} onChange={v => setKind(v as '' | Kind)} style={filterSelect} options={[{ value: '', label: '전체' }, ...KINDS.map(k => ({ value: k as string, label: k }))]} /></Labeled>
            <Labeled label="월"><Select value={month} onChange={setMonth} style={filterSelect} options={[{ value: '', label: '전체' }, ...MONTH_OPTIONS.map(m => ({ value: String(m), label: `${m}월` }))]} /></Labeled>
          </FilterBar>
          <div style={{ ...card, padding: 'var(--sp-10) var(--sp-12)' }}>
            <div style={{ fontSize: 'var(--fs-11)', fontWeight: 700, color: 'var(--gray-700)', marginBottom: 'var(--sp-6)' }}>{year ? `${year}학년도` : '전체'} 사례회의 현황</div>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <thead>
                <tr><th style={statTh} colSpan={2}>사례회의</th><th style={statTh}>슈퍼비전</th></tr>
                <tr>{['교내 사례회의', '통합 사례회의', '학생 및 사업운영 자문'].map(h => <th key={h} style={statTh}>{h}</th>)}</tr>
              </thead>
              <tbody>
                <tr>{KINDS.map(k => <td key={k} style={{ ...tdStyle, border: '1px solid var(--border)', fontSize: 'var(--fs-13)', fontWeight: 700, color: KIND_FG[k] }}>{count(k)}건</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>

        <ListDetail
          list={<>
            <ListCount n={filtered.length} />
            <Table>
              <thead><tr>{['일자', '분류', '학생', '회차', '회의명', '수퍼바이저'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
              <tbody>
                {rows.map(r => {
                  const s = studentOf(r.subjectStudentId);
                  return (
                    <Tr key={r.id} selected={selected?.id === r.id} active={cursorId === r.id} onClick={() => setSelectedId(r.id)}>
                      <Td>{fmtDate(r.date)}</Td>
                      <Td><Pill tint={KIND_TINT[r.kind as Kind]}>{r.kind}</Pill></Td>
                      <Td>{s ? <><b>{s.name}</b><span style={{ marginLeft: 5, fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</span></> : '-'}</Td>
                      <Td>{roundOf.get(r.id) ? `${roundOf.get(r.id)}회차` : '-'}</Td>
                      <Td style={{ textAlign: 'left', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.topic || '-'}</Td>
                      <Td>{r.kind === '슈퍼비전' ? (r.extra1 || '-') : '-'}</Td>
                    </Tr>
                  );
                })}
                {rows.length === 0 && <EmptyRow colSpan={6}>조건에 맞는 기록이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>}
          detail={selected ? <>
            <DetailHero icon={<Users {...heroIcon} />}
              title={[st?.name, selected.kind].filter(Boolean).join(' ') + (roundOf.get(selected.id) ? ` · ${roundOf.get(selected.id)}회차` : '')}
              date={fmtDate(selected.date)}
              badges={<>
                <Pill big tint={KIND_TINT[selected.kind as Kind]}>{selected.kind}</Pill>
                {selected.sub && <Pill big tint={{ tone: 'neutral' }}>{selected.sub}</Pill>}
                {selected.method && <Pill big tint={{ tone: 'neutral' }}>{selected.method}</Pill>}
                {selected.location && <Pill big tint={{ tone: 'neutral' }}>{selected.location}</Pill>}
                {people > 0 && <Pill big tint={{ cat: 'council' }}>참여 {people}명</Pill>}
              </>} />
            <DetailRow label={meeting ? '회의명' : '주제'}>{selected.topic}</DetailRow>
            <DetailRow label="참여">
              {people > 0 && <span style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-4)' }}>
                {selected.participantAdults.map(a => <Pill key={a} tint={{ tone: 'neutral' }}>{a}</Pill>)}
                {selected.participantStudentIds.map(id => studentOf(id)).filter(Boolean).map(s => <Pill key={s!.id} tint={{ tone: 'info' }}>학생 {s!.name}</Pill>)}
              </span>}
            </DetailRow>
            {meeting ? <>
              <DetailRow label="관련 기관">{selected.extra2}</DetailRow>
              <DetailRow label="관련 공문">{selected.extra1}</DetailRow>
            </> : <>
              <DetailRow label="수퍼바이저">{selected.extra1}</DetailRow>
              <DetailRow label="진행시간">{selected.extra2}</DetailRow>
            </>}
            <TextBox grow title={meeting ? '협의 내용' : '주요 내용'}>{selected.content || <span style={{ color: 'var(--text-muted)' }}>적힌 내용이 없습니다.</span>}</TextBox>
            {selected.result && <TextBox title={meeting ? '회의 결과' : '업무 적용'} tint={{ tone: 'success' }}>{selected.result}</TextBox>}
            {selected.note && <TextBox title="비고">{selected.note}</TextBox>}
          </> : <EmptyDetail text="회의를 고르면 내용이 여기에 보여요." />}
        />
      </div>

      {adding && <AddCaseConfModal students={students} onClose={() => setAdding(false)} onSaved={load} />}
    </div>
  );
}

const statTh: React.CSSProperties = { ...thStyle, padding: 'var(--sp-4) var(--sp-6)', border: '1px solid var(--border)', fontSize: 'var(--fs-10)' };
