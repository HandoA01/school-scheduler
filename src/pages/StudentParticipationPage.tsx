import React, { useEffect, useMemo, useState } from 'react';
import { auth } from '../firebase';
import { readData } from '../lib/storage';
import { CATEGORIES, isWelfare } from '../constants/program';
import type { ProgramRecord } from '../constants/program';
import type { Student } from '../types';
import PageTitle from '../components/ui/PageTitle';
import { TitleBar } from '../components/ui/TitleMark';
import Select from '../components/ui/Select';
import { StatTable, StatFilterRow, FilterBar, FilterBreak, SearchBox, Labeled, filterSelect } from './bright/common';

const thBase: React.CSSProperties = {
  padding: '6px 8px',
  background: 'var(--surface-th)',
  border: '1px solid var(--border)',
  fontSize: 10,
  color: 'var(--text-muted)',
  fontWeight: 600,
  textAlign: 'center',
  whiteSpace: 'nowrap',
};
const tdBase: React.CSSProperties = {
  padding: '5px 6px',
  border: '1px solid var(--border)',
  fontSize: 10,
  textAlign: 'center',
  color: 'var(--text)',
  background: 'var(--surface)',
};

const LEFT_COLS = [
  { label: '순번', w: 36 },
  { label: '학년', w: 36 },
  { label: '반',   w: 36 },
  { label: '이름', w: 60 },
  { label: '성별', w: 36 },
  { label: '구분', w: 40 },
];

const CAT_COLOR: Record<string, string> = {
  'cat-program': '#3b5bdb',
  'cat-case':    '#e07b00',
  'cat-network': '#555f6d',
  'cat-support': '#7b1fa2',
};

// 참여 현황 표 머리 첫 줄 높이: 둘째 줄(프로그램명)이 이 아래에 붙어 같이 고정된다
const HEAD1_H = 28;
const ALL = [{ value: '', label: '전체' }];

