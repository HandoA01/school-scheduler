import React, { useEffect, useMemo, useState } from 'react';
import { auth } from '../firebase';
import { readData } from '../lib/storage';
import { CATEGORIES, isWelfare } from '../constants/program';
import type { ProgramRecord } from '../constants/program';
import type { Student } from '../types';
import PageTitle from '../components/ui/PageTitle';
import { TitleBar } from '../components/ui/TitleMark';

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
const cardS: React.CSSProperties = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-card, 10px)',
  boxShadow: 'var(--shadow-card, none)',
  padding: '12px 14px',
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

const StatRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <tr>
    <td style={{ ...thBase, width: '45%' }}>{label}</td>
    <td style={tdBase}>{value}</td>
  </tr>
);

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

  // 프로그램이 있는 카테고리 그룹
  const catGroups = useMemo(
    () => CATEGORIES
      .map(cat => ({ cat, progs: programs.filter(p => p.categoryId === cat.id) }))
      .filter(g => g.progs.length > 0),
    [programs],
  );
  const allProgs = useMemo(() => catGroups.flatMap(g => g.progs), [catGroups]);

  // 전체 참여 수 (모든 카테고리)
  const totalCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const prog of programs) {
      for (const sid of prog.participantStudentIds) {
        map.set(sid, (map.get(sid) ?? 0) + 1);
      }
    }
    return map;
  }, [programs]);

  const participatingIds = useMemo(
    () => new Set(allProgs.flatMap(p => p.participantStudentIds)),
    [allProgs],
  );

  const pct = (n: number, d: number) => d > 0 ? `${(n / d * 100).toFixed(1)}% (${n}/${d})` : '-';
  const stats = useMemo(() => {
    const total = enrolled.length;
    const part  = enrolled.filter(s => participatingIds.has(s.id)).length;
    const maleT = enrolled.filter(s => s.gender === '남').length;
    const maleP = enrolled.filter(s => s.gender === '남' && participatingIds.has(s.id)).length;
    const femT  = enrolled.filter(s => s.gender === '여').length;
    const femP  = enrolled.filter(s => s.gender === '여' && participatingIds.has(s.id)).length;
    return { total, part, maleT, maleP, femT, femP };
  }, [enrolled, participatingIds]);

  // sticky left 위치
  const stickyLefts = LEFT_COLS.reduce<number[]>((acc, _, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + LEFT_COLS[i - 1].w);
    return acc;
  }, []);

  const stickyTh = (i: number): React.CSSProperties => ({
    ...thBase,
    position: 'sticky',
    left: stickyLefts[i],
    zIndex: 3,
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

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
      불러오는 중...
    </div>
  );

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
      <PageTitle title="학생별 참여현황" breadcrumb={['사업관리', '학생별 참여현황']} />

      {/* 상단 통계 — 전체 한눈에 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16, marginBottom: 16, alignItems: 'stretch' }}>
        <div style={cardS}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><TitleBar>참여율</TitleBar></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <StatRow label="참여율(전체)" value={pct(stats.part, stats.total)} />
              <StatRow label="참여율(남)"   value={pct(stats.maleP, stats.maleT)} />
              <StatRow label="참여율(여)"   value={pct(stats.femP,  stats.femT)} />
            </tbody>
          </table>
        </div>
        <div style={cardS}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><TitleBar>구분별 현황</TitleBar></div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={thBase}>구분</th>
                {CATEGORIES.map(c => <th key={c.id} style={thBase}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {([
                ['P/G 개수', CATEGORIES.map(c => programs.filter(p => p.categoryId === c.id).length || '')],
                ['대상/일반', CATEGORIES.map(c => {
                  const ids = new Set(programs.filter(p => p.categoryId === c.id).flatMap(p => p.participantStudentIds));
                  if (!ids.size) return '';
                  const w = enrolled.filter(s => ids.has(s.id) && isWelfare(s)).length;
                  const r = enrolled.filter(s => ids.has(s.id) && !isWelfare(s)).length;
                  return `${w}/${r}`;
                })],
                ['성인', CATEGORIES.map(c =>
                  programs.filter(p => p.categoryId === c.id)
                    .reduce((s, p) => s + (p.adultParticipants?.length || 0), 0) || ''
                )],
              ] as [string, (string | number)[]][]).map(([label, vals]) => (
                <tr key={label}>
                  <td style={thBase}>{label}</td>
                  {vals.map((v, i) => <td key={i} style={tdBase}>{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 매트릭스 카드 */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 12px)', boxShadow: 'var(--shadow-card, none)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px' }}>
          <TitleBar>참여 현황</TitleBar>
        </div>

        <div style={{ overflowX: 'auto', padding: '0 14px 14px' }}>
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
                {/* 행1: 고정 열 (rowspan 4) + 카테고리 그룹 + 전체 참여 수 열 */}
                <tr>
                  {LEFT_COLS.map((col, i) => (
                    <th key={col.label} rowSpan={4} style={{ ...stickyTh(i), verticalAlign: 'middle', width: LEFT_COLS[i].w }}>
                      {col.label}
                    </th>
                  ))}
                  {catGroups.map(({ cat, progs }) => (
                    <th key={cat.id} colSpan={progs.length} style={{
                      ...thBase,
                      background: cat.bg,
                      color: cat.color,
                      fontWeight: 700,
                    }}>
                      {cat.label}
                    </th>
                  ))}
                  <th rowSpan={4} style={{ ...thBase, verticalAlign: 'middle', borderLeft: '2px solid var(--border)' }}>
                    전체<br />참여 수
                  </th>
                </tr>

                {/* 행2: 대상(학생) 수 */}
                <tr>
                  {catGroups.flatMap(({ cat, progs }) =>
                    progs.map(prog => {
                      const ids = new Set(prog.participantStudentIds);
                      const w = enrolled.filter(s => ids.has(s.id) && isWelfare(s)).length;
                      const r = enrolled.filter(s => ids.has(s.id) && !isWelfare(s)).length;
                      return (
                        <th key={prog.id} style={{ ...thBase, fontSize: 9 }}>
                          {ids.size > 0
                            ? <><span style={{ color: cat.color, fontWeight: 700 }}>대상 {w}</span> / 일반 {r}</>
                            : <span style={{ color: 'var(--border)' }}>-</span>}
                        </th>
                      );
                    })
                  )}
                </tr>

                {/* 행3: 성인 수 */}
                <tr>
                  {catGroups.flatMap(({ progs }) =>
                    progs.map(prog => {
                      const n = prog.adultParticipants?.length ?? 0;
                      return (
                        <th key={prog.id} style={{ ...thBase, fontSize: 9 }}>
                          {n > 0 ? `성인 ${n}` : <span style={{ color: 'var(--border)' }}>-</span>}
                        </th>
                      );
                    })
                  )}
                </tr>

                {/* 행4: 프로그램명 세로 */}
                <tr>
                  {catGroups.flatMap(({ progs }) =>
                    progs.map(prog => (
                      <th key={prog.id} style={{
                        ...thBase,
                        padding: '4px 2px',
                        verticalAlign: 'bottom',
                      }}>
                        <div style={{
                          writingMode: 'vertical-lr',
                          fontSize: 9,
                          whiteSpace: 'nowrap',
                          margin: '0 auto',
                        }}>
                          {prog.name}
                        </div>
                      </th>
                    ))
                  )}
                </tr>
              </thead>

              <tbody>
                {enrolled.map((s, idx) => {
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
