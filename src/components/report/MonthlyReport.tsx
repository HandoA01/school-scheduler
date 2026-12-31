import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PdfSaveButton, C_HEADER, C_BORDER, C_ALT, type ReportProps } from './reportUtils';
import { TitleBar } from '../ui/TitleMark';
import { useStudentStats } from '../../lib/studentStats';
import { useReportData } from '../../lib/reportData';
import { loadSchoolStats, findSchoolStats } from '../../lib/schoolStats';
import { auth } from '../../firebase';
import { useTheme } from '../../store/themeStore';
import type { SchoolStats } from '../../types';
import { readData, writeData } from '../../lib/storage';

// 컬러 모드와 기본 모드가 같은 구성을 쓴다. 기본 모드(plain)는 색 상자 없이 연 실적표 같은 표 모양(회청색 머리 칸·회색 테두리·번호 제목).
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
const PLAIN: Theme = { main: 'var(--text)', soft: C_HEADER, line: C_BORDER };
const MALE = THEMES.blue.main; // 도넛 남학생 색은 두 모드 같게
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
    <section style={{ marginTop: v(48, 32) }}>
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

const Card: React.FC<{ style?: React.CSSProperties; bare?: boolean; children: React.ReactNode }> = ({ style, bare, children }) => {
  const v = useV();
  // 기본 모드: 회색 테두리 칸. 표를 담은 칸(padding 0)은 네모, 내용 칸은 3px 둥글게. 도넛 칸(bare)은 테두리 없이.
  // 표를 담은 칸은 표 바깥 선을 숨기고(borderStyle hidden) 이 테두리를 쓴다
  if (usePlain()) return <div style={{ ...style, background: 'var(--surface)', border: bare ? 'none' : `1px solid ${C_BORDER}`, borderRadius: style?.padding === 0 ? 'initial' : 'var(--r-3)', padding: style?.padding ?? v(12, 10) }}>{children}</div>;
  return <div style={{ background: '#fff', border: `1px solid ${LINE}`, borderRadius: v(10, 8), padding: v(12, 10), ...style }}>{children}</div>;
};

// 보고서에 직접 적는 항목(쉼표로 구분): 기록이 없는 활동도 실적표에 넣을 수 있게. 기간마다 reportNotes.json에 저장하고,
// 입력칸은 인쇄·PDF에서 숨긴다(no-print). 적은 항목은 목록 아래에 같은 모양으로 붙는다
type NoteKey = 'resource' | 'council';
type ReportNote = { id: string; userId: string; activities?: Record<string, string> } & Record<NoteKey, string>;
const splitNotes = (s: string) => s.split(',').map(t => t.trim()).filter(Boolean);
function useReportNotes(r: ReportProps['dateRange']) {
  const uid = auth.currentUser?.uid ?? '';
  const id = `${uid}|${r.startYear}.${r.startMonth}.${r.startDay}-${r.endYear}.${r.endMonth}.${r.endDay}`;
  const [note, setNote] = useState<{ resource: string; council: string; activities: Record<string, string> }>({ resource: '', council: '', activities: {} });
  useEffect(() => {
    let off = false;
    readData<ReportNote>('reportNotes.json').then(all => {
      const n = all.find(x => x.id === id);
      if (!off) setNote({ resource: n?.resource ?? '', council: n?.council ?? '', activities: n?.activities ?? {} });
    }).catch(() => {});
    return () => { off = true; };
  }, [id]);
  const save = async (k: NoteKey, text: string) => {
    setNote(p => ({ ...p, [k]: text }));
    const all = await readData<ReportNote>('reportNotes.json');
    const cur = all.find(x => x.id === id) ?? { id, userId: uid, resource: '', council: '' };
    await writeData('reportNotes.json', [...all.filter(x => x.id !== id), { ...cur, [k]: text }]);
  };
  // 프로그램별 활동내용 저장: 같은 기간 안 다른 프로그램을 동시에 고쳐도 겹치지 않게 저장 직전에 다시 읽어 합친다
  const saveActivity = async (pid: string, text: string) => {
    setNote(p => ({ ...p, activities: { ...p.activities, [pid]: text } }));
    const all = await readData<ReportNote>('reportNotes.json');
    const cur = all.find(x => x.id === id) ?? { id, userId: uid, resource: '', council: '' };
    await writeData('reportNotes.json', [...all.filter(x => x.id !== id), { ...cur, activities: { ...(cur.activities ?? {}), [pid]: text } }]);
  };
  return { note, save, saveActivity };
}
const NoteInput: React.FC<{ value: string; onSave: (t: string) => void }> = ({ value, onSave }) => {
  const [t, setT] = useState(value);
  useEffect(() => setT(value), [value]);
  return (
    <input className="no-print" value={t} onChange={e => setT(e.target.value)} onBlur={() => { if (t !== value) onSave(t); }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="직접 입력 (쉼표로 구분)"
      style={{ width: '100%', marginTop: 6, padding: '4px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-6)', fontSize: 10, fontFamily: 'inherit', outline: 'none', background: 'var(--surface)', boxSizing: 'border-box' }} />
  );
};

// 프로그램 진행 표 활동내용: 화면은 입력칸, 인쇄는 저장된 값(없으면 자동 집계 값)
const ActivityCell: React.FC<{ saved: string; auto: string; onSave: (t: string) => void }> = ({ saved, auto, onSave }) => {
  const [t, setT] = useState(saved);
  useEffect(() => setT(saved), [saved]);
  return (
    <>
      <span className="print-only">{dash(saved || auto)}</span>
      <input className="no-print" value={t} onChange={e => setT(e.target.value)} onBlur={() => { if (t !== saved) onSave(t); }}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder={auto || '직접 입력'}
        style={{ width: '100%', padding: '2px 4px', border: '1px solid var(--border)', borderRadius: 'var(--r-3)', fontSize: 'inherit', fontFamily: 'inherit', outline: 'none', background: 'var(--surface)', color: 'inherit', boxSizing: 'border-box' }} />
    </>
  );
};

// conic-gradient 도넛: parts는 [값, 색] 목록, 남는 부분은 track 색
const Donut: React.FC<{ parts: [number, string][]; total: number; track: string; size?: number; children: React.ReactNode }> = ({ parts, total, track, size, children }) => {
  const v = useV();
  size ??= v(96, 76);
  let acc = 0;
  const stops = parts.map(([v, c]) => { const a = acc; acc += total ? Math.min(360, v / total * 360) : 0; return `${c} ${a}deg ${acc}deg`; });
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: `conic-gradient(${[...stops, `${track} ${acc}deg 360deg`].join(',')})`, display: 'grid', placeItems: 'center' }}>
      <div style={{ width: size * 0.66, height: size * 0.66, clipPath: 'circle()', background: 'var(--surface)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size < 70 ? 12 : v(15, 13), whiteSpace: 'nowrap', color: INK }}>{children}</div>
    </div>
  );
};

