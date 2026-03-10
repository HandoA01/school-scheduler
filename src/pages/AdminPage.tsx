import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import {
  collection, getDocs, updateDoc, deleteDoc, doc
} from 'firebase/firestore';

// ─── Types ───────────────────────────────────────
interface UserRecord {
  uid: string;
  name: string;
  school: string;
  id: string;
  role: string;
  approved: boolean;
  createdAt?: any;
}

type Tab = 'pending' | 'approved';

// ─── AdminPage ───────────────────────────────────
const AdminPage: React.FC = () => {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, 'users'));
    const list: UserRecord[] = snap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as Omit<UserRecord, 'uid'>),
    }));
    setUsers(list);
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleApprove = async (uid: string) => {
    setActionLoading(uid + '_approve');
    await updateDoc(doc(db, 'users', uid), { approved: true });
    await fetchUsers();
    setActionLoading(null);
  };

  const handleReject = async (uid: string) => {
    if (!confirm('이 회원가입 신청을 거절하고 계정을 삭제할까요?')) return;
    setActionLoading(uid + '_reject');
    await deleteDoc(doc(db, 'users', uid));
    await fetchUsers();
    setActionLoading(null);
  };

  const handleDelete = async (uid: string, name: string) => {
    if (!confirm(`${name} 계정을 삭제할까요?`)) return;
    setActionLoading(uid + '_delete');
    await deleteDoc(doc(db, 'users', uid));
    await fetchUsers();
    setActionLoading(null);
  };

  const handleRoleChange = async (uid: string, newRole: string) => {
    setActionLoading(uid + '_role');
    await updateDoc(doc(db, 'users', uid), { role: newRole });
    await fetchUsers();
    setActionLoading(null);
  };

  const pendingUsers = users.filter((u) => !u.approved);
  const approvedUsers = users.filter((u) => u.approved);
  const displayList = tab === 'pending' ? pendingUsers : approvedUsers;

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div>
          <h1 style={s.title}>어드민</h1>
          <p style={s.subtitle}>사용자 계정을 관리하세요</p>
        </div>
        <button onClick={fetchUsers} style={s.refreshBtn}>새로고침</button>
      </div>

      {/* Stats */}
      <div style={s.statsRow}>
        <div style={s.statCard}>
          <span style={s.statNum}>{pendingUsers.length}</span>
          <span style={s.statLabel}>승인 대기</span>
        </div>
        <div style={s.statCard}>
          <span style={s.statNum}>{approvedUsers.length}</span>
          <span style={s.statLabel}>승인된 계정</span>
        </div>
        <div style={s.statCard}>
          <span style={s.statNum}>{users.length}</span>
          <span style={s.statLabel}>전체 계정</span>
        </div>
      </div>

      {/* Tabs */}
      <div style={s.tabRow}>
        <button
          style={{ ...s.tab, ...(tab === 'pending' ? s.tabActive : {}) }}
          onClick={() => setTab('pending')}
        >
          승인 대기 {pendingUsers.length > 0 && (
            <span style={s.badge}>{pendingUsers.length}</span>
          )}
        </button>
        <button
          style={{ ...s.tab, ...(tab === 'approved' ? s.tabActive : {}) }}
          onClick={() => setTab('approved')}
        >
          승인된 유저
        </button>
      </div>

      {/* Table */}
      <div style={s.tableWrap}>
        {loading ? (
          <div style={s.empty}>불러오는 중...</div>
        ) : displayList.length === 0 ? (
          <div style={s.empty}>
            {tab === 'pending' ? '승인 대기 중인 계정이 없어요 ✅' : '승인된 계정이 없어요'}
          </div>
        ) : (
          <table style={s.table}>
            <thead>
              <tr style={s.thead}>
                <th style={s.th}>이름</th>
                <th style={s.th}>학교</th>
                <th style={s.th}>아이디</th>
                <th style={s.th}>권한</th>
                <th style={s.th}>작업</th>
              </tr>
            </thead>
            <tbody>
              {displayList.map((user) => (
                <tr key={user.uid} style={s.tr}>
                  <td style={s.td}>
                    <div style={s.nameCell}>
                      <div style={s.avatar}>
                        {user.name?.charAt(0) ?? '?'}
                      </div>
                      <span>{user.name}</span>
                    </div>
                  </td>
                  <td style={s.td}>{user.school}</td>
                  <td style={s.td}>
                    <span style={s.idBadge}>{user.id}</span>
                  </td>
                  <td style={s.td}>
                    {tab === 'approved' ? (
                      <select
                        value={user.role}
                        onChange={(e) => handleRoleChange(user.uid, e.target.value)}
                        disabled={actionLoading === user.uid + '_role'}
                        style={{
                          ...s.select,
                          color: user.role === 'admin' ? '#3b5bdb' : '#495057',
                        }}
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    ) : (
                      <span style={{
                        ...s.roleBadge,
                        background: user.role === 'admin' ? '#e7f5ff' : '#f8f9fa',
                        color: user.role === 'admin' ? '#1971c2' : '#868e96',
                      }}>
                        {user.role ?? 'user'}
                      </span>
                    )}
                  </td>
                  <td style={s.td}>
                    <div style={s.actionRow}>
                      {tab === 'pending' ? (
                        <>
                          <button
                            style={s.approveBtn}
                            onClick={() => handleApprove(user.uid)}
                            disabled={!!actionLoading}
                          >
                            {actionLoading === user.uid + '_approve' ? '처리 중...' : '승인'}
                          </button>
                          <button
                            style={s.rejectBtn}
                            onClick={() => handleReject(user.uid)}
                            disabled={!!actionLoading}
                          >
                            {actionLoading === user.uid + '_reject' ? '처리 중...' : '거절'}
                          </button>
                        </>
                      ) : (
                        <button
                          style={s.deleteBtn}
                          onClick={() => handleDelete(user.uid, user.name)}
                          disabled={!!actionLoading}
                        >
                          {actionLoading === user.uid + '_delete' ? '삭제 중...' : '삭제'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminPage;

// ─── Styles ──────────────────────────────────────
const s: Record<string, React.CSSProperties> = {
  page: {
    padding: '32px 36px',
    minHeight: '100%',
    fontFamily: "'Noto Sans KR', sans-serif",
    background: '#f0f2f5',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    color: '#1a1d23',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#868e96',
  },
  refreshBtn: {
    padding: '8px 16px',
    background: '#fff',
    border: '1px solid #e8eaed',
    borderRadius: 8,
    fontSize: 13,
    cursor: 'pointer',
    color: '#495057',
    fontFamily: 'inherit',
  },

  // Stats
  statsRow: {
    display: 'flex',
    gap: 16,
    marginBottom: 28,
  },
  statCard: {
    background: '#fff',
    borderRadius: 12,
    padding: '16px 24px',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    border: '1px solid #e8eaed',
    minWidth: 120,
  },
  statNum: {
    fontSize: 26,
    fontWeight: 700,
    color: '#1a1d23',
    letterSpacing: '-0.5px',
  },
  statLabel: {
    fontSize: 12,
    color: '#868e96',
  },

  // Tabs
  tabRow: {
    display: 'flex',
    gap: 4,
    marginBottom: 16,
    borderBottom: '2px solid #e8eaed',
  },
  tab: {
    padding: '10px 20px',
    background: 'none',
    border: 'none',
    borderBottom: '2px solid transparent',
    marginBottom: -2,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    color: '#868e96',
    fontFamily: 'inherit',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    transition: 'color 0.15s',
  },
  tabActive: {
    color: '#3b5bdb',
    borderBottomColor: '#3b5bdb',
    fontWeight: 700,
  },
  badge: {
    background: '#ff6b6b',
    color: '#fff',
    borderRadius: 10,
    padding: '1px 7px',
    fontSize: 11,
    fontWeight: 700,
  },

  // Table
  tableWrap: {
    background: '#fff',
    borderRadius: 14,
    border: '1px solid #e8eaed',
    overflow: 'hidden',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  thead: {
    background: '#f8f9fa',
  },
  th: {
    padding: '12px 16px',
    textAlign: 'left' as const,
    fontSize: 12,
    fontWeight: 600,
    color: '#868e96',
    letterSpacing: '0.3px',
    textTransform: 'uppercase' as const,
    borderBottom: '1px solid #e8eaed',
  },
  tr: {
    borderBottom: '1px solid #f1f3f5',
    transition: 'background 0.1s',
  },
  td: {
    padding: '14px 16px',
    fontSize: 14,
    color: '#1a1d23',
    verticalAlign: 'middle' as const,
  },
  nameCell: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: '#3b5bdb',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 13,
    fontWeight: 700,
    flexShrink: 0,
  },
  idBadge: {
    background: '#f1f3f5',
    color: '#495057',
    padding: '3px 10px',
    borderRadius: 6,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  roleBadge: {
    padding: '3px 10px',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 600,
  },
  select: {
    padding: '5px 10px',
    border: '1px solid #e8eaed',
    borderRadius: 6,
    fontSize: 13,
    fontFamily: 'inherit',
    cursor: 'pointer',
    background: '#fff',
  },
  actionRow: {
    display: 'flex',
    gap: 8,
  },
  approveBtn: {
    padding: '6px 14px',
    background: '#3b5bdb',
    color: '#fff',
    border: 'none',
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  rejectBtn: {
    padding: '6px 14px',
    background: '#fff',
    color: '#e03131',
    border: '1px solid #ffc9c9',
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  deleteBtn: {
    padding: '6px 14px',
    background: '#fff5f5',
    color: '#e03131',
    border: '1px solid #ffc9c9',
    borderRadius: 7,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
  },
  empty: {
    padding: '48px',
    textAlign: 'center',
    color: '#868e96',
    fontSize: 14,
  },
};