const StudentParticipationPage: React.FC = () => {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    Promise.all([
      readData<ProgramRecord & { userId: string }>('programs.json'),
      readData<Student & { userId: string }>('students.json'),
    ]).then(([progs, studs]) => {
      setPrograms(progs.filter(p => p.userId === uid));
      setStudents(studs.filter(s => s.userId === uid || s.userId === ''));
      setLoading(false);
    });
  }, []);

  const enrolled = useMemo(
    () => [...students.filter(s => s.enrolled !== false)].sort((a, b) => {
      const g = Number(a.grade) - Number(b.grade);
      if (g !== 0) return g;
      const c = Number(a.cls) - Number(b.cls);
      if (c !== 0) return c;
      return Number(a.num) - Number(b.num);
    }),
    [students],
  );

  // 조건 검색: 프로그램은 학년도·분류로, 학생은 이름·학년·반·성별·구분·참여 여부로 거른다
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [catId, setCatId] = useState('');
  const [grade, setGrade] = useState('');
  const [cls, setCls] = useState('');
  const [gender, setGender] = useState('');
  const [target, setTarget] = useState('');
  const [part, setPart] = useState('');
  const years = useMemo(() => [...new Set(programs.map(p => p.year).filter(Boolean))].sort().reverse(), [programs]);
  const grades = useMemo(() => [...new Set(enrolled.map(s => String(s.grade ?? '')).filter(Boolean))], [enrolled]);
  const classes = useMemo(() => [...new Set(enrolled.filter(s => !grade || String(s.grade) === grade).map(s => String(s.cls ?? '')).filter(Boolean))]
    .sort((a, b) => Number(a) - Number(b)), [enrolled, grade]);
  const shownProgs = useMemo(() => programs.filter(p => (!year || p.year === year) && (!catId || p.categoryId === catId)), [programs, year, catId]);

  // 프로그램이 있는 카테고리 그룹
  const catGroups = useMemo(
    () => CATEGORIES
      .map(cat => ({ cat, progs: shownProgs.filter(p => p.categoryId === cat.id) }))
      .filter(g => g.progs.length > 0),
    [shownProgs],
  );
  const allProgs = useMemo(() => catGroups.flatMap(g => g.progs), [catGroups]);

  // 전체 참여 수 (보이는 프로그램 기준)
  const totalCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const prog of allProgs) {
      for (const sid of prog.participantStudentIds) {
        map.set(sid, (map.get(sid) ?? 0) + 1);
      }
    }
    return map;
  }, [allProgs]);

  const participatingIds = useMemo(
    () => new Set(allProgs.flatMap(p => p.participantStudentIds)),
    [allProgs],
  );

  const rows = useMemo(() => enrolled.filter(s => {
    const q = query.trim();
    if (q && !s.name?.includes(q)) return false;
    if (grade && String(s.grade) !== grade) return false;
    if (cls && String(s.cls) !== cls) return false;
    if (gender && s.gender !== gender) return false;
    if (target && (isWelfare(s) ? '대상' : '일반') !== target) return false;
    if (part && (participatingIds.has(s.id) ? '참여' : '미참여') !== part) return false;
    return true;
  }), [enrolled, query, grade, cls, gender, target, part, participatingIds]);

  // 참여율은 조건에 맞는 학생 기준
  const pct = (n: number, d: number) => d > 0 ? `${(n / d * 100).toFixed(1)}%` : '-';
  const stats = useMemo(() => {
    const total = rows.length;
    const part  = rows.filter(s => participatingIds.has(s.id)).length;
    const maleT = rows.filter(s => s.gender === '남').length;
    const maleP = rows.filter(s => s.gender === '남' && participatingIds.has(s.id)).length;
    const femT  = rows.filter(s => s.gender === '여').length;
    const femP  = rows.filter(s => s.gender === '여' && participatingIds.has(s.id)).length;
    return { total, part, maleT, maleP, femT, femP };
  }, [rows, participatingIds]);

  // sticky left 위치
  const stickyLefts = LEFT_COLS.reduce<number[]>((acc, _, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + LEFT_COLS[i - 1].w);
    return acc;
  }, []);

  const stickyTh = (i: number): React.CSSProperties => ({
    ...thBase,
    position: 'sticky',
    left: stickyLefts[i],
    top: 0,
    zIndex: 4,
    minWidth: LEFT_COLS[i].w,
    maxWidth: LEFT_COLS[i].w,
  });
  const stickyTd = (i: number, bg: string): React.CSSProperties => ({
    ...tdBase,
    position: 'sticky',
    left: stickyLefts[i],
    zIndex: 2,
    minWidth: LEFT_COLS[i].w,
    maxWidth: LEFT_COLS[i].w,
    background: bg,
  });

  const useVertical = allProgs.length > 6;

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
      불러오는 중...
    </div>
  );

  return (
    // 위 여백은 안쪽 칸으로: 스크롤 칸에 위 padding이 있으면 고정된 표 머리 위로 행이 비쳐 보인다
    <div style={{ flex: 1, overflowY: 'auto', padding: '0 28px 24px' }}>
      <div style={{ paddingTop: 24 }}><PageTitle title="학생별 참여현황" breadcrumb={['사업관리', '학생별 참여현황']} /></div>

      {/* 상단: 참여율 + 조건 검색 */}
      <div style={{ marginBottom: 12 }}>
        <StatFilterRow stats={<StatTable items={[
            { label: '참여 학생', value: `${stats.part}/${stats.total}명`, tint: { cat: 'program' } },
            { label: '참여율(전체)', value: pct(stats.part, stats.total), tint: { cat: 'counsel' } },
            { label: '참여율(남)', value: pct(stats.maleP, stats.maleT), tint: { cat: 'resource' } },
            { label: '참여율(여)', value: pct(stats.femP, stats.femT), tint: { cat: 'homevisit' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="학생 이름 검색" width={220} />
            <Labeled label="학년도"><Select value={year} onChange={setYear} style={filterSelect} options={[...ALL, ...years.map(y => ({ value: y, label: `${y}학년도` }))]} /></Labeled>
            <Labeled label="사업 분류"><Select value={catId} onChange={setCatId} style={filterSelect} options={[...ALL, ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))]} /></Labeled>
            <FilterBreak />
            <Labeled label="학년"><Select value={grade} onChange={v => { setGrade(v); setCls(''); }} style={filterSelect} options={[...ALL, ...grades.map(g => ({ value: g, label: `${g}학년` }))]} /></Labeled>
            <Labeled label="반"><Select value={cls} onChange={setCls} style={filterSelect} options={[...ALL, ...classes.map(c => ({ value: c, label: `${c}반` }))]} /></Labeled>
            <Labeled label="성별"><Select value={gender} onChange={setGender} style={filterSelect} options={[...ALL, { value: '남', label: '남' }, { value: '여', label: '여' }]} /></Labeled>
            <Labeled label="구분"><Select value={target} onChange={setTarget} style={filterSelect} options={[...ALL, { value: '대상', label: '대상' }, { value: '일반', label: '일반' }]} /></Labeled>
            <Labeled label="참여"><Select value={part} onChange={setPart} style={filterSelect} options={[...ALL, { value: '참여', label: '참여' }, { value: '미참여', label: '미참여' }]} /></Labeled>
          </FilterBar>
        </StatFilterRow>
      </div>

      {/* 매트릭스 카드 */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 12px)', boxShadow: 'var(--shadow-card, none)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px' }}>
          <TitleBar>참여 현황</TitleBar>
        </div>

        {/* 페이지가 스크롤돼도 표 머리(분류·프로그램명)가 위에 붙어 있게: 이 칸에는 overflow를 두지 않는다 */}
        <div style={{ padding: '0 14px 14px' }}>
          {!allProgs.length ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              등록된 프로그램이 없습니다.
            </div>
          ) : (
            <table style={{ borderCollapse: 'collapse', background: 'var(--surface)', width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                {LEFT_COLS.map((col, i) => <col key={i} style={{ width: col.w }} />)}
                {allProgs.map(p => <col key={p.id} />)}
                <col style={{ width: 48 }} />
              </colgroup>
              <thead>
                {/* 행1: 고정 열 (rowspan 2) + 카테고리 그룹 + 전체 참여 수 열 */}
                <tr>
                  {LEFT_COLS.map((col, i) => (
                    <th key={col.label} rowSpan={2} style={{ ...stickyTh(i), verticalAlign: 'middle', width: LEFT_COLS[i].w }}>
                      {col.label}
                    </th>
                  ))}
                  {catGroups.map(({ cat, progs }) => (
                    <th key={cat.id} colSpan={progs.length} style={{
                      ...thBase, position: 'sticky', top: 0, zIndex: 3, height: HEAD1_H, boxSizing: 'border-box',
                      background: cat.bg,
                      color: cat.color,
                      fontWeight: 700,
                    }}>
                      {cat.label}
                    </th>
                  ))}
                  <th rowSpan={2} style={{ ...thBase, position: 'sticky', top: 0, zIndex: 3, verticalAlign: 'middle', borderLeft: '2px solid var(--border)' }}>
                    전체<br />참여 수
                  </th>
                </tr>

                {/* 행2: 프로그램명 세로/가로 */}
                <tr>
                  {catGroups.flatMap(({ progs }) =>
                    progs.map(prog => (
                      <th key={prog.id} title={prog.name} style={{
                        ...thBase, position: 'sticky', top: HEAD1_H, zIndex: 3,
                        padding: '4px 2px',
                        verticalAlign: 'bottom',
                      }}>
                        {useVertical ? (
                          <div style={{
                            writingMode: 'vertical-lr',
                            fontSize: 9,
                            whiteSpace: 'nowrap',
                            maxHeight: 72,
                            overflow: 'hidden',
                            margin: '0 auto',
                          }}>
                            {prog.name}
                          </div>
                        ) : (
                          <div style={{
                            fontSize: 9,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '100%',
                            textAlign: 'center',
                          }}>
                            {prog.name}
                          </div>
                        )}
                      </th>
                    ))
                  )}
                </tr>
              </thead>

              <tbody>
                {rows.map((s, idx) => {
                  const target     = isWelfare(s) ? '대상' : '일반';
                  const bg         = idx % 2 === 0 ? 'var(--surface)' : 'var(--surface-th)';
                  const totalCount = totalCountMap.get(s.id) ?? 0;

                  return (
                    <tr key={s.id}>
                      <td style={stickyTd(0, bg)}>{idx + 1}</td>
                      <td style={stickyTd(1, bg)}>{s.grade}</td>
                      <td style={stickyTd(2, bg)}>{s.cls}</td>
                      <td style={{ ...stickyTd(3, bg), textAlign: 'left', paddingLeft: 8, fontWeight: 500 }}>{s.name}</td>
                      <td style={{ ...stickyTd(4, bg), color: 'var(--text-muted)' }}>{s.gender}</td>
                      <td style={{
                        ...stickyTd(5, bg),
                        fontWeight: target === '대상' ? 600 : 400,
                        color: target === '대상' ? CAT_COLOR['cat-program'] : 'var(--text-muted)',
                      }}>
                        {target}
                      </td>

                      {catGroups.flatMap(({ cat, progs }) =>
                        progs.map(prog => {
                          const participating = prog.participantStudentIds.includes(s.id);
                          return (
                            <td key={prog.id} style={{
                              ...tdBase,
                              background: participating ? cat.bg : bg,
                              minWidth: 36,
                              maxWidth: 36,
                            }}>
                              {participating && (
                                <span style={{ fontSize: 11, color: cat.color, fontWeight: 700 }}>●</span>
                              )}
                            </td>
                          );
                        })
                      )}

                      <td style={{
                        ...tdBase,
                        background: bg,
                        fontWeight: totalCount > 0 ? 700 : 400,
                        color: totalCount > 0 ? 'var(--text)' : 'var(--text-muted)',
                        borderLeft: '2px solid var(--border)',
                      }}>
                        {totalCount || ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentParticipationPage;
