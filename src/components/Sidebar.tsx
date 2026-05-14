import React, { useState } from 'react';
import {
  Home, Users, Radio, Layout, Briefcase,
  Settings, Shield, LogOut, ChevronDown, ChevronRight
} from 'lucide-react';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  teacherName: string;
  schoolName: string;
  onLogout: () => void;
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
    ],
  },
  {
    id: 'network',
    label: '네트워크',
    icon: Radio,
    children: [
      { id: 'network-meeting',  label: '협의회' },
      { id: 'network-local',    label: '지역자원' },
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

export const Sidebar: React.FC<SidebarProps> = ({
  activePage, onNavigate, teacherName, schoolName, onLogout
}) => {
  // 현재 activePage가 속한 부모 메뉴를 기본 열림으로 설정
  const getDefaultOpen = () => {
    for (const item of menuItems) {
      if (item.children?.some(c => c.id === activePage)) return item.id;
    }
    return null;
  };

  const [openMenu, setOpenMenu] = useState<string | null>(getDefaultOpen);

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
        <p className="role-badge">Host</p>
      </div>

      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isOpen = openMenu === item.id;
          const parentActive = isParentActive(item);

          return (
            <div key={item.id} className="nav-group">
              <button
                className={`nav-item ${parentActive && !item.children ? 'active' : ''} ${parentActive && item.children ? 'active' : ''}`}
                onClick={() => handleParentClick(item)}
              >
                <Icon size={18} />
                <span className="nav-item-label">{item.label}</span>
                {item.children && (
                  <span className="nav-chevron">
                    {isOpen
                      ? <ChevronDown size={14} />
                      : <ChevronRight size={14} />
                    }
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

      <button className="logout-btn" onClick={onLogout}>
        <LogOut size={16} />
        <span>Logout</span>
      </button>
    </aside>
  );
};