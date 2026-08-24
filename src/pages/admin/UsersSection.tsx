import React, { useState } from 'react';
import ActionButton from '../../components/ActionButton';
import { s } from './adminStyles';
import { daysLeft, sortBySchoolThenName, type UserRecord } from './adminLogic';

type PendingSub = 'pending' | 'approved';

interface Props {
  sub: PendingSub;
  pendingRows: UserRecord[];
  approvedRows: UserRecord[];
  actionLoading: string | null;
  onApprove: (uid: string) => void;
  onReject: (uid: string) => void;
  onRoleChange: (uid: string, role: string) => void;
  onExtend: (uid: string, expiresAt?: string) => void;
  onExtendTo: (uid: string, dateInput: string) => void;
  onSoftDelete: (uid: string, name: string) => void;
}

const formatRegion = (user: UserRecord) => [user.province, user.region].filter(Boolean).join(' ') || '—';

const todayDateInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const UsersSection: React.FC<Props> = ({
  sub, pendingRows, approvedRows, actionLoading,
  onApprove, onReject, onRoleChange, onExtend, onExtendTo, onSoftDelete,
}) => {
  const [extendDates, setExtendDates] = useState<Record<string, string>>({});
  if (sub === 'pending') {
    return (
      <div style={s.tableWrap}>
        {pendingRows.length === 0 ? (
          <div style={s.empty}>승인 대기 중인 계정이 없어요 ✅</div>
        ) : (
          <table style={s.table}>
            <thead>
              <tr style={s.thead}>
                <th style={s.th}>이름</th>
                <th style={s.th}>지역</th>
                <th style={s.th}>학교</th>
                <th style={s.th}>아이디</th>
                <th style={s.th}>구분</th>
                <th style={s.th}>작업</th>
              </tr>
            </thead>
            <tbody>
              {pendingRows.map(user => {
                const isNew = !user.expiresAt;
                return (
                  <tr key={user.uid} style={s.tr}>
                    <td style={s.td}>
                      <div style={s.nameCell}>
                        <div style={s.avatar}>{user.name?.charAt(0) ?? '?'}</div>
                        <span>{user.name}</span>
                      </div>
                    </td>
                    <td style={s.td}>{formatRegion(user)}</td>
                    <td style={s.td}>{user.school}</td>
                    <td style={s.td}><span style={s.idBadge}>{user.id}</span></td>
                    <td style={s.td}>
                      <span style={isNew ? s.badgeBlue : s.badgeOrange}>{isNew ? '신규가입' : '권한만료'}</span>
                    </td>
                    <td style={s.td}>
                      <div style={s.actionRow}>
                        <ActionButton variant="primary" onClick={() => onApprove(user.uid)} disabled={!!actionLoading}>
                          {actionLoading === user.uid + '_approve' ? '처리 중...' : '승인 (1년 권한)'}
                        </ActionButton>
                        {isNew && (
                          <ActionButton variant="danger" onClick={() => onReject(user.uid)} disabled={!!actionLoading}>
                            {actionLoading === user.uid + '_reject' ? '처리 중...' : '거절'}
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    );
  }

  const sorted = sortBySchoolThenName(approvedRows);
  return (
    <div style={s.tableWrap}>
      {sorted.length === 0 ? (
        <div style={s.empty}>승인된 계정이 없어요</div>
      ) : (
        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>이름</th>
              <th style={s.th}>지역</th>
              <th style={s.th}>학교</th>
              <th style={s.th}>아이디</th>
              <th style={s.th}>권한</th>
              <th style={s.th}>권한 만료일</th>
              <th style={s.th}>작업</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map(user => {
              const left = user.expiresAt ? daysLeft(user.expiresAt) : null;
              const urgent = left !== null && left <= 30;
              return (
                <tr key={user.uid} style={s.tr}>
                  <td style={s.td}>
                    <div style={s.nameCell}>
                      <div style={s.avatar}>{user.name?.charAt(0) ?? '?'}</div>
                      <span>{user.name}</span>
                    </div>
                  </td>
                  <td style={s.td}>{formatRegion(user)}</td>
                  <td style={s.td}>{user.school}</td>
                  <td style={s.td}><span style={s.idBadge}>{user.id}</span></td>
                  <td style={s.td}>
                    <select
                      value={user.role}
                      onChange={e => onRoleChange(user.uid, e.target.value)}
                      disabled={actionLoading === user.uid + '_role'}
                      style={{ ...s.select, color: user.role === 'admin' ? '#3b5bdb' : '#495057' }}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td style={s.td}>
                    {user.expiresAt ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: urgent ? '#c2410c' : '#1a1d23' }}>{user.expiresAt.slice(0, 10)}</span>
                        <span style={urgent ? s.badgeOrange : s.badgeGreen}>{urgent ? `D-${left}` : '유효'}</span>
                      </span>
                    ) : '—'}
                  </td>
                  <td style={s.td}>
                    <div style={{ ...s.actionRow, flexWrap: 'wrap' as const }}>
                      <ActionButton variant={urgent ? 'primary' : 'secondary'} onClick={() => onExtend(user.uid, user.expiresAt)} disabled={!!actionLoading}>
                        {actionLoading === user.uid + '_extend' ? '처리 중...' : '1년 연장'}
                      </ActionButton>
                      <input
                        type="date"
                        value={extendDates[user.uid] ?? ''}
                        min={todayDateInput()}
                        onChange={e => setExtendDates(prev => ({ ...prev, [user.uid]: e.target.value }))}
                        disabled={!!actionLoading}
                        style={s.select}
                      />
                      <ActionButton
                        variant="secondary"
                        onClick={() => onExtendTo(user.uid, extendDates[user.uid])}
                        disabled={!!actionLoading || !extendDates[user.uid]}
                      >
                        {actionLoading === user.uid + '_extendTo' ? '처리 중...' : '날짜 지정 연장'}
                      </ActionButton>
                      <ActionButton variant="danger" onClick={() => onSoftDelete(user.uid, user.name)} disabled={!!actionLoading}>
                        {actionLoading === user.uid + '_softdelete' ? '삭제 중...' : '삭제'}
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default UsersSection;
