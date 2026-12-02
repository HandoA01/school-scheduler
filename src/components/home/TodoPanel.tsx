import React, { useLayoutEffect, useRef, useState } from 'react';
import { Cake, Plus, StickyNote } from 'lucide-react';
import { useTodoStore } from '../../store/todoStore';
import { HIGHLIGHT, PEN } from './TodoModal';
import { textColorOf } from './TextColorPicker';
import { eventLook, type DayEvent } from '../Calendar';
import { birthdayHighlight } from '../../lib/birthdaySetting';
import type { SchoolEventStyle, Todo } from '../../types';

// 한 번에 보이는 할 일 수. 넘으면 목록 안에서 스크롤 (보통 창 크기에서 오른쪽 묶음이 달력 높이에 맞는 개수)
const VISIBLE_TODOS = 5;

interface Props {
  date: string;
  onOpen: (todo: Todo) => void;  // 할 일 팝업 열기 (새 할 일이면 빈 할 일)
  newTodo: (date: string) => Todo;
  schoolEvents?: DayEvent[];     // 그날 학사일정 (달력 칸에서는 잘려서 여기서 전체를 보여 준다)
  birthdayNames?: string[];      // 그날 생일인 사례관리 학생
  birthdayColor?: string;
  eventStyles?: Record<string, SchoolEventStyle>;
  onOpenEvent?: (e: DayEvent) => void;  // 학사일정을 누르면 색 고르기
}

const formatDate = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
};

export const TodoPanel: React.FC<Props> = ({ date, onOpen, newTodo, schoolEvents = [], birthdayNames = [], birthdayColor = '#039be5', eventStyles = {}, onOpenEvent }) => {
  const { todos, saveTodo } = useTodoStore();
  // 안 한 것 먼저
  const dayTodos = todos.filter(t => t.date === date).sort((a, b) => Number(a.done) - Number(b.done));
  // 실제 줄 높이로 5줄 높이를 잰다 (화면 배율이 달라도 맞게)
  const listRef = useRef<HTMLUListElement>(null);
  const [maxHeight, setMaxHeight] = useState<number>();
  useLayoutEffect(() => {
    const items = listRef.current?.children;
    if (!items || items.length <= VISIBLE_TODOS) { setMaxHeight(undefined); return; }
    const first = items[0] as HTMLElement, last = items[VISIBLE_TODOS - 1] as HTMLElement;
    setMaxHeight(last.offsetTop + last.offsetHeight - first.offsetTop);
  }, [dayTodos.length, date]);

  return (
    <section className="side-card">
      <div className="side-card-header">
        <h3>{formatDate(date)} 할 일{dayTodos.length > VISIBLE_TODOS && <span className="todo-count"> {dayTodos.length}개</span>}</h3>
        <button className="icon-btn" title="할 일 추가" onClick={() => onOpen(newTodo(date))}><Plus size={16} /></button>
      </div>
      {(schoolEvents.length > 0 || birthdayNames.length > 0) && (
        <ul className="todo-school-events">
          {birthdayNames.map(n => <li key={`b-${n}`}><span className="day-birthday" style={{ background: birthdayHighlight(birthdayColor) }}><Cake size={12} color={birthdayColor} /> {n}학생 생일</span></li>)}
          {schoolEvents.map((e, i) => (
            <li key={i}>
              {(() => { const look = eventLook(e, eventStyles[e.key]); return (
                <button type="button" className={`todo-school-event ${look.className}`} style={look.style} title="눌러서 색 바꾸기" onClick={() => onOpenEvent?.(e)}>{e.title}</button>
              ); })()}
            </li>
          ))}
        </ul>
      )}
      {dayTodos.length === 0 ? (
        <p className="no-schedule">할 일이 없습니다</p>
      ) : (
        <ul className="todo-list" ref={listRef} style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined}>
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
