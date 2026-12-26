import React, { useRef, useState } from 'react';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import ConfirmDialog from '../ui/ConfirmDialog';
import Badge from '../ui/Badge';
import { TitleBar } from '../ui/TitleMark';
import { thStyle, tdStyle } from '../ui/Table';
import { useTheme } from '../../store/themeStore';
import { auth } from '../../firebase';
import { readData, writeData } from '../../lib/storage';
import { readWorkbook, isCellFile, CELL_FILE_MESSAGE } from '../../lib/readWorkbook';
import { parseCounselingWorkbook, toHomeVisit, type ParsedCounselRow, type VisitChoice } from '../../lib/importCounselingExcel';
import type { CounselingRecord, HomeVisitRecord, Student } from '../../types';

// 기본 디자인은 칸마다 테두리, 컬러 디자인은 목록 표(ui/Table) 규격: 가로줄만
const thS: React.CSSProperties = { padding: '6px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
const tdS: React.CSSProperties = { padding: '5px 8px', border: '1px solid var(--border)', fontSize: 9.5, textAlign: 'center', color: 'var(--text)', whiteSpace: 'nowrap' };
const heading: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 8px' };
const VISIT_OPTIONS: { value: VisitChoice; label: string }[] = [
  { value: '초기방문', label: '초기방문' }, { value: '재방문', label: '재방문' }, { value: '장기결석', label: '장기결석' }, { value: 'skip', label: '가져오지 않음' },
];
const classOf = (r: ParsedCounselRow) => [r.counsel.grade, r.counsel.classNum].filter(Boolean).join('-') || '-';
// 명단에 없는 학생은 노란(주의) 배지. 파랑·빨강은 다른 뜻으로 쓰여서 피한다
const nameOf = (r: ParsedCounselRow) => r.counsel.studentName
  ? <>{r.counsel.studentName}{r.notInRoster && <span style={{ marginLeft: 6 }}><Badge tone="warning">명단에 없음</Badge></span>}</>
  : <span style={{ color: 'var(--text-muted)' }}>이름 없음</span>;

// 상담일지 엑셀 불러오기: 버튼 → 파일 고르기 → 미리보기(가정방문 줄은 방문유형 고르기) → 가져오기
// 상담일지 화면과 학생현황 및 조회 화면(학생 불러오기 옆)에 같이 둔다
const CounselingImport: React.FC<{ students: Student[]; onSaved: () => void; label?: string; variant?: 'primary' | 'secondary' }> = ({ students, onSaved, label = '상담·가정방문 불러오기', variant = 'secondary' }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedCounselRow[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const bright = useTheme(s => s.theme) === 'bright';
  const th: React.CSSProperties = { ...(bright ? thStyle : thS), position: 'sticky', top: 0 };
  const td = bright ? tdStyle : tdS;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isCellFile(file.name)) { setMsg(CELL_FILE_MESSAGE); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const wb = readWorkbook(await file.arrayBuffer());
      const [counsel, visits] = await Promise.all([readData<CounselingRecord>('counseling.json'), readData<HomeVisitRecord>('homeVisit.json')]);
      const res = parseCounselingWorkbook(wb, students, counsel.filter(r => r.userId === uid), visits.filter(r => r.userId === uid));
      if (res.rows.length === 0) { setMsg(['불러올 상담기록을 찾지 못했어요.', ...res.warnings].join('\n')); return; }
      setRows(res.rows);
      setWarnings(res.warnings);
    } catch (err) {
      setMsg(`파일을 열 수 없어요.\n엑셀(.xlsx) 형식으로 저장된 파일인지 확인해 주세요.\n(${(err as Error).message ?? err})`);
    }
  };

  const setVisitType = (rowNo: number, v: VisitChoice) => setRows(p => p && p.map(r => (r.rowNo === rowNo ? { ...r, visitType: v } : r)));

  const all = rows ?? [];
  const visitRows = all.filter(r => r.isVisit);
  const newCounsel = all.filter(r => !r.isVisit && !r.duplicate);
  const newVisits = visitRows.filter(r => !r.duplicate && r.visitType !== 'skip');
  const dupCount = all.filter(r => r.duplicate).length;
  const offRoster = all.filter(r => r.notInRoster && !r.duplicate).length;

  const confirm = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !rows) return;
    setSaving(true);
    const stamp = Date.now();
    if (newCounsel.length) {
      const cur = await readData<CounselingRecord>('counseling.json');
      await writeData('counseling.json', [...cur, ...newCounsel.map((r, i) => ({ ...r.counsel, id: `counsel-${stamp}-${i}`, userId: uid }))]);
    }
    if (newVisits.length) {
      const cur = await readData<HomeVisitRecord>('homeVisit.json');
      await writeData('homeVisit.json', [...cur, ...newVisits.map((r, i) => toHomeVisit(r, `hv-${stamp}-${i}`, uid))]);
    }
    setSaving(false);
    setRows(null);
    setMsg(`상담기록 ${newCounsel.length}건${newVisits.length ? `, 가정방문 ${newVisits.length}건` : ''}을 가져왔어요.`);
    onSaved();
  };

  return (
    <>
      <ActionButton variant={variant} onClick={() => fileRef.current?.click()}>{label}</ActionButton>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.cell" style={{ display: 'none' }} onChange={onFile} />

      {rows && (
        <Modal onClose={() => setRows(null)} title="상담·가정방문 불러오기 미리보기" headerActions={<>
          <ActionButton variant="primary" onClick={confirm} disabled={saving || newCounsel.length + newVisits.length === 0}>{saving ? '가져오는 중...' : '가져오기'}</ActionButton>
          <ActionButton variant="secondary" onClick={() => setRows(null)}>취소</ActionButton>
        </>}>
          <div style={{ padding: '0 28px 12px', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, whiteSpace: 'pre-line' }}>
            {`총 ${all.length}줄 · 상담기록 ${newCounsel.length}건 / 가정방문 ${newVisits.length}건 추가 · 이미 있는 기록 ${dupCount}건은 건너뜀`}
            {offRoster > 0 && ` · 그 학년·반 명단에 없는 학생 ${offRoster}건(노란 표시, 그대로 가져와요)`}
            {warnings.length > 0 && `\n${warnings.join('\n')}`}
          </div>
          <div style={{ padding: '0 28px 24px', overflow: 'auto', flex: 1 }}>
            {visitRows.length > 0 && <>
              <div style={heading}><TitleBar>가정방문 {visitRows.length}건 → 가정방문 기록으로 들어가요 (방문유형을 확인해 주세요)</TitleBar></div>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
                <thead><tr>{['줄', '날짜', '학년-반', '이름', '관계', '방문유형', '내용'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>{visitRows.map(r => (
                  <tr key={r.rowNo} style={{ opacity: r.duplicate ? 0.45 : 1 }}>
                    <td style={td}>{r.rowNo}</td><td style={td}>{r.counsel.date}</td><td style={td}>{classOf(r)}</td><td style={td}>{nameOf(r)}</td><td style={td}>{r.relationRaw}</td>
                    <td style={{ ...td, width: 120 }}>{r.duplicate ? '이미 있음' : <Select variant="sm" value={r.visitType} options={VISIT_OPTIONS} onChange={v => setVisitType(r.rowNo, v)} />}</td>
                    <td style={{ ...td, textAlign: 'left', whiteSpace: 'normal' }}>{r.counsel.content}</td>
                  </tr>
                ))}</tbody>
              </table>
            </>}
            <div style={heading}><TitleBar>상담기록 {all.length - visitRows.length}건</TitleBar></div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['줄', '날짜', '학년-반', '이름', '대상', '방법', '내용', '상태'].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{all.filter(r => !r.isVisit).map(r => (
                <tr key={r.rowNo} style={{ opacity: r.duplicate ? 0.45 : 1 }}>
                  <td style={td}>{r.rowNo}</td><td style={td}>{r.counsel.date}</td><td style={td}>{classOf(r)}</td><td style={td}>{nameOf(r)}</td>
                  <td style={td}>{[r.counsel.relations[0], r.counsel.targetDetail].filter(Boolean).join(' · ')}</td><td style={td}>{r.counsel.method}</td>
                  <td style={{ ...td, textAlign: 'left', whiteSpace: 'normal' }}>{r.counsel.content}</td><td style={td}>{r.duplicate ? '이미 있음' : '추가'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Modal>
      )}
      <ConfirmDialog open={msg !== null} title="상담·가정방문 불러오기" hideCancel confirmVariant="primary" message={msg ?? ''} onConfirm={() => setMsg(null)} />
    </>
  );
};

export default CounselingImport;
