import React from 'react';
import ActionButton from '../../components/ui/ActionButton';
import { s } from './adminStyles';
import type { UserRecord } from './adminLogic';

interface Props {
  rows: UserRecord[];
  actionLoading: string | null;
  onHardDelete: (uid: string, name: string) => void;
}

const DeletionSection: React.FC<Props> = ({ rows, actionLoading, onHardDelete }) => (
  <div style={s.tableWrap}>
    {rows.length === 0 ? (
      <div style={s.empty}>삭제 처리된 계정이 없어요</div>
    ) : (
      <table style={s.table}>
        <thead>
          <tr style={s.thead}>
            <th style={s.th}>이름</th>
            <th style={s.th}>학교</th>
            <th style={s.th}>아이디</th>
            <th style={s.th}>삭제일</th>
            <th style={s.th}>작업</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(user => (
            <tr key={user.uid} style={s.tr}>
              <td style={s.td}>
                <div style={s.nameCell}>
                  <div style={{ ...s.avatar, background: '#868e96' }}>{user.name?.charAt(0) ?? '?'}</div>
                  <span>{user.name}</span>
                </div>
              </td>
              <td style={s.td}>{user.school}</td>
              <td style={s.td}><span style={s.idBadge}>{user.id}</span></td>
              <td style={s.td}>{user.deletedAt ? user.deletedAt.slice(0, 10) : '—'}</td>
              <td style={s.td}>
                <ActionButton variant="danger" onClick={() => onHardDelete(user.uid, user.name)} disabled={!!actionLoading}>
                  {actionLoading === user.uid + '_harddelete' ? '삭제 중...' : '계정 삭제'}
                </ActionButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
);

export default DeletionSection;
