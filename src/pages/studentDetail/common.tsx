import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, FileText } from 'lucide-react';
import { readAttachmentBytes, saveAttachment } from '../../lib/storage';
import type { Student, SiblingRef } from '../../types';

// ─── 학생세부정보 공용 스타일 ────────────────────────────────────────────────

export const cardS: React.CSSProperties = { background: '#fff', border: '1px solid #E7E7ED', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 };
export const inputS: React.CSSProperties = { padding: '5px 8px', border: '1px solid #E7E7ED', borderRadius: 6, fontSize: 13, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
export const labelS: React.CSSProperties = { fontSize: 12, color: 'var(--text-muted)', flexShrink: 0 };
export const thL: React.CSSProperties = { padding: '4px 6px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap' };
export const tdL: React.CSSProperties = { padding: '4px 6px', border: '1px solid #E7E7ED', fontSize: 12.5, textAlign: 'center', color: 'var(--text)' };
export const grayBoxS: React.CSSProperties = { background: '#f9fafb', border: '1px solid #E7E7ED', borderRadius: 8, padding: '8px 12px', fontSize: 14, color: 'var(--text)' };

export const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
};

// ─── 학생세부정보 공용 컴포넌트 ──────────────────────────────────────────────

export const CardTitle: React.FC<{ children: React.ReactNode; titleExtra?: React.ReactNode; right?: React.ReactNode }> = ({ children, titleExtra, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
      <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{children}</span>
      {titleExtra}
    </div>
    {right}
  </div>
);

export const UpdatedBadge: React.FC<{ date: string }> = ({ date }) => !date ? null : (
  <span style={{ fontSize: 11, color: 'var(--text-muted)', background: '#F4F6FA', padding: '2px 8px', borderRadius: 10 }}>최신 변경일 {date}</span>
);

// 클릭해서 열고(다시 누르면 닫힘), 열린 안내창은 드래그로 옮길 수 있다.
// 흰 카드/테이블 셀 안에 있으면 overflow에 잘리기 쉬워서, body에 포털로 그려 항상 맨 앞(레이어 기준)에 보이게 한다.
export const Tooltip: React.FC<{ text: string; placement?: 'default' | 'top-left' }> = ({ text, placement = 'default' }) => {
  const [show, setShow] = useState(false);
  const [anchor, setAnchor] = useState({ top: 0, left: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    if (!show) return;
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const { startX, startY, origX, origY } = dragRef.current;
      setOffset({ x: origX + (e.clientX - startX), y: origY + (e.clientY - startY) });
    };
    const onUp = () => { dragRef.current = null; };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [show]);

  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
  };

  const toggle = () => {
    if (!show && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setAnchor(placement === 'top-left'
        ? { top: rect.top - 6, left: rect.right }
        : { top: rect.bottom + 6, left: rect.left });
    }
    setShow(p => !p);
    setOffset({ x: 0, y: 0 });
  };

  const baseTransform = placement === 'top-left' ? 'translate(-100%, -100%)' : 'translate(0, 0)';

  return (
    <span style={{ position: 'relative', display: 'inline-flex' }}>
      <button ref={btnRef} type="button" onClick={toggle}
        style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', cursor: 'pointer', background: 'none', border: 'none', padding: 0, fontFamily: 'inherit' }}>
        (?)
      </button>
      {show && createPortal(
        <div onMouseDown={startDrag}
          style={{
            position: 'fixed', top: anchor.top, left: anchor.left,
            transform: `${baseTransform} translate(${offset.x}px, ${offset.y}px)`,
            zIndex: 3000, width: 240, background: '#F4F6FA', color: '#374151', fontSize: 13, lineHeight: 1.6,
            padding: '10px 12px', borderRadius: 8, border: '1px solid #E7E7ED', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            whiteSpace: 'normal', cursor: 'move', userSelect: 'none' as const,
          }}>
          {text}
        </div>,
        document.body
      )}
    </span>
  );
};

