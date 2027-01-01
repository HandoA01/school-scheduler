import React from 'react';
import ActionButton from '../../components/ui/ActionButton';
import { s } from './adminStyles';
import type { UserRecord } from './adminLogic';
import type { HandoverRecord } from '../../lib/handover';

type HandoverSub = 'requests' | 'completed';

interface Props {
  sub: HandoverSub;
  pendingClaims: HandoverRecord[];
  pendingApprovals: HandoverRecord[];
  completed: HandoverRecord[];
  usersByUid: Map<string, UserRecord>;
  handoverActionId: string | null;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

const dateOnly = (iso?: string) => (iso ? iso.slice(0, 10) : '—');

const HandoverSection: React.FC<Props> = ({
  sub, pendingClaims, pendingApprovals, completed, usersByUid,
  handoverActionId, onApprove, onReject,
}) => {
  if (sub === 'requests') {
    return (
      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
        <div style={{ ...s.sectionCard, flex: '1 1 0%', minWidth: 0 }}>
          <div style={s.sectionTitle}>받는 사람 대기 중</div>
          <div style={s.sectionDesc}>아직 아무도 받기를 누르지 않은 요청입니다. 예정일 전인 요청은 예정일이 되면 받는 사람에게 보입니다. 어드민이 할 수 있는 작업은 없습니다.</div>
          {pendingClaims.length === 0 ? (
            <div style={s.empty}>대기 중인 요청이 없어요</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingClaims.map(h => (
                <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px' }}>
                  <span style={{ fontSize: 12, color: '#1a1d23' }}>
                    <strong>{h.fromName}</strong> ({h.fromSchool}) · {dateOnly(h.createdAt)} · <span style={s.badgeGray}>{h.reason}</span>
                    {h.successorName && <> · 후임자: {h.successorName}</>}
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {h.status === 'scheduled' ? `${dateOnly(h.scheduledAt)} 예정 — 그 전까지는 보내는 분이 데이터를 계속 사용합니다.` : '아직 받는 사람이 선택되지 않았습니다.'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ ...s.sectionCard, flex: '1 1 0%', minWidth: 0 }}>
          <div style={s.sectionTitle}>승인 대기</div>
          <div style={s.sectionDesc}>받는 사람이 인수인계 받기를 눌러 승인을 기다리고 있는 요청입니다.</div>
          {pendingApprovals.length === 0 ? (
            <div style={s.empty}>승인 대기 중인 인수인계가 없어요</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingApprovals.map(h => (
                <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px' }}>
                  <span style={{ fontSize: 12, color: '#1a1d23' }}>
                    <strong>{h.fromName}</strong> ({h.fromSchool}) · {dateOnly(h.createdAt)} · <span style={s.badgeGray}>{h.reason}</span>
                    {h.successorName && <> · 후임자: {h.successorName}</>}
                    {' → '}<strong>{h.toName}</strong>
                  </span>
                  <div style={s.actionRow}>
                    <ActionButton variant="primary" onClick={() => onApprove(h.id)} disabled={!!handoverActionId}>
                      {handoverActionId === h.id + '_approve' ? '처리 중...' : '승인'}
                    </ActionButton>
                    <ActionButton variant="danger" onClick={() => onReject(h.id)} disabled={!!handoverActionId}>
                      {handoverActionId === h.id + '_reject' ? '처리 중...' : '반려'}
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={s.tableWrap}>
      {completed.length === 0 ? (
        <div style={s.empty}>완료된 인수인계가 없어요</div>
      ) : (
        <table style={s.table}>
          <thead>
            <tr style={s.thead}>
              <th style={s.th}>이름</th>
              <th style={s.th}>학교</th>
              <th style={s.th}>아이디</th>
              <th style={s.th}>퇴사일</th>
              <th style={s.th}>재배정 담당자</th>
              <th style={s.th}>완료일</th>
            </tr>
          </thead>
          <tbody>
            {completed.map(h => (
              <tr key={h.id} style={s.tr}>
                <td style={s.td}>
                  <div style={s.nameCell}>
                    <div style={s.avatar}>{h.fromName?.charAt(0) ?? '?'}</div>
                    <span>{h.fromName}</span>
                  </div>
                </td>
                <td style={s.td}>{h.fromSchool}</td>
                <td style={s.td}><span style={s.idBadge}>{h.fromId ?? usersByUid.get(h.fromUid)?.id ?? '—'}</span></td>
                <td style={s.td}>{dateOnly(h.createdAt)}</td>
                <td style={s.td}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {h.toName} <span style={s.badgeGreen}>재배정 완료</span>
                  </span>
                </td>
                <td style={s.td}>{dateOnly(h.completedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default HandoverSection;
