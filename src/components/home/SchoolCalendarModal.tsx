import React, { useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import Modal from '../ui/Modal';
import { ActionButton } from '../ui/ActionButton';
import { ACCEPT, extractFile } from '../../lib/calendarImport';
import { parseRows, type Row } from '../../lib/calendarParse';
import { gradeCountOf } from '../../lib/normalize';
import { writeData, readData } from '../../lib/storage';
import type { SchoolCalendarEvent } from '../../types';

// 학교 학사일정 파일(엑셀·한글·워드·PDF·사진)을 올려 일정을 뽑고, 원본을 보면서 고친 뒤 저장한다.
// 나이스에 학사일정을 넣지 않은 학교용. 저장하면 달력에 학사일정으로 보인다.
interface Props {
  userId: string;
  schoolName: string;   // 초등학교면 학년 칸이 6개
  events: SchoolCalendarEvent[];
  onClose: () => void;
  onSaved: (events: SchoolCalendarEvent[]) => void;
}

const thisSchoolYear = () => { const n = new Date(); return n.getMonth() >= 2 ? n.getFullYear() : n.getFullYear() - 1; };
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
  const [year, setYear] = useState(thisSchoolYear());
  const [previews, setPreviews] = useState<string[]>([]);
  const [sourceRows, setSourceRows] = useState<Row[] | null>(null);
  const gradeCount = gradeCountOf(schoolName);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (file: File) => {
    setBusy(true); setError(''); setStatus('파일 읽는 중…');
    try {
      const ex = await extractFile(file, setStatus);
      setPreviews(ex.previews);
      setSourceRows(ex.grid ? ex.rows : null);
      const found = parseRows(ex.rows, year, ex.sep);
      // 기존 목록에 더한다 (1학기·2학기 파일이 따로 있는 학교도 있어서). 같은 날 같은 행사는 하나만
      setRows(prev => {
        const keys = new Set(prev.map(e => `${e.date}|${e.title}`));
        return [...prev, ...found.filter(e => !keys.has(`${e.date}|${e.title}`))
          .map(e => ({ ...e, grades: e.grades.filter(g => g <= gradeCount), id: newId(), userId }))];
      });
      setStatus(found.length
        ? `${found.length}개를 찾았어요.${ex.ocr ? ' 사진에서 글자를 읽은 거라 틀린 곳이 많을 수 있어요.' : ''} 왼쪽 원본과 비교해서 고쳐 주세요.`
        : '일정을 찾지 못했어요. 왼쪽 원본을 보면서 직접 추가해 주세요.');
    } catch (e) {
      setError(e instanceof Error ? e.message : '파일을 읽지 못했어요.');
      setStatus('');
    } finally {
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
        <select className="panel-select" style={{ width: 130 }} value={year} onChange={e => setYear(+e.target.value)} title="파일에 연도가 없을 때 쓸 학년도">
          {[-1, 0, 1].map(d => thisSchoolYear() + d).map(y => <option key={y} value={y}>{y}학년도</option>)}
        </select>
        <ActionButton variant="primary" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload size={14} /> 파일 올리기
        </ActionButton>
        <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={e => e.target.files?.[0] && onFile(e.target.files[0])} />
      </>}>
      <div className="schoolcal-body">
        <p className="schoolcal-help">
          엑셀, 한글(hwp·hwpx), 워드, PDF, 사진(캡처) 모두 올릴 수 있어요. 찾은 일정은 오른쪽 표에 들어가고, 저장 전에 고칠 수 있어요.
        </p>
        {(status || error) && <p className={`schoolcal-status ${error ? 'error' : ''}`}>{error || status}</p>}

        <div className="schoolcal-split">
          <div className="schoolcal-original">
            {previews.length > 0
              ? previews.map((src, i) => <img key={i} src={src} alt={`원본 ${i + 1}쪽`} />)
              : sourceRows
                ? <OriginalTables rows={sourceRows} />
                : <p className="no-schedule">파일을 올리면 여기에 원본이 보여요</p>}
          </div>

          <div className="schoolcal-table">
            <div className="schoolcal-table-head">
              <span>일정 {rows.length}개 <small>학년을 고르지 않으면 전체 학년</small></span>
              <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
                {rows.length > 0 && <ActionButton variant="danger" onClick={() => setRows([])}>모두 지우기</ActionButton>}
                <ActionButton onClick={() => setRows(rs => [{ id: newId(), userId, date: '', title: '', holiday: false }, ...rs])}>
                  <Plus size={14} /> 일정 추가
                </ActionButton>
              </div>
            </div>
            <div className="schoolcal-rows">
              {sorted.map(r => (
                <div key={r.id} className="schoolcal-row">
                  <input type="date" className="panel-input" value={r.date} onChange={e => update(r.id, { date: e.target.value })} />
                  <div className="grade-chips" title="해당 학년 (여러 개 고를 수 있어요)">
                    {Array.from({ length: gradeCount }, (_, i) => i + 1).map(g => {
                      const on = r.grades?.includes(g) ?? false;
                      return (
                        <button key={g} type="button" className={on ? 'on' : ''}
                          onClick={() => update(r.id, { grades: on ? (r.grades ?? []).filter(x => x !== g) : [...(r.grades ?? []), g].sort() })}>
                          {g}
                        </button>
                      );
                    })}
                  </div>
                  <input className="panel-input" value={r.title} placeholder="행사 이름" onChange={e => update(r.id, { title: e.target.value })} />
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
