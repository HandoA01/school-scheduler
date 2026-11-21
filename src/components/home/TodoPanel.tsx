import React from 'react';
import { Plus, StickyNote } from 'lucide-react';
import { useTodoStore } from '../../store/todoStore';
import { HIGHLIGHT, PEN } from './TodoModal';
import { textColorOf } from './TextColorPicker';
import type { DayEvent } from '../Calendar';
import type { Todo } from '../../types';

interface Props {
  date: string;
  onOpen: (todo: Todo) => void;  // 할 일 팝업 열기 (새 할 일이면 빈 할 일)
  newTodo: (date: string) => Todo;
  schoolEvents?: DayEvent[];     // 그날 학사일정 (달력 칸에서는 잘려서 여기서 전체를 보여 준다)
}

const formatDate = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
};

export const TodoPanel: React.FC<Props> = ({ date, onOpen, newTodo, schoolEvents = [] }) => {
  const { todos, saveTodo } = useTodoStore();
  // 안 한 것 먼저
  const dayTodos = todos.filter(t => t.date === date).sort((a, b) => Number(a.done) - Number(b.done));

  return (
    <section className="side-card">
      <div className="side-card-header">
        <h3>{formatDate(date)} 할 일</h3>
        <button className="icon-btn" title="할 일 추가" onClick={() => onOpen(newTodo(date))}><Plus size={16} /></button>
      </div>
      {schoolEvents.length > 0 && (
        <ul className="todo-school-events">
          {schoolEvents.map((e, i) => (
            <li key={i} className={e.holiday ? 'holiday' : ''} style={{ color: textColorOf(e.color) }}>{e.title}</li>
          ))}
        </ul>
      )}
      {dayTodos.length === 0 ? (
        <p className="no-schedule">할 일이 없습니다</p>
      ) : (
        <ul className="todo-list">
          {dayTodos.map(t => (
            <li key={t.id} className={`todo-item ${t.done ? 'done' : ''}`}>
              <input type="checkbox" checked={t.done} aria-label="완료"
                onChange={() => saveTodo({ ...t, done: !t.done })} />
              <button className="todo-title" onClick={() => onOpen(t)} title={t.memo || t.title}>
                <span style={{ background: HIGHLIGHT[t.color], color: PEN[t.penColor ?? '']?.color }}>{t.title}</span>
                {t.memo && <StickyNote size={12} className="todo-memo-icon" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="side-card-foot">완료하지 않은 할 일은 다음 날로 넘어갑니다</p>
    </section>
  );
};
