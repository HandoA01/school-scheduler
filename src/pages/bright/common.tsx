import React, { useEffect, useState } from 'react';
import { Search, StickyNote } from 'lucide-react';
import type { Cat } from '../../components/ui/StatTile';
import { FALLBACK, type BadgeTone } from '../../components/ui/Badge';
import { fieldInput } from '../../components/ui/FieldRow';
import { TitleBar } from '../../components/ui/TitleMark';
import { LIST_WHEEL_EVENT, type ListWheelDetail } from '../../components/ui/Table';
import { useTheme } from '../../store/themeStore';

// 컬러 디자인 "목록 + 오른쪽 내용" 화면들(상담일지·가정방문·자원연계·프로그램)이 같이 쓰는 부품 (#511).
// 시안: 문서/복실이_컬러시안. 학생현황(StudentListBright)과 같은 틀이다.

export const card: React.CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)',
  borderRadius: 'var(--radius-card, 10px)', boxShadow: 'var(--shadow-card, none)',
};

// 필터 드롭다운 닫힌 칸 (펼친 목록은 ui/Select가 정한다)
export const filterSelect: React.CSSProperties = { ...fieldInput, width: 'auto', minWidth: 96, padding: 'var(--sp-6) var(--sp-10)' };

// 색: 지원 영역(cat) 또는 상태 톤(tone) 토큰
export type Tint = { cat: Cat } | { tone: BadgeTone };
// 색 표에 없는 값(예: 예전 연계여부 'O')이 와도 화면이 죽지 않게 회색으로
// 톤·영역 토큰은 컬러 디자인에만 있어서, 기본 디자인에서 쓰일 때(집중지원 학생)는 Badge와 같은 대체색
const bgOf = (t?: Tint) => { const tone = !t ? 'neutral' : 'tone' in t ? t.tone : null; return tone ? `var(--tone-${tone}-bg, ${FALLBACK[tone]?.[0] ?? "transparent"})` : `var(--cat-${(t as { cat: Cat }).cat}-bg, var(--surface-2))`; };
const fgOf = (t?: Tint) => { const tone = !t ? 'neutral' : 'tone' in t ? t.tone : null; return tone ? `var(--tone-${tone}-fg, ${FALLBACK[tone]?.[1] ?? "inherit"})` : `var(--cat-${(t as { cat: Cat }).cat}-fg, var(--text-muted))`; };

export const Pill: React.FC<{ tint?: Tint; big?: boolean; children: React.ReactNode }> = ({ tint, big, children }) => (
  <span style={{
    display: 'inline-block', padding: big ? 'var(--sp-2) var(--sp-9)' : 'var(--sp-2) var(--sp-8)', borderRadius: 'var(--r-20)',
    fontSize: big ? 'var(--fs-10)' : 'var(--fs-9)', fontWeight: 600, whiteSpace: 'nowrap', background: bgOf(tint), color: fgOf(tint),
  }}>{children}</span>
);

