import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TitleBar } from '../components/ui/TitleMark';
import { currentSchoolYear, schoolYearRange } from '../lib/schoolYear';
import type { DateRange, Student } from '../types';
import { CATEGORIES, isWelfare, getComputedStatus, isWholeSchool, participantIdsOf } from '../constants/program';
import type { ProgramRecord } from '../constants/program';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import RangePicker from '../components/ui/RangePicker';
import { CheckBtn } from '../components/search/SearchControls';
import LabelBox from '../components/ui/LabelBox';
import { useListKeys } from './bright/common';

interface Props {
  programs: ProgramRecord[];
  students: Student[];
  onSelectProgram: (id: string) => void;
  onCopyProgram: (sourceIds: string[], year: string) => void;
}

// 사업 총괄표 상단의 "복사" — 보고 있는 년도의 프로그램들을 골라(다중/전체 선택)
// 지정한 년도로 한꺼번에 복제한다.
const CopyProgramButton: React.FC<{
  candidates: ProgramRecord[];
  viewYear: number;
  defaultYear: number;
  onCopy: (ids: string[], year: string) => void;
}> = ({ candidates, viewYear, defaultYear, onCopy }) => {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [year, setYear] = useState(String(defaultYear));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  useEffect(() => { if (open) { setYear(String(defaultYear)); setChecked(new Set()); } }, [open, defaultYear]);

  const catLabel = (id: string) => CATEGORIES.find(c => c.id === id)?.label ?? '';
  const allChecked = candidates.length > 0 && checked.size === candidates.length;
  const toggleAll = () => setChecked(allChecked ? new Set() : new Set(candidates.map(p => p.id)));
  const toggle = (id: string) => setChecked(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const submit = () => {
    if (checked.size === 0 || !year.trim()) return;
    onCopy([...checked], year.trim());
    setOpen(false);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <ActionButton variant="secondary" onClick={() => setOpen(o => !o)}>복사</ActionButton>
      {open && (
        <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 6, zIndex: 200, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: '0 6px 24px rgba(0,0,0,0.13)', padding: 14, width: 300 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>프로그램 복사 · {viewYear}년</div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9.5, fontWeight: 700, color: 'var(--text)', padding: '4px 0', borderBottom: '1px solid #EEE', marginBottom: 4, cursor: candidates.length ? 'pointer' : 'default' }}>
            <input type="checkbox" checked={allChecked} onChange={toggleAll} disabled={candidates.length === 0} style={{ accentColor: 'var(--primary)' }} />
            전체 선택
          </label>

          <div style={{ maxHeight: 200, overflowY: 'auto', margin: '4px 0 10px' }}>
            {candidates.length === 0 ? (
              <div style={{ fontSize: 9.5, color: 'var(--text-muted)', padding: '10px 2px' }}>{viewYear}년 프로그램이 없습니다.</div>
            ) : candidates.map(p => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 9.5, padding: '4px 0', cursor: 'pointer' }}>
                <input type="checkbox" checked={checked.has(p.id)} onChange={() => toggle(p.id)} style={{ accentColor: 'var(--primary)' }} />
                <span style={{ color: 'var(--text-muted)' }}>[{catLabel(p.categoryId)}]</span> {p.name}
              </label>
            ))}
          </div>

          <label style={{ fontSize: 9, color: 'var(--text-muted)' }}>복사본 년도</label>
          <input value={year} inputMode="numeric" onChange={e => setYear(e.target.value.replace(/[^0-9]/g, ''))}
            style={{ width: '100%', margin: '4px 0 12px', padding: '7px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 10, fontFamily: 'inherit', outline: 'none' }} />
          <ActionButton variant="primary" onClick={submit} disabled={checked.size === 0 || !year.trim()} style={{ width: '100%', justifyContent: 'center' }}>
            복사{checked.size > 0 ? ` (${checked.size})` : ''}
          </ActionButton>
          <div style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 8, lineHeight: 1.5 }}>
            프로그램명·구분·운영회기·메모·예산만 복사됩니다.
          </div>
        </div>
      )}
    </div>
  );
};

const ovTh: React.CSSProperties = {
  padding: '8px 12px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, textAlign: 'center',
};
const ovTd: React.CSSProperties = {
  padding: '8px 12px', border: '1px solid var(--border)',
  fontSize: 11, textAlign: 'center', color: 'var(--text)', background: 'var(--surface)',
};

const parseDate = (s: string): Date | null => {
  const cleaned = s.trim().replace(/\./g, '-');
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? null : d;
};

