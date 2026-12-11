import React, { useEffect, useState } from 'react';
import { Cake, ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import { useScheduleStore } from '../store/scheduleStore';
import { useTodoStore } from '../store/todoStore';
import { loadSchoolEvents, type SchoolEvent } from '../lib/schoolFeed';
import { HIGHLIGHT, PEN } from './home/TodoModal';
import { gradeLabel } from './home/GradePicker';
import { textColorOf } from './home/TextColorPicker';
import { birthdaysOn, type AutoEvent, type Birthday } from '../lib/calendarAuto';
import { birthdayHighlight } from '../lib/birthdaySetting';
import type { SchoolCalendarEvent, SchoolEventStyle, SchoolLink, Todo } from '../types';

interface CalendarProps {
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  /** 방향키로 고른 날짜 옮기기 (창이 떠 있으면 false) */
  keyboard?: boolean;
  autoEvents?: AutoEvent[];   // 다른 화면에 입력한 기록에서 자동으로 센 항목 (직접 입력한 일정과 합쳐서 센다)
  schoolLink?: SchoolLink | null;  // 연결된 학교가 있으면 나이스 학사일정을 함께 보여준다
  onOpenTodo?: (todo: Todo) => void;
  uploadedEvents?: SchoolCalendarEvent[];  // 학사일정 파일을 올려 저장한 일정
  onOpenSchoolCalendar?: () => void;
  birthdays?: Birthday[];  // 사례관리 학생 생일
  birthdayColor?: string;  // 설정에서 고른 생일 형광펜 색
  eventStyles?: Record<string, SchoolEventStyle>;  // 학사일정별 형광펜·펜 색 (key → 색)
}

// 괄호, 띄어쓰기, 점 모양, "연휴"를 빼고 비교한다
const eventKey = (t: string) => t.replace(/\(.*?\)|\s|[·‧・.]|연휴/g, '');
const sameEvent = (a: string, b: string) => eventKey(a) === eventKey(b);

export interface DayEvent { key: string; title: string; holiday: boolean; color?: string }
export const eventStyleKey = (date: string, title: string) => `${date}|${title}`;
// 하루치 나이스 일정 + 올린 학사일정. 올린 것 중 나이스에 이미 있는 행사("설날(연휴)" ↔ "설날")는 뺀다
export function mergeDayEvents(neisDay: SchoolEvent[], uploadedDay: SchoolCalendarEvent[]): DayEvent[] {
  return [...neisDay.map(e => ({ key: eventStyleKey(e.date, e.title), title: e.title, holiday: e.holiday })), ...uploadedDay
    .filter(e => !neisDay.some(n => sameEvent(n.title, e.title)))
    .map(e => ({ key: eventStyleKey(e.date, e.title), title: e.grades?.length ? `${gradeLabel(e.grades, 0)} ${e.title}` : e.title, holiday: e.holiday, color: e.color }))];
}

// 학사일정 글자에 고른 형광펜·펜 색 입히기 (없으면 올릴 때 고른 글자 색, 쉬는 날은 CSS의 빨간 형광펜)
export function eventLook(e: DayEvent, style?: SchoolEventStyle): { className: string; style: React.CSSProperties } {
  const pen = style?.pen ? PEN[style.pen]?.color : undefined;
  const color = pen ?? textColorOf(e.color);
  return {
    className: `${e.holiday ? 'holiday' : ''} ${style?.highlight ? 'marked' : ''}`,
    style: { ...(style?.highlight ? { background: HIGHLIGHT[style.highlight] } : {}), ...(color ? { color, ['--pen' as string]: color } : {}) },
  };
}

const MAX_TODOS = 3; // 칸에 보여줄 할 일 수 (넘치면 +N)

const categoryColors = {
  counseling: 'var(--cat-counsel-fg, #4f6ef7)',
  meeting:    'var(--cat-council-fg, var(--accent-green))',
  donation:   'var(--cat-resource-fg, var(--accent-yellow))',
};

export const Calendar: React.FC<CalendarProps> = ({ selectedDate, onSelectDate, autoEvents = [], schoolLink, onOpenTodo, uploadedEvents = [], onOpenSchoolCalendar, birthdays = [], birthdayColor = '#039be5', eventStyles = {}, keyboard = false }) => {
  // ✅ 오늘 날짜로 초기화
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const { schedules } = useScheduleStore();
  const { todos } = useTodoStore();

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const [schoolEvents, setSchoolEvents] = useState<SchoolEvent[]>([]);
  useEffect(() => {
    if (!schoolLink) { setSchoolEvents([]); return; }
    let alive = true;
    // ponytail: 오프라인이면 학사일정이 비어 보인다. 필요해지면 받은 결과를 로컬에 저장해 둘 것
    loadSchoolEvents(schoolLink, year, month + 1)
      .then(ev => alive && setSchoolEvents(ev))
      .catch(() => alive && setSchoolEvents([]));
    return () => { alive = false; };
  }, [schoolLink?.atptCode, schoolLink?.schoolCode, year, month]);

  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays    = new Date(year, month, 0).getDate();

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));
  // 오늘이 있는 달로 가고 오늘을 고른다 (오른쪽 할 일·기록·급식도 오늘 것으로)
  const goToday = () => {
    const t = new Date();
    setViewDate(new Date(t.getFullYear(), t.getMonth(), 1));
    onSelectDate(`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`);
  };

  const pad     = (n: number) => String(n).padStart(2, '0');

  // ←→ 하루, ↑↓ 일주일. 다른 달로 넘어가면 달력도 그 달로. 입력 칸에 쓰는 중이면 가만히
  useEffect(() => {
    if (!keyboard || !selectedDate) return;
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const onKey = (e: KeyboardEvent) => {
      if (!(e.key in step) || e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      const [y, m, d] = selectedDate.split('-').map(Number);
      const t = new Date(y, m - 1, d + step[e.key]);
      setViewDate(new Date(t.getFullYear(), t.getMonth(), 1));
      onSelectDate(`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keyboard, selectedDate, onSelectDate]);
  const dateStr = (d: number) => `${year}-${pad(month + 1)}-${pad(d)}`;

  const getCounts = (d: number) => {
    const ds = dateStr(d);
    const daySchedules = [...schedules, ...autoEvents].filter(sc => sc.date === ds);
    const counseling = daySchedules.filter(sc => sc.category === 'counseling').length;
    const meeting    = daySchedules.filter(sc => sc.category === 'meeting').length;
    const donation   = daySchedules.filter(sc => sc.category === 'donation').length;
    return { counseling, meeting, donation };
  };

  const days: { day: number; current: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) days.push({ day: prevDays - i, current: false });
  for (let i = 1; i <= daysInMonth; i++) days.push({ day: i, current: true });
  while (days.length < 42) days.push({ day: days.length - daysInMonth - firstDay + 1, current: false });

  const weeks = [];
  for (let i = 0; i < 6; i++) weeks.push(days.slice(i * 7, i * 7 + 7));

  const today   = new Date();
  const isToday = (d: number) =>
    d === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <h2 className="calendar-title">{year}.{pad(month + 1)}</h2>
        <div className="calendar-nav">
          {onOpenSchoolCalendar && (
            <button className="calendar-upload-btn" onClick={onOpenSchoolCalendar} title="학교 학사일정 파일(엑셀·한글·PDF·사진)을 올려 달력에 넣기">
              <Upload size={14} /> 학사일정 올리기
            </button>
          )}
          <button onClick={prevMonth}><ChevronLeft size={20} /></button>
          <button className="calendar-today-btn" onClick={goToday} title="오늘 날짜로 이동">오늘</button>
          <button onClick={nextMonth}><ChevronRight size={20} /></button>
        </div>
      </div>

      <div className="calendar-grid">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <div key={d} className="calendar-weekday">{d}</div>
        ))}

        {weeks.map((week, wi) =>
          week.map(({ day, current }, di) => {
            const ds       = current ? dateStr(day) : '';
            const counts   = current ? getCounts(day) : { counseling: 0, meeting: 0, donation: 0 };
            const selected = ds === selectedDate;
            const tod      = current && isToday(day);
            const col      = di === 0 ? 'day-sun' : di === 6 ? 'day-sat' : '';
            const hasAny   = counts.counseling > 0 || counts.meeting > 0 || counts.donation > 0;
            const dayEvents = current
              ? mergeDayEvents(schoolEvents.filter(e => e.date === ds), uploadedEvents.filter(e => e.date === ds))
              : [];
            const dayTodos  = current ? todos.filter(t => t.date === ds) : [];
            const holiday   = dayEvents.some(e => e.holiday);

            return (
              <div
                key={`${wi}-${di}`}
                className={`calendar-day ${!current ? 'other-month' : ''} ${selected ? 'selected' : ''} ${tod ? 'today' : ''} ${col} ${holiday ? 'day-holiday' : ''}`}
                onClick={() => current && onSelectDate(ds)}
              >
                <span className="day-number">{day}</span>
                {current && birthdaysOn(birthdays, ds).map(b => (
                  <span key={`b-${b.name}`} className="day-birthday" title={`${b.name}학생 생일`} style={{ background: birthdayHighlight(birthdayColor) }}>
                    <Cake size={11} color={birthdayColor} /> {b.name}학생 생일
                  </span>
                ))}
                {dayEvents.map((e, ei) => {
                  const look = eventLook(e, eventStyles[e.key]);
                  return <span key={ei} className={`day-school-event ${look.className}`} title={e.title} style={look.style}>{e.title}</span>;
                })}
                {dayTodos.slice(0, MAX_TODOS).map(t => (
                  <span key={t.id} className={`day-todo ${t.done ? 'done' : ''}`} title={t.memo || t.title}
                    style={{ background: t.color === 'none' ? undefined : HIGHLIGHT[t.color], color: PEN[t.penColor ?? '']?.color }}
                    onClick={e => { e.stopPropagation(); onSelectDate(ds); onOpenTodo?.(t); }}>
                    {t.title}
                  </span>
                ))}
                {dayTodos.length > MAX_TODOS && <span className="day-todo-more">+{dayTodos.length - MAX_TODOS}</span>}
                {current && hasAny && (
                  <div className="day-counts">
                    {counts.counseling > 0 && (
                      <span className="day-count-item" style={{ color: categoryColors.counseling }}>
                        상담 {counts.counseling}건
                      </span>
                    )}
                    {counts.meeting > 0 && (
                      <span className="day-count-item" style={{ color: categoryColors.meeting }}>
                        협의회 {counts.meeting}건
                      </span>
                    )}
                    {counts.donation > 0 && (
                      <span className="day-count-item" style={{ color: categoryColors.donation }}>
                        후원물품 {counts.donation}가지
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};