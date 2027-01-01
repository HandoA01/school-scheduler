import React, { useRef, useState } from 'react';
import ActionButton from './ui/ActionButton';
import Modal from './ui/Modal';
import Select from './ui/Select';
import ConfirmDialog from './ui/ConfirmDialog';
import LoadingPopup, { paint } from './ui/LoadingPopup';
import Badge from './ui/Badge';
import { TitleBar } from './ui/TitleMark';
import { thStyle, tdStyle } from './ui/Table';
import { fieldInput } from './ui/FieldRow';
import { useTheme } from '../store/themeStore';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import { readWorkbook, isCellFile, CELL_FILE_MESSAGE } from '../lib/readWorkbook';
import { parseCounselingWorkbook, recheckRow, toHomeVisit, type ParsedCounselRow, type RecheckContext } from '../lib/importCounselingExcel';
import { RELATION_OPTIONS, COUNSELING_METHOD_OPTIONS } from '../constants/counseling';
import { VISIT_TYPE_OPTIONS } from '../constants/homeVisit';
import type { CaseConferenceRecord, CounselingRecord, HomeVisitRecord, Student } from '../types';
import type { CouncilRecord } from '../constants/program';
import type { ResourceRecord } from '../constants/resource';
import { parseCouncilSheet, parseResourceSheet, type ImportRow } from '../lib/importBoksil3Sheets';

// 기본 디자인은 칸마다 테두리, 컬러 디자인은 목록 표(ui/Table) 규격: 가로줄만
const thS: React.CSSProperties = { padding: '6px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
const tdS: React.CSSProperties = { padding: '5px 8px', border: '1px solid var(--border)', fontSize: 9.5, textAlign: 'center', color: 'var(--text)', whiteSpace: 'nowrap' };
const heading: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 8px' };
const inp: React.CSSProperties = { ...fieldInput, padding: 'var(--sp-6) var(--sp-10)' };
// 펼친 입력칸 하나: 위에 이름표, 아래에 칸
const Field: React.FC<{ label: string; w: number | string; children: React.ReactNode }> = ({ label, w, children }) => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, width: w }}>
    <span style={{ fontSize: 'var(--fs-9)', fontWeight: 600, color: 'var(--text-muted)' }}>{label}</span>
    {children}
  </label>
);
const opts = (list: readonly string[]) => [{ value: '', label: '선택' }, ...list.map(o => ({ value: o, label: o }))];
const RELATIONS = opts(RELATION_OPTIONS.map(o => o.key));
const METHODS = opts(COUNSELING_METHOD_OPTIONS);
const VISIT_TYPES = VISIT_TYPE_OPTIONS.map(o => ({ value: o, label: o }));
type Counsel = ParsedCounselRow['counsel'];

const classOf = (r: ParsedCounselRow) => [r.counsel.grade, r.counsel.classNum].filter(Boolean).join('-') || '-';
// 명단에 없는 학생은 노란(주의) 배지. 파랑·빨강은 다른 뜻으로 쓰여서 피한다
const nameOf = (r: ParsedCounselRow) => r.counsel.studentName
  ? <>{r.counsel.studentName}{r.notInRoster && <span style={{ marginLeft: 6 }}><Badge tone="warning">명단에 없음</Badge></span>}</>
  : <span style={{ color: 'var(--text-muted)' }}>이름 없음</span>;
const statusOf = (r: ParsedCounselRow) => (r.duplicate ? '이미 있음' : r.include ? '추가' : '빼기');

type Extra = {
  councils: ImportRow<Omit<CouncilRecord, 'id'>>[];
  cases: ImportRow<Omit<CaseConferenceRecord, 'id' | 'userId'>>[];
  resources: ImportRow<Omit<ResourceRecord, 'id' | 'userId'>>[];
};
type ExtraKey = keyof Extra;
const EMPTY_EXTRA: Extra = { councils: [], cases: [], resources: [] };

