import React, { useRef } from 'react';
import { FileText } from 'lucide-react';
import { openAttachment } from '../../lib/storage';
import type { ProgramFile } from '../../constants/program';
import RemoveButton from '../../components/ui/RemoveButton';

// ─── 프로그램 상세 공용 스타일 ─────────────────────────────────────────────────

export const inputS: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: '1px solid var(--border)',
  borderRadius: 7, fontSize: 13, color: 'var(--text)', background: 'var(--surface)',
  outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};
export const labelS: React.CSSProperties = { fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block' };
export const fieldBox = (flex?: number | string): React.CSSProperties => ({ display: 'flex', flexDirection: 'column', flex: flex ?? 1, minWidth: 0 });
export const thLight: React.CSSProperties = { padding: '12px 10px', background: 'var(--gray-100)', color: 'var(--text-muted)', fontSize: 11, fontWeight: 500, textAlign: 'center', border: '1px solid var(--border)' };
export const tdLight: React.CSSProperties = { border: '1px solid var(--border)', fontSize: 11, textAlign: 'center', color: 'var(--text)', padding: 0 };
export const budgetRowLabelS: React.CSSProperties = { fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 };
export const budgetRowValueS: React.CSSProperties = { fontSize: 11.5, fontWeight: 700, color: 'var(--text)' };

// ─── 프로그램 상세 공용 컴포넌트 ────────────────────────────────────────────────

export const FillTextarea: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <textarea
    value={value}
    onChange={e => onChange(e.target.value)}
    style={{ ...inputS, resize: 'none', lineHeight: 1.6, flex: 1, minHeight: 0, height: '100%' }}
  />
);

export const Donut: React.FC<{ percent: number; size?: number }> = ({ percent, size = 136 }) => {
  const p = Math.max(0, Math.min(100, percent));
  const inset = Math.round(size * 0.16);
  const fs = Math.round(size * 0.17);
  return (
    <div style={{ position: 'relative', width: size, height: size, borderRadius: '50%', background: `conic-gradient(var(--accent-green) ${p * 3.6}deg, var(--border) 0deg)`, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset, borderRadius: '50%', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: fs, fontWeight: 700, color: 'var(--text)' }}>
        {p}%
      </div>
    </div>
  );
};

export const FileUploadField: React.FC<{
  label: string;
  files: ProgramFile[];
  onAdd: (file: { name: string; path: string }) => void;
  onRemove: (id: string) => void;
}> = ({ label, files, onAdd, onRemove }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    Array.from(fileList).forEach(f => {
      const p = (f as any).path;
      if (p) onAdd({ name: f.name, path: p });
    });
  };
  const rowS: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', fontSize: 11 };
  return (
    <div style={{ flex: '1 1 280px', minWidth: 0 }}>
      <label style={{ ...labelS, fontSize: 11 }}><span style={{ color: 'var(--danger)' }}>*</span>{label}</label>
      <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', background: '#F7F9FC' }}>
        {files.length === 0 ? (
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            style={{ ...rowS, cursor: 'pointer', color: 'var(--text-muted)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><FileText size={13} />첨부된 파일 없음</span>
            <span>파일 끌어놓기 / 업로드</span>
          </div>
        ) : (
          files.map((f, i) => (
            <div key={f.id}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
              style={{ ...rowS, color: 'var(--text)', borderTop: i > 0 ? '1px solid var(--border)' : 'none' }}>
              <span onClick={() => openAttachment(f.storedPath)}
                style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <FileText size={13} style={{ flexShrink: 0 }} />{f.name}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                <span onClick={() => inputRef.current?.click()} style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>파일 끌어놓기 / 업로드</span>
                <RemoveButton onClick={() => onRemove(f.id)} size={12} />
              </div>
            </div>
          ))
        )}
      </div>
      <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
    </div>
  );
};
