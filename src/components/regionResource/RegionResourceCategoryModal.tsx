import React, { useState } from 'react';
import Modal from '../ui/Modal';
import ActionButton from '../ui/ActionButton';

export interface CategoryGroup { label: string; items: string[] }

interface Props {
  categories: CategoryGroup[];
  value: { major: string; sub: string };
  onSave: (v: { major: string; sub: string }) => void;
  onClose: () => void;
}

// 지역 공유자원 표의 "구분" 칸 편집용. 학생세부정보 "필요 복지서비스 선택"과 같은 레이아웃이지만
// 한 행에는 대분류·중분류를 하나씩만 두므로 단일 선택(같은 항목 다시 누르면 해제).
const RegionResourceCategoryModal: React.FC<Props> = ({ categories, value, onSave, onClose }) => {
  const [sel, setSel] = useState(value);
  const pick = (major: string, sub: string) =>
    setSel(cur => (cur.major === major && cur.sub === sub ? { major: '', sub: '' } : { major, sub }));

  return (
    <Modal onClose={onClose} title="구분 선택" maxWidth={680} sizing="max" headerActions={<>
      <ActionButton variant="primary" onClick={() => onSave(sel)}>저장</ActionButton>
      <ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>
    </>}>
      <div style={{ padding: '0 28px 28px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--dark)' }}>
          <tbody>
            {categories.map((cat, i) => (
              <tr key={cat.label}>
                <td style={{ border: '1px solid var(--dark)', padding: '10px 12px', fontWeight: 700, fontSize: 10.5, width: 150, verticalAlign: 'middle' }}>{i + 1}. {cat.label}</td>
                <td style={{ border: '1px solid var(--dark)', padding: '10px 12px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
                    {cat.items.length === 0 && <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>항목 없음</span>}
                    {cat.items.map(item => (
                      <label key={item} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={sel.major === cat.label && sel.sub === item}
                          onChange={() => pick(cat.label, item)} style={{ accentColor: 'var(--primary)' }} />
                        {item}
                      </label>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
};

export default RegionResourceCategoryModal;
