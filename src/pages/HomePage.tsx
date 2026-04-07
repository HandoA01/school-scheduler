import React, { useState, useEffect } from 'react';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { useScheduleStore } from '../store/scheduleStore';

type TabType = 'calendar' | 'report-monthly' | 'report-yearly';

const tabs: { key: TabType; label: string }[] = [
  { key: 'report-monthly', label: '월 실적표' },
  { key: 'report-yearly',  label: '월말 실적표' },
  { key: 'calendar',       label: '달력' },
];

const getTodayString = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm   = String(today.getMonth() + 1).padStart(2, '0');
  const dd   = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const HomePage: React.FC<{ userId: string }> = ({ userId }) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(getTodayString());
  const [activeTab, setActiveTab] = useState<TabType>('calendar');
  const { init } = useScheduleStore();

  useEffect(() => {
    init(userId);
  }, [userId]);

  return (
    <main className="home-page">
      {/* 탭 - 카드 밖, pill 형태 */}
      <div className="home-tabs">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            className={`home-tab-btn ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </div>

      {/* 달력 탭 */}
      {activeTab === 'calendar' && (
        <div className="calendar-section">
          <div className="calendar-card">
            <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
          </div>
          <SchedulePanel date={selectedDate} onClose={() => setSelectedDate(null)} />
        </div>
      )}

      {/* 월 실적표 */}
      {activeTab === 'report-monthly' && (
        <div className="calendar-card">
          <div className="placeholder-page">
            <h2>월 실적표</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        </div>
      )}

      {/* 월말 실적표 */}
      {activeTab === 'report-yearly' && (
        <div className="calendar-card">
          <div className="placeholder-page">
            <h2>월말 실적표</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        </div>
      )}
    </main>
  );
};