import React, { useMemo } from 'react';
import type { Student } from '../types';
import { CATEGORIES, isWelfare, getComputedStatus } from '../constants/program';
import type { ProgramRecord } from '../constants/program';
import PageTitle from '../components/PageTitle';

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  onSelectProgram: (id: string) => void;
  onOpenDetail: () => void;
}

const ovTh: React.CSSProperties = {
  padding: '8px 12px', background: '#F4F6FA', border: '1px solid #E7E7ED',
  fontSize: 14, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const ovTd: React.CSSProperties = {
  padding: '8px 12px', border: '1px solid #E7E7ED',
  fontSize: 14, textAlign: 'center', color: 'var(--text)', background: '#fff',
};

const ProgramOverview: React.FC<Props> = ({ programs, students, onSelectProgram, onOpenDetail }) => {
  const ovMonth = (new Date().getMonth() + 1).toString();
  const filterCats: Record<string, boolean> = { '프로그램': true, '사례관리': true, '네트워크': true, '운영지원': true };
  const filterStatus: Record<string, boolean> = { '진행중': true, '계획중': true, '종료': false };

  const catPrograms = (catId: string) => programs.filter(p => p.categoryId === catId);

  const enrolledStudents = useMemo(() => students.filter(s => s.enrolled !== false), [students]);
  const participatingIds = useMemo(() => new Set(programs.flatMap(p => p.participantStudentIds)), [programs]);
  const ovStats = useMemo(() => {
    const total = enrolledStudents.length;
    const part  = enrolledStudents.filter(s => participatingIds.has(s.id)).length;
    const maleT = enrolledStudents.filter(s => s.gender === '남').length;
    const maleP = enrolledStudents.filter(s => s.gender === '남' && participatingIds.has(s.id)).length;
    const femT  = enrolledStudents.filter(s => s.gender === '여').length;
    const femP  = enrolledStudents.filter(s => s.gender === '여' && participatingIds.has(s.id)).length;
    return { total, part, maleT, maleP, femT, femP };
  }, [enrolledStudents, participatingIds]);

  const pct = (n: number, d: number) => d > 0 ? `${(n / d * 100).toFixed(1)}% (${d}/${n})` : '-';

  const filteredProgs = useMemo(() =>
    programs.filter(p => {
      const cat = CATEGORIES.find(c => c.id === p.categoryId);
      return cat && filterCats[cat.label] && filterStatus[getComputedStatus(p.operationPeriod)];
    }), [programs, filterCats, filterStatus]);

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
      <PageTitle title="프로그램 관리" breadcrumb={['프로그램', '프로그램 관리']}
        extra={
          <button onClick={onOpenDetail}
            style={{ marginLeft: 14, background: 'none', border: 'none', padding: 0, fontSize: 14, color: 'var(--text-muted)', cursor: 'pointer', fontFamily: 'inherit' }}
            onMouseEnter={e => (e.currentTarget as HTMLButtonElement).style.color = '#2A6EF0'}
            onMouseLeave={e => (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'}>
            프로그램 상세정보
          </button>
        } />

      {/* 참여율 + 구분별 현황 (1:2 비율) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16, marginBottom: 16, alignItems: 'start' }}>
        <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700 }}>참여율</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
            <tbody>
              {([
                ['참여율(전체)', pct(ovStats.part, ovStats.total)],
                ['참여율(남)',   pct(ovStats.maleP, ovStats.maleT)],
                ['참여율(여)',   pct(ovStats.femP,  ovStats.femT)],
              ] as [string, string][]).map(([label, val]) => (
                <tr key={label}>
                  <td style={{ ...ovTh, width: '45%' }}>{label}</td>
                  <td style={ovTd}>{val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700 }}>구분별 현황</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
            <thead>
              <tr>
                <th style={ovTh}>구분</th>
                {CATEGORIES.map(c => <th key={c.id} style={ovTh}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {([
                ['P/G 개수', CATEGORIES.map(c => catPrograms(c.id).length || '')],
                ['대상/일반', CATEGORIES.map(c => {
                  const ids = new Set(catPrograms(c.id).flatMap(p => p.participantStudentIds));
                  const w = students.filter(s => ids.has(s.id) && isWelfare(s)).length;
                  const r = students.filter(s => ids.has(s.id) && !isWelfare(s)).length;
                  return ids.size > 0 ? `${w}/${r}` : '';
                })],
                ['성인', CATEGORIES.map(c => {
                  const n = catPrograms(c.id).reduce((s, p) => s + (p.adultParticipants?.length || 0), 0);
                  return n || '';
                })],
              ] as [string, (string | number)[]][]).map(([label, vals]) => (
                <tr key={label}>
                  <td style={ovTh}>{label}</td>
                  {(vals as (string | number)[]).map((v, i) => <td key={i} style={ovTd}>{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 프로그램 목록 표: 별도 흰 바탕 카드 */}
      <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px' }}>
          <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
          <span style={{ fontSize: 16, fontWeight: 700 }}>프로그램 목록</span>
        </div>
        <div style={{ padding: '0 14px 14px' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
        <thead>
          <tr>
            <th style={{ ...ovTh, width: 90 }} rowSpan={2}>구분</th>
              <th style={ovTh} rowSpan={2}>프로그램명</th>
              <th style={ovTh} colSpan={2}>참여학생수</th>
              <th style={{ ...ovTh, width: 130 }} rowSpan={2}>예산(총액)<br />단위 : 천원</th>
              <th style={ovTh} rowSpan={2}>집행률</th>
              <th style={ovTh} rowSpan={2}>당월집행</th>
              <th style={ovTh} rowSpan={2}>잔액</th>
              <th style={ovTh} colSpan={2}>첨부파일</th>
            </tr>
            <tr>
              <th style={ovTh}>합계</th>
              <th style={ovTh}>당월</th>
              <th style={ovTh}>계획서</th>
              <th style={ovTh}>결과보고서</th>
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map(cat => {
              if (!filterCats[cat.label]) return null;
              const progs = filteredProgs.filter(p => p.categoryId === cat.id);
              if (progs.length === 0) {
                return (
                  <tr key={`${cat.id}-empty`}>
                    <td style={{ ...ovTd, textAlign: 'center' }}>
                      <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 13, fontWeight: 600, background: cat.bg, color: cat.color }}>{cat.label}</span>
                    </td>
                    {Array.from({ length: 9 }, (_, i) => <td key={i} style={{ ...ovTd, height: 38 }} />)}
                  </tr>
                );
              }
              return progs.map((prog, pi) => {
                const bNum  = parseFloat(prog.budget || '0') || 0;
                const spent = Object.values(prog.monthlyExpenses).reduce((s, v) => s + (parseFloat(v) || 0), 0);
                const rate  = bNum > 0 ? `${Math.round(spent / bNum * 100)}%` : '';
                const bal   = bNum > 0 ? (bNum - spent).toLocaleString() : '';
                const curExp = prog.monthlyExpenses[ovMonth] || '';
                const curExpFmt = curExp ? Number(curExp).toLocaleString() : '';
                return (
                  <tr key={prog.id} onClick={() => onSelectProgram(prog.id)} style={{ cursor: 'pointer' }}>
                    {pi === 0 && (
                      <td rowSpan={progs.length} style={{ ...ovTd, textAlign: 'center', verticalAlign: 'middle' }}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 13, fontWeight: 600, background: cat.bg, color: cat.color }}>{cat.label}</span>
                      </td>
                    )}
                    <td style={{ ...ovTd, textAlign: 'left' }}>{prog.name}</td>
                    <td style={ovTd}>{prog.participantStudentIds.length || ''}</td>
                    <td style={ovTd}>{curExp ? prog.participantStudentIds.length : ''}</td>
                    <td style={ovTd}>{bNum ? bNum.toLocaleString() : ''}</td>
                    <td style={ovTd}>{rate}</td>
                    <td style={ovTd}>{curExpFmt}</td>
                    <td style={ovTd}>{bal}</td>
                    <td style={ovTd} />
                    <td style={ovTd} />
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};

export default ProgramOverview;
