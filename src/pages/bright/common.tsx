import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { Cat } from '../../components/ui/StatTile';
import type { BadgeTone } from '../../components/ui/Badge';
import { fieldInput } from '../../components/ui/FieldRow';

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
const bgOf = (t: Tint) => 'cat' in t ? `var(--cat-${t.cat}-bg)` : `var(--tone-${t.tone}-bg)`;
const fgOf = (t: Tint) => 'cat' in t ? `var(--cat-${t.cat}-fg)` : `var(--tone-${t.tone}-fg)`;

export const Pill: React.FC<{ tint: Tint; big?: boolean; children: React.ReactNode }> = ({ tint, big, children }) => (
  <span style={{
    display: 'inline-block', padding: big ? 'var(--sp-3) var(--sp-10)' : 'var(--sp-2) var(--sp-8)', borderRadius: 'var(--r-20)',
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
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 460px) minmax(0, 1fr)', gap: 12 }}>{stats}{children}</div>
);

export const FilterBar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ ...card, padding: 'var(--sp-12) var(--sp-14)', display: 'flex', alignItems: 'center', alignContent: 'center', columnGap: 20, rowGap: 'var(--sp-5)', flexWrap: 'wrap' }}>{children}</div>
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

// 목록(왼쪽) + 내용(오른쪽). 1920 기준 시안 비율 1.2 : 1
export const ListDetail: React.FC<{ list: React.ReactNode; detail: React.ReactNode }> = ({ list, detail }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(360px, 1fr)', gap: 12, alignItems: 'stretch', marginTop: 12 }}>
    <div style={{ ...card, padding: 12, minWidth: 0 }}>{list}</div>
    <div style={{ ...card, padding: 'var(--sp-16) var(--sp-18)', minWidth: 0, display: 'flex', flexDirection: 'column' }}>{detail}</div>
  </div>
);

export const ListCount: React.FC<{ n: number; unit?: string; extra?: React.ReactNode }> = ({ n, unit = '건', extra }) => (
  <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 'var(--fs-11)', color: 'var(--text)', marginBottom: 'var(--sp-10)' }}>
    <span>총 <b style={{ color: 'var(--primary)' }}>{n}</b>{unit}{extra}</span>
    <KeyHint />
  </div>
);
// 목록 키보드 안내 (useListKeys)
export const KeyHint: React.FC = () => (
  <span style={{ marginLeft: 'auto', fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>↑↓ 키로 이동 · Enter로 열기</span>
);

// 오른쪽 내용 맨 위: 큰 선 아이콘 + 제목 + 날짜 칩 + 배지 줄 + 오른쪽 버튼 (협의회 화면과 같은 머리)
export const DetailHero: React.FC<{ icon: React.ReactNode; title: string; date?: string; badges?: React.ReactNode; action?: React.ReactNode }> = ({ icon, title, date, badges, action }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-14)', paddingBottom: 'var(--sp-14)', marginBottom: 'var(--sp-12)', borderBottom: '1px solid var(--border)' }}>
    <span style={{ display: 'flex', flexShrink: 0 }}>{icon}</span>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)', minWidth: 0 }}>
        <span style={{ fontSize: 'var(--fs-18)', fontWeight: 800, color: 'var(--gray-700)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        {date && <span style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', padding: 'var(--sp-2) var(--sp-10)', border: '1px solid var(--border)', borderRadius: 'var(--r-20)', whiteSpace: 'nowrap' }}>{date}</span>}
        {action && <span style={{ marginLeft: 'auto', flexShrink: 0 }}>{action}</span>}
      </div>
      {badges && <div style={{ display: 'flex', gap: 'var(--sp-6)', flexWrap: 'wrap', marginTop: 'var(--sp-8)' }}>{badges}</div>}
    </div>
  </div>
);
export const heroIcon = { size: 56, strokeWidth: 1.2, color: 'var(--text-light)' } as const;

export const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ display: 'flex', gap: 'var(--sp-10)', fontSize: 'var(--fs-11)', padding: 'var(--sp-8) 0', borderBottom: '1px solid var(--border)', minWidth: 0 }}>
    <span style={{ width: 72, flexShrink: 0, fontWeight: 700, color: 'var(--gray-700)' }}>{label}</span>
    <span style={{ color: 'var(--text)', minWidth: 0, wordBreak: 'keep-all', flex: 1 }}>{children || '-'}</span>
  </div>
);

// 내용 상자. tint를 주면 그 색 바탕(예: 회의 결과 초록)
export const TextBox: React.FC<{ title?: string; tint?: Tint; grow?: boolean; children: React.ReactNode }> = ({ title, tint, grow, children }) => (
  <div style={{
    marginTop: 'var(--sp-10)', padding: 'var(--sp-12) var(--sp-14)', borderRadius: 'var(--r-8)', fontSize: 'var(--fs-11)', lineHeight: 1.8,
    whiteSpace: 'pre-wrap', wordBreak: 'keep-all', color: 'var(--text)', flex: grow ? 1 : undefined, minHeight: grow ? 120 : undefined,
    background: tint ? bgOf(tint) : 'var(--surface-2)', border: tint ? 'none' : '1px solid var(--border)',
  }}>
    {title && <div style={{ fontWeight: 700, color: tint ? fgOf(tint) : 'var(--gray-700)', marginBottom: 'var(--sp-4)' }}>{title}</div>}
    {children}
  </div>
);

export const EmptyDetail: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 'var(--fs-11)', padding: 40 }}>{text}</div>
);

// ─── 날짜 ───────────────────────────────────────────────────────
// 기록 날짜는 'YYYY-MM-DD' 또는 'YYYY.MM.DD'
export const ymdOf = (d: string) => { const m = /^(\d{4})\D(\d{1,2})\D(\d{1,2})/.exec(d || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
export const fmtDate = (d: string) => { const p = ymdOf(d); return p ? `${p.y}.${String(p.m).padStart(2, '0')}.${String(p.d).padStart(2, '0')}` : (d || ''); };
// 학년도: 3월~다음 해 2월
export const schoolYearOfDate = (d: string) => { const p = ymdOf(d); return p ? (p.m >= 3 ? p.y : p.y - 1) : null; };
export const MONTH_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];

// ─── 목록 키보드 ───────────────────────────────────────────────
// ↑↓로 가리키는 줄을 옮기고(쪽도 따라감) Enter로 그 줄을 오른쪽에 띄운다. 돌려주는 id를 Tr의 active로 준다.
// 입력 칸에 글을 쓰는 중이거나 버튼에 초점이 있으면(Enter), 창이 떠 있으면(enabled=false) 가만히 있는다.
export function useListKeys(ids: string[], selectedId: string | undefined, onPick: (id: string) => void,
  { enabled, pageSize, onPage }: { enabled: boolean; pageSize: number; onPage: (p: number) => void }) {
  const [cursor, setCursor] = useState<string | null>(null);
  useEffect(() => { setCursor(null); }, [selectedId]);
  const current = cursor && ids.includes(cursor) ? cursor : selectedId;
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!ids.length) return;
        e.preventDefault();
        const i = current ? ids.indexOf(current) : -1;
        const n = Math.max(0, Math.min(ids.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
        setCursor(ids[n]);
        onPage(Math.floor(n / pageSize) + 1);
        requestAnimationFrame(() => document.querySelector('tr[data-active="true"]')?.scrollIntoView({ block: 'nearest' }));
      } else if (e.key === 'Enter' && cursor && current === cursor && !t.closest?.('button, a')) {
        e.preventDefault();
        onPick(cursor);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return current;
}
