import React, { useEffect, useRef, useState } from 'react';
import { PdfSaveButton } from './reportUtils';
import { Section, Card, Donut, THEMES, INK, MUTED, LINE, PaperCtx, useCell, A4_PX } from './MonthlyReport';
import { FieldRow, fieldInput } from '../ui/FieldRow';
import SectionCard from '../ui/SectionCard';
import { readData } from '../../lib/storage';
import { MONTH_FILE, monthSummary, writeMine, SUPPORT_ROWS, type OfficeActivity, type OfficeMonthNote, type OfficeSettings, type OfficeType } from '../../lib/officeReport';

// 교육청 월 실적보고서: 선생님이 만든 monthly.py·견본 PDF 양식. 학교 월 실적보고서와 같은 상자·색을 쓰고 A4 한 장으로 PDF 저장한다.
// 견본의 '이번 달 활동 내역'(④)은 빼고, 그 달 활동을 ②·③ 오른쪽 칸에 날짜와 함께 보여 준다 (견본 메모 해석, 선생님 확인 전)
const n = (v: string) => Number(v) || 0;
const short = (d: string) => d.slice(2); // 2026.04.05 → 26.04.05
const lines = (v: string) => v.split('\n').map(l => l.trim().replace(/^[-·○•]\s*/, '')).filter(Boolean);
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const SUPPORT_LABEL = ['지역교육복지협의회', '실무지원팀', '연구지원팀'];
const SCHOOL_TYPES: [OfficeType, string][] = [['consult', '컨설팅'], ['training', '담당자 연수'], ['case', '사례회의']];
const NET_TYPES: [OfficeType, string, string][] = [['joint', '공동사업', '건'], ['meeting', '각종 회의', '회'], ['workshop', '연수·워크숍', '회']];

const OfficeMonthlyReport: React.FC<{ uid: string; list: OfficeActivity[]; settings: OfficeSettings }> = ({ uid, list, settings }) => {
  const [month, setMonth] = useState(thisMonth);
  const [notes, setNotes] = useState<OfficeMonthNote[]>([]);
  const [draft, setDraft] = useState<OfficeMonthNote>({ id: '', userId: uid, month, author: '', good: '', ask: '' });
  useEffect(() => { readData<OfficeMonthNote>(MONTH_FILE).then(all => setNotes(all.filter(x => x.userId === uid))); }, [uid]);
  // 달을 바꾸면 그 달에 적어 둔 내용을 불러온다(작성자는 지난 달 것을 이어 쓴다)
  useEffect(() => {
    const saved = notes.find(x => x.month === month);
    setDraft(d => saved ?? { id: `${uid}-${month}`, userId: uid, month, author: d.author, good: '', ask: '' });
  }, [month, notes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // 입력 0.6초 뒤 자동 저장
  useEffect(() => {
    if (!draft.id) return;
    const saved = notes.find(x => x.month === draft.month);
    if (saved && JSON.stringify(saved) === JSON.stringify(draft)) return;
    if (!saved && !draft.good && !draft.ask && !draft.author) return;
    const t = window.setTimeout(() => {
      const next = [...notes.filter(x => x.month !== draft.month), draft];
      writeMine(MONTH_FILE, uid, next).then(() => setNotes(next));
    }, 600);
    return () => window.clearTimeout(t);
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  // 화면도 A4 용지를 그대로 그리고 칸 폭에 맞춰 확대
  const wrapRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1.3, el.clientWidth / A4_PX)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ms = monthSummary(list, settings.start, settings.end, month);
  const sheet = (extra?: React.CSSProperties) => (
    <div style={{ width: '210mm', minHeight: '297mm', boxSizing: 'border-box', padding: '8mm 10mm', background: 'var(--surface)', ...extra }}>
      <PaperCtx.Provider value={true}><Sheet ms={ms} settings={settings} note={draft} month={month} /></PaperCtx.Provider>
    </div>
  );
  const set = (patch: Partial<OfficeMonthNote>) => setDraft(d => ({ ...d, ...patch }));
  const area = (v: string, k: 'good' | 'ask') => <textarea value={v} rows={3} onChange={e => set({ [k]: e.target.value })} placeholder="한 줄에 한 항목" style={{ ...fieldInput, width: '100%', resize: 'vertical' }} />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' }}>
      <div className="no-print"><SectionCard title="보고서에 넣을 내용">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' }}>
          <FieldRow label="보고 월" hint="실적은 그 달, 누계는 보고 기간 시작일부터 그 달 말일까지예요. 운영학교·지원체계는 '직접 입력 항목' 값을 써요.">
            <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} style={{ ...fieldInput, width: 180 }} />
          </FieldRow>
          <FieldRow label="작성자"><input value={draft.author} onChange={e => set({ author: e.target.value })} style={{ ...fieldInput, width: 240 }} /></FieldRow>
          <FieldRow label="이번 달 주요 성과">{area(draft.good, 'good')}</FieldRow>
          <FieldRow label="이번 달 건의사항">{area(draft.ask, 'ask')}</FieldRow>
          <div style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)' }}>아래 보고서의 글자·숫자를 눌러 바로 고칠 수 있어요. 고친 대로 인쇄·PDF 저장되지만 저장되지는 않아서, 다른 화면에 다녀오면 원래대로 돌아가요.</div>
        </div>
      </SectionCard></div>
      <div ref={wrapRef} style={{ position: 'relative' }}>
        <PdfSaveButton fileName={`${month.slice(2, 4)}년_${Number(month.slice(5))}월_실적보고서_${settings.orgName || '교육지원청'}`} />
        <style>{'@page { size: A4 portrait; margin: 0; }'}</style>
        {/* 화면에서 글자를 눌러 바로 고친 그대로 인쇄된다(저장 안 함). 값이 바뀌면 key가 바뀌어 새로 그려지므로 고친 내용은 자동값으로 돌아간다 */}
        <div className="print-bare" style={{ padding: '44px 0 24px' }}>
          <div key={JSON.stringify([ms, settings, draft])} className="office-sheet" contentEditable suppressContentEditableWarning spellCheck={false}
            style={{ width: '210mm', zoom, margin: '0 auto', border: '1px solid var(--border)', outline: 'none' }}>{sheet()}</div>
        </div>
      </div>
    </div>
  );
};

