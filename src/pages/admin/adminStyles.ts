import type React from 'react';

export const s: Record<string, React.CSSProperties> = {
  statsRow: { display: 'flex', gap: 16, marginBottom: 28 },
  statCard: { background: '#fff', borderRadius: 12, padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 4, border: '1px solid #e8eaed', minWidth: 120 },
  statNum: { fontSize: 28, fontWeight: 700, color: '#1a1d23', letterSpacing: '-0.5px' },
  statLabel: { fontSize: 14, color: '#868e96' },
  tabRow: { display: 'flex', gap: 4, marginBottom: 16, borderBottom: '2px solid #e8eaed' },
  tab: { padding: '10px 20px', background: 'none', border: 'none', outline: 'none', borderBottom: '2px solid transparent', marginBottom: -2, cursor: 'pointer', fontSize: 16, fontWeight: 500, color: '#868e96', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 8 },
  tabActive: { color: '#2A6EF0', borderBottomColor: '#2A6EF0', fontWeight: 700 },
  badge: { background: '#ff6b6b', color: '#fff', borderRadius: 10, padding: '1px 7px', fontSize: 13, fontWeight: 700 },
  tableWrap: { background: '#fff', borderRadius: 14, border: '1px solid #e8eaed', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse' },
  thead: { background: '#f8f9fa' },
  th: { padding: '12px 16px', textAlign: 'left' as const, fontSize: 14, fontWeight: 600, color: '#868e96', letterSpacing: '0.3px', textTransform: 'uppercase' as const, borderBottom: '1px solid #e8eaed' },
  tr: { borderBottom: '1px solid #f1f3f5' },
  td: { padding: '14px 16px', fontSize: 16, color: '#1a1d23', verticalAlign: 'middle' as const },
  nameCell: { display: 'flex', alignItems: 'center', gap: 10 },
  avatar: { width: 32, height: 32, borderRadius: '50%', background: '#3b5bdb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, flexShrink: 0 },
  idBadge: { background: '#f1f3f5', color: '#495057', padding: '3px 10px', borderRadius: 6, fontSize: 14, fontFamily: 'monospace' },
  roleBadge: { padding: '3px 10px', borderRadius: 6, fontSize: 14, fontWeight: 600 },
  select: { padding: '5px 10px', border: '1px solid #e8eaed', borderRadius: 6, fontSize: 15, fontFamily: 'inherit', cursor: 'pointer', background: '#fff' },
  actionRow: { display: 'flex', gap: 8 },
  empty: { padding: '48px', textAlign: 'center', color: '#868e96', fontSize: 16 },

  // 만료/상태 배지
  badgeGreen:  { background: '#dcfce7', color: '#166534', padding: '3px 10px', borderRadius: 6, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeOrange: { background: '#fff3e0', color: '#c2410c', padding: '3px 10px', borderRadius: 6, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeGray:   { background: '#f1f3f5', color: '#495057', padding: '3px 10px', borderRadius: 6, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' as const },
  badgeBlue:   { background: '#e7f5ff', color: '#1971c2', padding: '3px 10px', borderRadius: 6, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' as const },
  sectionCard: { background: '#fff', borderRadius: 14, border: '1px solid #e8eaed', padding: '16px 20px' },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: '#1a1d23', marginBottom: 4 },
  sectionDesc: { fontSize: 14, color: '#868e96', marginBottom: 14 },
};
