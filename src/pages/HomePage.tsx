import React, { useState, useEffect } from 'react';
import { Calendar } from '../components/Calendar';
import { SchedulePanel } from '../components/SchedulePanel';
import { useScheduleStore } from '../store/scheduleStore';

type TabType = 'calendar' | 'report-monthly' | 'report-yearly';

export const HomePage: React.FC<{ userId: string }> = ({ userId }) => {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('calendar');
  const { init } = useScheduleStore();

  useEffect(() => {
    init(userId);
  }, [userId]);

  return (
    <main className="home-page">
      <div className="home-tabs">
        <button
          className={`home-tab-btn ${activeTab === 'report-monthly' ? 'active' : ''}`}
          onClick={() => setActiveTab('report-monthly')}
        >
          보고서(매월)
        </button>
        <button
          className={`home-tab-btn ${activeTab === 'report-yearly' ? 'active' : ''}`}
          onClick={() => setActiveTab('report-yearly')}
        >
          보고서(연말)
        </button>
        <button
          className={`home-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          달력
        </button>
      </div>

      {activeTab === 'calendar' && (
        <div className="calendar-section">
          <Calendar
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
          <SchedulePanel date={selectedDate} onClose={() => setSelectedDate(null)} />
        </div>
      )}

      {activeTab === 'report-monthly' && (
        <div className="placeholder-page">
          <h2>보고서(매월)</h2>
          <p>이 페이지는 준비 중입니다.</p>
        </div>
      )}

      {activeTab === 'report-yearly' && (
        <div className="placeholder-page">
          <h2>보고서(연말)</h2>
          <p>이 페이지는 준비 중입니다.</p>
        </div>
      )}
    </main>
  );
};