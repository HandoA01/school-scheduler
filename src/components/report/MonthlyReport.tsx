import React, { createContext, useContext } from 'react';
import { PdfSaveButton, C_HEADER, C_BORDER, type ReportProps } from './reportUtils';
import { TitleBar } from '../ui/TitleMark';
import { useTheme } from '../../store/themeStore';
import { useStudentStats } from '../../lib/studentStats';
import { useReportData } from '../../lib/reportData';

// 이전 표 형식 월 실적표는 MonthlyReport.legacy.tsx에 주석으로 보관한다.
// 인쇄물이라 테마와 상관없이 밝은 바탕에 고정 색을 쓴다.
const FONT = "'Malgun Gothic','Apple SD Gothic Neo',sans-serif";
const INK = '#1f2937';
const MUTED = '#6b7280';
const LINE = '#e5e7eb';

const THEMES = {
  blue:   { main: '#2563eb', soft: '#eff6ff', line: '#bfdbfe' },
  green:  { main: '#16a34a', soft: '#f0fdf4', line: '#bbf7d0' },
  purple: { main: '#7c3aed', soft: '#f5f3ff', line: '#ddd6fe' },
  orange: { main: '#ea580c', soft: '#fff7ed', line: '#fed7aa' },
};
type Theme = (typeof THEMES)[keyof typeof THEMES];
// 기본 모드는 연 실적보고서처럼 공문서 모양: 색 상자 없이 연 실적표 표 머리색·테두리만 쓴다 (컬러 모드는 위 THEMES)
const PLAIN: Theme = { main: 'var(--text)', soft: C_HEADER, line: C_BORDER };
const PlainCtx = createContext(false);
const usePlain = () => useContext(PlainCtx);

// 같은 보고서를 화면용(넓게)과 PDF용(A4 세로 용지)으로 두 번 그린다. v(화면값, A4값)으로 크기를 고른다
const PaperCtx = createContext(false);
const useV = () => { const a4 = useContext(PaperCtx); return <T,>(wide: T, paper: T) => (a4 ? paper : wide); };

const pct = (n: number, total: number) => total ? Math.round(n / total * 1000) / 10 : 0;
const won = (n: number) => `${Math.round(n).toLocaleString()}원`;
const dash = (v: React.ReactNode) => (v === '' || v === null || v === undefined ? '—' : v);

const Section: React.FC<{ no: number; title: string; slogan: string; t: Theme; children: React.ReactNode }> = ({ no, title, slogan, t, children }) => {
  const v = useV();
  if (usePlain()) return (
    <section style={{ marginTop: v(16, 8) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: v(8, 5) }}><TitleBar plain>{`${no}. ${title}`}</TitleBar></div>
      {children}
    </section>
  );
  return (
  <section style={{ border: `1.5px solid ${t.line}`, borderRadius: v(14, 12), background: t.soft, padding: v('14px 16px 16px', '10px 12px 12px'), marginTop: v(14, 7) }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: v(10, 8), marginBottom: v(12, 8) }}>
      <span style={{ width: v(30, 24), height: v(30, 24), borderRadius: '50%', background: t.main, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: v(16, 14) }}>{no}</span>
      <span style={{ fontSize: v(18, 16), fontWeight: 800, color: t.main }}>{title}</span>
      <span style={{ marginLeft: 'auto', fontSize: 11, color: t.main, fontStyle: 'italic' }}>{slogan}</span>
    </div>
    {children}
  </section>
  );
};

const Card: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => {
  const v = useV();
  const plain = usePlain();
  // 기본 모드: 각진 회색 테두리 흰 칸. 표만 담은 칸(padding 0)은 표 테두리만 쓴다
  if (plain) return <div style={{ ...style, background: 'var(--surface)', border: style?.padding === 0 ? 'none' : `1px solid ${C_BORDER}`, borderRadius: 'initial', padding: style?.padding ?? v(12, 8) }}>{children}</div>;
  return <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: v(10, 8), padding: v(12, 10), ...style }}>{children}</div>;
};

// conic-gradient 도넛: parts는 [값, 색] 목록, 남는 부분은 track 색
const Donut: React.FC<{ parts: [number, string][]; total: number; track: string; size?: number; children: React.ReactNode }> = ({ parts, total, track, size, children }) => {
  const v = useV();
  if (usePlain()) { parts = parts.map(([n], i) => [n, i ? 'var(--gray-300)' : 'var(--gray-700)']); track = C_HEADER; }
  size ??= v(96, 76);
  let acc = 0;
  const stops = parts.map(([v, c]) => { const a = acc; acc += total ? Math.min(360, v / total * 360) : 0; return `${c} ${a}deg ${acc}deg`; });
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: `conic-gradient(${[...stops, `${track} ${acc}deg 360deg`].join(',')})`, display: 'grid', placeItems: 'center' }}>
      <div style={{ width: size * 0.66, height: size * 0.66, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: v(15, 13), color: INK }}>{children}</div>
    </div>
  );
};

