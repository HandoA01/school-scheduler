import React, { useState } from 'react';
import Modal from '../ui/Modal';
import ActionButton from '../ui/ActionButton';

export interface CategoryGroup { label: string; items: string[]; description?: string }

interface Props {
  categories: CategoryGroup[];
  value: { major: string; sub: string };
  onSave: (v: { major: string; sub: string }) => void;
  onClose: () => void;
}

const ETC_LABEL = '기타 지원';

// 지역 공유자원 표의 "구분" 칸 편집용. WelfareServiceModal과 같은 레이아웃이지만
// 한 행에 대분류·중분류를 하나씩만 두므로 단일 선택(같은 항목 다시 누르면 해제).
const RegionResourceCategoryModal: React.FC<Props> = ({ categories, value, onSave, onClose }) => {
  const [sel, setSel] = useState(value);
  // '기타 지원'의 자유입력 텍스트
  const [etcText, setEtcText] = useState(value.major === ETC_LABEL ? value.sub : '');
  const pick = (major: string, sub: string) =>
    setSel(cur => (cur.major === major && cur.sub === sub ? { major: '', sub: '' } : { major, sub }));

  const handleSave = () => {
    if (sel.major === ETC_LABEL) {
      onSave({ major: ETC_LABEL, sub: etcText.trim() });
    } else {
      onSave(sel);
    }
  };

  return (
    <Modal onClose={onClose} title="구분 선택" maxWidth={700} sizing="max" headerActions={<>
      <ActionButton variant="primary" onClick={handleSave}>저장</ActionButton>
      <ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>
    </>}>
      <div style={{ padding: '0 28px 28px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid var(--dark)' }}>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.label}>
                <td style={{ border: '1px solid var(--dark)', padding: '10px 12px', fontWeight: 700, fontSize: 10.5, width: 120, verticalAlign: 'top', paddingTop: 14 }}>{cat.label}</td>
                <td style={{ border: '1px solid var(--dark)', padding: '10px 12px' }}>
                  {cat.label === ETC_LABEL ? (
                    <div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, cursor: 'pointer', marginBottom: 6 }}>
                        <input type="checkbox" checked={sel.major === ETC_LABEL}
                          onChange={() => setSel(cur => cur.major === ETC_LABEL ? { major: '', sub: '' } : { major: ETC_LABEL, sub: '' })}
                          style={{ accentColor: 'var(--primary)' }} />
                        직접 입력
                      </label>
                      {sel.major === ETC_LABEL && (
                        <input value={etcText} onChange={e => setEtcText(e.target.value)} placeholder="내용 입력"
                          style={{ width: '100%', padding: '5px 8px', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: 10, fontFamily: 'inherit', outline: 'none', background: 'var(--surface)', boxSizing: 'border-box' as const }} />
                      )}
                    </div>
                  ) : (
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
                  )}
                  {cat.description && (
                    <div style={{ marginTop: 6, fontSize: 9, color: 'var(--text-muted)' }}>※{cat.description}</div>
                  )}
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