const cellOf = (a4: boolean): React.CSSProperties => ({ borderBottom: `1px solid ${LINE}`, padding: a4 ? '3px 6px' : '6px 8px', fontSize: 11, textAlign: 'center', verticalAlign: 'middle' });
const headOf = (a4: boolean) => (t: Theme): React.CSSProperties => ({ ...cellOf(a4), background: t.soft, color: t.main, fontWeight: 700, whiteSpace: 'pre-line' });
// 기본 모드 표 칸: 연 실적표처럼 사방 테두리 + 회청색 머리 칸
const plainCellOf = (a4: boolean): React.CSSProperties => ({ ...cellOf(a4), border: `1px solid ${C_BORDER}`, fontSize: 10 });
const useCell = () => {
  const a4 = useContext(PaperCtx);
  if (usePlain()) return { cell: plainCellOf(a4), head: (_t: Theme): React.CSSProperties => ({ ...plainCellOf(a4), background: C_HEADER, fontWeight: 600, whiteSpace: 'pre-line' }) };
  return { cell: cellOf(a4), head: headOf(a4) };
};

// 긴 프로그램명: 띄어쓰기·_ 뒤·( 앞에서만 줄바꿈해 두 줄까지, 넘치면 …
const ProgramName: React.FC<{ name: string }> = ({ name }) => (
  <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
    {name.split(/(?=\()|(?<=_)/).map((part, i) => <React.Fragment key={i}>{i > 0 && <wbr />}{part}</React.Fragment>)}
  </span>
);

const Bullets: React.FC<{ items: string[]; max?: number; fontSize?: number }> = ({ items, max = 4, fontSize }) => {
  const plain = usePlain();
  const fs = fontSize ?? (plain ? 10 : 11);
  return items.length ? (
    <ul style={{ margin: 0, paddingLeft: 14, fontSize: fs, lineHeight: 1.6, textAlign: 'left' }}>
      {items.slice(0, max).map((x, i) => <li key={i}>{x}</li>)}
      {items.length > max && <li style={{ color: MUTED, listStyle: 'none' }}>외 {items.length - max}건</li>}
    </ul>
  ) : <>—</>;
};

function useSchoolStats(year: number): SchoolStats | null {
  const [ss, setSs] = useState<SchoolStats | null>(null);
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    loadSchoolStats(uid).then(list => setSs(findSchoolStats(list, year)));
  }, [year]);
  return ss;
}

