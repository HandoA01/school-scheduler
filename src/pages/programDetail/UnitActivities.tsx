import React, { useRef, useState } from 'react';
import { Paperclip } from 'lucide-react';
import type { UnitActivity, ProgramFile } from '../../constants/program';
import { saveAttachment, openAttachment, filePathOf } from '../../lib/storage';
import ActionButton from '../../components/ui/ActionButton';
import CalendarPicker from '../../components/ui/CalendarPicker';
import { todayDateInput } from '../../lib/date';
import { thLight, tdLight } from './common';

// 단위사업 탭: 표는 공동추진과 같고, 팝업 없이 맨 윗줄에서 바로 입력한다. 핵심은 첨부파일.
interface Props {
  items: UnitActivity[];
  onAdd: (item: UnitActivity) => string | void; // 안내 문구를 돌려주면 입력줄 아래에 보여준다
  onRemove: (id: string) => void;
}

const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const cellInput: React.CSSProperties = { width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 11, fontFamily: 'inherit', color: 'var(--text)', padding: '10px 8px', boxSizing: 'border-box', textAlign: 'center' };
const newId = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const UnitActivities: React.FC<Props> = ({ items, onAdd, onRemove }) => {
  const [date, setDate] = useState(todayDateInput());
  const [content, setContent] = useState('');
  const [participants, setParticipants] = useState('');
  const [location, setLocation] = useState('');
  const [files, setFiles] = useState<ProgramFile[]>([]);
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  // 지우기: 협의회·공동추진 탭처럼 삭제를 누르면 고르는 칸이 생기고, 선택 삭제로 지운다
  const [selectMode, setSelectMode] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const togglePick = (id: string) => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const endSelect = () => { setSelectMode(false); setPicked([]); };
  const removePicked = () => { picked.forEach(onRemove); endSelect(); };

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list)) {
      const path = filePathOf(f);
      const saved = path ? await saveAttachment(path) : null;
      if (saved) setFiles(prev => [...prev, { id: newId('file'), name: saved.name, storedPath: saved.storedPath }]);
    }
  };

  const submit = () => {
    if (!content.trim() || !date) return;
    const msg = onAdd({ id: newId('unit'), date, content: content.trim(), participants: participants.trim(), location: location.trim(), files });
    setNote(msg || '');
    setContent(''); setParticipants(''); setLocation(''); setFiles([]);
  };

  const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
        {selectMode ? (
          <>
            <ActionButton variant="secondary" onClick={endSelect}>취소</ActionButton>
            <ActionButton variant="danger" onClick={removePicked} disabled={picked.length === 0}>
              선택 삭제{picked.length > 0 ? ` (${picked.length})` : ''}
            </ActionButton>
          </>
        ) : (
          <>
            <ActionButton variant="primary" onClick={submit} disabled={!content.trim() || !date}>단위사업 추가</ActionButton>
            <ActionButton variant="secondary" onClick={() => setSelectMode(true)} disabled={items.length === 0}>삭제</ActionButton>
          </>
        )}
      </div>
      {/* 가로 스크롤 상자로 감싸면 날짜 달력이 표 아래에서 잘려서 감싸지 않는다 */}
      <div>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            {selectMode && <col style={{ width: 34 }} />}
            <col style={{ width: '13%' }} /><col /><col style={{ width: '22%' }} /><col style={{ width: '14%' }} /><col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>{selectMode && <th style={thLight} />}{['날짜', '활동내용', '참여자', '장소', '첨부파일'].map((h, i) => <th key={i} style={thLight}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {/* 입력줄: 칸을 채우고 추가를 누르면 아래 목록에 들어간다 */}
            <tr style={{ background: 'var(--primary-tint)' }}>
              {selectMode && <td style={tdLight} />}
              <td style={tdLight}><CalendarPicker singleDate value={date} onChange={setDate} style={{ ...cellInput, padding: '10px 4px' }} /></td>
              <td style={tdLight}><input value={content} onChange={e => setContent(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} placeholder="활동내용 (예: 과학관 체험)" style={{ ...cellInput, textAlign: 'left' }} /></td>
              <td style={tdLight}><input value={participants} onChange={e => setParticipants(e.target.value)} placeholder="참여자" style={cellInput} /></td>
              <td style={tdLight}><input value={location} onChange={e => setLocation(e.target.value)} placeholder="장소" style={cellInput} /></td>
              <td style={tdLight}
                onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
                <input ref={fileRef} type="file" multiple style={{ display: 'none' }} onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
                <button onClick={() => fileRef.current?.click()} title={files.map(f => f.name).join('\n') || '파일 끌어놓기 / 고르기'}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', cursor: 'pointer', fontSize: 11, color: files.length ? 'var(--primary)' : 'var(--text-muted)', fontFamily: 'inherit' }}>
                  <Paperclip size={12} />{files.length ? `${files.length}개` : '첨부'}
                </button>
              </td>
            </tr>
            {sorted.length === 0 ? (
              <tr><td colSpan={selectMode ? 6 : 5} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 단위사업이 없습니다</td></tr>
            ) : sorted.map(u => (
              <tr key={u.id} onClick={selectMode ? () => togglePick(u.id) : undefined} style={{ cursor: selectMode ? 'pointer' : undefined }}>
                {selectMode && (
                  <td style={{ ...tdLight, textAlign: 'center' }}>
                    <input type="checkbox" checked={picked.includes(u.id)} onChange={() => togglePick(u.id)} onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} />
                  </td>
                )}
                <td style={{ ...tdLight, padding: '10px 8px' }}>{u.date}</td>
                <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'left', ...ellipsis }} title={u.content}>{u.content}</td>
                <td style={{ ...tdLight, padding: '10px 8px', ...ellipsis }} title={u.participants}>{u.participants || '-'}</td>
                <td style={{ ...tdLight, padding: '10px 8px', ...ellipsis }}>{u.location || '-'}</td>
                <td style={{ ...tdLight, padding: '6px 8px' }}>
                  {u.files.length ? u.files.map(f => (
                    <div key={f.id} onClick={() => openAttachment(f.storedPath)} title={f.name}
                      style={{ display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer', color: 'var(--primary)', ...ellipsis }}>
                      <Paperclip size={11} style={{ flexShrink: 0 }} />{f.name}
                    </div>
                  )) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 10.5, color: note ? 'var(--warning)' : 'var(--text-muted)', marginTop: 10 }}>
        {note || '맨 윗줄을 채우고 단위사업 추가를 누르면 이 프로그램 출석부의 빈 회차에 날짜가 들어가요. 다 쓰면 오른쪽 저장을 눌러주세요.'}
      </div>
    </div>
  );
};

export default UnitActivities;
