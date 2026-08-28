import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase';
import { collection, getDocs, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import ActionButton from '../components/ActionButton';
import {
  listAllPendingClaims, listPendingApprovals, listCompletedHandovers,
  approveHandover, rejectHandover, type HandoverRecord,
} from '../lib/handover';
import { s } from './admin/adminStyles';
import { isEffectivelyApproved, daysLeft, type UserRecord } from './admin/adminLogic';
import UsersSection from './admin/UsersSection';
import HandoverSection from './admin/HandoverSection';
import DeletionSection from './admin/DeletionSection';
import PasswordResetSection from './admin/PasswordResetSection';
import PageTitle from '../components/PageTitle';
import ConfirmDialog from '../components/ConfirmDialog';

type Tab = 'pending' | 'approved' | 'handoverRequests' | 'handoverCompleted' | 'deletion' | 'passwordReset';

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const AdminPage: React.FC = () => {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('pending');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [pendingClaims, setPendingClaims] = useState<HandoverRecord[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<HandoverRecord[]>([]);
  const [completedHandovers, setCompletedHandovers] = useState<HandoverRecord[]>([]);
  const [handoverLoading, setHandoverLoading] = useState(true);
  const [handoverActionId, setHandoverActionId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    const snap = await getDocs(collection(db, 'users'));
    const list: UserRecord[] = snap.docs.map(d => ({ uid: d.id, ...(d.data() as Omit<UserRecord, 'uid'>) }));
    setUsers(list);
    setLoading(false);
  };

  const fetchHandovers = async () => {
    setHandoverLoading(true);
    const [claims, approvals, done] = await Promise.all([
      listAllPendingClaims(), listPendingApprovals(), listCompletedHandovers(),
    ]);
    setPendingClaims(claims);
    setPendingApprovals(approvals);
    setCompletedHandovers(done);
    setHandoverLoading(false);
  };

  const refreshAll = () => { fetchUsers(); fetchHandovers(); };

  useEffect(() => { refreshAll(); }, []);

  const usersByUid = useMemo(() => new Map(users.map(u => [u.uid, u])), [users]);
  const pendingRows = useMemo(() => users.filter(u => !u.deleted && !isEffectivelyApproved(u)), [users]);
  const approvedRows = useMemo(() => users.filter(u => !u.deleted && isEffectivelyApproved(u)), [users]);
  const deletionRows = useMemo(() => users.filter(u => u.deleted), [users]);
  const imminentCount = useMemo(
    () => approvedRows.filter(u => u.expiresAt && daysLeft(u.expiresAt) <= 30).length,
    [approvedRows],
  );
  const inFlightDepartureCount = pendingClaims.length + pendingApprovals.length;

  const handleApprove = async (uid: string) => {
    setActionLoading(uid + '_approve');
    const expiresAt = new Date(Date.now() + ONE_YEAR_MS).toISOString();
    await updateDoc(doc(db, 'users', uid), { approved: true, expiresAt });
    await fetchUsers();
    setActionLoading(null);
  };

  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);

  const handleReject = (uid: string) => setConfirmAction({
    message: '이 회원가입 신청을 거절하고 계정을 삭제할까요?',
    run: async () => {
      setActionLoading(uid + '_reject');
      await deleteDoc(doc(db, 'users', uid));
      await fetchUsers();
      setActionLoading(null);
    },
  });

  const handleRoleChange = async (uid: string, newRole: string) => {
    setActionLoading(uid + '_role');
    await updateDoc(doc(db, 'users', uid), { role: newRole });
    await fetchUsers();
    setActionLoading(null);
  };

  const handleExtend = async (uid: string, currentExpiresAt?: string) => {
    setActionLoading(uid + '_extend');
    const base = currentExpiresAt ? Math.max(Date.now(), new Date(currentExpiresAt).getTime()) : Date.now();
    const next = new Date(base);
    next.setFullYear(next.getFullYear() + 1);
    await updateDoc(doc(db, 'users', uid), { expiresAt: next.toISOString() });
    await fetchUsers();
    setActionLoading(null);
  };

  // 특정 날짜까지만 권한을 연장한다 (기존 "1년 연장"과 달리 관리자가 직접 만료일을 지정)
  const handleExtendTo = async (uid: string, dateInput: string) => {
    setActionLoading(uid + '_extendTo');
    await updateDoc(doc(db, 'users', uid), { expiresAt: new Date(dateInput).toISOString() });
    await fetchUsers();
    setActionLoading(null);
  };

  const handleSoftDelete = (uid: string, name: string) => setConfirmAction({
    message: `${name} 계정을 삭제 처리할까요?\n계정 정보는 데이터 무결성을 위해 보관되며, 목록에서만 제외됩니다.`,
    run: async () => {
      setActionLoading(uid + '_softdelete');
      await updateDoc(doc(db, 'users', uid), { deleted: true, deletedAt: new Date().toISOString(), approved: false });
      await fetchUsers();
      setActionLoading(null);
    },
  });

  const handleHardDelete = (uid: string, name: string) => setConfirmAction({
    message: `${name} 계정을 완전히 삭제할까요?\n이 작업은 되돌릴 수 없습니다.`,
    run: async () => {
      setActionLoading(uid + '_harddelete');
      await deleteDoc(doc(db, 'users', uid));
      await fetchUsers();
      setActionLoading(null);
    },
  });

  const handleApproveHandover = async (id: string) => {
    setHandoverActionId(id + '_approve');
    await approveHandover(id);
    await fetchHandovers();
    setHandoverActionId(null);
  };

  const handleRejectHandover = (id: string) => setConfirmAction({
    message: '이 인수인계 요청을 반려할까요?\n다시 받기 대기 상태로 돌아갑니다.',
    run: async () => {
      setHandoverActionId(id + '_reject');
      await rejectHandover(id);
      await fetchHandovers();
      setHandoverActionId(null);
    },
  });

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'pending', label: '승인 대기', count: pendingRows.length },
    { key: 'approved', label: '승인된 유저', count: imminentCount },
    { key: 'handoverRequests', label: '인수인계 요청', count: pendingApprovals.length },
    { key: 'handoverCompleted', label: '인수인계 완료', count: completedHandovers.length },
    { key: 'deletion', label: '삭제 관리', count: deletionRows.length },
    { key: 'passwordReset', label: '비밀번호 재설정', count: 0 },
  ];

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="어드민" breadcrumb={['어드민']} actions={
        <ActionButton variant="secondary" onClick={refreshAll}>새로고침</ActionButton>
      } />

      <div style={{ ...s.statsRow, marginTop: 20 }}>
        <div style={s.statCard}>
          <span style={s.statNum}>{pendingRows.length}</span>
          <span style={s.statLabel}>승인 대기</span>
        </div>
        <div style={s.statCard}>
          <span style={s.statNum}>{approvedRows.length}</span>
          <span style={s.statLabel}>승인된 계정</span>
        </div>
        <div style={s.statCard}>
          <span style={s.statNum}>{imminentCount}</span>
          <span style={s.statLabel}>권한 만료 임박</span>
        </div>
        <div style={s.statCard}>
          <span style={s.statNum}>{inFlightDepartureCount}</span>
          <span style={s.statLabel}>인계 미완료 퇴사</span>
        </div>
      </div>

      <div style={s.tabRow}>
        {tabs.map(t => (
          <button key={t.key} style={{ ...s.tab, ...(tab === t.key ? s.tabActive : {}) }} onClick={() => setTab(t.key)}>
            {t.label}{t.count > 0 && <span style={s.badge}>{t.count}</span>}
          </button>
        ))}
      </div>

      {loading || handoverLoading ? (
        <div style={s.tableWrap}><div style={s.empty}>불러오는 중...</div></div>
      ) : tab === 'pending' || tab === 'approved' ? (
        <UsersSection
          sub={tab}
          pendingRows={pendingRows}
          approvedRows={approvedRows}
          actionLoading={actionLoading}
          onApprove={handleApprove}
          onReject={handleReject}
          onRoleChange={handleRoleChange}
          onExtend={handleExtend}
          onExtendTo={handleExtendTo}
          onSoftDelete={handleSoftDelete}
        />
      ) : tab === 'handoverRequests' || tab === 'handoverCompleted' ? (
        <HandoverSection
          sub={tab === 'handoverRequests' ? 'requests' : 'completed'}
          pendingClaims={pendingClaims}
          pendingApprovals={pendingApprovals}
          completed={completedHandovers}
          usersByUid={usersByUid}
          handoverActionId={handoverActionId}
          onApprove={handleApproveHandover}
          onReject={handleRejectHandover}
        />
      ) : tab === 'passwordReset' ? (
        <PasswordResetSection rows={users} />
      ) : (
        <DeletionSection rows={deletionRows} actionLoading={actionLoading} onHardDelete={handleHardDelete} />
      )}

      <ConfirmDialog open={!!confirmAction} title="어드민" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </div>
  );
};

export default AdminPage;
