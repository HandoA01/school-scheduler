import React, { useState, useEffect } from 'react';
import {
  Home, Calendar, Newspaper, Radio, UserCircle,
  Settings, Shield, LogOut, ChevronDown, ChevronRight, X, BookOpen, Link2,
} from 'lucide-react';
import { auth } from '../firebase';
import { useTheme } from '../store/themeStore';
import HelpButton from './tour/HelpButton';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string) => void;
  teacherName: string;
  schoolName: string;
  onLogout: () => void;
  /** 관리자만 어드민 메뉴를 볼 수 있다 */
  isAdmin?: boolean;
  /** 교육청 계정이면 실적관리 메뉴만 */
  office?: boolean;
}

interface MenuItem {
  id: string;
  label: string;
  icon: React.ElementType;
  children?: { id: string; label: string }[];
}

const menuItems: MenuItem[] = [
  { id: 'home', label: '메인보드', icon: Home },
  {
    id: 'students',
    label: '학생관리',
    icon: Calendar,
    children: [
      { id: 'students-info',   label: '학생현황 및 조회' },
      { id: 'students-counsel',label: '상담일지' },
      { id: 'students-visit',  label: '가정방문' },
      { id: 'students-focus',  label: '집중지원 학생' },
    ],
  },
  {
    id: 'program',
    label: '사업관리',
    icon: Newspaper,
    children: [
      { id: 'program-manage',       label: '사업 총괄표' },
      { id: 'program-detail',       label: '프로그램 상세' },
      { id: 'program-participation',label: '학생별 참여현황' },
      { id: 'program-budget',       label: '예산관리' },
    ],
  },
  {
    id: 'resources',
    label: '자원관리',
    icon: Radio,
    children: [
      { id: 'resources-link',          label: '자원 연계' },
      { id: 'resources-service-status',label: '서비스 필요학생 조회' },
      { id: 'resources-region-pool',   label: "[공유] 지역자원 풀(Pool)" },
      { id: 'resources-links',         label: '자료 바로가기' },
      { id: 'resources-contacts',      label: '기관·담당자 연락처' },
    ],
  },
  {
    id: 'professional',
    label: '전문성 향상',
    icon: Radio,
    children: [
      { id: 'professional-training',label: '연수·워크샵' },
      { id: 'duty-training',        label: '개인참여 교육' },
    ],
  },
  {
    id: 'stats',
    label: '통계·조회',
    icon: Radio,
    children: [
      { id: 'stats-report', label: '실적표' },
      { id: 'stats-council',label: '교내·외 협의회 등' },
      { id: 'stats-case',   label: '사례 협의회' },
    ],
  },
  {
    id: 'duty',
    label: '복무',
    icon: UserCircle,
    children: [
      { id: 'duty-personal',label: '개별 복무' },
    ],
  },
  { id: 'settings',label: '설정',   icon: Settings },
  { id: 'admin',   label: '어드민', icon: Shield },
];

const officeMenuItems: MenuItem[] = [
  { id: 'office-act',           label: '활동 실적',          icon: Newspaper },
  { id: 'office-sum',           label: '집계 결과',          icon: Calendar },
  { id: 'office-man',           label: '직접 입력 항목',     icon: UserCircle },
  { id: 'resources-region-pool',label: '[공유] 지역자원 풀', icon: Radio },
  { id: 'resources-links',      label: '자료 바로가기',      icon: Link2 },
  { id: 'resources-contacts',   label: '기관·담당자 연락처', icon: BookOpen },
  { id: 'settings',             label: '설정',               icon: Settings },
];

// 사이드바에 노출되는 모든 페이지 id → 라벨 (최근 방문 목록 표시용)
const pageLabels: Record<string, string> = {};
menuItems.forEach(item => {
  pageLabels[item.id] = item.label;
  item.children?.forEach(c => { pageLabels[c.id] = c.label; });
});

const RECENT_VISITS_MAX = 5;
const recentVisitsKey = (uid: string | undefined) => `recent-visits-${uid ?? 'anon'}`;

// 페이지 id를 사이드바 구조에 맞게 바꾸기 전에 저장된 최근 방문 id를 새 id로 옮긴다
const LEGACY_PAGE_IDS: Record<string, string> = {
  duty: 'duty-personal', 'students-resource': 'resources-link', 'students-service-status': 'resources-service-status',
  'network-local': 'resources-region-pool', 'council-training': 'professional-training',
  'network-meeting': 'stats-council', 'students-case': 'stats-case',
};

function loadRecentVisits(): string[] {
  try {
    const raw = localStorage.getItem(recentVisitsKey(auth.currentUser?.uid));
    const ids: string[] = raw ? JSON.parse(raw) : [];
    return [...new Set(ids.map(id => LEGACY_PAGE_IDS[id] ?? id))];
  } catch {
    return [];
  }
}

function saveRecentVisits(ids: string[]) {
  try { localStorage.setItem(recentVisitsKey(auth.currentUser?.uid), JSON.stringify(ids)); } catch { /* 저장 실패는 무시 */ }
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage, onNavigate, teacherName, schoolName, onLogout, isAdmin = false, office = false
}) => {
  // 관리자가 아니면 어드민 메뉴는 아예 내보내지 않는다 (눌러도 빈 화면만 떴었음)
  const theme = useTheme(s => s.theme);
  const visibleMenuItems = office ? officeMenuItems : menuItems.filter(item => item.id !== 'admin' || isAdmin);
  const getDefaultOpen = () => {
    for (const item of menuItems) {
      if (item.children?.some(c => c.id === activePage)) return item.id;
    }
    return null;
  };

  const [openMenu, setOpenMenu] = useState<string | null>(getDefaultOpen);
  const [recentVisits, setRecentVisits] = useState<string[]>(loadRecentVisits);
  // 다른 곳(사용법 안내, 바로가기)에서 하위 화면으로 옮겨 와도 그 상위 메뉴를 펼친다
  useEffect(() => { const open = getDefaultOpen(); if (open) setOpenMenu(open); }, [activePage]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <p className="teacher-name">{teacherName ? `${teacherName}님의 작업` : '나의 작업'}</p>
        {/* 컬러 디자인은 상단 헤더에 있다 */}
        {theme !== 'bright' && <HelpButton page={activePage} office={office} style={{ marginTop: 'var(--sp-8)' }} />}
      </div>

      <nav className="sidebar-nav">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const isOpen = openMenu === item.id;
          const parentActive = isParentActive(item);

          return (
            <div key={item.id} className="nav-group">
              <button
                data-tour={`nav-${item.id}`}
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
                      data-tour={`nav-${child.id}`}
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

      {!office && recentVisits.length > 0 && (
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