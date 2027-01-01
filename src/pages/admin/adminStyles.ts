import type React from 'react';

export const s: Record<string, React.CSSProperties> = {
  statsRow: { display: 'flex', gap: 16, marginBottom: 28 },
  statCard: { background: 'var(--surface)', borderRadius: 12, padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 4, border: '1px solid var(--border)', minWidth: 120 },
  statNum: { fontSize: 25, fontWeight: 700, color: '#1a1d23', letterSpacing: '-0.5px' },
  statLabel: { fontSize: 11, color: '#868e96' },
  tabRow: { display: 'flex', gap: 4, marginBottom: 16, borderBottom: '2px solid var(--border)' },
  tab: { padding: '10px 20px', background: 'none', border: 'none', outline: 'none', borderBottom: '2px solid transparent', marginBottom: -2, cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#868e96', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 8 },
  tabActive: { color: 'var(--primary)', borderBottomColor: 'var(--primary)', fontWeight: 700 },
  badge: { background: '#ff6b6b', color: 'var(--on-primary)', borderRadius: 10, padding: '1px 7px', fontSize: 10, fontWeight: 700 },
  tableWrap: { background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: 'var(--surface-2)' },
  th: { padding: '12px 16px', textAlign: 'left' as const, fontSize: 11, fontWeight: 600, color: '#868e96', letterSpacing: '0.3px', textTransform: 'uppercase' as const, borderBottom: '1px solid var(--border)' },
  tr: { borderBottom: '1px solid #f1f3f5' },
  td: { padding: '14px 16px', fontSize: 13, color: '#1a1d23', verticalAlign: 'middle' as const },
  nameCell: { display: 'flex', alignItems: 'center', gap: 10 },
  avatar: { width: 32, height: 32, borderRadius: '50%', background: 'var(--program)', color: 'var(--on-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 },
  idBadge: { background: '#f1f3f5', color: '#495057', padding: '3px 10px', borderRadius: 6, fontSize: 11, fontFamily: 'monospace' },
  roleBadge: { padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600 },
  select: { padding: '5px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer', background: 'var(--surface)' },
  actionRow: { display: 'flex', gap: 8 },
  empty: { padding: '48px', textAlign: 'center', color: '#868e96', fontSize: 13 },

  // 만료/상태 배지
  badgeGreen:  { background: 'var(--tone-success-bg, #dcfce7)', color: 'var(--tone-success-fg, #166534)', padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeOrange: { background: 'var(--tone-warning-bg, #fff3e0)', color: 'var(--tone-warning-fg, var(--warning))', padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeGray:   { background: 'var(--tone-neutral-bg, #f1f3f5)', color: 'var(--tone-neutral-fg, #495057)', padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeBlue:   { background: 'var(--tone-info-bg, #e7f5ff)', color: 'var(--tone-info-fg, #1971c2)', padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' as const },
  sectionCard: { background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)', padding: '16px 20px' },
  sectionTitle: { fontSize: 13, fontWeight: 700, color: '#1a1d23', marginBottom: 4 },
  sectionDesc: { fontSize: 11, color: '#868e96', marginBottom: 14 },
};