// 이전 복실이 자료 불러오기 — 복실이3 엑셀 (설정 > 데이터 백업 및 복원): 버튼 → 파일 고르기 → 미리보기 → 가져오기
// 상담일지 시트(가정방문은 따로), 협의회 시트(사례회의는 사례회의 기록으로), 자원연계 시트를 한 번에 읽는다.
// 상담·가정방문 줄은 눌러서 고치고, 협의회·사례회의·자원연계 줄은 체크로 빼기만 한다(고치기는 가져온 뒤 각 화면에서)
const Boksil3Import: React.FC<{ onSaved?: () => void; label?: string; variant?: 'primary' | 'secondary'; style?: React.CSSProperties }> = ({ onSaved, label = '이전 복실이 자료 불러오기', variant = 'secondary', style }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const ctx = useRef<RecheckContext>({ students: [], existing: [], existingVisits: [] });
  const [rows, setRows] = useState<ParsedCounselRow[] | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [extra, setExtra] = useState<Extra>(EMPTY_EXTRA);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const bright = useTheme(s => s.theme) === 'bright';
  const th: React.CSSProperties = { ...(bright ? thStyle : thS), position: 'sticky', top: 0, zIndex: 1 };
  const td = bright ? tdStyle : tdS;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isCellFile(file.name)) { setMsg(CELL_FILE_MESSAGE); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoading(true);
    await paint();
    try {
      const wb = readWorkbook(await file.arrayBuffer());
      const mine = <T extends { userId?: string }>(l: T[]) => l.filter(r => r.userId === uid);
      const [allStudents, counsel, visits, councils, cases, resources] = await Promise.all([
        readData<Student & { userId?: string }>('students.json'), readData<CounselingRecord>('counseling.json'), readData<HomeVisitRecord>('homeVisit.json'),
        readData<CouncilRecord & { userId?: string }>('councils.json'), readData<CaseConferenceRecord>('caseconference.json'), readData<ResourceRecord>('resources.json'),
      ]);
      const students = mine(allStudents);
      ctx.current = { students, existing: mine(counsel), existingVisits: mine(visits) };
      const res = parseCounselingWorkbook(wb, students, ctx.current.existing, ctx.current.existingVisits);
      const cou = parseCouncilSheet(wb, mine(councils), mine(cases));
      const resc = parseResourceSheet(wb, students, mine(resources));
      const ex: Extra = { councils: cou?.councils ?? [], cases: cou?.cases ?? [], resources: resc?.rows ?? [] };
      if (res.rows.length + ex.councils.length + ex.cases.length + ex.resources.length === 0) {
        setMsg('불러올 기록을 찾지 못했어요.\n이전 복실이(복실이3) 엑셀 양식(상담일지·협의회·자원연계 시트)인지 확인해 주세요.'); return;
      }
      setRows(res.rows);
      setExtra(ex);
      setEditing(null);
      setWarnings([
        ...(res.rows.length ? res.warnings : []),
        ...(cou?.skipped ? [`협의회 시트에서 날짜나 대분류를 읽지 못한 ${cou.skipped}줄은 뺐어요.`] : []),
        ...(resc?.skipped ? [`자원연계 시트에서 신청날짜를 읽지 못한 ${resc.skipped}줄은 뺐어요.`] : []),
      ]);
    } catch (err) {
      setMsg(`파일을 열 수 없어요.\n엑셀(.xlsx) 형식으로 저장된 파일인지 확인해 주세요.\n(${(err as Error).message ?? err})`);
    } finally {
      setLoading(false);
    }
  };

  const patchRow = (rowNo: number, fn: (r: ParsedCounselRow) => ParsedCounselRow) => setRows(p => p && p.map(r => (r.rowNo === rowNo ? fn(r) : r)));
  // 내용을 고치면 명단·이미 있는 기록을 다시 본다
  const setField = (r: ParsedCounselRow, patch: Partial<Counsel>) =>
    patchRow(r.rowNo, x => recheckRow({ ...x, edited: true, counsel: { ...x.counsel, ...patch } }, ctx.current));

  const all = rows ?? [];
  const visitRows = all.filter(r => r.isVisit);
  const counselRows = all.filter(r => !r.isVisit);
  const newCounsel = counselRows.filter(r => r.include);
  const newVisits = visitRows.filter(r => r.include);
  const dupCount = all.filter(r => r.duplicate).length;
  const offRoster = all.filter(r => r.notInRoster && r.include).length;
  const picked = (k: ExtraKey) => (extra[k] as ImportRow<unknown>[]).filter(r => r.include);
  const extraCount = picked('councils').length + picked('cases').length + picked('resources').length;
  const extraDup = [...extra.councils, ...extra.cases, ...extra.resources].filter(r => r.duplicate).length;
  const toggleExtra = (k: ExtraKey, rowNo: number, on: boolean) =>
    setExtra(p => ({ ...p, [k]: (p[k] as ImportRow<unknown>[]).map(r => (r.rowNo === rowNo ? { ...r, include: on } : r)) }));

  const confirm = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !rows) return;
    setSaving(true);
    await paint();
    const stamp = Date.now();
    if (newCounsel.length) {
      const cur = await readData<CounselingRecord>('counseling.json');
      await writeData('counseling.json', [...cur, ...newCounsel.map((r, i) => ({ ...r.counsel, id: `counsel-${stamp}-${i}`, userId: uid }))]);
    }
    if (newVisits.length) {
      const cur = await readData<HomeVisitRecord>('homeVisit.json');
      await writeData('homeVisit.json', [...cur, ...newVisits.map((r, i) => toHomeVisit(r, `hv-${stamp}-${i}`, uid))]);
    }
    const add = async <T,>(file: string, list: T[]) => { if (list.length) await writeData(file, [...await readData<T>(file), ...list]); };
    await add('councils.json', extra.councils.filter(r => r.include).map((r, i) => ({ ...r.rec, id: `council-${stamp}-${i}`, userId: uid })));
    await add('caseconference.json', extra.cases.filter(r => r.include).map((r, i) => ({ ...r.rec, id: `cc-${stamp}-${i}`, userId: uid })));
    await add('resources.json', extra.resources.filter(r => r.include).map((r, i) => ({ ...r.rec, id: `res-${stamp}-${i}`, userId: uid })));
    setSaving(false);
    setRows(null);
    const done = [['상담기록', newCounsel.length], ['가정방문', newVisits.length], ['협의회', picked('councils').length], ['사례회의', picked('cases').length], ['자원연계', picked('resources').length]]
      .filter(([, n]) => n).map(([t, n]) => `${t} ${n}건`).join(', ');
    setMsg(`${done}을 가져왔어요.`);
    onSaved?.();
  };

  // 한 줄: 표는 그대로 두고, 누르면 바로 아래에 이름표 붙은 입력칸 묶음이 펼쳐진다. 맨 앞 체크를 끄면 가져오지 않는다
  const row = (r: ParsedCounselRow) => {
    const c = r.counsel, on = editing === r.rowNo;
    const text = (k: keyof Counsel) => <input value={c[k] as string} onChange={e => setField(r, { [k]: e.target.value })} style={inp} />;
    return (
      <React.Fragment key={r.rowNo}>
        <tr onClick={() => setEditing(on ? null : r.rowNo)}
          style={{ cursor: 'pointer', opacity: r.include ? 1 : 0.45, background: on ? 'var(--primary-tint)' : undefined }}>
          <td style={td} onClick={e => e.stopPropagation()}>
            <input type="checkbox" checked={r.include} disabled={r.duplicate} title={r.duplicate ? '이미 있는 기록이에요' : '체크를 끄면 가져오지 않아요'}
              onChange={e => patchRow(r.rowNo, x => ({ ...x, include: e.target.checked }))} style={{ accentColor: 'var(--primary)' }} />
          </td>
          <td style={td}>{r.rowNo}{r.edited && <div><Badge tone="neutral">수정됨</Badge></div>}</td>
          <td style={td}>{c.date}</td>
          <td style={td}>{classOf(r)}</td>
          <td style={td}>{nameOf(r)}</td>
          {r.isVisit ? <>
            <td style={td}>{r.relationRaw}</td>
            <td style={{ ...td, width: 110 }} onClick={e => e.stopPropagation()}>
              <Select variant="sm" value={r.visitType} options={VISIT_TYPES} onChange={v => patchRow(r.rowNo, x => ({ ...x, visitType: v }))} />
            </td>
          </> : <>
            <td style={td}>{[c.relations[0], c.targetDetail].filter(Boolean).join(' · ')}</td>
            <td style={td}>{c.method}</td>
          </>}
          <td style={{ ...td, textAlign: 'left', whiteSpace: 'normal', minWidth: 260 }}>{c.content}</td>
          <td style={{ ...td, whiteSpace: 'normal' }}>{c.note}</td>
          <td style={td}>{statusOf(r)}</td>
        </tr>
        {on && (
          <tr><td colSpan={10} style={{ padding: '12px 16px 14px', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 12px', alignItems: 'flex-end' }}>
              <Field label="날짜" w={140}><input type="date" value={c.date} onChange={e => setField(r, { date: e.target.value })} style={inp} /></Field>
              <Field label="학년" w={56}>{text('grade')}</Field>
              <Field label="반" w={56}>{text('classNum')}</Field>
              <Field label="이름" w={120}>{text('studentName')}</Field>
              {r.isVisit
                ? <Field label="관계" w={120}><input value={r.relationRaw} onChange={e => patchRow(r.rowNo, x => ({ ...x, edited: true, relationRaw: e.target.value }))} style={inp} /></Field>
                : <>
                  <Field label="대상" w={110}><Select value={c.relations[0] ?? ''} options={RELATIONS} onChange={v => setField(r, { relations: v ? [v] : [] })} /></Field>
                  <Field label="대상상세" w={130}>{text('targetDetail')}</Field>
                  <Field label="상담방법" w={120}><Select value={c.method} options={METHODS} onChange={v => setField(r, { method: v })} /></Field>
                </>}
              <Field label="내용" w="100%"><textarea value={c.content} onChange={e => setField(r, { content: e.target.value })} rows={3} style={{ ...inp, resize: 'vertical' }} /></Field>
              <Field label="비고" w={280}>{text('note')}</Field>
              <span style={{ marginLeft: 'auto' }}><ActionButton variant="primary" onClick={() => setEditing(null)}>다 고쳤어요</ActionButton></span>
            </div>
          </td></tr>
        )}
      </React.Fragment>
    );
  };
  // 협의회·사례회의·자원연계: 보기만 하고 체크로 빼기
  const simple = (k: ExtraKey, title: string, cols: string[], cells: (r: ImportRow<unknown>) => React.ReactNode[]) => {
    const list = extra[k] as ImportRow<unknown>[];
    if (!list.length) return null;
    return <>
      <div style={heading}><TitleBar>{title}</TitleBar></div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
        <thead><tr>{['', '줄', ...(k === 'resources' ? ['신청날짜'] : ['날짜']), ...cols, '상태'].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>
        <tbody>{list.map(r => (
          <tr key={r.rowNo} style={{ opacity: r.include ? 1 : 0.45 }}>
            <td style={td}><input type="checkbox" checked={r.include} disabled={r.duplicate} title={r.duplicate ? '이미 있는 기록이에요' : '체크를 끄면 가져오지 않아요'}
              onChange={e => toggleExtra(k, r.rowNo, e.target.checked)} style={{ accentColor: 'var(--primary)' }} /></td>
            <td style={td}>{r.rowNo}</td>
            <td style={td}>{(r.rec as { date?: string; appliedDate?: string }).date ?? (r.rec as { appliedDate: string }).appliedDate}</td>
            {cells(r).map((v, i) => { const long = /내용|비고|참여자/.test(cols[i]); return <td key={i} style={{ ...td, whiteSpace: long ? 'pre-line' : 'nowrap', textAlign: long ? 'left' : 'center', minWidth: cols[i].includes('내용') ? 220 : undefined }}>{v}</td>; })}
            <td style={td}>{r.duplicate ? '이미 있음' : r.include ? '추가' : '빼기'}</td>
          </tr>))}</tbody>
      </table>
    </>;
  };
  const head = (cols: string[]) => <thead><tr>{['', '줄', '날짜', '학년-반', '이름', ...cols, '내용', '비고', '상태'].map((h, i) => <th key={i} style={th}>{h}</th>)}</tr></thead>;

  return (
    <>
      <ActionButton variant={variant} onClick={() => fileRef.current?.click()} style={style}>{label}</ActionButton>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.cell" style={{ display: 'none' }} onChange={onFile} />

      {rows && (
        <Modal onClose={() => (editing !== null ? setEditing(null) : setRows(null))} closeOnOverlayClick={false} title="이전 복실이 자료 불러오기 미리보기" headerActions={<>
          <ActionButton variant="primary" onClick={confirm} disabled={saving || newCounsel.length + newVisits.length + extraCount === 0}>{saving ? '가져오는 중...' : '가져오기'}</ActionButton>
          <ActionButton variant="secondary" onClick={() => setRows(null)}>취소</ActionButton>
        </>}>
          <div style={{ padding: '0 28px 12px', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'pre-line' }}>
            {`상담기록 ${newCounsel.length}건 · 가정방문 ${newVisits.length}건 · 협의회 ${picked('councils').length}건 · 사례회의 ${picked('cases').length}건 · 자원연계 ${picked('resources').length}건 추가 · 이미 있는 기록 ${dupCount + extraDup}건은 건너뜀`}
            {offRoster > 0 && ` · 그 학년·반 명단에 없는 학생 ${offRoster}건(노란 표시, 그대로 가져와요)`}
            {warnings.length > 0 && `\n${warnings.join('\n')}`}
            <div style={{ marginTop: 6, color: 'var(--primary)', fontWeight: 600 }}>상담·가정방문 줄은 누르면 바로 아래에서 고칠 수 있어요. 맨 앞 체크를 끄면 그 줄은 가져오지 않아요.</div>
          </div>
          <div style={{ padding: '0 28px 24px', overflow: 'auto', flex: 1 }}>
            {visitRows.length > 0 && <>
              <div style={heading}><TitleBar>가정방문 {visitRows.length}건 → 가정방문 기록으로 들어가요 (방문유형을 확인해 주세요)</TitleBar></div>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
                {head(['관계', '방문유형'])}
                <tbody>{visitRows.map(row)}</tbody>
              </table>
            </>}
            {counselRows.length > 0 && <>
              <div style={heading}><TitleBar>상담기록 {counselRows.length}건</TitleBar></div>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
                {head(['대상', '방법'])}
                <tbody>{counselRows.map(row)}</tbody>
              </table>
            </>}
            {simple('councils', `협의회 ${extra.councils.length}건`, ['구분', '회의 내용', '참여자', '비고'],
              r => { const c = r.rec as Extra['councils'][number]['rec']; return [r.label, c.content, c.participants, c.note]; })}
            {simple('cases', `사례회의 ${extra.cases.length}건 → 사례회의 기록으로 들어가요`, ['구분', '회의 내용', '참여자', '비고'],
              r => { const c = r.rec as Extra['cases'][number]['rec']; return [r.label, [c.content, c.result && `(결과) ${c.result}`].filter(Boolean).join('\n'), c.participantAdults.join(', '), c.note]; })}
            {simple('resources', `자원연계 ${extra.resources.length}건`, ['학년-반', '이름', '서비스 구분', '지원기관', '지원내용', '금액', '선정', '비고'],
              r => { const c = r.rec as Extra['resources'][number]['rec']; return [[c.grade, c.cls].filter(Boolean).join('-') || '-', c.name || '이름 없음', r.label, c.orgName, c.content, c.amount ? Number(c.amount).toLocaleString() : '', c.linked, c.note]; })}
          </div>
        </Modal>
      )}
      <LoadingPopup open={loading || saving} message={saving ? '가져오는 중이에요' : '파일을 읽고 있어요'} />
      <ConfirmDialog open={msg !== null} title="이전 복실이 자료 불러오기" hideCancel confirmVariant="primary" message={msg ?? ''} onConfirm={() => setMsg(null)} />
    </>
  );
};

export default Boksil3Import;