const cellOf = (a4: boolean): React.CSSProperties => ({ borderBottom: `1px solid ${LINE}`, padding: a4 ? '4px 6px' : '6px 8px', fontSize: 11, textAlign: 'center', verticalAlign: 'middle' });
const headOf = (a4: boolean) => (t: Theme): React.CSSProperties => ({ ...cellOf(a4), background: t.soft, color: t.main, fontWeight: 700, whiteSpace: 'pre-line' });
// 기본 모드 표 칸: 연 실적표(reportUtils thS/tdS)처럼 사방 테두리 + 머리 칸 회청색
const plainCellOf = (a4: boolean): React.CSSProperties => ({ border: `1px solid ${C_BORDER}`, padding: a4 ? '3px 5px' : '5px 7px', fontSize: 10, textAlign: 'center', verticalAlign: 'middle' });
const useCell = () => {
  const a4 = useContext(PaperCtx);
  if (usePlain()) return { cell: plainCellOf(a4), head: (_t: Theme): React.CSSProperties => ({ ...plainCellOf(a4), background: C_HEADER, fontWeight: 600, whiteSpace: 'pre-line' }) };
  return { cell: cellOf(a4), head: headOf(a4) };
};

const Bullets: React.FC<{ items: string[]; max?: number }> = ({ items, max = 4 }) => (
  items.length ? (
    <ul style={{ margin: 0, paddingLeft: 14, fontSize: 11, lineHeight: 1.6, textAlign: 'left' }}>
      {items.slice(0, max).map((x, i) => <li key={i}>{x}</li>)}
      {items.length > max && <li style={{ color: MUTED, listStyle: 'none' }}>외 {items.length - max}건</li>}
    </ul>
  ) : <>—</>
);

const Stat: React.FC<{ label: string; value: React.ReactNode; bg: string }> = ({ label, value, bg }) => {
  const v = useV();
  const plain = usePlain();
  return (
  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: v(10, 8), background: plain ? 'var(--surface)' : bg, border: plain ? `1px solid ${C_BORDER}` : undefined, borderRadius: plain ? 'initial' : v(10, 8), padding: v('10px 12px', '6px 10px') }}>
    <div><div style={{ fontSize: 11, fontWeight: 700 }}>{label}</div><div style={{ fontSize: v(18, 15), fontWeight: 800 }}>{value}</div></div>
  </div>
  );
};

export const MonthlyReport: React.FC<ReportProps> = (p) => {
  // 데이터는 한 번만 읽어 화면용·PDF용에 같이 넘긴다
  const props = { ...p, stat: useStudentStats(), rd: useReportData(p.dateRange) };
  const plain = useTheme(t => t.theme) !== 'bright';
  // 화면 버전도 종이 보고서처럼 폭을 묶어 가운데에 둔다(넓은 화면에서 표 칸이 벌어지지 않게)
  return (
  <PlainCtx.Provider value={plain}>
  <div style={{ position: 'relative', maxWidth: 1100, margin: '0 auto' }}>
    <PdfSaveButton />
    {/* 이 화면이 떠 있을 때만 PDF 용지를 A4 세로·여백 없음으로 (여백은 용지 안쪽 padding) */}
    <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
    <div className="screen-only" style={{ padding: '44px 0 40px' }}>{/* 위 44px: PDF 버튼 자리 */}<ReportBody {...props} /></div>
    {/* PDF에만 나오는 A4 세로 용지: 210×297mm 그대로(100%) */}
    <div className="print-only a4-sheet" style={{ width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '8mm 10mm', background: 'var(--surface)' }}>
      <PaperCtx.Provider value={true}><ReportBody {...props} /></PaperCtx.Provider>
    </div>
  </div>
  </PlainCtx.Provider>
  );
};

