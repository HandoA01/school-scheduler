import React, { useEffect, useRef, useState } from 'react';
import { PdfSaveButton } from './reportUtils';
import { Section, Card, Donut, THEMES, INK, MUTED, LINE, PaperCtx, useCell, A4_PX, NoteInput } from './MonthlyReport';
import type { DateRange } from '../../types';
import { readData } from '../../lib/storage';
import { MONTH_FILE, monthSummary, uniqueNames, writeMine, SUPPORT_ROWS, type OfficeActivity, type OfficeMonthNote, type OfficeSettings, type OfficeType } from '../../lib/officeReport';

// 교육청 월 실적보고서: 선생님이 만든 monthly.py·견본 PDF 양식. 학교 월 실적보고서와 같은 상자·색을 쓰고 A4 한 장으로 PDF 저장한다.
// 견본의 '이번 달 활동 내역'(④)은 빼고, 그 달 활동을 ②·③ 오른쪽 칸에 날짜와 함께 보여 준다 (견본 메모 해석, 선생님 확인 전)
const n = (v: string) => Number(v) || 0;
const short = (d: string) => d.slice(2); // 2026.04.05 → 26.04.05
const SUPPORT_LABEL = ['지역교육복지협의회', '실무지원팀', '연구지원팀'];
const SCHOOL_TYPES: [OfficeType, string][] = [['consult', '컨설팅'], ['training', '담당자 연수'], ['case', '사례회의']];
const NET_TYPES: [OfficeType, string, string][] = [['joint', '공동사업', '건'], ['meeting', '각종 회의', '회'], ['workshop', '연수·워크숍', '회']];

// 운영학교 도넛: 사업 파랑 · 연계 하늘 · 희망교실 분홍 (견본 색)
const SKY = 'var(--cat-council-chart)', PINK = 'var(--cat-homevisit-chart)';
const pad = (v: number) => String(v).padStart(2, '0');
const split = (v: string) => v.split(/[,\n]/).map(t => t.trim().replace(/^[-·○•]\s*/, '')).filter(Boolean);

// 학교 월 실적표와 같은 틀: 기간은 화면 위 '날짜 선택', 직접 적는 칸(주요 성과·건의사항)만 입력칸이 있고 나머지는 자동 계산
const OfficeMonthlyReport: React.FC<{ uid: string; author: string; list: OfficeActivity[]; settings: OfficeSettings; dateRange: DateRange; yearly?: boolean; excelButton?: React.ReactNode; onSettings?: (p: Partial<OfficeSettings>) => void }> = ({ uid, author, list, settings, dateRange: r, yearly, excelButton, onSettings }) => {
  const first = `${r.startYear}.${pad(r.startMonth)}.${pad(r.startDay)}`, last = `${r.endYear}.${pad(r.endMonth)}.${pad(r.endDay)}`;
  const month = yearly ? String(r.startYear) : `${r.startYear}-${pad(r.startMonth)}`; // 주요 성과·건의사항은 시작 달(연말은 그 해) 것으로 저장
  const [notes, setNotes] = useState<OfficeMonthNote[]>([]);
  useEffect(() => { readData<OfficeMonthNote>(MONTH_FILE).then(all => setNotes(all.filter(x => x.userId === uid))); }, [uid]);
  const found = notes.find(x => x.month === month) ?? { id: `${uid}-${month}`, userId: uid, month, author: '', good: '', ask: '' };
  // 연말 주요 성과·건의사항은 엑셀 양식(직접 입력 항목)과 같은 값이라 설정에 저장한다
  const note = yearly ? { ...found, good: settings.achievements, ask: settings.suggestions } : found;
  const save = (k: 'good' | 'ask', text: string) => {
    if (yearly) { onSettings?.(k === 'good' ? { achievements: text } : { suggestions: text }); return; }
    const all = [...notes.filter(x => x.month !== month), { ...note, author, [k]: text }];
    setNotes(all);
    writeMine(MONTH_FILE, uid, all);
  };

  // 화면도 A4 용지를 그대로 그리고 칸 폭에 맞춰 확대
  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1.4, el.clientWidth / A4_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ms = monthSummary(list, first, last);
  const sheet = (extra?: React.CSSProperties) => (
    <div style={{ width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '8mm 10mm', background: 'var(--surface)', ...extra }}>
      <PaperCtx.Provider value={true}><Sheet ms={ms} settings={settings} note={{ ...note, author }} title={yearly ? `${r.startYear}년 실적 보고서` : `${r.startMonth}월 실적 보고서`} yearly={yearly} onSave={save} /></PaperCtx.Provider>
    </div>
  );
  return (
    <div ref={wrapRef} style={{ position: 'relative', maxWidth: 1100, margin: '0 auto' }}>
      <PdfSaveButton fileName={`${String(r.startYear).slice(2)}년_${yearly ? '' : `${r.startMonth}월_`}실적보고서_${settings.orgName || '교육지원청'}`} before={excelButton} />
      <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
      <div className="screen-only" style={{ padding: '44px 0 24px' }}>{sheet({ zoom, margin: '0 auto', border: '1px solid var(--border)' })}</div>
      <div className="print-only a4-sheet">{sheet()}</div>
    </div>
  );
};

