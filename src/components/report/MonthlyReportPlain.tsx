// 기본 모드 월 실적표: 표 형식 공문서 모양 (컬러 모드는 MonthlyReport.tsx의 카드형 디자인)
import React from 'react';
import { C_BORDER, C_ALT, thS, tdS, EmptyTd, SectionTitle, PdfSaveButton, type ReportProps } from './reportUtils';
import { useStudentStats } from '../../lib/studentStats';
import { useReportData, COUNCIL_MAJORS, type PeriodCounts } from '../../lib/reportData';
import { CATEGORIES } from '../../constants/program';

const numTd = (n: number | string, extra?: React.CSSProperties) => <td style={tdS(extra)}>{n}</td>;

// 비고 칸: 기록에서 자동으로 채운 줄들
const NoteBox: React.FC<{ width: number; lines: React.ReactNode[] }> = ({ width, lines }) => (
  <div className="note-box" style={{ width, flexShrink: 0, display: 'flex', flexDirection: 'column', alignSelf: 'stretch' }}>
    <div style={thS({ display: 'block', borderLeft: `1px solid ${C_BORDER}` })}>비고</div>
    <div style={{ border: `1px solid ${C_BORDER}`, borderTop: 'none', flex: 1, padding: 6, fontSize: 10, lineHeight: 1.6 }}>
      {lines.length ? lines.map((l, i) => <div key={i}>{l}</div>) : '—'}
    </div>
  </div>
);