// 요약 통계: 조건 검색 왼쪽, 학생현황 '지원현황 요약'(ui/StatTile)과 같은 파스텔 타일 (작은 이름 + 큰 숫자).
// tone 색도 쓰려고 StatTile 대신 같은 모양을 여기서 그린다. StatFilterRow로 검색 줄과 나란히 둔다
export const StatTable: React.FC<{ items: { label: string; value: React.ReactNode; tint: Tint }[] }> = ({ items }) => (
  <div style={{ ...card, padding: 'var(--sp-10) var(--sp-12)', display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gap: 'var(--sp-6)', alignItems: 'stretch' }}>
    {items.map(it => (
      // 이름은 왼쪽 위, 숫자는 오른쪽 아래 (검색이 두 줄이라 타일 키가 커져도 빈 곳이 덜 보이게). 글자는 아래 목록보다 튀지 않게
      <div key={it.label} style={{ padding: 'var(--sp-8) var(--sp-10)', borderRadius: 'var(--r-8)', background: bgOf(it.tint), minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ fontSize: 'var(--fs-9)', color: fgOf(it.tint), fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.label}</div>
        <div style={{ fontSize: 'var(--fs-13)', fontWeight: 800, color: 'var(--gray-700)', whiteSpace: 'nowrap', textAlign: 'right' }}>{it.value}</div>
      </div>
    ))}
  </div>
);
// 묶음 통계: 묶음마다 색 테두리 네모 하나, 제목 줄만 파스텔로 채우고 칸은 같은 색 선으로 나눈다. 숫자는 검정 (협의회 통계·사례회의 현황)
export interface TileGroup { title: string; bg: string; fg: string; cells: { label: string; value: React.ReactNode }[] }
export const GroupTiles: React.FC<{ groups: TileGroup[] }> = ({ groups }) => (
  <div style={{ display: 'flex', gap: 'var(--sp-8)' }}>
    {groups.map(g => (
      <div key={g.title} style={{ flex: g.cells.length, minWidth: 0, border: `1px solid ${g.fg}`, borderRadius: 'var(--r-10)', overflow: 'hidden', paddingBottom: 'var(--sp-10)' }}>
        <div style={{ fontSize: 'var(--fs-10)', fontWeight: 700, color: g.fg, textAlign: 'center', padding: 'var(--sp-6)', background: g.bg, borderBottom: `1px solid ${g.fg}` }}>{g.title}</div>
        <div style={{ display: 'flex', padding: '0 var(--sp-10)' }}>
          {g.cells.map((c, i) => (
            <div key={c.label} style={{ flex: 1, minWidth: 0, textAlign: 'center', padding: 'var(--sp-6) var(--sp-4) 0', borderLeft: i ? `1px solid ${g.fg}` : undefined, marginTop: 'var(--sp-6)' }}>
              <div style={{ fontSize: 'var(--fs-9)', fontWeight: 600, color: g.fg, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.label}</div>
              <div style={{ fontSize: 'var(--fs-16)', fontWeight: 800, color: 'var(--gray-700)', marginTop: 'var(--sp-2)' }}>{c.value}</div>
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export const StatFilterRow: React.FC<{ stats: React.ReactNode; children: React.ReactNode }> = ({ stats, children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 460px) minmax(0, 1fr)', gap: 12 }}><div data-tour="page-stats" style={{ minWidth: 0, display: 'grid' }}>{stats}</div>{children}</div>
);

export const FilterBar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div data-tour="page-filter" style={{ ...card, padding: 'var(--sp-12) var(--sp-14)', display: 'flex', alignItems: 'center', alignContent: 'center', columnGap: 20, rowGap: 'var(--sp-5)', flexWrap: 'wrap' }}>{children}</div>
);
// FilterBar 안에서 줄을 바꾼다 (윗줄 검색·기간 / 아랫줄 나머지)
export const FilterBreak: React.FC = () => <div style={{ flexBasis: '100%', height: 0 }} />;

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string; width?: number }> = ({ value, onChange, placeholder, width = 300 }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', flex: `0 1 ${width}px`, minWidth: 180, height: 30, padding: '0 var(--sp-10)', border: '1px solid var(--border)', borderRadius: 'var(--r-6)', background: 'var(--surface)' }}>
    <Search size={13} color="var(--text-muted)" />
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontSize: 'var(--fs-11)', color: 'var(--text)' }} />
  </div>
);

export const Labeled: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text)' }}>{label}{children}</label>
);

// 목록(왼쪽) + 내용(오른쪽). 1920 기준 시안 비율 1.2 : 1. 학생현황처럼 두 칸 높이는 따로 (내용만큼)
export const ListDetail: React.FC<{ list: React.ReactNode; detail: React.ReactNode }> = ({ list, detail }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(360px, 1fr)', gap: 12, alignItems: 'start', marginTop: 12 }}>
    <div data-tour="page-list" style={{ ...card, padding: 12, minWidth: 0 }}>{list}</div>
    <div data-tour="page-detail" style={{ ...card, padding: 'var(--sp-14)', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-12)' }}>{detail}</div>
  </div>
);

export const ListCount: React.FC<{ n: number; unit?: string; extra?: React.ReactNode }> = ({ n, unit = '건', extra }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 'var(--fs-11)', color: 'var(--text)', marginBottom: 'var(--sp-10)' }}>
    <span>총 <b style={{ color: 'var(--primary)' }}>{n}</b>{unit}{extra}</span>
    <KeyHint />
  </div>
);
// 목록 조작 안내: 키보드·휠 줄 이동(useListKeys + Pager). 이 안내를 쓰는 목록은 모두 Pager가 있다
export const KeyHint: React.FC = () => (
  <span style={{ marginLeft: 'auto', fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>↑↓·휠 이동 · Enter 열기</span>
);

// ─── 오른쪽 내용 부품: 학생현황 오른쪽(StudentListBright) 규격 ─────────────────
// 머리: 큰 아이콘 + 이름 19px + 테두리 칩 + 배지 줄 + 오른쪽 버튼. 아래는 테두리 상자(Section)들을 12px 간격으로
export const DetailHero: React.FC<{ icon: React.ReactNode; title: string; date?: string; badges?: React.ReactNode; action?: React.ReactNode }> = ({ icon, title, date, badges, action }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
    <span style={{ display: 'flex', flexShrink: 0 }}>{icon}</span>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
        <span title={title} style={{ minWidth: 0, fontSize: 19, fontWeight: 800, color: 'var(--gray-700)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        {date && <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '1px 8px', border: '1px solid var(--border)', borderRadius: 'var(--r-20)', whiteSpace: 'nowrap', flexShrink: 0 }}>{date}</span>}
      </div>
      {badges && <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{badges}</div>}
    </div>
    {action && <div style={{ marginLeft: 'auto', flexShrink: 0 }}>{action}</div>}
  </div>
);
export const heroIcon = { size: 56, strokeWidth: 1.2, color: 'var(--text-light)' } as const;

// 상자 제목: 작은 회색 아이콘 + 13px 굵은 제목 (+ 오른쪽 덧붙임).
// 기본 디자인에서 쓰일 때(집중지원 학생)는 기본 규격대로 파란 세로바 제목(TitleBar)
export const CardTitle: React.FC<{ icon?: React.ReactNode; title: string; extra?: React.ReactNode }> = ({ icon, title, extra }) => {
  const bright = useTheme(s => s.theme) === 'bright';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: bright ? 6 : 8, marginBottom: 10 }}>
      {bright ? <>
        {icon && <span style={{ color: 'var(--text-muted)', display: 'flex' }}>{icon}</span>}
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--gray-700)' }}>{title}</span>
      </> : <TitleBar plain>{title}</TitleBar>}
      {extra && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>{extra}</span>}
    </div>
  );
};
// 테두리 상자. tint를 주면 그 색 바탕(예: 결과 조치 초록), grow면 남은 높이를 채운다
export const Section: React.FC<{ title?: string; icon?: React.ReactNode; extra?: React.ReactNode; tint?: Tint; grow?: boolean; children: React.ReactNode }> = ({ title, icon, extra, tint, grow, children }) => (
  <div style={{
    border: tint ? 'none' : '1px solid var(--border)', background: tint ? bgOf(tint) : undefined, borderRadius: 'var(--r-8)', padding: 12, minWidth: 0,
    flex: grow ? 1 : undefined, minHeight: grow ? 120 : undefined, display: 'flex', flexDirection: 'column',
  }}>
    {title && <CardTitle icon={icon} title={title} extra={extra} />}
    {children}
  </div>
);
// 상자 안 줄: 왼쪽 84px 회색 굵은 이름 + 값 (12px). 여러 줄은 Rows로 8px 간격
export const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'flex', gap: 8, fontSize: 12, minWidth: 0 }}>
    <span style={{ width: 84, flexShrink: 0, color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap' }}>{label}</span>
    <span style={{ color: 'var(--text)', minWidth: 0, wordBreak: 'keep-all', flex: 1 }}>{children || '-'}</span>
  </div>
);
export const Rows: React.FC<{ cols?: 1 | 2; children: React.ReactNode }> = ({ cols = 1, children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: cols === 2 ? '1fr 1fr' : '1fr', columnGap: 16, rowGap: 8 }}>{children}</div>
);
// 긴 글 (12px, 줄바꿈 그대로)
export const BodyText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 12, lineHeight: 1.8, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'keep-all' }}>{children}</div>
);
export const Muted: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: 'var(--text-muted)' }}>{children}</span>;
// 예전 이름: 제목 있는 글 상자
export const TextBox: React.FC<{ title?: string; icon?: React.ReactNode; tint?: Tint; grow?: boolean; children: React.ReactNode }> = ({ title, icon, tint, grow, children }) => (
  <Section title={title} icon={icon ?? <StickyNote size={14} />} tint={tint} grow={grow}><BodyText>{children}</BodyText></Section>
);

