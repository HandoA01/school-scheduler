import React from 'react';
import {
  Home, Users, MessageSquare, UserCog, Network,
  Gift, DollarSign, MoreHorizontal, Settings, Shield, LogOut
} from 'lucide-react';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  teacherName: string;
  schoolName: string;
  onLogout: () => void;
}

const menuItems = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'students', label: '학생명단', icon: Users },
  { id: 'counseling', label: '상담', icon: MessageSquare },
  { id: 'pg', label: 'P/G관리', icon: UserCog },
  { id: 'network', label: '네트워크', icon: Network },
  { id: 'donations', label: '후원물품', icon: Gift },
  { id: 'budget', label: '예산', icon: DollarSign },
  { id: 'others', label: '기타', icon: MoreHorizontal },
  { id: 'settings', label: '설정', icon: Settings },
  { id: 'admin', label: '어드민', icon: Shield },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage, onNavigate, teacherName, schoolName, onLogout
}) => {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="school-name">{schoolName || '학교명'}</h1>
        <p className="teacher-name">{teacherName ? `${teacherName} 선생님` : '선생님'}</p>
        <p className="role-badge">Host</p>
      </div>

      <nav className="sidebar-nav">
        {menuItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-item ${activePage === id ? 'active' : ''}`}
            onClick={() => onNavigate(id)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <button className="logout-btn" onClick={onLogout}>
        <LogOut size={16} />
        <span>Logout</span>
      </button>
    </aside>
  );
};