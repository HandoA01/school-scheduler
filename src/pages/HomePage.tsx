import React, { useState, useEffect } from 'react';
import { Calendar } from '../components/Calendar';
import { birthdaysOn, loadAutoEvents, loadCaseBirthdays, type AutoEvent, type Birthday } from '../lib/calendarAuto';
import { loadBirthdaySetting } from '../lib/birthdaySetting';
import { SchedulePanel } from '../components/home/SchedulePanel';
import { TodoPanel } from '../components/home/TodoPanel';
import { TodoModal } from '../components/home/TodoModal';
import { SchoolBoardPanel } from '../components/home/SchoolBoardPanel';
import { MealPanel } from '../components/home/MealPanel';
import { SideStack } from '../components/home/SideStack';
import { SchoolCalendarModal } from '../components/home/SchoolCalendarModal';
import { readData, writeData } from '../lib/storage';
import { loadSchoolEvents, type SchoolEvent } from '../lib/schoolFeed';
import { mergeDayEvents, type DayEvent } from '../components/Calendar';
import { SchoolEventStyleModal } from '../components/home/SchoolEventStyleModal';
import { useTodoStore } from '../store/todoStore';
import { useSchoolLink } from '../hooks/useSchoolLink';
import { useScheduleStore } from '../store/scheduleStore';
import type { SchoolCalendarEvent, SchoolEventStyle, Todo, TodoColor } from '../types';

const getTodayString = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
};


// ─── 메인 ────────────────────────────────────────────────
export const HomePage: React.FC<{ userId: string; schoolName: string; teacherName: string; province?: string; city?: string }> = ({
  userId, schoolName, teacherName, province, city
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());
  const { loadSchedules } = useScheduleStore();

  useEffect(() => { loadSchedules(userId); }, [userId]);
  const { loadTodos } = useTodoStore();
  useEffect(() => { loadTodos(userId); }, [userId]);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const newTodo = (date: string): Todo => ({ id: Date.now().toString(), userId, date, title: '', memo: '', color: 'none', done: false });
  const school = useSchoolLink(userId, schoolName, province, city);
  const [uploaded, setUploaded] = useState<SchoolCalendarEvent[]>([]);
  const [calendarUploadOpen, setCalendarUploadOpen] = useState(false);
  // 학사일정별 형광펜·펜 색
  const [eventStyles, setEventStyles] = useState<Record<string, SchoolEventStyle>>({});
  const [styleTarget, setStyleTarget] = useState<DayEvent | null>(null);
  useEffect(() => {
    readData<SchoolEventStyle>('schoolEventStyles.json')
      .then(all => setEventStyles(Object.fromEntries(all.filter(s => s.userId === userId).map(s => [s.key, s]))))
      .catch(() => {});
  }, [userId]);
  const saveEventStyle = async (key: string, style: { highlight?: TodoColor; pen?: string } | null) => {
    const others = (await readData<SchoolEventStyle>('schoolEventStyles.json')).filter(s => !(s.userId === userId && s.key === key));
    const next = style && (style.highlight || style.pen) ? [...others, { userId, key, ...style }] : others;
    await writeData('schoolEventStyles.json', next);
    setEventStyles(Object.fromEntries(next.filter(s => s.userId === userId).map(s => [s.key, s])));
  };
  // 고른 날의 학사일정 (나이스는 달마다 한 번만 부르고 달력과 같이 씀)
  const [neisMonth, setNeisMonth] = useState<SchoolEvent[]>([]);
  const selYear = +selectedDate.slice(0, 4), selMonth = +selectedDate.slice(5, 7);
  useEffect(() => {
    if (!school.link) { setNeisMonth([]); return; }
    let alive = true;
    loadSchoolEvents(school.link, selYear, selMonth).then(ev => alive && setNeisMonth(ev)).catch(() => alive && setNeisMonth([]));
    return () => { alive = false; };
  }, [school.link?.atptCode, school.link?.schoolCode, selYear, selMonth]);
  const selectedSchoolEvents = mergeDayEvents(neisMonth.filter(e => e.date === selectedDate), uploaded.filter(e => e.date === selectedDate));
  useEffect(() => {
    readData<SchoolCalendarEvent>('schoolCalendar.json').then(all => setUploaded(all.filter(e => e.userId === userId))).catch(() => {});
  }, [userId]);
  // 상담일지/협의회/자원연계에 입력한 기록을 달력에 자동으로 세어 보여준다 (홈으로 올 때마다 다시 읽음)
  const [autoEvents, setAutoEvents] = useState<AutoEvent[]>([]);
  useEffect(() => { loadAutoEvents(userId).then(setAutoEvents).catch(() => setAutoEvents([])); }, [userId]);
  const [birthdays, setBirthdays] = useState<Birthday[]>([]);
  const [birthdaySetting] = useState(loadBirthdaySetting); // 설정 화면에서 바꾸고 오면 홈이 다시 열리며 새로 읽힌다
  useEffect(() => {
    if (!birthdaySetting.show) { setBirthdays([]); return; }
    loadCaseBirthdays(userId).then(setBirthdays).catch(() => setBirthdays([]));
  }, [userId, birthdaySetting.show]);

  return (
    <main className="home-page">
      <div className="calendar-section">
          <div className="calendar-card">
            <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} autoEvents={autoEvents}
              keyboard={!editingTodo && !calendarUploadOpen && !styleTarget}
              schoolLink={school.link} onOpenTodo={setEditingTodo}
              uploadedEvents={uploaded} onOpenSchoolCalendar={() => setCalendarUploadOpen(true)} birthdays={birthdays} birthdayColor={birthdaySetting.color} eventStyles={eventStyles} />
          </div>
          <SideStack fillId="board" panels={[
            { id: 'todo',   node: <TodoPanel date={selectedDate} onOpen={setEditingTodo} newTodo={newTodo} schoolEvents={selectedSchoolEvents}
              birthdayNames={birthdaysOn(birthdays, selectedDate).map(b => b.name)} birthdayColor={birthdaySetting.color}
              eventStyles={eventStyles} onOpenEvent={setStyleTarget} /> },
            { id: 'board',  node: <SchoolBoardPanel {...school} /> },
            { id: 'record', node: <SchedulePanel date={selectedDate} autoEvents={autoEvents} /> },
            { id: 'meal',   node: <MealPanel link={school.link} date={selectedDate} /> },
          ]} />
          {calendarUploadOpen && (
            <SchoolCalendarModal userId={userId} schoolName={schoolName} events={uploaded} onSaved={setUploaded} onClose={() => setCalendarUploadOpen(false)} />
          )}
          {styleTarget && (
            <SchoolEventStyleModal event={styleTarget} current={eventStyles[styleTarget.key]}
              onSave={style => saveEventStyle(styleTarget.key, style)} onClose={() => setStyleTarget(null)} />
          )}
          {editingTodo && <TodoModal key={editingTodo.id} todo={editingTodo} onClose={() => setEditingTodo(null)} />}
      </div>

    </main>
  );
};