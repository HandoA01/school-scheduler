import React, { useState } from 'react';
import ActionButton from '../../components/ui/ActionButton';
import { s } from './adminStyles';
import { daysLeft, sortByRegionThenName, type UserRecord } from './adminLogic';
import { todayDateInput } from '../../lib/date';
import Select from '../../components/ui/Select';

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
// 마지막 접속: 2026.12.24 14:05 (기록이 생기기 전 계정은 —)
const fmtLogin = (iso?: string) => { if (!iso) return '—'; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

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
              {sortByRegionThenName(pendingRows).map(user => {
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
                    <td style={s.td}>{user.school}{user.orgType === 'office' && <span style={{ ...s.badgeGreen, marginLeft: 'var(--sp-6)' }}>교육청</span>}</td>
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

  const sorted = sortByRegionThenName(approvedRows);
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
              <th style={s.th}>마지막 접속</th>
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
                  <td style={s.td}>{user.school}{user.orgType === 'office' && <span style={{ ...s.badgeGreen, marginLeft: 'var(--sp-6)' }}>교육청</span>}</td>
                  <td style={s.td}><span style={s.idBadge}>{user.id}</span></td>
                  <td style={s.td}>
                    <Select variant="sm" value={user.role} onChange={v => onRoleChange(user.uid, v)} disabled={actionLoading === user.uid + '_role'}
                      style={{ width: 'auto', color: user.role === 'admin' ? 'var(--program)' : 'var(--text)' }}
                      options={[{ value: 'user', label: 'user' }, { value: 'admin', label: 'admin' }]} />
                  </td>
                  <td style={s.td}>
                    {user.expiresAt ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: urgent ? 'var(--warning)' : '#1a1d23' }}>{user.expiresAt.slice(0, 10)}</span>
                        <span style={urgent ? s.badgeOrange : s.badgeGreen}>{urgent ? `D-${left}` : '유효'}</span>
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ ...s.td, whiteSpace: 'nowrap' }}>{fmtLogin(user.lastLoginAt)}</td>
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
