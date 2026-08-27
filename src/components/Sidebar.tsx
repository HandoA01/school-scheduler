import React, { useState, useEffect } from 'react';
import {
  Home, Users, Radio, Layout, Briefcase,
  Settings, Shield, LogOut, ChevronDown, ChevronRight, X
} from 'lucide-react';
import { auth } from '../firebase';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  teacherName: string;
  schoolName: string;
  onLogout: () => void;
  /** 관리자만 어드민 메뉴를 볼 수 있다 */
  isAdmin?: boolean;
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ElementType;
  children?: { id: string; label: string }[];
}

const menuItems: MenuItem[] = [
  { id: 'home', label: '메인화면', icon: Home },
  {
    id: 'students',
    label: '학생관리',
    icon: Users,
    children: [
      { id: 'students-info',    label: '학생정보' },
      { id: 'students-counsel', label: '상담일지' },
      { id: 'students-case',    label: '사례관리' },
      { id: 'students-resource',label: '자원연계' },
      { id: 'students-visit',   label: '가정방문' },
      { id: 'students-service-status', label: '필요 서비스 현황' },
    ],
  },
  {
    id: 'network',
    label: '네트워크',
    icon: Radio,
    children: [
      { id: 'network-meeting',  label: '협의회' },
      { id: 'network-local',    label: '지역 공유자원' },
    ],
  },
  {
    id: 'program',
    label: '프로그램',
    icon: Layout,
    children: [
      { id: 'program-manage',   label: '프로그램 관리' },
      { id: 'program-attend',   label: '출석부 관리' },
      { id: 'program-budget',   label: '예산 관리' },
    ],
  },
  { id: 'duty',    label: '복무',   icon: Briefcase },
  { id: 'settings',label: '설정',   icon: Settings },
  { id: 'admin',   label: '어드민', icon: Shield },
];

// 사이드바에 노출되는 모든 페이지 id → 라벨 (최근 방문 목록 표시용)
const pageLabels: Record<string, string> = {};
menuItems.forEach(item => {
  pageLabels[item.id] = item.label;
  item.children?.forEach(c => { pageLabels[c.id] = c.label; });
});

const RECENT_VISITS_MAX = 5;
const recentVisitsKey = (uid: string | undefined) => `recent-visits-${uid ?? 'anon'}`;

function loadRecentVisits(): string[] {
  try {
    const raw = localStorage.getItem(recentVisitsKey(auth.currentUser?.uid));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecentVisits(ids: string[]) {
  try { localStorage.setItem(recentVisitsKey(auth.currentUser?.uid), JSON.stringify(ids)); } catch { /* 저장 실패는 무시 */ }
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage, onNavigate, teacherName, schoolName, onLogout, isAdmin = false
}) => {
  // 관리자가 아니면 어드민 메뉴는 아예 내보내지 않는다 (눌러도 빈 화면만 떴었음)
  const visibleMenuItems = menuItems.filter(item => item.id !== 'admin' || isAdmin);
  const getDefaultOpen = () => {
    for (const item of menuItems) {
      if (item.children?.some(c => c.id === activePage)) return item.id;
    }
    return null;
  };

  const [openMenu, setOpenMenu] = useState<string | null>(getDefaultOpen);
  const [recentVisits, setRecentVisits] = useState<string[]>(loadRecentVisits);

  useEffect(() => {
    if (activePage === 'home' || !pageLabels[activePage]) return;
    setRecentVisits(prev => {
      const next = [activePage, ...prev.filter(id => id !== activePage)].slice(0, RECENT_VISITS_MAX);
      saveRecentVisits(next);
      return next;
    });
  }, [activePage]);

  const removeRecentVisit = (id: string) => {
    setRecentVisits(prev => {
      const next = prev.filter(v => v !== id);
      saveRecentVisits(next);
      return next;
    });
  };

  const handleParentClick = (item: MenuItem) => {
    if (!item.children) {
      onNavigate(item.id);
      setOpenMenu(null);
      return;
    }
    setOpenMenu(prev => (prev === item.id ? null : item.id));
  };

  const isParentActive = (item: MenuItem) => {
    if (activePage === item.id) return true;
    return item.children?.some(c => c.id === activePage) ?? false;
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="school-name">{schoolName || '학교명'}</h1>
        <p className="teacher-name">{teacherName ? `${teacherName} 선생님` : '선생님'}</p>
      </div>

      <nav className="sidebar-nav">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const isOpen = openMenu === item.id;
          const parentActive = isParentActive(item);

          return (
            <div key={item.id} className="nav-group">
              <button
                className={`nav-item ${parentActive ? 'active' : ''}`}
                onClick={() => handleParentClick(item)}
              >
                <Icon size={20} />
                <span className="nav-item-label">{item.label}</span>
                {item.children && (
                  <span className="nav-chevron">
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </span>
                )}
              </button>

              {item.children && isOpen && (
                <div className="nav-sub">
                  {item.children.map(child => (
                    <button
                      key={child.id}
                      className={`nav-sub-item ${activePage === child.id ? 'active' : ''}`}
                      onClick={() => onNavigate(child.id)}
                    >
                      <span className="nav-sub-dash">–</span>
                      {child.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {recentVisits.length > 0 && (
        <div className="recent-visits">
          <div className="recent-visits-title">최근 방문</div>
          {recentVisits.filter(id => id !== 'admin' || isAdmin).map(id => (
            <div key={id} className="recent-visit-item">
              <button className="recent-visit-link" onClick={() => onNavigate(id)}>
                {pageLabels[id] ?? id}
              </button>
              <button className="recent-visit-remove" onClick={() => removeRecentVisit(id)} title="목록에서 삭제">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <button className="logout-btn" onClick={onLogout}>
        <LogOut size={18} />
        <span>Logout</span>
      </button>
    </aside>
  );
};