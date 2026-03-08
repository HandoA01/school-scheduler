import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { HomePage } from './pages/HomePage';
import './styles/app.css';

const placeholderPages: Record<string, string> = {
  students: '학생명단',
  counseling: '상담',
  pg: 'P/G 관리',
  network: '네트워크',
  donations: '후원물품',
  budget: '예산',
  others: '기타',
  settings: '설정',
  admin: '어드민',
};

function App() {
  const [activePage, setActivePage] = useState('home');

  return (
    <div className="app-layout">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <div className="app-content">
        {activePage === 'home' ? (
          <HomePage />
        ) : (
          <div className="placeholder-page">
            <h2>{placeholderPages[activePage]}</h2>
            <p>이 페이지는 준비 중입니다.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
