import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Plus, Trash2, Upload } from 'lucide-react';
import Modal from '../ui/Modal';
import { ActionButton } from '../ui/ActionButton';
import { ACCEPT } from '../../lib/calendarImport';
import { ImportCancelled, importFile } from '../../lib/calendarImportJob';
import { parseRows, type ParsedEvent, type Row } from '../../lib/calendarParse';
import { gradeCountOf } from '../../lib/normalize';
import { currentSchoolYear } from '../../lib/schoolYear';
import { GradePicker } from './GradePicker';
import { TextColorPicker, textColorOf } from './TextColorPicker';
import { writeData, readData } from '../../lib/storage';
import type { SchoolCalendarEvent } from '../../types';
import Select from '../ui/Select';
import { Spinner } from '../ui/LoadingPopup';

// 학교 학사일정 파일(엑셀·한글·워드·PDF·사진)을 올려 일정을 뽑고, 원본을 보면서 고친 뒤 저장한다.
// 나이스에 학사일정을 넣지 않은 학교용. 저장하면 달력에 학사일정으로 보인다.
interface Props {
  userId: string;
  schoolName: string;   // 초등학교면 학년 칸이 6개
  events: SchoolCalendarEvent[];
  onClose: () => void;
  onSaved: (events: SchoolCalendarEvent[]) => void;
}

let seq = 0;
const newId = () => `${Date.now()}-${seq++}`;

// 한글·엑셀·워드에서 읽은 표를 원본처럼 다시 그린다 (셀 x = 열 번호 × 100, span = 병합된 칸 수)
const OriginalTables: React.FC<{ rows: Row[] }> = ({ rows }) => {
  const groups: Row[][] = [[]];
  rows.forEach(r => (r.length ? groups[groups.length - 1].push(r) : groups.push([])));
  return <>{groups.filter(g => g.length).map((g, gi) => (
    g.every(r => r.length === 1)
      ? <div key={gi} className="schoolcal-src-text">{g.map((r, i) => <p key={i}>{r[0].text}</p>)}</div>
      : <table key={gi} className="schoolcal-src"><tbody>{g.map((r, ri) => {
          let col = 0;
          const tds: React.ReactNode[] = [];
          [...r].sort((a, b) => a.x - b.x).forEach((c, ci) => {
            const at = Math.round(c.x / 100), span = c.span ?? 1;
            if (at > col) tds.push(<td key={`gap${ci}`} colSpan={at - col} />);
            tds.push(<td key={ci} colSpan={span}>{c.text}</td>);
            col = at + span;
          });
          return <tr key={ri}>{tds}</tr>;
        })}</tbody></table>
  ))}</>;
};

