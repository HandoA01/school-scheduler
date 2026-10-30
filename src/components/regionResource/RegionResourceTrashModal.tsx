import React from 'react';
import Modal from '../ui/Modal';
import ActionButton from '../ui/ActionButton';
import { trashDaysLeft, type RegionResourceRecord } from '../../constants/regionResource';

const th: React.CSSProperties = {
  padding: '6px 8px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 9.5, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap',
};
const td: React.CSSProperties = {
  padding: '5px 8px', border: '1px solid var(--border)', fontSize: 9.5, textAlign: 'center', color: 'var(--text)',
};

interface Props {
  rows: RegionResourceRecord[];
  onRestore: (id: string) => void;
  onClose: () => void;
}

// 소프트 삭제된 지역 공유자원 목록. 30일이 지나면 페이지 로드 시 자동으로 완전 삭제된다.
const RegionResourceTrashModal: React.FC<Props> = ({ rows, onRestore, onClose }) => (
  <Modal onClose={onClose} title="휴지통" sizing="max" maxWidth={1000} headerActions={
    <ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>
  }>
    <div style={{ padding: '0 28px 12px', fontSize: 10.5, color: 'var(--text-muted)', flexShrink: 0 }}>
      삭제된 자원은 30일간 여기 보관되며, 그 후 완전히 삭제됩니다. 같은 지역 담당자 누구나 복원할 수 있습니다.
    </div>
    <div style={{ padding: '0 28px 28px', overflow: 'auto' }}>
      {rows.length === 0 ? (
        <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
          휴지통이 비어 있습니다.
        </div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>운영시기</th><th style={th}>구분</th>
              <th style={th}>기관명</th><th style={th}>사업명</th>
              <th style={th}>소재지</th><th style={th}>삭제일</th>
              <th style={th}>삭제자</th><th style={th}>완전삭제까지</th><th style={th} />
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td style={td}>{r.period}</td>
                <td style={td}>{[r.majorCategory, r.subCategory].filter(Boolean).join(' / ')}</td>
                <td style={td}>{r.orgName}</td>
                <td style={td}>{r.projectName}</td>
                <td style={td}>{[r.districtGu, r.districtDong].filter(Boolean).join(' ')}</td>
                <td style={td}>{r.deletedAt?.slice(0, 10)}</td>
                <td style={td}>{r.deletedBy}</td>
                <td style={td}>{r.deletedAt ? `${trashDaysLeft(r.deletedAt)}일` : '—'}</td>
                <td style={td}>
                  <ActionButton variant="secondary" onClick={() => onRestore(r.id)}>복원</ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  </Modal>
);

export default RegionResourceTrashModal;