const Sheet: React.FC<{ ms: ReturnType<typeof monthSummary>; settings: OfficeSettings; note: OfficeMonthNote; month: string }> = ({ ms, settings: s, note, month }) => {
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
  const thisMonthSchools = [...new Set(schoolActs.flatMap(a => a.schools))];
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
          <div style={{ fontSize: 28, fontWeight: 900, color: blue.main, letterSpacing: -1 }}>{Number(month.slice(5))}월 실적 보고서</div>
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
            <Donut parts={[[n(s.schoolsBiz), blue.main], [n(s.schoolsLinked), THEMES.green.main], [n(s.schoolsHope), THEMES.orange.main]]} total={runSchools} track={blue.line} size={76}>{runSchools}</Donut>
            <div style={{ fontSize: 10, color: MUTED }}>
              <span style={{ color: blue.main }}>●</span> 사업 {n(s.schoolsBiz)} · <span style={{ color: THEMES.green.main }}>●</span> 연계 {n(s.schoolsLinked)} · <span style={{ color: THEMES.orange.main }}>●</span> 희망교실 {n(s.schoolsHope)}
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
            {tbl(['구분', '실적', '누계'], [
              ...SCHOOL_TYPES.flatMap(([t, label]) => [
                [`${label} 횟수`, `${now[t].count}회`, `${acc[t].count}회`],
                [`${label} 참여학교`, `${now[t].schools.length}교`, `${acc[t].schools.length}교`],
              ]),
              ['사례회의 참여기관', `${now.case.orgs.length}곳`, `${acc.case.orgs.length}곳`],
            ], green)}
          </Card>
          <Card style={{ flex: 1 }}>
            {title('이번 달 지원 학교', green.main)}
            <div style={{ fontSize: 11, marginBottom: 6 }}>{thisMonthSchools.join(', ') || '—'}</div>
            {list(schoolActs.map(a => <>{actLine(a)}</>))}
          </Card>
        </div>
      </Section>

      <Section no={3} title="지역 네트워크 및 협의회 현황" slogan="함께하는 네트워크, 더 넓은 지원!" t={purple}>
        <div style={row}>
          <Card style={{ width: '50%', padding: 0 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['구분', '항목', '실적', '누계'].map(h => <th key={h} style={head(purple)}>{h}</th>)}</tr></thead>
              <tbody>{NET_TYPES.flatMap(([t, label, unit]) => ([
                [t === 'joint' ? '사업 건수' : '운영 횟수', `${now[t].count}${unit}`, `${acc[t].count}${unit}`],
                ['참여학교', `${now[t].schools.length}교`, `${acc[t].schools.length}교`],
                ['참여기관', `${now[t].orgs.length}곳`, `${acc[t].orgs.length}곳`],
              ] as string[][]).map((r, i) => (
                <tr key={t + i}>{i === 0 && <td rowSpan={3} style={cell}>{label}</td>}{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>
              )))}</tbody>
            </table>
          </Card>
          <Card style={{ flex: 1 }}>
            {title('사업·회의·연수명', purple.main)}
            {list(netActs.map(a => <>{actLine(a)}{a.orgs.length ? <span style={{ color: MUTED }}> · {a.orgs.join(', ')}</span> : null}</>))}
          </Card>
        </div>
      </Section>

      <Section no={4} title="주요 성과 및 건의사항" slogan="다음 달을 위한 기록" t={blue}>
        <div style={row}>
          <Card style={{ width: '50%' }}>{title('주요 성과', blue.main)}{list(lines(note.good))}</Card>
          <Card style={{ flex: 1 }}>{title('건의사항', blue.main)}{list(lines(note.ask))}</Card>
        </div>
      </Section>

      <div style={{ marginTop: 8, background: THEMES.orange.soft, borderRadius: 'var(--r-8)', textAlign: 'center', padding: 6, color: THEMES.orange.main, fontWeight: 700, fontSize: 11 }}>
        교육지원청은 앞으로도 학생들의 꿈과 성장을 위해 최선을 다하겠습니다.
      </div>
    </div>
  );
};

export default OfficeMonthlyReport;