export const MonthlyReport: React.FC<ReportProps> = (p) => (
  <PlainCtx.Provider value={useTheme(t => t.theme) !== 'bright'}><ReportFrame {...p} /></PlainCtx.Provider>
);

const A4_PX = 794;       // 210mm (96dpi)
const A4_BODY_PX = 1062; // 297mm - 위아래 여백 8mm×2

const ReportFrame: React.FC<ReportProps> = (p) => {
  // 데이터는 한 번만 읽어 화면용·PDF용에 같이 넘긴다
  const schoolYear = p.dateRange.startMonth >= 3 ? p.dateRange.startYear : p.dateRange.startYear - 1;
  const props = { ...p, stat: useStudentStats(), rd: useReportData(p.dateRange), ss: useSchoolStats(schoolYear), notes: useReportNotes(p.dateRange) };
  // 화면도 PDF와 같은 A4 용지를 그대로 그리고, 칸 폭에 맞춰 확대해 보여준다
  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1.4, el.clientWidth / A4_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // A4 한 장(내용 281mm)을 넘으면 프로그램을 한 줄씩 표에서 빼 본다. 화면 용지로 재고(확대 비율과 무관하게 폭 대비 높이) PDF에도 같이 쓴다
  const [extraDrop, setExtraDrop] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => setExtraDrop(0), [props.rd]);
  useLayoutEffect(() => {
    const sheetEl = sheetRef.current, body = sheetEl?.firstElementChild;
    if (!sheetEl || !body) return;
    const w = sheetEl.getBoundingClientRect().width;
    if (!w) return;
    const h = body.getBoundingClientRect().height / w * A4_PX;
    const d = props.rd.detail.programs;
    const removable = d.filter(x => x.status !== '진행중').length;
    const used = Math.max(0, d.length - 8) + extraDrop;
    if (h > A4_BODY_PX && used < removable) setExtraDrop(x => x + 1);
  });
  const sheet = (ref?: React.Ref<HTMLDivElement>, extra?: React.CSSProperties) => (
    <div ref={ref} style={{ width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '8mm 10mm', background: 'var(--surface)', ...extra }}>
      <PaperCtx.Provider value={true}><ReportBody {...props} extraDrop={extraDrop} /></PaperCtx.Provider>
    </div>
  );
  return (
  <div ref={wrapRef} style={{ position: 'relative', maxWidth: 1100, margin: '0 auto' }}>
    <PdfSaveButton fileName={`${String(p.dateRange.startYear).slice(2)}년_${p.dateRange.startMonth}월_실적보고서`} />
    {/* 이 화면이 떠 있을 때만 PDF 용지를 A4 세로·여백 없음으로 (여백은 용지 안쪽 padding) */}
    <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
    <div className="screen-only" style={{ padding: '44px 0 40px' }}>{/* 위 44px: PDF 버튼 자리 */}
      {sheet(sheetRef, { zoom, margin: '0 auto', border: '1px solid var(--border)' })}
    </div>
    {/* PDF에만 나오는 A4 세로 용지: 210×297mm 그대로(100%) */}
    <div className="print-only a4-sheet">{sheet()}</div>
  </div>
  );
};

