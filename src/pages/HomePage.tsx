import React, { useState, useEffect, useRef } from 'react';
import { currentSchoolYear, schoolYearRange } from '../lib/schoolYear';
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
import { MonthlyReport } from '../components/report/MonthlyReport';
import { YearlyReport } from '../components/report/YearlyReport';
import { useScheduleStore } from '../store/scheduleStore';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Check } from 'lucide-react';
import RangePicker from '../components/ui/RangePicker';
import type { DateRange, SchoolCalendarEvent, SchoolEventStyle, Todo, TodoColor } from '../types';

type TabType = 'calendar' | 'report-monthly' | 'report-yearly';

const tabs: { key: TabType; label: string }[] = [
  { key: 'report-monthly', label: '월 실적표' },
  { key: 'report-yearly',  label: '연말 실적표' },
  { key: 'calendar',       label: '달력' },
];

const getTodayString = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
};

const now          = new Date();
const currentYear  = now.getFullYear();
const currentMonth = now.getMonth() + 1;
const currentDay   = now.getDate();

const WEEKDAYS = ['일','월','화','수','목','금','토'];

// ─── 연도 드롭다운 (연말 보고서) ──────────────────────────
const YearPicker: React.FC<{
  selectedYear: number;
  onChange: (y: number) => void;
  open: boolean;
  onToggle: () => void;
}> = ({ selectedYear, onChange, open, onToggle }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    };
    if (open) document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const years = Array.from({ length: currentSchoolYear() - 2018 + 1 }, (_, i) => currentSchoolYear() - i);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 16px', background: 'var(--primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 10, fontSize: 16, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
        <span>날짜 선택: {selectedYear}학년도</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', background: 'var(--surface)', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.15)', zIndex: 200, width: 200, border: '1px solid var(--border)', overflow: 'hidden' }}>
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            {years.map((y, idx) => (
              <div key={y} onClick={() => { onChange(y); onToggle(); }}
                style={{ padding: '12px 16px', fontSize: 17, cursor: 'pointer', color: selectedYear === y ? 'var(--primary)' : 'var(--dark)', fontWeight: selectedYear === y ? 700 : 400, borderBottom: idx < years.length - 1 ? '1px solid var(--gray-100)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = '#f3f4f6'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
              >
                {y}학년도
                {selectedYear === y && <Check size={15} color="#2A6EF0" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── 메인 ────────────────────────────────────────────────
export const HomePage: React.FC<{ userId: string; schoolName: string; teacherName: string; province?: string; city?: string }> = ({
  userId, schoolName, teacherName, province, city
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());
  const [activeTab, setActiveTab]       = useState<TabType>('calendar');
  const [pickerOpen, setPickerOpen]     = useState(false);
  const [dateRange, setDateRange]       = useState<DateRange>({
    startYear: currentYear, startMonth: currentMonth, startDay: 1,
    endYear: currentYear, endMonth: currentMonth,
    endDay: new Date(currentYear, currentMonth, 0).getDate(),
  });
  const [selectedYear, setSelectedYear] = useState(currentSchoolYear());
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
      <div className="no-print" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 4 }}>
        <div className="home-tabs">
          {tabs.map(({ key, label }) => (
            <button key={key} className={`home-tab-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => { setActiveTab(key); setPickerOpen(false); }}>
              <span className="tab-label">{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'report-monthly' && (
          <RangePicker dateRange={dateRange} onChange={setDateRange} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
        )}
        {activeTab === 'report-yearly' && (
          <YearPicker selectedYear={selectedYear} onChange={setSelectedYear} open={pickerOpen} onToggle={() => setPickerOpen(p => !p)} />
        )}
      </div>

      {activeTab === 'calendar' && (
        <div className="calendar-section">
          <div className="calendar-card">
            <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} autoEvents={autoEvents}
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
      )}

      {activeTab === 'report-monthly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <MonthlyReport schoolName={schoolName} teacherName={teacherName} dateRange={dateRange} />
        </div>
      )}

      {activeTab === 'report-yearly' && (
        <div className="calendar-card" style={{ padding: '28px 32px' }}>
          <YearlyReport schoolName={schoolName} teacherName={teacherName} dateRange={schoolYearRange(selectedYear)} />
        </div>
      )}
    </main>
  );
};