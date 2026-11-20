import React from 'react';
import { PdfSaveButton, type ReportProps } from './reportUtils';
import { useStudentStats } from '../../lib/studentStats';
import { useReportData, type CouncilCard } from '../../lib/reportData';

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

const pct = (n: number, total: number) => total ? Math.round(n / total * 1000) / 10 : 0;
const won = (n: number) => `${Math.round(n).toLocaleString()}원`;
const dash = (v: React.ReactNode) => (v === '' || v === null || v === undefined ? '—' : v);

const Section: React.FC<{ no: number; title: string; slogan: string; t: Theme; children: React.ReactNode }> = ({ no, title, slogan, t, children }) => (
  <section style={{ border: `1.5px solid ${t.line}`, borderRadius: 12, background: t.soft, padding: '10px 12px 12px', marginTop: 10 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <span style={{ width: 24, height: 24, borderRadius: '50%', background: t.main, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14 }}>{no}</span>
      <span style={{ fontSize: 16, fontWeight: 800, color: t.main }}>{title}</span>
      <span style={{ marginLeft: 'auto', fontSize: 11, color: t.main, fontStyle: 'italic' }}>{slogan}</span>
    </div>
    {children}
  </section>
);

const Card: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => (
  <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: 8, padding: 10, ...style }}>{children}</div>
);

// conic-gradient 도넛: parts는 [값, 색] 목록, 남는 부분은 track 색
const Donut: React.FC<{ parts: [number, string][]; total: number; track: string; size?: number; children: React.ReactNode }> = ({ parts, total, track, size = 76, children }) => {
  let acc = 0;
  const stops = parts.map(([v, c]) => { const a = acc; acc += total ? Math.min(360, v / total * 360) : 0; return `${c} ${a}deg ${acc}deg`; });
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: `conic-gradient(${[...stops, `${track} ${acc}deg 360deg`].join(',')})`, display: 'grid', placeItems: 'center' }}>
      <div style={{ width: size * 0.66, height: size * 0.66, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, color: INK }}>{children}</div>
    </div>
  );
};

const cell: React.CSSProperties = { borderBottom: `1px solid ${LINE}`, padding: '4px 6px', fontSize: 11, textAlign: 'center', verticalAlign: 'middle' };
const head = (t: Theme): React.CSSProperties => ({ ...cell, background: t.soft, color: t.main, fontWeight: 700, whiteSpace: 'pre-line' });

const Bullets: React.FC<{ items: string[]; max?: number }> = ({ items, max = 4 }) => (
  items.length ? (
    <ul style={{ margin: 0, paddingLeft: 14, fontSize: 11, lineHeight: 1.6, textAlign: 'left' }}>
      {items.slice(0, max).map((x, i) => <li key={i}>{x}</li>)}
      {items.length > max && <li style={{ color: MUTED, listStyle: 'none' }}>외 {items.length - max}건</li>}
    </ul>
  ) : <>—</>
);

// 네트워크 카드 한 장: 횟수 / 이름 / 주요내용·관련기관
const NetworkCard: React.FC<{ icon: string; title: string; t: Theme; rows: [string, React.ReactNode][] }> = ({ icon, title, t, rows }) => (
  <Card style={{ padding: 0, overflow: 'hidden' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderBottom: `1px solid ${LINE}`, fontWeight: 800, fontSize: 12 }}>
      <span style={{ fontSize: 16 }}>{icon}</span>{title}
    </div>
    <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
      <colgroup><col style={{ width: 58 }} /><col /></colgroup>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}><td style={{ ...head(t), fontWeight: 600 }}>{k}</td><td style={{ ...cell, height: 28 }}>{v}</td></tr>
        ))}
      </tbody>
    </table>
  </Card>
);

const councilRows = (c: CouncilCard): [string, React.ReactNode][] => [
  ['횟수', `${c.count}회`],
  ['회의명', <Bullets items={c.middles.map(([m, n]) => n > 1 ? `${m} ${n}회` : m)} />],
  ['주요내용\n/관련기관', <>
    {c.topics.length > 0 && <div>{c.topics.slice(0, 2).join(', ')}{c.topics.length > 2 ? ` 외 ${c.topics.length - 2}건` : ''}</div>}
    {c.subs.length > 0 && <div style={{ color: MUTED, fontSize: 10 }}>({c.subs.join(', ')})</div>}
    {!c.topics.length && !c.subs.length && '—'}
  </>],
];

const Stat: React.FC<{ icon: string; label: string; value: React.ReactNode; bg: string }> = ({ icon, label, value, bg }) => (
  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, background: bg, borderRadius: 8, padding: '6px 10px' }}>
    <span style={{ fontSize: 20 }}>{icon}</span>
    <div><div style={{ fontSize: 11, fontWeight: 700 }}>{label}</div><div style={{ fontSize: 15, fontWeight: 800 }}>{value}</div></div>
  </div>
);

