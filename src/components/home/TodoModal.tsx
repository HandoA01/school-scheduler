import React, { useState } from 'react';
import Modal from '../ui/Modal';
import { ActionButton } from '../ui/ActionButton';
import { useTodoStore } from '../../store/todoStore';
import type { Todo, TodoColor } from '../../types';

// 형광펜 색. 사용자가 고르는 구분색이라 테마 토큰을 쓰지 않는다 (색 키만 저장)
export const HIGHLIGHT: Record<TodoColor, string> = {
  none: 'transparent', yellow: '#fff3a3', green: '#c9f2c7', pink: '#ffd3e6', blue: '#cfe6ff', purple: '#e4d7ff',
};
const COLOR_LABEL: Record<TodoColor, string> = {
  none: '없음', yellow: '노랑', green: '초록', pink: '분홍', blue: '파랑', purple: '보라',
};

// 펜(글자) 색: 형광펜 위에서도 잘 읽히게 진한 색으로
export const PEN: Record<string, { label: string; color: string }> = {
  red:    { label: '빨강', color: '#b42318' },
  orange: { label: '주황', color: '#b54708' },
  green:  { label: '초록', color: '#1e6b34' },
  blue:   { label: '파랑', color: '#1849a9' },
  navy:   { label: '남색', color: '#1e2a5a' },
  purple: { label: '보라', color: '#5b2c9e' },
  brown:  { label: '갈색', color: '#6b3e1e' },
};

interface Props { todo: Todo; onClose: () => void }

export const TodoModal: React.FC<Props> = ({ todo, onClose }) => {
  const { todos, saveTodo, removeTodo } = useTodoStore();
  const [form, setForm] = useState(todo);
  const isNew = !todos.some(t => t.id === todo.id);
  const set = <K extends keyof Todo>(k: K, v: Todo[K]) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.title.trim() || !form.date) return;
    await saveTodo({ ...form, title: form.title.trim() });
    onClose();
  };

  const label: React.CSSProperties = { fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text-muted)' };

  return (
    <Modal title={isNew ? '할 일 추가' : '할 일 수정'} onClose={onClose} maxWidth={460} sizing="max" withinContent>
      <div style={{ padding: '0 var(--sp-28) var(--sp-24)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-14)' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>할 일</span>
          <input className="panel-input" autoFocus value={form.title} placeholder="예: 3학년 상담 일지 정리"
            style={{ color: PEN[form.penColor ?? '']?.color }}
            onChange={e => set('title', e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>날짜</span>
          <input className="panel-input" type="date" value={form.date} onChange={e => set('date', e.target.value)} />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>세부 메모</span>
          <textarea className="panel-textarea" rows={4} value={form.memo} placeholder="필요한 내용을 적어 두세요"
            onChange={e => set('memo', e.target.value)} />
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>형광펜 색</span>
          <div style={{ display: 'flex', gap: 'var(--sp-8)' }}>
            {(Object.keys(HIGHLIGHT) as TodoColor[]).map(c => (
              <button key={c} type="button" title={COLOR_LABEL[c]} aria-label={COLOR_LABEL[c]} onClick={() => set('color', c)}
                className={`color-swatch ${form.color === c ? 'active' : ''} ${c === 'none' ? 'none' : ''}`}
                style={{ background: HIGHLIGHT[c] }} />
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>펜 색</span>
          <div style={{ display: 'flex', gap: 'var(--sp-8)' }}>
            {[['', { label: '기본', color: 'var(--text)' }] as const, ...Object.entries(PEN)].map(([key, c]) => (
              <button key={key || 'none'} type="button" title={c.label} aria-label={`펜 ${c.label}`}
                onClick={() => set('penColor', key || undefined)}
                className={`color-swatch pen ${(form.penColor ?? '') === key ? 'active' : ''}`}
                style={{ color: c.color, background: HIGHLIGHT[form.color] }}>가</button>
            ))}
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', fontSize: 'var(--fs-12)' }}>
          <input type="checkbox" checked={form.done} onChange={e => set('done', e.target.checked)} />
          완료
        </label>

        <div style={{ display: 'flex', gap: 'var(--sp-8)', justifyContent: 'flex-end', marginTop: 'var(--sp-6)' }}>
          {!isNew && (
            <ActionButton variant="danger" style={{ marginRight: 'auto' }}
              onClick={async () => { await removeTodo(todo.id); onClose(); }}>삭제</ActionButton>
          )}
          <ActionButton onClick={onClose}>취소</ActionButton>
          <ActionButton variant="primary" onClick={submit} disabled={!form.title.trim() || !form.date}>저장</ActionButton>
        </div>
      </div>
    </Modal>
  );
};