export const SiblingPicker: React.FC<{
  refs: SiblingRef[]; editable: boolean; students: Student[]; selfId: string; onChange: (refs: SiblingRef[]) => void;
}> = ({ refs, editable, students, selfId, onChange }) => {
  const [search, setSearch] = useState('');
  const [showList, setShowList] = useState(false);

  const resolve = (studentId: string) => students.find(s => s.id === studentId);
  const matches = search.trim()
    ? students.filter(s => s.id !== selfId && s.name.includes(search.trim()) && !refs.some(r => r.studentId === s.id)).slice(0, 8)
    : [];

  const addSibling = (s: Student) => {
    onChange([...refs, { id: `sib-${Date.now()}`, studentId: s.id, relation: '' }]);
    setSearch('');
    setShowList(false);
  };
  const updateRelation = (id: string, relation: string) => onChange(refs.map(r => r.id === id ? { ...r, relation } : r));
  const removeSibling = (id: string) => onChange(refs.filter(r => r.id !== id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {refs.map(r => {
        const s = resolve(r.studentId);
        return (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)' }}>
            {editable ? (
              <input value={r.relation} onChange={e => updateRelation(r.id, e.target.value)} placeholder="관계" style={{ ...inputS, fontSize: 11, padding: '2px 5px', width: 54 }} />
            ) : (
              <span>{r.relation || '형제'}</span>
            )}
            <span>· {s ? `${s.name}(${s.grade}-${s.cls})` : '학생 정보 없음'}</span>
            {editable && <X size={11} style={{ cursor: 'pointer' }} onClick={() => removeSibling(r.id)} />}
          </div>
        );
      })}
      {editable && (
        <div style={{ position: 'relative' }}>
          <input value={search} onChange={e => { setSearch(e.target.value); setShowList(true); }}
            onFocus={() => setShowList(true)}
            placeholder="형제자매 추가" style={{ ...inputS, fontSize: 11.5, padding: '3px 6px', width: 90 }} />
          {showList && search.trim() && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 10, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', maxHeight: 160, overflowY: 'auto', width: 160 }}>
              {matches.length === 0 ? (
                <div style={{ padding: '6px 8px', fontSize: 12, color: 'var(--text-muted)' }}>검색 결과 없음</div>
              ) : matches.map(s => (
                <div key={s.id} onClick={() => addSibling(s)} style={{ padding: '5px 8px', fontSize: 12, cursor: 'pointer' }}>
                  {s.name} ({s.grade}-{s.cls})
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {!editable && refs.length === 0 && <span style={{ fontSize: 11.5, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

// 속이 빈 도넛 모양 표시(체크/충족 표시)
export const Dot: React.FC<{ on: boolean }> = ({ on }) => (
  <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', border: `2.5px solid ${on ? '#2A6EF0' : 'transparent'}`, boxSizing: 'border-box' }} />
);

export const CheckCell: React.FC<{ checked: boolean; editable: boolean; onToggle: () => void }> = ({ checked, editable, onToggle }) => (
  editable ? (
    <span onClick={onToggle} style={{ display: 'inline-block', width: 13, height: 13, borderRadius: '50%', border: `2.5px solid ${checked ? '#2A6EF0' : '#C7CBD6'}`, boxSizing: 'border-box', cursor: 'pointer' }} />
  ) : (
    <Dot on={checked} />
  )
);

export const TagList: React.FC<{ tags: string[]; editable: boolean; color?: string; onChange?: (tags: string[]) => void }> = ({ tags, editable, color = '#2A6EF0', onChange }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (!v || !onChange) return;
    onChange([...tags, v]);
    setInput('');
    setOpen(false);
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 14, background: `${color}18`, color, fontSize: 12.5, fontWeight: 600 }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        open ? (
          <input autoFocus value={input} onChange={e => setInput(e.target.value)}
            onBlur={() => { add(); setOpen(false); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } if (e.key === 'Escape') { setInput(''); setOpen(false); } }}
            placeholder="입력 후 Enter" style={{ border: '1px dashed #C7CBD6', borderRadius: 14, padding: '4px 10px', fontSize: 12.5, outline: 'none', width: 90, fontFamily: 'inherit' }} />
        ) : (
          <button onClick={() => setOpen(true)}
            style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed #C7CBD6', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
        )
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 13, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

export const WELFARE_SERVICE_OPTIONS = ['학습·교육지원', '심리정서', '경제지원', '방과후 돌봄'];

export const PickerTagList: React.FC<{ tags: string[]; editable: boolean; options: string[]; onChange?: (tags: string[]) => void }> = ({ tags, editable, options, onChange }) => {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const toggle = (opt: string) => {
    if (!onChange) return;
    onChange(tags.includes(opt) ? tags.filter(t => t !== opt) : [...tags, opt]);
  };
  const addCustom = () => {
    const v = customInput.trim();
    if (!v || !onChange) return;
    if (!tags.includes(v)) onChange([...tags, v]);
    setCustomInput('');
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'center' }}>
      {tags.map((t, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 8, background: '#EFF4FF', color: '#2A6EF0', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {t}
          {editable && onChange && <X size={11} style={{ cursor: 'pointer' }} onClick={() => onChange(tags.filter((_, j) => j !== i))} />}
        </span>
      ))}
      {editable && onChange && (
        <div style={{ position: 'relative' }}>
          <button onClick={() => setOpen(p => !p)}
            style={{ width: 22, height: 22, borderRadius: '50%', border: '1px dashed #C7CBD6', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>+</button>
          {open && (
            <div style={{ position: 'absolute', top: '110%', left: 0, zIndex: 10, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: 6, display: 'flex', flexDirection: 'column', gap: 2, whiteSpace: 'nowrap' }}>
              {options.map(opt => (
                <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, padding: '4px 8px', borderRadius: 6, cursor: 'pointer', background: tags.includes(opt) ? '#F4F6FA' : 'transparent' }}>
                  <input type="checkbox" checked={tags.includes(opt)} onChange={() => toggle(opt)} />
                  {opt}
                </label>
              ))}
              <div style={{ height: 1, background: '#E7E7ED', margin: '2px 0' }} />
              <input value={customInput} onChange={e => setCustomInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
                placeholder="직접 입력 후 Enter" style={{ border: '1px solid #E7E7ED', borderRadius: 6, padding: '4px 8px', fontSize: 12.5, outline: 'none', fontFamily: 'inherit' }} />
            </div>
          )}
        </div>
      )}
      {tags.length === 0 && !editable && <span style={{ fontSize: 13, color: '#A0A0B8' }}>—</span>}
    </div>
  );
};

export const SubTabBar: React.FC<{ tabs: string[]; active: string; onChange: (t: string) => void }> = ({ tabs, active, onChange }) => (
  <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid #E7E7ED' }}>
    {tabs.map(t => (
      <button key={t} onClick={() => onChange(t)}
        style={{ padding: '7px 12px', border: 'none', background: 'none', cursor: 'pointer', fontSize: 13.5, fontFamily: 'inherit',
          fontWeight: active === t ? 700 : 500, color: active === t ? '#2A6EF0' : 'var(--text-muted)',
          borderBottom: active === t ? '2px solid #2A6EF0' : '2px solid transparent', marginBottom: -1 }}>
        {t}
      </button>
    ))}
  </div>
);

export const FileUploadField: React.FC<{
  files: { id: string; name: string; storedPath: string }[];
  editable: boolean;
  onAdd: (file: { name: string; path: string }) => void;
  onRemove: (id: string) => void;
  onOpen: (file: { id: string; name: string; storedPath: string }) => void;
}> = ({ files, editable, onAdd, onRemove, onOpen }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    Array.from(fileList).forEach(f => {
      const p = (f as any).path;
      if (p) onAdd({ name: f.name, path: p });
    });
  };
  const rowS: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', fontSize: 13.5 };
  return (
    <div>
      <div style={{ background: '#F4F6FA', border: '1px solid #E7E7ED', borderRadius: 8, overflow: 'hidden' }}>
        {files.length === 0 ? (
          <div
            onDragOver={e => editable && e.preventDefault()}
            onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            onClick={() => editable && inputRef.current?.click()}
            style={{ ...rowS, cursor: editable ? 'pointer' : 'default', color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileText size={13} />첨부된 파일 없음</span>
            {editable && <span>파일 끌어놓기 / 업로드</span>}
          </div>
        ) : (
          files.map((f, i) => (
            <div key={f.id}
              onDragOver={e => editable && e.preventDefault()}
              onDrop={e => { if (!editable) return; e.preventDefault(); handleFiles(e.dataTransfer.files); }}
              style={{ ...rowS, color: 'var(--text)', borderTop: i > 0 ? '1px solid #E7E7ED' : 'none' }}>
              <span onClick={() => onOpen(f)} style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <FileText size={13} style={{ flexShrink: 0 }} />{f.name}
              </span>
              {editable && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <span onClick={() => inputRef.current?.click()} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>파일 끌어놓기 / 업로드</span>
                  <button onClick={() => onRemove(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: 0, display: 'flex' }}><X size={12} /></button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
      {editable && <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

export const ProfilePhoto: React.FC<{ path: string; editable: boolean; onPick: (path: string) => void }> = ({ path, editable, onPick }) => {
  const [url, setUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let revoke: string | null = null;
    if (path) {
      readAttachmentBytes(path).then(bytes => {
        if (!bytes) return;
        const ext = path.split('.').pop()?.toLowerCase() || '';
        const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        const blobUrl = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
        revoke = blobUrl;
        setUrl(blobUrl);
      });
    } else {
      setUrl(null);
    }
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
  }, [path]);

  const handlePick = async (fileList: FileList | null) => {
    const f = fileList?.[0] as any;
    if (!f?.path) return;
    const saved = await saveAttachment(f.path);
    if (saved) onPick(saved.storedPath);
  };

  return (
    <div
      onClick={() => editable && inputRef.current?.click()}
      style={{ width: 88, height: 110, flexShrink: 0, borderRadius: 8, background: '#F4F6FA', border: '1px dashed #C7CBD6', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', cursor: editable ? 'pointer' : 'default' }}>
      {url ? <img src={url} alt="프로필" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>프로필<br />사진</span>}
      {editable && <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => { handlePick(e.target.files); e.target.value = ''; }} />}
    </div>
  );
};