export const SchoolCalendarModal: React.FC<Props> = ({ userId, schoolName, events, onClose, onSaved }) => {
  const [rows, setRows] = useState(events);
  const [year, setYear] = useState(currentSchoolYear());
  const [previews, setPreviews] = useState<string[]>([]);
  const [sourceRows, setSourceRows] = useState<Row[] | null>(null);
  const gradeCount = gradeCountOf(schoolName);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []); // 창을 닫으면 읽던 것도 멈춘다
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickText, setQuickText] = useState('');

  // 찾은 일정을 기존 목록에 더한다 (1학기·2학기 파일이 따로 있는 학교도 있어서). 같은 날 같은 행사는 하나만
  const addFound = (found: ParsedEvent[]) => setRows(prev => {
    const keys = new Set(prev.map(e => `${e.date}|${e.title}`));
    return [...prev, ...found.filter(e => !keys.has(`${e.date}|${e.title}`))
      .map(e => {
        const grades = e.grades.filter(g => g <= gradeCount);
        return { ...e, grades: grades.length === gradeCount ? [] : grades, id: newId(), userId }; // 모든 학년 = 전체
      })];
  });

  // 빠르게 입력: "3/2 입학식"처럼 한 줄에 하나씩. 읽은 줄은 지우고 못 읽은 줄은 남겨 고칠 수 있게 한다
  const onQuick = () => {
    const lines = quickText.split('\n').map(l => l.trim()).filter(Boolean);
    const toRows = (ls: string[]): Row[] => ls.map(text => [{ text, x: 0 }]);
    const left: string[] = [];
    let before = 0;
    lines.forEach((l, i) => {
      // 앞 줄들의 달을 이어 쓰므로("3월" 다음 줄 "27(금) 총회") 앞 줄까지 함께 읽어 이 줄로 늘어난 일정이 있는지 본다
      const n = parseRows(toRows(lines.slice(0, i + 1)), year).length;
      if (n === before && !/^\d{1,2}\s*월$/.test(l)) left.push(l);
      before = n;
    });
    const found = parseRows(toRows(lines), year);
    addFound(found);
    setQuickText(left.join('\n'));
    setError('');
    setStatus(left.length
      ? `${found.length}개를 넣었어요. 날짜를 못 읽은 ${left.length}줄은 입력칸에 남겨 뒀어요. "3/2 입학식"처럼 날짜를 앞에 적어 주세요.`
      : `${found.length}개를 넣었어요.`);
  };

  const onFile = async (file: File) => {
    setBusy(true); setError(''); setStatus('파일 읽는 중…');
    try {
      const job = importFile(file, year, setStatus);
      cancelRef.current = job.cancel;
      const ex = await job.promise;
      setPreviews(ex.previews);
      setSourceRows(ex.grid ? ex.rows : null);
      const found = ex.events;
      addFound(found);
      setStatus(found.length
        ? `${found.length}개를 찾았어요.${ex.ocr ? ' 사진에서 글자를 읽은 거라 틀린 곳이 많을 수 있어요. 잘 안 맞으면 "빠르게 입력"을 써 보세요.' : ''} 왼쪽 원본과 비교해서 고쳐 주세요.`
        : '일정을 찾지 못했어요. 왼쪽 원본을 보면서 "빠르게 입력"으로 적어 주세요.');
      if (!found.length || ex.ocr) setQuickOpen(true);
    } catch (e) {
      if (e instanceof ImportCancelled) { setStatus(e.message); return; }
      setError(e instanceof Error ? e.message : '파일을 읽지 못했어요.');
      setStatus('');
    } finally {
      cancelRef.current = null;
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const update = (id: string, patch: Partial<SchoolCalendarEvent>) => setRows(rs => rs.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const sorted = [...rows].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

  const save = async () => {
    const mine = rows.filter(r => r.date && r.title.trim()).map(r => ({ ...r, title: r.title.trim() }));
    const others = (await readData<SchoolCalendarEvent>('schoolCalendar.json')).filter(e => e.userId !== userId);
    await writeData('schoolCalendar.json', [...others, ...mine]);
    onSaved(mine);
    onClose();
  };

  return (
    <Modal title="학사일정 올리기" onClose={onClose} maxWidth={1200} withinContent closeOnOverlayClick={false}
      headerActions={<>
        <Select style={{ width: 130 }} value={year} onChange={setYear} title="파일에 연도가 없을 때 쓸 학년도"
          options={[-1, 0, 1].map(d => currentSchoolYear() + d).map(y => ({ value: y, label: `${y}학년도` }))} />
        <ActionButton variant="primary" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload size={14} /> 파일 올리기
        </ActionButton>
        <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
      </>}>
      <div className="schoolcal-body">
        <p className="schoolcal-help">
          엑셀, 한글(hwp·hwpx), 워드, PDF, 사진(캡처) 모두 올릴 수 있어요. 찾은 일정은 오른쪽 표에 들어가고, 저장 전에 고칠 수 있어요.
        </p>
        {(status || error) && (
          <div className="schoolcal-status-row">
            {busy && <Spinner size={18} />}
            <p className={`schoolcal-status ${error ? 'error' : ''}`}>{error || status}</p>
            {busy && <ActionButton onClick={() => cancelRef.current?.()}>취소</ActionButton>}
          </div>
        )}

        <div className="schoolcal-split">
          <div className="schoolcal-original">
            {previews.length > 0
              ? previews.map((src, i) => <img key={i} src={src} alt={`원본 ${i + 1}쪽`} />)
              : sourceRows
                ? <OriginalTables rows={sourceRows} />
                : <p className="no-schedule">{rows.length ? '저장해 둔 일정을 고치는 중이에요. 원본을 보려면 파일을 다시 올려 주세요' : '파일을 올리면 여기에 원본이 보여요'}</p>}
          </div>

          <div className="schoolcal-table">
            <div className="schoolcal-table-head">
              <span>일정 {rows.length}개 </span>
              <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
                {rows.length > 0 && <ActionButton variant="danger" onClick={() => setRows([])}>모두 지우기</ActionButton>}
                <ActionButton onClick={() => setQuickOpen(o => !o)}><Keyboard size={14} /> 빠르게 입력</ActionButton>
                <ActionButton onClick={() => setRows(rs => [{ id: newId(), userId, date: '', title: '', holiday: false }, ...rs])}>
                  <Plus size={14} /> 일정 추가
                </ActionButton>
              </div>
            </div>
            {quickOpen && (
              <div className="schoolcal-quick">
                <textarea className="panel-textarea" rows={5} value={quickText} onChange={e => setQuickText(e.target.value)}
                  placeholder={'한 줄에 하나씩 적어 주세요\n3/2 입학식\n4/28~29 1학년 1차 지필평가\n7/20 방학식'} />
                <div className="schoolcal-quick-foot">
                  <span>기간(~), "1,2학년", 쉬는 날(설날·추석 등)도 알아서 넣어요</span>
                  <ActionButton variant="primary" onClick={onQuick} disabled={!quickText.trim()}>표에 넣기</ActionButton>
                </div>
              </div>
            )}
            <div className="schoolcal-rows">
              {sorted.map(r => (
                <div key={r.id} className="schoolcal-row">
                  <input type="date" className="panel-input" value={r.date} onChange={e => update(r.id, { date: e.target.value })} />
                  <GradePicker grades={r.grades} count={gradeCount} onChange={grades => update(r.id, { grades })} />
                  <input className="panel-input" value={r.title} placeholder="행사 이름" style={{ color: textColorOf(r.color) }}
                    onChange={e => update(r.id, { title: e.target.value })} />
                  <TextColorPicker value={r.color} onChange={color => update(r.id, { color })} />
                  <label title="달력에 빨간 날로 표시">
                    <input type="checkbox" checked={r.holiday} onChange={e => update(r.id, { holiday: e.target.checked })} /> 쉬는 날
                  </label>
                  <button className="icon-btn" title="삭제" onClick={() => setRows(rs => rs.filter(x => x.id !== r.id))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="schoolcal-foot">
          <ActionButton onClick={onClose}>취소</ActionButton>
          <ActionButton variant="primary" onClick={save} disabled={busy}>저장</ActionButton>
        </div>
      </div>
    </Modal>
  );
};
