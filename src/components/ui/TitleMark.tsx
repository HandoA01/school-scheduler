import React from 'react';
import {
  Search, Coins, Home, MessageCircle, Users, Network, Paperclip, StickyNote, FileCheck, Inbox, HeartHandshake,
  School, Clock, FileText, ClipboardCheck, BadgeCheck, PieChart, BarChart3, MapPin, Link2, Info, ClipboardList,
  List, User, FolderPlus, PenLine, type LucideIcon,
} from 'lucide-react';
import { useTheme } from '../../store/themeStore';
import type { Cat } from './StatTile';

const bar = <span style={{ display: 'inline-block', width: 4, height: 18, background: 'var(--primary)', borderRadius: 'var(--r-2)', flexShrink: 0 }} />;

// 컬러 디자인은 페이지 구성이 비슷해 어디인지 헷갈리지 않게, 카드 제목 앞에 내용에 맞는 아이콘을 둔다.
// 제목 낱말로 고른다(위에서부터 먼저 맞는 것). 새 제목이 엉뚱한 아이콘을 받으면 여기 한 줄 추가하면 된다.
const ICON_RULES: [RegExp, LucideIcon][] = [
  [/검색|조건/, Search],
  [/지원금|예산|지출/, Coins],
  [/가정방문/, Home],
  [/상담/, MessageCircle],
  [/네트워크/, Network],
  [/사례회의|협의회/, Users],
  [/첨부/, Paperclip],
  [/메모/, StickyNote],
  [/동의/, FileCheck],
  [/의뢰|접수/, Inbox],
  [/가족/, HeartHandshake],
  [/학교/, School],
  [/방과후|취침|시간/, Clock],
  [/종결|보고서/, FileText],
  [/모니터링|점검/, ClipboardCheck],
  [/판정/, BadgeCheck],
  [/참여/, PieChart],
  [/현황|횟수|통계/, BarChart3],
  [/지역/, MapPin],
  [/연계|자원|서비스/, Link2],
  [/정보/, Info],
  [/프로그램|기록지/, ClipboardList],
  [/목록|선택/, List],
  [/학생/, User],
  [/추가/, FolderPlus],
  [/기록/, PenLine],
];

const textOf = (node: React.ReactNode) =>
  React.Children.toArray(node).map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('');

const iconFor = (title: string) => (ICON_RULES.find(([re]) => re.test(title))?.[1] ?? FileText);

// tint: 영역 색(예: 교육청 화면에서 보고서 ①②③과 같은 색). 없으면 기본 파랑
const IconBox: React.FC<{ Icon: LucideIcon; tint?: Cat }> = ({ Icon, tint }) => (
  <span style={{ display: 'grid', placeItems: 'center', width: 28, height: 28, borderRadius: 'var(--r-8)', background: tint ? `var(--cat-${tint}-bg)` : 'var(--primary-tint)', flexShrink: 0 }}>
    <Icon size={17} color={tint ? `var(--cat-${tint}-fg)` : 'var(--primary)'} />
  </span>
);
// 창(Modal) 제목 앞에 쓰는 아이콘: 제목 낱말로 고른다 (컬러 디자인 전용)
export const TitleIcon: React.FC<{ title: React.ReactNode }> = ({ title }) => <IconBox Icon={iconFor(textOf(title))} />;

// 제목 앞 표시 + 제목. 기본 디자인은 파란 세로바(너비 4 · 높이 18 · 모서리 2), 컬러 디자인은 제목에 맞는 아이콘.
// 제목 글자는 13px 굵게 (docs/05-design-system.md). 감싸는 쪽은 flex + gap 8로 둔다.
// plain: 출력용 보고서처럼 디자인과 관계없이 늘 세로바를 쓸 곳.
export const TitleBar: React.FC<{ children?: React.ReactNode; plain?: boolean; tint?: Cat }> = ({ children, plain, tint }) => {
  const theme = useTheme(s => s.theme);
  if (children == null) return bar;
  const Icon = theme === 'bright' && !plain ? iconFor(textOf(children)) : null;
  return (
    <>
      {Icon ? <IconBox Icon={Icon} tint={tint} /> : bar}
      <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>{children}</span>
    </>
  );
};

// 제목 앞 표시만 따로 그릴 때: 기본 디자인은 파란 세로바, 컬러 디자인은 넘겨받은 아이콘
export const TitleMark: React.FC<{ icon: React.ReactNode }> = ({ icon }) => {
  const theme = useTheme(s => s.theme);
  return theme === 'bright' ? <>{icon}</> : bar;
};

export default TitleMark;