export const EmptyDetail: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12, padding: 40 }}>{text}</div>
);

// ─── 날짜 ───────────────────────────────────────────────────────
// 기록 날짜는 'YYYY-MM-DD' 또는 'YYYY.MM.DD'
export const ymdOf = (d: string) => { const m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(d || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
export const fmtDate = (d: string) => { const p = ymdOf(d); return p ? `${p.y}.${String(p.m).padStart(2, '0')}.${String(p.d).padStart(2, '0')}` : (d || ''); };
// 학년도: 3월~다음 해 2월
export const schoolYearOfDate = (d: string) => { const p = ymdOf(d); return p ? (p.m >= 3 ? p.y : p.y - 1) : null; };
export const MONTH_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];

// ─── 목록 키보드 ───────────────────────────────────────────────
// ↑↓(또는 목록 위 휠)로 가리키는 줄을 옮기고(쪽도 따라감) Enter로 그 줄을 오른쪽에 띄운다. 돌려주는 id를 Tr의 active로 준다.
// 입력 칸에 글을 쓰는 중이거나 버튼에 초점이 있으면(Enter), 창이 떠 있으면(enabled=false) 가만히 있는다.
export function useListKeys(ids: string[], selectedId: string | undefined, onPick: (id: string) => void,
  { enabled, pageSize, onPage }: { enabled: boolean; pageSize: number; onPage: (p: number) => void }) {
  const [cursor, setCursor] = useState<string | null>(null);
  useEffect(() => { setCursor(null); }, [selectedId]);
  const current = cursor && ids.includes(cursor) ? cursor : selectedId;
  useEffect(() => {
    if (!enabled) return;
    // shownPage: 휠일 때 지금 보이는 쪽. 파란 줄이 그 쪽에 없으면(쪽 번호로 넘겨 둔 경우) 그 쪽 첫 줄(위로면 끝 줄)부터 잡는다.
    const move = (down: boolean, shownPage?: number) => {
      if (!ids.length) return;
      const i = current ? ids.indexOf(current) : -1;
      const last = ids.length - 1;
      const n = shownPage !== undefined && (i < 0 || Math.floor(i / pageSize) + 1 !== shownPage)
        ? Math.min(last, down ? (shownPage - 1) * pageSize : shownPage * pageSize - 1)
        : Math.max(0, Math.min(last, i + (down ? 1 : -1)));
      setCursor(ids[n]);
      onPage(Math.floor(n / pageSize) + 1);
      requestAnimationFrame(() => document.querySelector('tr[data-active="true"]')?.scrollIntoView({ block: 'nearest' }));
    };
    const onWheel = (e: Event) => { const d = (e as CustomEvent<ListWheelDetail>).detail; move(d.down, d.page); };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!ids.length) return;
        e.preventDefault();
        // 메뉴 버튼 등에 포커스가 남아 있으면 Enter가 그 버튼으로 가니, 줄을 옮길 때 풀어 둔다
        if (t.closest?.('button, a')) (document.activeElement as HTMLElement | null)?.blur();
        move(e.key === 'ArrowDown');
      } else if (e.key === 'Enter' && cursor && current === cursor && !t.closest?.('button, a')) {
        e.preventDefault();
        onPick(cursor);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(LIST_WHEEL_EVENT, onWheel);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(LIST_WHEEL_EVENT, onWheel); };
  });
  return current;
}

// 비율 막대 (사업 총괄표 참여율·집행률, 예산관리). pct가 null이면 '-'
export const Bar: React.FC<{ pct: number | null; tint: string }> = ({ pct, tint }) => pct === null ? <span style={{ color: 'var(--text-muted)' }}>-</span> : (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-6)' }}>
    <span style={{ width: 70, height: 6, borderRadius: 'var(--r-20)', background: 'var(--surface-2)', overflow: 'hidden', display: 'inline-block' }}>
      <span style={{ display: 'block', height: '100%', width: `${Math.min(pct, 100)}%`, background: tint, borderRadius: 'var(--r-20)' }} />
    </span>
    <span style={{ fontSize: 'var(--fs-9)', minWidth: 30, textAlign: 'right' }}>{pct}%</span>
  </span>
);