const Sheet: React.FC<{ ms: ReturnType<typeof monthSummary>; settings: OfficeSettings; note: OfficeMonthNote; title: string; yearly?: boolean; onSave: (k: 'good' | 'ask', t: string) => void }> = ({ ms, settings: s, note, title: sheetTitle, yearly, onSave }) => {
  // 연말은 1년이 실적이라 누계 칸을 뺀다
  const cut = (r: string[]) => yearly ? r.slice(0, -1) : r;
  const { cell, head } = useCell();
  const { blue, green, purple } = THEMES;
  const { now, acc, acts } = ms;
  const row: React.CSSProperties = { display: 'flex', gap: 8 };
  const title = (t: string, color: string) => <div style={{ fontSize: 12, fontWeight: 800, color, marginBottom: 4 }}>{t}</div>;
  const list = (items: React.ReactNode[]) => items.length
    ? <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11, lineHeight: 1.6, color: INK }}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    : <div style={{ fontSize: 11, color: MUTED }}>—</div>;
  const actLine = (a: OfficeActivity) => <><span style={{ color: MUTED }}>{short(a.date).slice(3)}</span> {a.name}{a.schools.length ? <span style={{ color: MUTED }}> · {a.schools.join(', ')}</span> : null}</>;
  const runSchools = n(s.schoolsBiz) + n(s.schoolsLinked) + n(s.schoolsHope);
  const schoolActs = acts.filter(a => SCHOOL_TYPES.some(([t]) => t === a.type));
  const netActs = acts.filter(a => NET_TYPES.some(([t]) => t === a.type));
  const thisMonthSchools = uniqueNames(schoolActs.flatMap(a => a.schools), true); // 가나초·가나초등학교는 한 번만
  const netNote = (t: OfficeType) => (s.notes as Record<string, string>)[t]?.trim();
  const split_: React.CSSProperties = { borderRight: `1px solid ${LINE}` }; // 구분 | 항목 사이 세로선
  const tbl = (headCols: string[], rows: React.ReactNode[][], t: typeof blue) => (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr>{headCols.map(h => <th key={h} style={head(t)}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>)}</tbody>
    </table>
  );

  return (
    <div style={{ fontFamily: "'Malgun Gothic','Apple SD Gothic Neo',sans-serif", color: INK }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: blue.main }}>교육복지우선지원사업</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: blue.main, letterSpacing: -1 }}>{sheetTitle}</div>
          <div style={{ fontSize: 11, color: MUTED }}>더 많은 학생이 행복한 성장을 할 수 있도록, 교육지원청이 함께합니다.</div>
        </div>
        <Card style={{ width: 230, padding: '2px 10px' }}>
          {([['실적기간', `${short(ms.first)}~${short(ms.last).slice(3)}`], ['기관명', s.orgName], ['작성자', note.author]] as const).map(([k, v], i) => (
            <div key={k} style={{ display: 'flex', gap: 6, padding: '4px 0', fontSize: 11, borderTop: i ? `1px solid ${LINE}` : 'none' }}>
              <span style={{ width: 48, color: MUTED }}>{k}</span><b>{v || '—'}</b>
            </div>
          ))}
        </Card>
      </header>

      <Section no={1} title="사업 운영 현황" slogan="학교를 든든하게 받치는 지원체계" t={blue}>
        <div style={row}>
          <Card style={{ width: '32%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            {title('운영학교(교)', INK)}
            <Donut parts={[[n(s.schoolsBiz), blue.main], [n(s.schoolsLinked), SKY], [n(s.schoolsHope), PINK]]} total={runSchools} track={blue.line} size={76}>{runSchools}</Donut>
            <div style={{ fontSize: 10, color: MUTED }}>
              <span style={{ color: blue.main }}>●</span> 사업 {n(s.schoolsBiz)} · <span style={{ color: SKY }}>●</span> 연계 {n(s.schoolsLinked)} · <span style={{ color: PINK }}>●</span> 희망교실 {n(s.schoolsHope)}
            </div>
          </Card>
          <Card style={{ flex: 1 }}>
            {title('교육지원청 운영 지원체계', INK)}
            {tbl(['구분', '구성', '운영횟수', '구성원', '비고'], SUPPORT_ROWS.map((_, i) => {
              const r = s.support[i];
              return [SUPPORT_LABEL[i], r.formed || '—', `${n(r.counts[0])}회`, `${r.counts.slice(1).reduce((x, v) => x + n(v), 0)}명`, r.note || '—'];
            }), blue)}
          </Card>
        </div>
      </Section>

      <Section no={2} title="학교 지원 실적" slogan="현장의 목소리에 귀 기울입니다." t={green}>
        <div style={row}>
          <Card style={{ width: '50%', padding: 0 }}>
            {/* ③처럼 구분(컨설팅·담당자 연수·사례회의)을 한 칸으로 묶는다 */}
            <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse' }}>{/* 오른쪽 칸이 길어도 아래가 비지 않게 줄 높이를 늘린다 */}
              <thead><tr>{cut(['구분', '항목', '실적', '누계']).map(h => <th key={h} style={{ ...head(green), ...(h === '구분' ? split_ : {}) }}>{h}</th>)}</tr></thead>
              <tbody>{SCHOOL_TYPES.flatMap(([t, label]) => {
                const rows = ([
                  ['횟수', `${now[t].count}회`, `${acc[t].count}회`],
                  ['참여학교', `${now[t].schools.length}교`, `${acc[t].schools.length}교`],
                  ...(t === 'case' ? [['참여기관', `${now.case.orgs.length}곳`, `${acc.case.orgs.length}곳`]] : []),
                ] as string[][]).map(cut);
                return rows.map((r, i) => (
                  <tr key={t + i}>{i === 0 && <td rowSpan={rows.length} style={{ ...cell, ...split_ }}>{label}</td>}{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>
                ));
              })}</tbody>
            </table>
          </Card>
          <Card style={{ flex: 1 }}>
            {title(yearly ? '올해 지원 학교' : '이번 달 지원 학교', green.main)}
            <div style={{ fontSize: 11, marginBottom: 6 }}>{thisMonthSchools.join(', ') || '—'}</div>
            {list(schoolActs.map(a => <>{actLine(a)}</>))}
          </Card>
        </div>
      </Section>

      <Section no={3} title="지역 네트워크 및 협의회 현황" slogan="함께하는 네트워크, 더 넓은 지원!" t={purple}>
        <div style={row}>
          <Card style={{ width: '50%', padding: 0 }}>
            <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{cut(['구분', '항목', '실적', '누계']).map(h => <th key={h} style={{ ...head(purple), ...(h === '구분' ? split_ : {}) }}>{h}</th>)}</tr></thead>
              <tbody>{NET_TYPES.flatMap(([t, label, unit]) => ([
                [t === 'joint' ? '사업 건수' : '운영 횟수', `${now[t].count}${unit}`, `${acc[t].count}${unit}`],
                ['참여학교', `${now[t].schools.length}교`, `${acc[t].schools.length}교`],
                ['참여기관', `${now[t].orgs.length}곳`, `${acc[t].orgs.length}곳`],
              ] as string[][]).map(cut).map((r, i) => (
                <tr key={t + i}>{i === 0 && <td rowSpan={3} style={{ ...cell, ...split_ }}>{label}</td>}{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>
              )))}</tbody>
            </table>
          </Card>
          <Card style={{ flex: 1 }}>
            {title('사업·회의·연수명', purple.main)}
            {list(netActs.map(a => <>{actLine(a)}{a.orgs.length ? <span style={{ color: MUTED }}> · {a.orgs.join(', ')}</span> : null}</>))}
            {/* 직접 입력의 네트워크 비고(엑셀 D16·H16·L16과 같은 값). 적은 것만 */}
            {NET_TYPES.some(([t]) => netNote(t)) && <div style={{ marginTop: 8 }}>
              {title('비고', purple.main)}
              {list(NET_TYPES.filter(([t]) => netNote(t)).map(([t, label]) => <><span style={{ color: MUTED }}>{label}</span> {netNote(t)}</>))}
            </div>}
          </Card>
        </div>
      </Section>

      <Section no={4} title="주요 성과 및 건의사항" slogan={yearly ? '다음 해를 위한 기록' : '다음 달을 위한 기록'} t={blue}>
        <div style={row}>
          <Card style={{ width: '50%' }}>{title('주요 성과', blue.main)}{list(split(note.good))}<NoteInput value={note.good} onSave={t => onSave('good', t)} /></Card>
          <Card style={{ flex: 1 }}>{title('건의사항', blue.main)}{list(split(note.ask))}<NoteInput value={note.ask} onSave={t => onSave('ask', t)} /></Card>
        </div>
      </Section>

      <div style={{ marginTop: 8, background: THEMES.orange.soft, borderRadius: 'var(--r-8)', textAlign: 'center', padding: 6, color: THEMES.orange.main, fontWeight: 700, fontSize: 11 }}>
        교육지원청은 앞으로도 학생들의 꿈과 성장을 위해 최선을 다하겠습니다.
      </div>
    </div>
  );
};

export default OfficeMonthlyReport;