type BodyProps = ReportProps & { stat: ReturnType<typeof useStudentStats>; rd: ReturnType<typeof useReportData>; ss: SchoolStats | null; notes: ReturnType<typeof useReportNotes>; extraDrop: number };
const ReportBody: React.FC<BodyProps> = ({ schoolName, teacherName, dateRange, stat, rd, ss, notes, extraDrop }) => {
  const v = useV();
  const { cell, head } = useCell();
  const { startYear, startMonth, startDay, endYear, endMonth, endDay } = dateRange;
  const d = rd.detail;
  const { note, save: saveNote, saveActivity } = notes;
  const resourceNotes = splitNotes(note.resource);
  const councilNotes = splitNotes(note.council);
  const plain = usePlain();
  const { blue, green, purple, orange } = plain ? { blue: PLAIN, green: PLAIN, purple: PLAIN, orange: PLAIN } : THEMES;
  // 기본 모드는 연 실적표 규격: 글자 10px, 숫자는 보통 굵기, 구분 칸은 연한 파랑 바탕 굵게, 색 글자 없이
  const num = plain ? 400 : 700;
  const lab: React.CSSProperties = plain ? { background: C_ALT, fontWeight: 700 } : { fontWeight: 600 };
  const txt = plain ? 10 : 11;
  const cardTitle = (color: string): React.CSSProperties => plain ? { fontSize: 11, fontWeight: 700 } : { fontSize: 12, fontWeight: 800, color };

  // 설정 → 학생 수에 입력한 값이 있으면 우선, 없으면 학생 DB 집계로 대체
  const schoolTotal = ss?.total || stat.total;
  const schoolMale  = ss?.male   || (stat.남일반 + stat.남우선);
  const schoolFemale = ss?.female || (stat.여일반 + stat.여우선);

  const isSameMonth = startMonth === endMonth && startYear === endYear;
  const reportTitle = isSameMonth ? `${startMonth}월 실적 보고서` : '월 실적 보고서';
  const yy = String(startYear).slice(-2);
  const periodShort = startYear === endYear
    ? `${yy}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')}~${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`
    : `${yy}.${String(startMonth).padStart(2,'0')}.${String(startDay).padStart(2,'0')}~${String(endYear).slice(-2)}.${String(endMonth).padStart(2,'0')}.${String(endDay).padStart(2,'0')}`;

  const caseTotal = rd.case.프로그램연계 + rd.case.복지사 + rd.case.기관연계;
  // 프로그램 표는 최대 8줄. 8개가 넘거나 A4 한 장을 넘으면(extraDrop) 준비중 → 종료 순으로 표에서 빼고,
  // 빠진 프로그램은 보이지 않는다(총 개수에는 셈). 진행중은 빼지 않는다 (목록은 진행중·종료·준비중 순)
  const MAX_PROGRAMS = 8;
  const removable = d.programs.filter(p => p.status !== '진행중').length;
  const drop = Math.min(removable, Math.max(0, d.programs.length - MAX_PROGRAMS) + extraDrop);
  const shownPrograms = d.programs.slice(0, d.programs.length - drop).slice(0, MAX_PROGRAMS);
  const programRows = [...shownPrograms, ...Array(Math.max(0, 3 - shownPrograms.length)).fill(null)] as (typeof d.programs[number] | null)[];
  const statusColor = { 진행중: THEMES.green.main, 종료: MUTED, 준비중: THEMES.orange.main } as const;
  // 프로그램 줄은 두 줄짜리라 PDF에선 줄 간격·여백을 줄여 8줄이 한 장에 들어가게
  const pcell: React.CSSProperties = { ...cell, lineHeight: v(1.5, 1.15), padding: v('6px 8px', '2px 4px') };

  // 저소득가정 학생현황 칸 폭: 글자 폭을 재고 남는 폭을 나눈다. 글자 사이 간격은 모두 같고,
  // 양끝(수급자 왼쪽·학교장 오른쪽)은 그 절반, 60% 이하↔학교장 사이만 0.6배(학교장 추천은 참고용이라 붙여 둠)
  const lowRef = useRef<HTMLDivElement>(null);
  const [lowCols, setLowCols] = useState('repeat(5, auto)');
  useLayoutEffect(() => {
    const g = lowRef.current;
    if (!g) return;
    const w = [0, 1, 2, 3, 4].map(i => Math.max(0, ...[...g.querySelectorAll(`[data-col="${i}"]`)].map(e => e.getBoundingClientRect().width)));
    const gap = (g.getBoundingClientRect().width - w.reduce((a, b) => a + b, 0)) / 4.6;
    if (gap <= 0) return;
    const sides = [[0.5, 0.5], [0.5, 0.5], [0.5, 0.5], [0.5, 0.3], [0.3, 0.5]];
    setLowCols(w.map((x, i) => `${(x + gap * (sides[i][0] + sides[i][1])).toFixed(2)}fr`).join(' '));
  }, [stat]);

  // 관리 대상 학생 카드: 1번 학교현황 오른쪽
  const caseStudentCard = (t: Theme) => (
    <Card style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {/* 칸이 좁아도 제목·유형 이름이 한 줄로: 유형은 위아래로 쌓고 이름 왼쪽·숫자 오른쪽 */}
      <div style={{ fontSize: plain ? 11 : v(13, 11), fontWeight: 700, color: t.main, whiteSpace: 'nowrap' }}>관리 대상 학생</div>
      <div style={{ fontSize: plain ? 14 : v(22, 17), fontWeight: plain ? 700 : 800, color: t.main }}>{caseTotal}명</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: v(8, 4) }}>
        {([['집중(위기)형', rd.case.복지사 + rd.case.기관연계], ['프로그램형', rd.case.프로그램연계]] as const).map(([k, n]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 4, background: t.soft, borderRadius: plain ? 'var(--r-3)' : 'var(--r-6)', padding: '3px 8px', fontSize: 10, whiteSpace: 'nowrap' }}>{k}<b style={{ fontSize: plain ? 10 : 12 }}>{n}명</b></div>
        ))}
      </div>
    </Card>
  );

  return (
      <div style={{ background: '#fff', color: INK, fontFamily: FONT }}>
        {/* 머리글: 기본 모드는 연 실적표처럼 가운데 제목 한 줄 */}
        {plain ? (<>
          <h2 style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, margin: 0 }}>{startYear}학년도 {isSameMonth ? `${startMonth}월` : periodShort} {schoolName} 실적보고서</h2>
          {/* 제목과 1번 사이 오른쪽에 실적기간·작성자 회색 글자 */}
          <div style={{ textAlign: 'right', fontSize: 10, color: MUTED, marginTop: v(10, 8), marginBottom: v(-24, -16) }}>
            실적기간 {periodShort} · 작성자 {teacherName ? `${teacherName} 선생님` : '—'}
          </div>
        </>        ) : <header style={{ display: 'flex', alignItems: 'center', gap: v(20, 12) }}>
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
        </header>}

        {/* 1. 학교현황: [전체·저소득 도넛 + 저소득가정 학생현황 표(구분 가로)] [관리 대상 학생] */}
        <Section no={1} title="학교현황" slogan="모든 학생이 존중받는 행복한 학교 ♡" t={blue}>
          <div style={{ display: 'grid', gridTemplateColumns: v('1fr 180px', '1fr 130px'), gap: v(12, 8) }}>
            <Card bare style={{ padding: v('8px 12px', '6px 10px') }}>
              {/* 화면은 넓어서 표 폭을 묶고 도넛·표를 가운데로 모은다 (PDF는 꽉 채움) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: v('center', 'flex-start'), gap: v(28, 14) }}>
                {/* 도넛: 남(파랑)·여(빨강) 비율, 아래에 이름과 남·여 인원. 두 도넛 아래 글자가 붙지 않게 사이를 띄운다 */}
                <div style={{ display: 'flex', gap: v(28, 18), flexShrink: 0 }}>
                  {([['전체학생', schoolTotal, schoolMale, schoolFemale], ['저소득학생', stat.계, stat.남우선, stat.여우선]] as const).map(([k, n, m, f]) => (
                    <div key={k} style={{ textAlign: 'center' }}>
                      {/* 이름은 도넛 위, 남·여 인원은 아래 */}
                      <div style={{ fontSize: v(11, 10), fontWeight: 600, color: MUTED, marginBottom: 4 }}>{k}</div>
                      <Donut parts={[[m, MALE], [f, 'var(--gender-female)']]} total={schoolTotal} track={blue.line} size={62}>{n}명</Donut>
                      <div style={{ marginTop: 4, fontSize: 9, color: MUTED, whiteSpace: 'nowrap' }}><span style={{ color: plain ? INK : MALE }}>남 <b>{m}</b>명</span> · <span style={{ color: plain ? INK : 'var(--gender-female)' }}>여 <b>{f}</b>명</span></div>
                    </div>
                  ))}
                </div>
                {/* 표 대신 grid: 칸 폭은 글자 폭을 재서 정한다(lowCols). 칸 사이 선은 1px 틈으로 */}
                <div ref={lowRef} style={{ flex: 1, maxWidth: v(440, undefined), display: 'grid', gridTemplateColumns: lowCols, rowGap: 1, columnGap: plain ? 1 : 0, background: plain ? C_BORDER : LINE, border: `1px solid ${plain ? C_BORDER : LINE}`, borderRadius: plain ? 'initial' : 'var(--r-6)', overflow: 'hidden' }}>
                  <div style={{ ...head(blue), border: 'none', gridColumn: '1 / -1' }}>저소득가정 학생현황 <span style={{ fontWeight: 400, fontSize: '0.82em' }}>({pct(stat.계, schoolTotal)}%)</span></div>
                  {/* 구분 이름은 작은 글자로 한 줄에. 제목 옆 괄호는 저소득 비율(저소득 ÷ 전체). 학교장 추천은 저소득 수에 들지 않는 참고용이라 회색 */}
                  {['수급자', '한부모', '차상위', '60% 이하', '학교장'].map((h, i) => <div key={h} style={{ ...head(blue), border: 'none', fontWeight: 600, fontSize: v(10, 9), whiteSpace: 'nowrap', padding: '3px 0', ...(i === 4 && { color: MUTED }) }}><span data-col={i} style={{ display: 'inline-block' }}>{h}</span></div>)}
                  {/* 한부모: 가구자격 한부모 수, 아래 괄호에 전체 한부모급여 수 (학생현황 화면과 반대) */}
                  {[stat.기초, stat.한부모, stat.차상위, stat.중위60, stat.학교장].map((n, i) => (
                    <div key={i} style={{ ...cell, border: 'none', background: 'var(--surface)', fontWeight: num, padding: '3px 0', whiteSpace: 'nowrap', ...(i === 4 && { color: MUTED }) }}>
                      <span data-col={i} style={{ display: 'inline-block' }}>{n}명{i === 1 && <><br /><span style={{ fontSize: 9, fontWeight: 400, color: MUTED }}>({stat.hh한부모}명)</span></>}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
            {caseStudentCard(blue)}
          </div>
        </Section>

        {/* 2. 사례관리 현황: [구분·실적·누계 표] [자원연계 내용] */}
        <Section no={2} title="사례관리 현황" slogan="학생 한 명 한 명의 이야기에 귀 기울입니다." t={green}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: v(12, 8) }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', borderStyle: 'hidden' }}>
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
                    ['사례회의', rd.month.교내사례회의 + rd.month.통합사례회의, rd.total.교내사례회의 + rd.total.통합사례회의],
                  ] as [string, number, number][]).map(([k, m, t]) => (
                    <tr key={k}>
                      <td style={{ ...cell, ...lab }}>{k}</td>
                      <td style={{ ...cell, fontWeight: num }}>{m}회</td>
                      <td style={cell}>{t}회</td>
                    </tr>
                  ))}
                  {/* 자원연계: 횟수 아래에 환산금액(만원)을 같은 칸에 */}
                  <tr>
                    <td style={{ ...cell, ...lab }}>자원연계<br /><span style={{ fontSize: 9, fontWeight: 400, color: MUTED }}>(환산금액)</span></td>
                    <td style={{ ...cell, fontWeight: num }}>{rd.month.자원연계건}회<br /><span style={{ fontSize: 9, fontWeight: 400, color: MUTED }}>({rd.month.자원연계만원}만원)</span></td>
                    <td style={cell}>{rd.total.자원연계건}회<br /><span style={{ fontSize: 9, color: MUTED }}>({rd.total.자원연계만원}만원)</span></td>
                  </tr>
                </tbody>
              </table>
            </Card>
            <Card>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: v(8, 6) }}>
                <span style={cardTitle(green.main)}>자원연계 내용</span>
              </div>
              {d.resource.items.length || resourceNotes.length ? (
                <ul style={{ margin: 0, paddingLeft: 14, fontSize: plain ? 9 : 10, lineHeight: 1.6, textAlign: 'left' }}>
                  {d.resource.items.map((x, i) => (
                    <li key={i}>{x.label}{x.wonStr && <span style={{ fontSize: plain ? 7.5 : 8.5, color: MUTED }}> {x.wonStr}</span>}</li>
                  ))}
                  {resourceNotes.map((x, i) => <li key={`n${i}`}>{x}</li>)}
                </ul>
              ) : <>—</>}
              <NoteInput value={note.resource} onSave={t => saveNote('resource', t)} />
            </Card>
          </div>
        </Section>

        {/* 3. 네트워크 및 협의회 현황: [소분류 협의회별 횟수] [회의명 목록] */}
        <Section no={3} title="네트워크 및 협의회 현황" slogan="함께하는 네트워크, 더 넓은 지원!" t={purple}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: v(12, 8) }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', borderStyle: 'hidden' }}>
                <thead>
                  <tr>
                    <th colSpan={2} style={head(purple)}>구분</th>
                    <th style={head(purple)}>실적</th>
                    <th style={head(purple)}>누계</th>
                  </tr>
                </thead>
                <tbody>
                  {/* 소분류 협의회별로 센다. 대분류(교내·교외·공동사업 운영)는 묶음 이름만 왼쪽에 */}
                  {([
                    ['교내협의회', [['소위원회', '소위원회'], ['기타협의회', '기타 협의회']]],
                    ['교외협의회', [['기관장협의회', '기관장 협의회'], ['지역협의회', '지역 협의회']]],
                    ['공동사업 운영', [['공동사업협의회', '공동사업 협의회'], ['공동추진', '공동추진']]],
                  ] as const).flatMap(([group, items]) => items.map(([key, label], i) => (
                    <tr key={key}>
                      {i === 0 && <td rowSpan={items.length} style={{ ...cell, fontWeight: plain ? 700 : 600, background: plain ? C_ALT : purple.soft }}>{group}</td>}
                      <td style={{ ...cell, textAlign: 'left', fontWeight: 600 }}>{label}</td>
                      <td style={{ ...cell, fontWeight: num }}>{rd.month.협의회[key]}회</td>
                      <td style={cell}>{rd.total.협의회[key]}회</td>
                    </tr>
                  )))}
                </tbody>
              </table>
            </Card>
            <Card style={{ padding: v('4px 10px 10px', '3px 8px 8px') }}>
              <div style={{ ...cardTitle(purple.main), marginBottom: v(5, 3) }}>회의명</div>
              {(() => {
                const LABELS: Record<string, string> = { 교내: '교내협의회', 교외: '교외협의회', 공동: '공동사업' };
                const active = (['교내', '교외', '공동'] as const).filter(m => d.councils[m].count > 0);
                if (!active.length && !councilNotes.length) return <span style={{ fontSize: txt, color: MUTED }}>—</span>;
                const totalItems = active.reduce((s, m) => s + d.councils[m].items.length, 0) + councilNotes.length;
                const itemFs = totalItems > 17 ? 7 : totalItems > 13 ? 7.5 : totalItems > 9 ? 8 : totalItems > 5 ? 9 : (plain ? 9 : 10);
                const groupFs = Math.min(txt, itemFs + 1);
                return (
                  <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {active.map((major, idx) => {
                      const c = d.councils[major];
                      return (
                        <li key={major} style={{ marginTop: idx ? v(5, 3) : 0 }}>
                          <div style={{ fontSize: groupFs, fontWeight: 700, color: plain ? INK : purple.main }}>
                            {idx + 1}. [{LABELS[major]}] {c.count}건
                          </div>
                          <ul style={{ margin: '1px 0 0', paddingLeft: v(16, 12), listStyle: 'none' }}>
                            {c.items.map((item, i) => (
                              <li key={i} style={{ fontSize: itemFs, lineHeight: 1.5, paddingLeft: v(10, 8), position: 'relative' }}>
                                <span style={{ position: 'absolute', left: 0 }}>•</span>
                                {item.day}일 {item.name}{item.topic ? `(${item.topic})` : ''}
                              </li>
                            ))}
                          </ul>
                        </li>
                      );
                    })}
                    {councilNotes.length > 0 && (
                      <li style={{ marginTop: active.length ? v(5, 3) : 0 }}>
                        <ul style={{ margin: 0, paddingLeft: v(16, 12), listStyle: 'none' }}>
                          {councilNotes.map((x, i) => (
                            <li key={i} style={{ fontSize: itemFs, lineHeight: 1.5, paddingLeft: v(10, 8), position: 'relative' }}>
                              <span style={{ position: 'absolute', left: 0 }}>•</span>{x}
                            </li>
                          ))}
                        </ul>
                      </li>
                    )}
                  </ol>
                );
              })()}
              <NoteInput value={note.council} onSave={t => saveNote('council', t)} />
            </Card>
          </div>
        </Section>

        {/* 4. 프로그램 진행 — 그해 프로그램 표(상태순) + 예산 도넛 */}
        <Section no={4} title="프로그램 진행" slogan="함께하는 프로그램, 더 큰 변화로! ♡" t={orange}>
          <div style={{ display: 'grid', gridTemplateColumns: v('1fr 250px', '1fr 160px'), gap: v(12, 8) }}>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {/* 옆 예산 칸이 더 길면 표 아래가 비지 않게 줄 높이를 늘려 칸을 채운다 */}
              <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', borderStyle: 'hidden', tableLayout: 'fixed' }}>
                <colgroup><col style={{ width: '26%' }} /><col /><col style={{ width: '11%' }} /><col style={{ width: '11%' }} /><col style={{ width: '12%' }} /><col style={{ width: '17%' }} /></colgroup>
                {/* 참여학생수: 실인원(출석부에 있는 학생 전부) / 연인원(회기마다 나온 학생 수 합), 괄호는 그중 우선지원학생 */}
                <thead><tr>
                  {['프로그램명', '활동내용'].map(h => <th key={h} rowSpan={2} style={head(orange)}>{h}</th>)}
                  <th colSpan={2} style={head(orange)}>참여학생수 <span style={{ fontSize: '0.82em' }}>(우선지원)</span></th>
                  {['운영횟수', '월집행액\n(사용률)'].map(h => <th key={h} rowSpan={2} style={head(orange)}>{h}</th>)}
                </tr><tr>
                  {['실인원', '연인원'].map(h => <th key={h} style={{ ...head(orange), fontSize: '0.9em', padding: '3px 0' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {programRows.map((p, i) => p ? (
                    <tr key={i}>
                      <td style={{ ...pcell, fontWeight: plain ? 600 : 700, fontSize: plain ? 10 : v(11, 9.5) }} title={p.name}><ProgramName name={p.name} /></td>
                      <td style={{ ...pcell, textAlign: 'left' }}><ActivityCell saved={note.activities[p.id] ?? ''} auto={p.activity} onSave={t => saveActivity(p.id, t)} /></td>
                      {([[p.students, p.welfare], [p.visits, p.welfareVisits]] as const).map(([n, w], k) => <td key={k} style={pcell}>{n}<span style={{ fontSize: '0.8em', color: MUTED }}> ({w})</span></td>)}
                      <td style={pcell}>{p.sessions}회<br /><span style={{ fontSize: 9, fontWeight: plain ? 400 : 700, color: plain ? MUTED : statusColor[p.status] }}>{p.status}</span></td>
                      <td style={pcell}>{won(p.monthSpent)}{p.rate !== null && <><br /><span style={{ color: MUTED }}>({p.rate}%)</span></>}</td>
                    </tr>
                  ) : (
                    <tr key={i}>{Array.from({ length: 6 }, (_, c) => <td key={c} style={{ ...pcell, height: v(30, 24), color: MUTED }}>—</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </Card>
            {/* 프로그램 운영현황(개수) → 우선지원학생 참여율 → 예산사용 현황 순. 개수가 더 중요해 위로.
                옆 프로그램 표가 길어지면 세 묶음 사이 간격이 벌어지고(space-between), 짧으면 최소 간격(gap)을 지킨다 */}
            <Card bare style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: v(18, 12) }}>
              <div>
              <div style={{ ...(plain ? cardTitle('') : { fontSize: v(14, 13), fontWeight: 800, color: orange.main }), marginBottom: v(8, 5) }}>프로그램 운영현황</div>
              <div style={{ display: 'grid', gap: plain ? 0 : 5, ...(plain && { border: `1px solid ${C_BORDER}` }) }}>
                {([['총 개수', d.programs.length], ['진행중', d.programs.filter(p => p.status === '진행중').length], ['종료', d.programs.filter(p => p.status === '종료').length]] as const).map(([k, n], i) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: txt,
                    ...(plain ? { borderTop: i ? `1px solid ${C_BORDER}` : 'none' } : { background: orange.soft, borderRadius: 'var(--r-6)', padding: '3px 10px' }) }}>
                    <span style={plain ? { fontWeight: 600, background: C_HEADER, borderRight: `1px solid ${C_BORDER}`, padding: '3px 10px', minWidth: '45%' } : { color: MUTED }}>{k}</span>
                    <b style={{ fontSize: plain ? txt : 13, fontWeight: plain ? 400 : 800, padding: plain ? '3px 10px' : 0 }}>{n}개</b>
                  </div>
                ))}
              </div>
              </div>
              {/* 우선지원학생 참여율: 가로 막대 */}
              <div style={{ fontSize: txt }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ color: orange.main }}>우선지원학생 참여율</b><b>{d.welfareRate === null ? '—' : `${d.welfareRate}%`}</b></div>
                <div style={{ height: 8, marginTop: 4, background: plain ? THEMES.blue.line : orange.soft, borderRadius: plain ? 'var(--r-3)' : 'var(--r-6)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, d.welfareRate ?? 0)}%`, height: '100%', background: plain ? THEMES.blue.main : orange.main }} />
                </div>
              </div>
              <div>
              <div style={{ ...(plain ? cardTitle('') : { fontSize: v(14, 13), fontWeight: 800, color: orange.main }), marginBottom: v(8, 5) }}>예산사용 현황</div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: v(10, 8) }}>
                <Donut parts={[[d.budget.spent, plain ? THEMES.blue.main : orange.main]]} total={d.budget.total} track={plain ? THEMES.blue.line : orange.line} size={v(84, 60)}>{pct(d.budget.spent, d.budget.total)}%</Donut>
                <div style={{ display: 'grid', gap: 6, fontSize: txt }}>
                  <div><b>전체 예산</b><br />{won(d.budget.total)}</div>
                  <div><b>예산 잔액</b><br />{won(d.budget.total - d.budget.spent)}</div>
                </div>
              </div>
              </div>
            </Card>
          </div>
        </Section>

        {!plain && (
          <footer style={{ marginTop: v(14, 7), padding: v('10px 0', '6px 0'), textAlign: 'center', fontSize: 12, color: MUTED, background: orange.soft, borderRadius: 'var(--r-10)' }}>
            교육복지실은 앞으로도 학생들의 꿈과 성장을 위해 최선을 다하겠습니다.
          </footer>
        )}
      </div>
  );
};

// 교육청 월 실적보고서(OfficeMonthlyReport)도 같은 상자·도넛·표 칸을 쓴다
export { Section, Card, Donut, THEMES, INK, MUTED, LINE, PaperCtx, useCell, A4_PX, NoteInput };