export const MonthlyReport: React.FC<ReportProps> = ({ schoolName, teacherName, dateRange }) => {
  const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
  const stat = useStudentStats();
  const rd = useReportData(dateRange);
  const d = rd.detail;
  const { blue, green, purple, orange } = THEMES;

  const isSameMonth = startMonth === endMonth && startYear === endYear;
  const periodLabel = isSameMonth
    ? `${startYear}년 ${startMonth}월`
    : `${startYear}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')} ~ ${endYear}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;

  const male = stat.남일반 + stat.남우선, female = stat.여일반 + stat.여우선;
  const caseTotal = rd.case.프로그램연계 + rd.case.복지사 + rd.case.기관연계;
  const programRows = [...d.programs, ...Array(Math.max(0, 3 - d.programs.length)).fill(null)] as (typeof d.programs[number] | null)[];

  return (
    <div style={{ position: 'relative' }}>
      <PdfSaveButton />
      {/* 이 화면이 떠 있을 때만 PDF 용지를 A4 세로·여백 없음으로 (여백은 아래 용지 안쪽 padding) */}
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>

      {/* A4 세로 용지 그대로: 화면에 보이는 크기 = PDF 크기(100%) */}
      <div className="a4-sheet" style={{ width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '10mm', margin: '0 auto', boxShadow: '0 2px 12px rgba(0,0,0,.12)', background: '#fff', color: INK, fontFamily: FONT }}>
        {/* 머리글 */}
        <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 44 }}>🏫</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: blue.main }}>교육복지우선지원사업</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: '#1e3a8a', letterSpacing: -1 }}>월 실적 보고서</div>
            <div style={{ fontSize: 11, color: MUTED }}>더 많은 학생이 행복한 성장을 할 수 있도록, 교육복지실이 함께합니다.</div>
          </div>
          <Card style={{ width: 230, padding: '2px 10px' }}>
            {([['📅', '보고기간', periodLabel], ['🏫', '학교명', schoolName], ['👤', '작성자', `교육복지사 ${teacherName}`]] as const).map(([ic, k, v], i) => (
              <div key={k} style={{ display: 'flex', gap: 6, padding: '4px 0', fontSize: 11, borderTop: i ? `1px solid ${LINE}` : 'none' }}>
                <span>{ic}</span><span style={{ width: 48, color: MUTED }}>{k}</span><b>{v || '—'}</b>
              </div>
            ))}
          </Card>
        </header>

        {/* 1. 학교현황 */}
        <Section no={1} title="학교현황" slogan="모든 학생이 존중받는 행복한 학교 ♡" t={blue}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 130px', gap: 8 }}>
            <Card>
              <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>전체학생 및 저소득학생 현황</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>전체학생</div>
                  <Donut parts={[[male, blue.main], [female, '#93c5fd']]} total={stat.total} track={blue.line}>{stat.total}명</Donut>
                  <div style={{ fontSize: 10, color: MUTED, marginTop: 6 }}>남: {male}명, 여: {female}명</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>저소득학생</div>
                  <Donut parts={[[stat.계, '#60a5fa']]} total={stat.total} track={blue.line}>{stat.계}명</Donut>
                  <div style={{ fontSize: 10, color: MUTED, marginTop: 6 }}>남: {stat.남우선}명, 여: {stat.여우선}명</div>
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
              <span style={{ fontSize: 28 }}>👨‍👩‍👧‍👦</span>
              <div style={{ fontSize: 13, fontWeight: 800 }}>저소득학생 비율</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#1e3a8a' }}>{pct(stat.계, stat.total)}%</div>
              <div style={{ fontSize: 12, color: MUTED }}>({stat.계}명 / {stat.total}명)</div>
            </Card>
          </div>
        </Section>

        {/* 2. 사례관리 운영현황 */}
        <Section no={2} title="사례관리 운영현황" slogan="학생 한 명 한 명의 이야기에 귀 기울입니다." t={green}>
          <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 1.3fr', gap: 8 }}>
            <Card style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 24 }}>🏠</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: green.main }}>사례관리 대상 학생</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: '#14532d' }}>{caseTotal}명</div>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                {([['집중(위기)형', rd.case.복지사 + rd.case.기관연계], ['프로그램연계형', rd.case.프로그램연계]] as const).map(([k, n]) => (
                  <div key={k} style={{ flex: 1, background: green.soft, borderRadius: 6, padding: '4px 2px', fontSize: 10 }}>{k}<br /><b style={{ fontSize: 13 }}>{n}명</b></div>
                ))}
              </div>
            </Card>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr><th style={head(green)}>구분</th><th style={head(green)}>실적</th></tr></thead>
                <tbody>
                  {([['상담 횟수', rd.month.상담], ['가정방문', rd.month.가정방문], ['사례회의 횟수', rd.month.교내사례회의 + rd.month.통합사례회의]] as const).map(([k, n]) => (
                    <tr key={k}><td style={{ ...cell, textAlign: 'left' }}>{k}</td><td style={{ ...cell, fontWeight: 700 }}>{n}회</td></tr>
                  ))}
                </tbody>
              </table>
              <div style={{ padding: '8px 10px' }}><Bullets items={d.conferences} max={3} /></div>
            </Card>
            <Card>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <span style={{ fontSize: 18 }}>🤝</span>
                <span style={{ fontSize: 14, fontWeight: 800, color: green.main }}>자원연계 <span style={{ fontSize: 12 }}>내용</span></span>
                <div style={{ marginLeft: 'auto', textAlign: 'right', fontSize: 11 }}>* 환산금액<br /><b style={{ fontSize: 13 }}>{won(d.resource.won)}</b></div>
              </div>
              <div style={{ fontSize: 11, margin: '8px 0', color: '#14532d' }}>
                {d.resource.byCat.length ? d.resource.byCat.map(([k, n]) => `${k} ${n}건`).join(' / ') : '연계 실적 없음'}
              </div>
              <Bullets items={d.resource.items} />
            </Card>
          </div>
        </Section>

        {/* 3. 네트워크 현황 — 협의회는 대분류별, 회의명은 중분류, 관련기관은 소분류 */}
        <Section no={3} title="네트워크 현황" slogan="함께하는 네트워크, 더 넓은 지원!" t={purple}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            <NetworkCard icon="🏫" title="교내협의회" t={purple} rows={councilRows(d.councils.교내)} />
            <NetworkCard icon="🏢" title="교외협의회" t={purple} rows={councilRows(d.councils.교외)} />
            <NetworkCard icon="👥" title="공동사업 협의회" t={purple} rows={councilRows(d.councils.공동)} />
            <NetworkCard icon="🔗" title="자문·연수 및 기관방문" t={purple} rows={[
              ['횟수', `${d.trainings.count}회`],
              ['연수명', <Bullets items={d.trainings.topics} max={3} />],
              ['주요내용', dash(d.trainings.contents.slice(0, 2).join(', '))],
            ]} />
          </div>
        </Section>

        {/* 4. 프로그램 진행 — 출석부에 해당 기간 날짜가 입력된 회기를 진행으로 본다 */}
        <Section no={4} title="프로그램 진행" slogan="함께하는 프로그램, 더 큰 변화로! ♡" t={orange}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 8 }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                <colgroup><col style={{ width: '22%' }} /><col /><col style={{ width: '17%' }} /><col style={{ width: '11%' }} /><col style={{ width: '17%' }} /></colgroup>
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
                    <tr key={i}>{Array.from({ length: 5 }, (_, c) => <td key={c} style={{ ...cell, height: 24, color: MUTED }}>—</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card>
              <div style={{ fontSize: 13, fontWeight: 800, color: orange.main, marginBottom: 6 }}>💰 예산사용 현황</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Donut parts={[[d.budget.spent, '#3b82f6']]} total={d.budget.total} track="#dbeafe" size={64}>{pct(d.budget.spent, d.budget.total)}%</Donut>
                <div style={{ display: 'grid', gap: 6, fontSize: 11 }}>
                  <div><b>전체 예산</b><br />{won(d.budget.total)}</div>
                  <div><b>예산 잔액</b><br />{won(d.budget.total - d.budget.spent)}</div>
                </div>
              </div>
            </Card>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <Stat icon="👨‍👩‍👧" label="총 프로그램 갯수" value={`${d.programCount.all}개`} bg="#ffedd5" />
            <Stat icon="🎓" label="진행중 프로그램" value={`${d.programCount.running}개`} bg="#dcfce7" />
            <Stat icon="🗂️" label="완료된 프로그램" value={`${d.programCount.done}개`} bg="#dbeafe" />
            <Stat icon="📄" label="우선지원학생 참여율" value={d.welfareRate === null ? '—' : `${d.welfareRate}%`} bg="#ede9fe" />
          </div>
        </Section>

        <footer style={{ marginTop: 10, padding: '6px 0', textAlign: 'center', fontSize: 12, color: MUTED, background: '#fff7ed', borderRadius: 10 }}>
          🌷 교육복지실은 앞으로도 학생들의 꿈과 성장을 위해 최선을 다하겠습니다.
        </footer>
      </div>
    </div>
  );
};
