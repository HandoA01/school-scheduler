import React, { useRef, useState } from 'react';
import { Paperclip } from 'lucide-react';
import type { UnitActivity, ProgramFile } from '../../constants/program';
import { saveAttachment, openAttachment } from '../../lib/storage';
import ActionButton from '../../components/ui/ActionButton';
import RemoveButton from '../../components/ui/RemoveButton';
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

  const addFiles = async (list: FileList | null) => {
    if (!list) return;
    for (const f of Array.from(list)) {
      const path = (f as any).path;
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
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '13%' }} /><col /><col style={{ width: '22%' }} /><col style={{ width: '14%' }} /><col style={{ width: '14%' }} /><col style={{ width: 34 }} />
          </colgroup>
          <thead>
            <tr>{['날짜', '활동내용', '참여자', '장소', '첨부파일', ''].map((h, i) => <th key={i} style={thLight}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {/* 입력줄: 칸을 채우고 추가를 누르면 아래 목록에 들어간다 */}
            <tr style={{ background: 'var(--primary-tint)' }}>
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
              <td style={tdLight} />
            </tr>
            {sorted.length === 0 ? (
              <tr><td colSpan={6} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 단위사업이 없습니다</td></tr>
            ) : sorted.map(u => (
              <tr key={u.id}>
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
                <td style={tdLight}><RemoveButton onClick={() => onRemove(u.id)} title="지우기" style={{ margin: '0 auto' }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 10 }}>
        <span style={{ fontSize: 10.5, color: note ? 'var(--warning)' : 'var(--text-muted)' }}>
          {note || '추가하면 이 프로그램 출석부의 빈 회차에 날짜가 들어가요. 다 쓰면 오른쪽 저장을 눌러주세요.'}
        </span>
        <ActionButton variant="primary" onClick={submit} disabled={!content.trim() || !date}>단위사업 추가</ActionButton>
      </div>
    </div>
  );
};

export default UnitActivities;