const ProgramOverview: React.FC<Props> = ({ programs, students, onSelectProgram, onCopyProgram }) => {
  const ovMonth = (new Date().getMonth() + 1).toString();
  const curYear = currentSchoolYear();
  const filterCats: Record<string, boolean> = { '프로그램': true, '사례관리': true, '네트워크': true, '운영지원': true };
  // 종료된 프로그램도 언제든 볼 수 있어야 해서 기본은 모두 켜 두고, 참여율 아래에서 골라 본다
  const [filterStatus, setFilterStatus] = useState<Record<string, boolean>>({ '진행중': true, '계획중': true, '종료': true });
  const [periodRange, setPeriodRange] = useState<DateRange | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // 기간이 잡혀 있으면 그 시작연도가 "보고 있는 년도". 복사 후보 목록은 이 년도의 프로그램만.
  const viewYear = periodRange?.startYear ?? curYear;
  const copyCandidates = useMemo(
    () => periodRange ? programs.filter(p => String(p.year) === String(viewYear)) : programs,
    [programs, periodRange, viewYear],
  );
  const rangeForPicker: DateRange = periodRange ?? schoolYearRange(curYear);

  const catPrograms = (catId: string) => programs.filter(p => p.categoryId === catId);

  const enrolledStudents = useMemo(() => students.filter(s => s.enrolled !== false), [students]);
  // 학생현황에서 지운 학생은 참여자 목록에 id만 남는다: 인원에서 뺀다
  const known = useMemo(() => new Set(students.map(s => s.id)), [students]);
  const people = (p: ProgramRecord) => participantIdsOf(p, students).filter(id => known.has(id)).length;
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
      if (!cat || !filterCats[cat.label] || !filterStatus[getComputedStatus(p.operationPeriod)]) return false;
      if (periodRange) {
        const rangeFrom = new Date(periodRange.startYear, periodRange.startMonth - 1, periodRange.startDay);
        const rangeTo = new Date(periodRange.endYear, periodRange.endMonth - 1, periodRange.endDay);
        const parts = (p.operationPeriod || '').split('~').map(s => s.trim());
        const progStart = parseDate(parts[0] || '');
        const progEnd = parts[1] ? parseDate(parts[1]) : progStart;
        if (!progStart) return true; // 운영기간이 비어 있으면 날짜 범위와 상관없이 보여준다
        if (progEnd && progEnd < rangeFrom) return false;
        if (progStart > rangeTo) return false;
      }
      return true;
    }), [programs, filterCats, filterStatus, periodRange]);

  // ↑↓로 줄을 옮기고 Enter로 그 프로그램 상세를 연다 (표에 보이는 순서: 구분별)
  const rowIds = CATEGORIES.flatMap(cat => filteredProgs.filter(p => p.categoryId === cat.id).map(p => p.id));
  const cursorId = useListKeys(rowIds, undefined, onSelectProgram, { enabled: !pickerOpen, pageSize: Math.max(1, rowIds.length), onPage: () => {} });

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
      <PageTitle title="사업 총괄표" breadcrumb={['사업관리', '사업 총괄표']}
        actions={
          <>
            <CopyProgramButton candidates={copyCandidates} viewYear={viewYear} defaultYear={viewYear + 1} onCopy={onCopyProgram} />
            <RangePicker dateRange={rangeForPicker} onChange={setPeriodRange} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
          </>
        } />

      {/* 참여율 + 구분별 현황 (1:2 비율) */}
      <div data-tour="program-overview-stats" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 16, marginBottom: 16, alignItems: 'stretch' }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <TitleBar>참여율</TitleBar>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--surface)' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
            <LabelBox>상태</LabelBox>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {([['진행중', '진행중'], ['계획중', '예정'], ['종료', '종료']] as const).map(([key, label]) => (
                <CheckBtn key={key} active={filterStatus[key]} onClick={() => setFilterStatus(p => ({ ...p, [key]: !p[key] }))}>{label}</CheckBtn>
              ))}
            </div>
          </div>
        </div>

        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)', padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <TitleBar>구분별 현황</TitleBar>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--surface)' }}>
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
      <div data-tour="program-overview-list" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 12px)', boxShadow: 'var(--shadow-card, none)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px' }}>
          <TitleBar>프로그램 목록</TitleBar>
        </div>
        <div style={{ padding: '0 14px 14px' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--surface)' }}>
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
                      <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 600, background: cat.bg, color: cat.color }}>{cat.label}</span>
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
                  <tr key={prog.id} data-active={cursorId === prog.id || undefined} onClick={() => onSelectProgram(prog.id)} style={{ cursor: 'pointer', outline: cursorId === prog.id ? '2px solid var(--primary)' : undefined, outlineOffset: -2 }}>
                    {pi === 0 && (
                      <td rowSpan={progs.length} style={{ ...ovTd, textAlign: 'center', verticalAlign: 'middle' }}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 10, fontWeight: 600, background: cat.bg, color: cat.color }}>{cat.label}</span>
                      </td>
                    )}
                    <td style={{ ...ovTd, textAlign: 'left' }}>{prog.name}</td>
                    <td style={ovTd}>{isWholeSchool(prog) ? '전교생' : people(prog) || ''}</td>
                    <td style={ovTd}>{curExp ? (isWholeSchool(prog) ? '전교생' : people(prog)) : ''}</td>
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