type BodyProps = ReportProps & { stat: ReturnType<typeof useStudentStats>; rd: ReturnType<typeof useReportData> };
const ReportBody: React.FC<BodyProps> = ({ schoolName, teacherName, dateRange, stat, rd }) => {
  const v = useV();
  const { cell, head } = useCell();
  const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
  const d = rd.detail;
  const plain = usePlain();
  const { blue, green, purple, orange } = plain ? { blue: PLAIN, green: PLAIN, purple: PLAIN, orange: PLAIN } : THEMES;

  const isSameMonth = startMonth === endMonth && startYear === endYear;
  const reportTitle = isSameMonth ? `${startMonth}월 실적 보고서` : '월 실적 보고서';
  const yy = String(startYear).slice(-2);
  const periodShort = startYear === endYear
    ? `${yy}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')}~${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`
    : `${yy}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')}~${String(endYear).slice(-2)}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;

  const male = stat.남일반 + stat.남우선, female = stat.여일반 + stat.여우선;
  const caseTotal = rd.case.프로그램연계 + rd.case.복지사 + rd.case.기관연계;
  const programRows = [...d.programs, ...Array(Math.max(0, 3 - d.programs.length)).fill(null)] as (typeof d.programs[number] | null)[];

  // 사례관리 대상 학생 카드: 섹션 2(초록)·3(보라)에서 그 섹션 색으로
  const caseStudentCard = (t: Theme) => (
    <Card style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {/* 칸이 좁아도 제목·유형 이름이 한 줄로: 유형은 위아래로 쌓고 이름 왼쪽·숫자 오른쪽 */}
      <div style={{ fontSize: v(13, 11), fontWeight: 700, color: t.main, whiteSpace: 'nowrap' }}>사례관리 대상 학생</div>
      <div style={{ fontSize: v(30, 22), fontWeight: 900, color: t.main }}>{caseTotal}명</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: v(8, 4) }}>
        {([['집중(위기)형', rd.case.복지사 + rd.case.기관연계], ['프로그램연계형', rd.case.프로그램연계]] as const).map(([k, n]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 4, background: t.soft, borderRadius: 'var(--r-6)', padding: '3px 8px', fontSize: 10, whiteSpace: 'nowrap' }}>{k}<b style={{ fontSize: 12 }}>{n}명</b></div>
        ))}
      </div>
    </Card>
  );

  return (
      <div className={plain ? 'report-plain' : undefined} style={{ background: 'var(--surface)', color: INK, fontFamily: FONT }}>
        {/* 기본 모드는 글자를 모두 검정 계열로 (색 글자 없는 공문서 모양) */}
        {plain && <style>{'.report-plain, .report-plain * { color: var(--text) !important; }'}</style>}
        {/* 머리글 */}
        <header style={{ display: 'flex', alignItems: 'center', gap: v(20, 12) }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: v(14, 12), fontWeight: 700, color: blue.main }}>교육복지우선지원사업</div>
            <div style={{ fontSize: v(34, 28), fontWeight: 900, color: '#1e3a8a', letterSpacing: -1 }}>{reportTitle}</div>
            <div style={{ fontSize: 11, color: MUTED }}>더 많은 학생이 행복한 성장을 할 수 있도록, 교육복지실이 함께합니다.</div>
          </div>
          <Card style={{ width: v(280, 230), padding: v('6px 14px', '2px 10px') }}>
            {([['실적기간', periodShort], ['학교명', schoolName], ['작성자', `교육복지사 ${teacherName}`]] as const).map(([k, val], i) => (
              <div key={k} style={{ display: 'flex', gap: v(8, 6), padding: v('7px 0', '4px 0'), fontSize: v(12, 11), borderTop: i ? `1px solid ${LINE}` : 'none' }}>
                <span style={{ width: v(56, 48), color: MUTED }}>{k}</span><b>{val || '—'}</b>
              </div>
            ))}
          </Card>
        </header>

        {/* 1. 학교현황 */}
        <Section no={1} title="학교현황" slogan="모든 학생이 존중받는 행복한 학교 ♡" t={blue}>
          <div style={{ display: 'grid', gridTemplateColumns: v('1fr 200px', '1fr 130px'), gap: v(12, 8) }}>
            <Card style={{ padding: v('8px 12px', '6px 10px') }}>
              <div style={{ fontWeight: 700, fontSize: v(13, 12), marginBottom: v(6, 4) }}>전체학생 및 저소득학생 현황</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: v(12, 8) }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>전체학생</div>
                  <Donut parts={[[male, blue.main], [female, '#93c5fd']]} total={stat.total} track={blue.line} size={v(72, 60)}>{stat.total}명</Donut>
                  <div style={{ fontSize: 10, color: MUTED, marginTop: 4 }}>남: {male}명, 여: {female}명</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>저소득학생</div>
                  <Donut parts={[[stat.계, '#60a5fa']]} total={stat.total} track={blue.line} size={v(72, 60)}>{stat.계}명</Donut>
                  <div style={{ fontSize: 10, color: MUTED, marginTop: 4 }}>남: {stat.남우선}명, 여: {stat.여우선}명</div>
                </div>
                <table style={{ flex: 1, borderCollapse: 'collapse', border: `1px solid ${LINE}` }}>
                  <thead><tr>{['구분', '학생 수(명)', '비율(%)'].map(h => <th key={h} style={head(blue)}>{h}</th>)}</tr></thead>
                  <tbody>
                    {([['기초수급자', stat.기초], ['법정 한부모', stat.한부모], ['법정 차상위', stat.차상위], ['중위60%이하', stat.중위60], ['학교장 추천', stat.학교장]] as const).map(([k, n]) => (
                      <tr key={k}><td style={cell}>{k}</td><td style={cell}>{n}명</td><td style={cell}>{pct(n, stat.total)}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card style={{ background: '#dbeafe', textAlign: 'center', display: 'grid', placeItems: 'center', alignContent: 'center', gap: 4 }}>
              <div style={{ fontSize: v(15, 13), fontWeight: 800 }}>저소득학생 비율</div>
              <div style={{ fontSize: v(34, 28), fontWeight: 900, color: '#1e3a8a' }}>{pct(stat.계, stat.total)}%</div>
              <div style={{ fontSize: 12, color: MUTED }}>({stat.계}명 / {stat.total}명)</div>
            </Card>
          </div>
        </Section>

        {/* 2. 사례관리 운영현황: [학생카드] [구분·실적·누계 표] [자원연계 내용] */}
        <Section no={2} title="사례관리 운영현황" slogan="학생 한 명 한 명의 이야기에 귀 기울입니다." t={green}>
          <div style={{ display: 'grid', gridTemplateColumns: v('160px 1fr 1.4fr', '130px 1fr 1.3fr'), gap: v(12, 8) }}>
            {caseStudentCard(green)}
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={head(green)}>구분</th>
                    <th style={head(green)}>실적</th>
                    <th style={head(green)}>누계</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['상담 횟수', rd.month.상담, rd.total.상담],
                    ['가정방문', rd.month.가정방문, rd.total.가정방문],
                    ['기관방문', rd.month.수퍼비전 + rd.month.연수, rd.total.수퍼비전 + rd.total.연수],
                    ['사례회의 횟수', rd.month.교내사례회의 + rd.month.통합사례회의, rd.total.교내사례회의 + rd.total.통합사례회의],
                    ['자원연계', rd.month.자원연계건, rd.total.자원연계건],
                  ] as [string, number, number][]).map(([k, m, t]) => (
                    <tr key={k}>
                      <td style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{k}</td>
                      <td style={{ ...cell, fontWeight: 700 }}>{m}회</td>
                      <td style={cell}>{t}회</td>
                    </tr>
                  ))}
                  <tr>
                    <td style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>환산금액</td>
                    <td style={{ ...cell, fontWeight: 700 }}>{rd.month.자원연계만원}만원</td>
                    <td style={cell}>{rd.total.자원연계만원}만원</td>
                  </tr>
                </tbody>
              </table>
            </Card>
            <Card>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: v(8, 6) }}>
                <span style={{ fontSize: v(16, 14), fontWeight: 800, color: green.main }}>자원연계 <span style={{ fontSize: 12 }}>내용</span></span>
              </div>
              <div style={{ fontSize: 11, marginBottom: 6, color: '#14532d' }}>
                {d.resource.byCat.length ? d.resource.byCat.map(([k, n]) => `${k} ${n}건`).join(' / ') : '연계 실적 없음'}
              </div>
              <Bullets items={d.resource.items} />
            </Card>
          </div>
        </Section>

        {/* 3. 네트워크 현황: [학생카드] [협의회 종류별 횟수] [회의명 목록] */}
        <Section no={3} title="네트워크 현황" slogan="함께하는 네트워크, 더 넓은 지원!" t={purple}>
          <div style={{ display: 'grid', gridTemplateColumns: v('160px 1fr 1.4fr', '130px 1fr 1.3fr'), gap: v(12, 8) }}>
            {caseStudentCard(purple)}
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={head(purple)}>구분</th>
                    <th style={head(purple)}>실적</th>
                    <th style={head(purple)}>누계</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['교내협의회', d.councils.교내.count, d.totalCouncils.교내],
                    ['교외협의회', d.councils.교외.count, d.totalCouncils.교외],
                    ['공동사업협의회', d.councils.공동.count, d.totalCouncils.공동],
                  ] as [string, number, number][]).map(([k, m, t]) => (
                    <tr key={k}>
                      <td style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{k}</td>
                      <td style={{ ...cell, fontWeight: 700 }}>{m}회</td>
                      <td style={cell}>{t}회</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card>
              <div style={{ fontSize: v(14, 13), fontWeight: 800, color: purple.main, marginBottom: v(8, 6) }}>회의명</div>
              <div style={{ fontSize: 11, lineHeight: 1.9 }}>
                {(['교내', '교외', '공동'] as const).map(major => {
                  const c = d.councils[major];
                  if (!c.count) return null;
                  const names = c.middles.map(([m, n]) => n > 1 ? `${m} ${n}회` : m).join(', ');
                  return (
                    <div key={major}>
                      <span style={{ color: purple.main, fontWeight: 700 }}>({major})</span>{' '}
                      {names}{c.topics.length > 0 && <span style={{ color: MUTED }}>, {c.topics.slice(0, 2).join(', ')}</span>}
                    </div>
                  );
                })}
                {!d.councils.교내.count && !d.councils.교외.count && !d.councils.공동.count && '—'}
              </div>
            </Card>
          </div>
        </Section>

        {/* 4. 프로그램 진행 — 통계 카드 상단, 표+예산 차트 하단 */}
        <Section no={4} title="프로그램 진행" slogan="함께하는 프로그램, 더 큰 변화로! ♡" t={orange}>
          <div style={{ display: 'flex', gap: v(10, 6), marginBottom: v(12, 8) }}>
            <Stat label="총 프로그램 갯수" value={`${d.programCount.all}개`} bg={orange.line} />
            <Stat label="진행중 프로그램" value={`${d.programCount.running}개`} bg={green.line} />
            <Stat label="완료된 프로그램" value={`${d.programCount.done}개`} bg={blue.line} />
            <Stat label="우선지원학생 참여율" value={d.welfareRate === null ? '—' : `${d.welfareRate}%`} bg={purple.line} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: v('1fr 250px', '1fr 160px'), gap: v(12, 8) }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <colgroup><col style={{ width: '20%' }} /><col /><col style={{ width: '22%' }} /><col style={{ width: '11%' }} /><col style={{ width: '17%' }} /></colgroup>
                <thead><tr>
                  {['프로그램명', '활동내용', '참여학생 실인원\n(우선지원학생)', '운영횟수', '월집행액\n(사용률)'].map(h => <th key={h} style={head(orange)}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {programRows.map((p, i) => p ? (
                    <tr key={i}>
                      <td style={{ ...cell, fontWeight: 700 }}>{p.name}</td>
                      <td style={{ ...cell, textAlign: 'left' }}>{dash(p.activity)}</td>
                      <td style={cell}>{p.students}명 ({p.welfare}명)</td>
                      <td style={cell}>{p.sessions}회</td>
                      <td style={cell}>{won(p.monthSpent)}{p.rate !== null && <><br /><span style={{ color: MUTED }}>({p.rate}%)</span></>}</td>
                    </tr>
                  ) : (
                    <tr key={i}>{Array.from({ length: 5 }, (_, c) => <td key={c} style={{ ...cell, height: v(30, 24), color: MUTED }}>—</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card>
              <div style={{ fontSize: v(14, 13), fontWeight: 800, color: orange.main, marginBottom: v(10, 6) }}>예산사용 현황</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: v(10, 8) }}>
                <Donut parts={[[d.budget.spent, '#3b82f6']]} total={d.budget.total} track="#dbeafe" size={v(100, 64)}>{pct(d.budget.spent, d.budget.total)}%</Donut>
                <div style={{ display: 'grid', gap: 6, fontSize: 11 }}>
                  <div><b>전체 예산</b><br />{won(d.budget.total)}</div>
                  <div><b>예산 잔액</b><br />{won(d.budget.total - d.budget.spent)}</div>
                </div>
              </div>
            </Card>
          </div>
        </Section>

        <footer style={{ marginTop: v(14, 7), padding: v('10px 0', '6px 0'), textAlign: 'center', fontSize: 12, color: MUTED, background: plain ? 'none' : orange.soft, borderRadius: 'var(--r-10)' }}>
          교육복지실은 앞으로도 학생들의 꿈과 성장을 위해 최선을 다하겠습니다.
        </footer>
      </div>
  );
};
