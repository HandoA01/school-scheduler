import React, { useRef, useEffect, useCallback, useState } from 'react';
import { sanitizeHtml } from '../../lib/sanitizeHtml';
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  List, ListOrdered, Link2, ImageIcon, Table, Maximize2, Minimize2,
} from 'lucide-react';
import { saveAttachment, filePathOf } from '../../lib/storage';

const FONTS = ['맑은 고딕', '굴림', '돋움'];
const SIZES = [
  { label: '8',  val: '1' }, { label: '10', val: '2' },
  { label: '12', val: '3' }, { label: '14', val: '4' },
  { label: '18', val: '5' }, { label: '24', val: '6' },
];
const COLORS = [
  '#000000', '#374151', '#1d4ed8', '#15803d',
  '#ef4444', '#f97316', '#eab308', '#8b5cf6',
  '#ec4899', '#6b7280', '#ffffff', '#f3f4f6',
];

interface Props {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

const RichTextEditor: React.FC<Props> = ({ value, onChange, placeholder = '내용을 입력하세요.', minHeight = 160 }) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const isFocusedRef = useRef(false);
  const lastHtmlRef = useRef(value);
  const savedRangeRef = useRef<Range | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showColor, setShowColor] = useState(false);

  // 외부 value 변경(예: 초기화) → 포커스 없을 때만 DOM에 반영
  useEffect(() => {
    if (!isFocusedRef.current && editorRef.current && value !== lastHtmlRef.current) {
      editorRef.current.innerHTML = sanitizeHtml(value); // 불러온 내용에 섞인 코드가 실행되지 않게
      lastHtmlRef.current = value;
    }
  }, [value]);

  // 초기 렌더
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeHtml(value); // 불러온 내용에 섞인 코드가 실행되지 않게
      lastHtmlRef.current = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveRange = () => {
    const sel = window.getSelection();
    savedRangeRef.current = sel && sel.rangeCount > 0 ? sel.getRangeAt(0).cloneRange() : null;
  };
  const restoreRange = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const exec = useCallback((cmd: string, val?: string) => {
    editorRef.current?.focus();
    restoreRange();
    document.execCommand('styleWithCSS', false, 'true');
    document.execCommand(cmd, false, val);
    const html = editorRef.current?.innerHTML ?? '';
    lastHtmlRef.current = html;
    onChange(html);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChange]);

  const handleInput = () => {
    const html = editorRef.current?.innerHTML ?? '';
    lastHtmlRef.current = html;
    onChange(html);
  };

  const handleInsertImage = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const path = filePathOf(file);
      if (!path) return;
      const saved = await saveAttachment(path);
      if (!saved) return;
      editorRef.current?.focus();
      restoreRange();
      document.execCommand('insertHTML', false,
        `<img src="file://${saved.storedPath}" alt="${saved.name}" />`);
      const html = editorRef.current?.innerHTML ?? '';
      lastHtmlRef.current = html;
      onChange(html);
    };
    input.click();
  };

  const handleInsertTable = () => {
    const th = Array(3).fill('<th>&nbsp;</th>').join('');
    const td = Array(3).fill('<td>&nbsp;</td>').join('');
    const html = `<table><thead><tr>${th}</tr></thead><tbody><tr>${td}</tr><tr>${td}</tr></tbody></table><p><br></p>`;
    exec('insertHTML', html);
  };

  const handleInsertLink = () => {
    const url = prompt('URL을 입력하세요:');
    if (url) exec('createLink', url);
  };

  const btn: React.CSSProperties = {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: 26, height: 26, borderRadius: 4, border: 'none', cursor: 'pointer',
    background: 'transparent', color: 'var(--gray-700)', flexShrink: 0,
  };
  const sep: React.CSSProperties = { width: 1, height: 18, background: 'var(--border)', margin: '0 2px', flexShrink: 0 };

  const wrapStyle: React.CSSProperties = fullscreen
    ? { position: 'fixed', inset: 0, zIndex: 1000, background: 'var(--surface)', display: 'flex', flexDirection: 'column', borderRadius: 0 }
    : { border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' };

  return (
    <div style={wrapStyle}>
      {/* 툴바 */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, padding: '5px 8px', borderBottom: '1px solid var(--border)', background: 'var(--surface-th)' }}>
        {/* 폰트·크기 */}
        <select
          onMouseDown={saveRange}
          onChange={e => { restoreRange(); exec('fontName', e.target.value); }}
          style={{ padding: '2px 4px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 10.5, background: 'var(--surface)', height: 26, cursor: 'pointer' }}>
          {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
        <select
          onMouseDown={saveRange}
          defaultValue="4"
          onChange={e => { restoreRange(); exec('fontSize', e.target.value); }}
          style={{ padding: '2px 2px', border: '1px solid var(--border)', borderRadius: 4, fontSize: 10.5, background: 'var(--surface)', width: 44, height: 26, cursor: 'pointer' }}>
          {SIZES.map(s => <option key={s.val} value={s.val}>{s.label}</option>)}
        </select>

        <div style={sep} />

        <button style={{ ...btn, fontWeight: 700, fontSize: 13 }} onMouseDown={e => { e.preventDefault(); exec('bold'); }} title="굵게">B</button>
        <button style={{ ...btn, fontStyle: 'italic', fontSize: 13 }} onMouseDown={e => { e.preventDefault(); exec('italic'); }} title="기울임">I</button>
        <button style={{ ...btn, textDecoration: 'underline', fontSize: 13 }} onMouseDown={e => { e.preventDefault(); exec('underline'); }} title="밑줄">U</button>

        <div style={sep} />

        {/* 글자색 */}
        <div style={{ position: 'relative' }}>
          <button
            style={{ ...btn, fontWeight: 700, fontSize: 12, color: 'var(--primary)' }}
            onMouseDown={e => { e.preventDefault(); saveRange(); setShowColor(v => !v); }}
            title="글자 색">
            A
          </button>
          {showColor && (
            <div
              style={{ position: 'absolute', top: 30, left: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: 8, zIndex: 200, display: 'flex', flexWrap: 'wrap', gap: 4, width: 120 }}
              onMouseDown={e => e.preventDefault()}>
              {COLORS.map(c => (
                <button key={c} onMouseDown={() => { exec('foreColor', c); setShowColor(false); }}
                  style={{ width: 20, height: 20, background: c, border: '1px solid #d1d5db', borderRadius: 3, cursor: 'pointer', padding: 0 }} />
              ))}
            </div>
          )}
        </div>

        <div style={sep} />

        <button style={btn} onMouseDown={e => { e.preventDefault(); exec('justifyLeft'); }} title="왼쪽 정렬"><AlignLeft size={13} /></button>
        <button style={btn} onMouseDown={e => { e.preventDefault(); exec('justifyCenter'); }} title="가운데 정렬"><AlignCenter size={13} /></button>
        <button style={btn} onMouseDown={e => { e.preventDefault(); exec('justifyRight'); }} title="오른쪽 정렬"><AlignRight size={13} /></button>

        <div style={sep} />

        <button style={btn} onMouseDown={e => { e.preventDefault(); exec('insertUnorderedList'); }} title="불릿 목록"><List size={13} /></button>
        <button style={btn} onMouseDown={e => { e.preventDefault(); exec('insertOrderedList'); }} title="번호 목록"><ListOrdered size={13} /></button>

        <div style={sep} />

        <button style={btn} onMouseDown={e => { e.preventDefault(); handleInsertLink(); }} title="링크 삽입"><Link2 size={13} /></button>
        <button style={btn} onMouseDown={e => { e.preventDefault(); saveRange(); handleInsertImage(); }} title="이미지 삽입 (로컬 저장)"><ImageIcon size={13} /></button>
        <button style={btn} onMouseDown={e => { e.preventDefault(); handleInsertTable(); }} title="표 삽입 (3×3)"><Table size={13} /></button>

        <div style={sep} />

        <button style={btn} onMouseDown={e => { e.preventDefault(); setFullscreen(v => !v); }} title={fullscreen ? '전체화면 종료' : '전체화면'}>
          {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>

      {/* 에디터 본문 */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        className="rich-editor"
        onFocus={() => { isFocusedRef.current = true; document.execCommand('styleWithCSS', false, 'true'); }}
        onBlur={() => { isFocusedRef.current = false; saveRange(); }}
        onInput={handleInput}
        data-placeholder={placeholder}
        style={{
          minHeight: fullscreen ? undefined : minHeight,
          flex: fullscreen ? 1 : undefined,
          padding: '10px 12px',
          outline: 'none',
          fontSize: 11,
          lineHeight: 1.75,
          fontFamily: 'var(--font)',
          overflowY: 'auto',
          color: 'var(--text)',
          userSelect: 'text',
        }}
      />
    </div>
  );
};

export default RichTextEditor;