export const MonthlyReportPlain: React.FC<ReportProps> = ({ schoolName, teacherName, dateRange }) => {
  const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
  const stat = useStudentStats();
  const rd = useReportData(dateRange);
  const d = rd.detail;
  const caseTotal = rd.case.프로그램연계 + rd.case.복지사 + rd.case.기관연계;
  // 사례관리 운영현황 한 줄 — 대상 인원은 학생에게 지정된 관리유형(현재 재학생), 나머지는 기간 안의 기록 수
  const caseCells = (p: PeriodCounts) => [
    caseTotal, rd.case.프로그램연계, rd.case.복지사, rd.case.기관연계,
    p.상담, p.가정방문, null, p.교내사례회의, p.통합사례회의, p.수퍼비전, p.연수,
  ].map((v, i) => v === null ? <EmptyTd key={i} /> : <React.Fragment key={i}>{numTd(v)}</React.Fragment>);
  const networkCells = (p: PeriodCounts) => (['소위원회', '기타협의회', '기관장협의회', '지역협의회', '공동사업협의회', '공동추진', '단순연계'] as const)
    .map(k => <React.Fragment key={k}>{numTd(p.협의회[k])}</React.Fragment>);

  const isSameMonth = startMonth === endMonth && startYear === endYear;
  const periodLabel = isSameMonth
    ? `${startYear}학년도 ${startMonth}월`
    : `${startYear}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')} ~ ${endYear}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;
  const monthLabel = `${startMonth}월`;

  // 네트워크 비고: 협의회 회의명 + 자원연계 내용 (컬러 모드 카드와 같은 내용)
  const networkNotes: React.ReactNode[] = [
    ...COUNCIL_MAJORS.filter(m => d.councils[m].count).map(m => {
      const c = d.councils[m];
      return <><b>({m})</b> {c.middles.map(([k, n]) => n > 1 ? `${k} ${n}회` : k).join(', ')}{c.topics.length > 0 && `, ${c.topics.slice(0, 2).join(', ')}`}</>;
    }),
    ...(d.resource.byCat.length ? [<><b>(자원연계)</b> {d.resource.byCat.map(([k, n]) => `${k} ${n}건`).join(' / ')}</>] : []),
    ...d.resource.items.map(x => `· ${x}`),
  ];
  // 프로그램 비고: 기간 안에 진행한 프로그램의 활동내용
  const programNotes: React.ReactNode[] = d.programs.filter(p => p.activity).map(p => <><b>{p.name}</b>: {p.activity}</>);

  return (
    <div className="monthly-plain" style={{ padding: '0 0 40px', position: 'relative' }}>
      <PdfSaveButton />
      {/* PDF: A4 세로 용지, 표 글자는 10pt 이상. 줄 높이를 글자에 맞춰 줄이고 비고 칸은 비율 폭으로 */}
      <style>{`
        @page { size: A4 portrait; margin: 10mm; }
        @media print {
          .monthly-plain { padding: 0 !important; }
          .monthly-plain th, .monthly-plain td, .monthly-plain td *, .monthly-plain .note-box * , .monthly-plain .author { font-size: 10pt !important; }
          .monthly-plain th, .monthly-plain td { padding: 3px 3px !important; height: 24px !important; line-height: 1.3 !important; }
          .monthly-plain h2 { font-size: 14pt !important; margin-bottom: 8px !important; }
          .monthly-plain .note-box { width: 22% !important; }
          .monthly-plain .sec > div { margin: 10px 0 5px !important; }
          .monthly-plain .author { margin-top: 6px !important; }
          .monthly-plain .note-box > div:last-child { padding: 4px !important; }
        }
      `}</style>

      <div style={{ background: 'var(--surface)', fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif" }}>
        <h2 style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, margin: '0 0 20px' }}>
          {periodLabel} {schoolName} 실적보고서
        </h2>

        {/* 1. 학생 현황 */}
        <div className="sec"><SectionTitle>1. 학생 현황</SectionTitle></div>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 52 }} /><col /><col /><col /><col />
            <col /><col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={thS()}>전교생</th>
              <th colSpan={2} style={thS()}>남학생</th>
              <th colSpan={2} style={thS()}>여학생</th>
              <th rowSpan={2} style={thS()}>{'총 우선지원\n학생 수'}</th>
              <th colSpan={4} style={thS()}>{startYear}학년도 교육복지우선지원사업 학생현황</th>
              <th colSpan={2} style={thS()}>집중발굴 대상</th>
            </tr>
            <tr>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>일반</th><th style={thS()}>우선지원</th>
              <th style={thS()}>{'기초\n생활수급'}</th>
              <th style={thS()}>{'법정\n한부모'}</th>
              <th style={thS()}>{'법정\n차상위'}</th>
              <th style={thS()}>{'중위소득\n60%이하'}</th>
              <th style={thS()}>{'학교장\n추천'}</th>
              <th style={thS()}>{'잠재적\n지원대상'}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {numTd(stat.total, { height: 40 })}
              {numTd(stat.남일반, { height: 40 })}
              {numTd(stat.남우선, { height: 40 })}
              {numTd(stat.여일반, { height: 40 })}
              {numTd(stat.여우선, { height: 40 })}
              <td style={tdS({ height: 40 })}>
                {stat.계}
                <br />
                <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                  ({stat.total ? (stat.계 / stat.total * 100).toFixed(1) : '0.0'}%)
                </span>
              </td>
              {numTd(stat.기초, { height: 40 })}
              {numTd(stat.한부모, { height: 40 })}
              {numTd(stat.차상위, { height: 40 })}
              {numTd(stat.중위60, { height: 40 })}
              {numTd(stat.학교장, { height: 40 })}
              {numTd(stat.잠재적지원대상, { height: 40 })}
            </tr>
          </tbody>
        </table>

        {/* 2. 사례관리 운영현황 */}
        <div className="sec"><SectionTitle>2. 사례관리 운영현황</SectionTitle></div>
        <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 48 }} /><col style={{ width: 62 }} />
            <col /><col /><col /><col /><col /><col /><col /><col /><col /><col />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={3} style={thS()}>구분</th>
              <th rowSpan={3} style={thS()}>{'사례관리\n대상 총계'}</th>
              <th colSpan={3} style={thS()}>사례관리 대상</th>
              <th colSpan={3} style={thS()}>상담 및 가정방문</th>
              <th colSpan={3} style={thS()}>사례회의(횟수)</th>
              <th rowSpan={3} style={thS()}>연수(교육)</th>
            </tr>
            <tr>
              <th rowSpan={2} style={thS()}>{'프로그램\n연계형'}</th>
              <th colSpan={2} style={thS()}>집중(위기)형</th>
              <th rowSpan={2} style={thS()}>상담</th>
              <th colSpan={2} style={thS()}>가정방문</th>
              <th rowSpan={2} style={thS()}>교내사례회의</th>
              <th rowSpan={2} style={thS()}>통합사례회의</th>
              <th rowSpan={2} style={thS()}>수퍼비전</th>
            </tr>
            <tr>
              <th style={thS()}>복지사</th><th style={thS()}>기관연계</th>
              <th style={thS()}>복지사</th><th style={thS()}>교사</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={tdS({ background: C_ALT, fontWeight: 700 })}>{monthLabel}</td>
              {caseCells(rd.month)}
            </tr>
            <tr>
              <td style={tdS({ background: C_ALT, fontWeight: 700 })}>누계</td>
              {caseCells(rd.total)}
            </tr>
          </tbody>
        </table>

        {/* 3. 네트워크 현황 */}
        <div className="sec"><SectionTitle>3. 네트워크 현황</SectionTitle></div>
        <div style={{ display: 'flex', alignItems: 'stretch' }}>
          <table style={{ borderCollapse: 'collapse', flex: 1, tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 48 }} /><col /><col /><col /><col /><col /><col /><col /><col /><col />
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2} style={thS()}>구분</th>
                <th colSpan={2} style={thS()}>교내협의회</th>
                <th colSpan={2} style={thS()}>교외협의회</th>
                <th colSpan={2} style={thS()}>공동사업</th>
                <th rowSpan={2} style={thS()}>{'단순연계\n(인적)'}</th>
                <th colSpan={2} rowSpan={2} style={thS()}>{'자원연계\n(금전, 물품 등)'}</th>
              </tr>
              <tr>
                <th style={thS()}>소위원회</th><th style={thS()}>기타 협의회</th>
                <th style={thS()}>{'기관장\n협의회'}</th><th style={thS()}>{'지역\n협의회'}</th>
                <th style={thS()}>{'공동사업\n협의회'}</th><th style={thS()}>공동추진</th>
              </tr>
            </thead>
            <tbody>
              {([[monthLabel, rd.month], ['누계', rd.total]] as const).map(([label, p]) => (
                <tr key={label}>
                  <td style={tdS({ background: C_ALT, fontWeight: 700 })}>{label}</td>
                  {networkCells(p)}
                  <td style={tdS()}>{p.자원연계건} / {p.자원연계명}</td>
                  <td style={tdS()}>{p.자원연계만원}만원</td>
                </tr>
              ))}
            </tbody>
          </table>
          <NoteBox width={220} lines={networkNotes} />
        </div>

        {/* 4. 프로그램 및 예산사용 현황 */}
        <div className="sec"><SectionTitle>4. 프로그램 및 예산사용 현황</SectionTitle></div>
        <div style={{ display: 'flex', alignItems: 'stretch' }}>
          <table style={{ borderCollapse: 'collapse', flex: 1, tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 40 }} /><col style={{ width: 110 }} />
              <col /><col /><col /><col /><col /><col />
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2} style={thS()}>영역</th>
                <th rowSpan={2} style={thS()}>프로그램명</th>
                <th colSpan={2} style={thS()}>참여자(명)</th>
                <th colSpan={3} style={thS()}>예산</th>
                <th rowSpan={2} style={thS()}>잔액</th>
              </tr>
              <tr>
                <th style={thS()}>{'연간\n누적'}</th><th style={thS()}>{'당월\n누적'}</th>
                <th style={thS()}>예산</th><th style={thS()}>집행률</th><th style={thS()}>{'당월\n지출'}</th>
              </tr>
            </thead>
            <tbody>
              {(['프로그램', '사례관리', '네트워크'] as const).map((label, li) => {
                const progs = rd.programs[CATEGORIES[li].id as 'cat-program' | 'cat-case' | 'cat-network'];
                const count = Math.max(li === 2 ? 3 : 5, progs.length);
                return Array.from({ length: count }, (_, i) => { const p = progs[i]; return (
                  <tr key={`${label}-${i}`}>
                    {i === 0 && (
                      <td rowSpan={count} style={tdS({ background: C_ALT, fontWeight: 600 })}>{label}</td>
                    )}
                    {p ? (<>
                      {numTd(p.name, { height: 34, textAlign: 'left' })}
                      {numTd(p.people || '', { height: 34 })}
                      {numTd(p.monthPeople || '', { height: 34 })}
                      {numTd(p.budget ? p.budget.toLocaleString() : '', { height: 34 })}
                      {numTd(p.budget ? `${Math.round(p.spent / p.budget * 100)}%` : '', { height: 34 })}
                      {numTd(p.monthSpent ? p.monthSpent.toLocaleString() : '', { height: 34 })}
                      {numTd(p.budget ? (p.budget - p.spent).toLocaleString() : '', { height: 34 })}
                    </>) : Array.from({ length: 7 }, (__, c) => <EmptyTd key={c} h={34} />)}
                  </tr>
                ); });
              })}
            </tbody>
          </table>
          <NoteBox width={260} lines={programNotes} />
        </div>

        <div className="author" style={{ textAlign: 'right', marginTop: 20, fontSize: 11, color: 'var(--text-muted)' }}>
          작성자: {teacherName} 선생님
        </div>
      </div>
    </div>
  );
};
