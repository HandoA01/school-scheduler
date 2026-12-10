import React, { useState } from 'react';
import { TitleBar } from '../../components/ui/TitleMark';
import { Plus, X } from 'lucide-react';
import { readData, writeData } from '../../lib/storage';
import { auth } from '../../firebase';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  SUBCATEGORY_COLORS, SUBCATEGORY_DEFAULT_COLOR,
} from '../../constants/program';
import type { CouncilSubCategory } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';

interface Props {
  subCategories: CouncilSubCategory[];
  onSelect: (sub: CouncilSubCategory) => void;
  onClose: () => void;
  onSubCategoryAdded: (entry: CouncilSubCategory) => void;
  inline?: boolean; // true면 팝업이 아니라 페이지 안 카드로 그린다(협의회 페이지)
  selected?: { major: string; mid: string; sub: string }; // inline일 때 지금 고른 소분류를 진하게
}

const CouncilCategoryModal: React.FC<Props> = ({ subCategories, onSelect, onClose, onSubCategoryAdded, inline, selected }) => {
  const [addTarget, setAddTarget] = useState<{ major: string; mid: string } | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newParticipants, setNewParticipants] = useState<{ name: string; role: string }[]>([]);
  const [newNameInput, setNewNameInput] = useState('');
  const [newRoleInput, setNewRoleInput] = useState('');

  const openAdd = (major: string, mid: string) => {
    setAddTarget({ major, mid });
    setNewLabel('');
    setNewColor('');
    setNewParticipants([]);
    setNewNameInput('');
    setNewRoleInput('');
  };

  const addParticipant = () => {
    const name = newNameInput.replace(/,/g, '').trim();
    const role = newRoleInput.replace(/,/g, '').trim();
    if (!name) return;
    setNewParticipants(p => [...p, { name, role }]);
    setNewNameInput('');
    setNewRoleInput('');
  };

  const saveNewSub = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !addTarget || !newLabel.trim()) return;
    const entry: CouncilSubCategory = {
      id: `sub-${Date.now()}`, userId: uid,
      majorCategory: addTarget.major, middleCategory: addTarget.mid,
      label: newLabel.trim(), color: newColor || SUBCATEGORY_DEFAULT_COLOR,
      defaultParticipants: newParticipants,
    };
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', [...all, entry]);
    onSubCategoryAdded(entry);
    setAddTarget(null);
  };

  const isOn = (major: string, mid: string, label: string) =>
    !!selected && selected.major === major && selected.mid === mid && selected.sub === label;

  const table = (
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <tbody>
          {COUNCIL_MAJOR_OPTIONS.flatMap(major => {
            const mids = COUNCIL_MIDDLE_OPTIONS[major];
            return mids.map((mid, mi) => {
              const tags = subCategories.filter(s => s.majorCategory === major && s.middleCategory === mid);
              return (
                <tr key={`${major}-${mid}`}>
                  {mi === 0 && (
                    <td rowSpan={mids.length} style={{ width: 90, padding: '10px 8px', border: '1px solid var(--border)', background: 'var(--surface-2)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', verticalAlign: 'middle', fontSize: 11 }}>
                      {COUNCIL_MAJOR_LABELS[major]}
                    </td>
                  )}
                  <td style={{ padding: '8px 10px', border: '1px solid var(--border)', background: 'var(--surface-2)', width: 140, position: 'relative' }}>
                    <div style={{ textAlign: 'center', fontSize: 11 }}>{mid}</div>
                    <button onClick={() => openAdd(major, mid)} title="소분류 추가"
                      style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}>
                      <Plus size={11} />
                    </button>
                  </td>
                  <td style={{ padding: '8px 10px', border: '1px solid var(--border)' }}>
                    {tags.length === 0 ? (
                      <span style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>—</span>
                    ) : (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {tags.map(t => (
                          <button key={t.id} onClick={() => { onSelect(t); if (!inline) onClose(); }}
                            style={{ padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: t.color, color: 'white', border: 'none', cursor: 'pointer', ...(isOn(major, mid, t.label) ? { outline: '2px solid var(--dark)', outlineOffset: 1 } : {}) }}>
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            });
          })}
        </tbody>
      </table>
  );

  const addPopup = addTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setAddTarget(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 14, padding: 28, width: '100%', maxWidth: 760, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TitleBar>소분류 추가</TitleBar>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {COUNCIL_MAJOR_LABELS[addTarget.major]} &gt; {addTarget.mid}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>색상선택</span>
                {SUBCATEGORY_COLORS.map(c => (
                  <button key={c} onClick={() => setNewColor(c)}
                    style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: newColor === c ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                ))}
                <button onClick={() => setNewColor('')}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: SUBCATEGORY_DEFAULT_COLOR, border: newColor === '' ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                <ActionButton variant="primary" onClick={saveNewSub} disabled={!newLabel.trim()}>저장</ActionButton>
                <ActionButton variant="secondary" onClick={() => setAddTarget(null)}>취소</ActionButton>
              </div>
            </div>
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
              {/* 소분류명 */}
              <div style={{ flex: 1, padding: '10px 14px', borderRight: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6 }}>소분류 (협의회명)</div>
                <input value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="소분류명 입력"
                  autoFocus
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', background: 'var(--surface)' }} />
              </div>
              {/* 참여자 */}
              <div style={{ flex: 1.6, padding: '10px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6 }}>참여자</div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <input value={newRoleInput} onChange={e => setNewRoleInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addParticipant(); }}
                    placeholder="직책"
                    style={{ width: 80, flexShrink: 0, padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, outline: 'none', fontFamily: 'inherit', background: 'var(--surface)' }} />
                  <input value={newNameInput} onChange={e => setNewNameInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addParticipant(); }}
                    placeholder="이름"
                    style={{ flex: 1, padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, outline: 'none', fontFamily: 'inherit', background: 'var(--surface)' }} />
                  <button onClick={addParticipant}
                    style={{ padding: '6px 12px', border: 'none', borderRadius: 7, background: 'var(--primary)', color: 'white', fontSize: 14, cursor: 'pointer', fontWeight: 700 }}>+</button>
                </div>
                {newParticipants.length > 0 && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                    <thead>
                      <tr>
                        {(['순번', '직책', '이름', ''] as const).map((h, i) => (
                          <th key={i} style={{ padding: '4px 6px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', width: h === '순번' ? 32 : h === '' ? 24 : undefined }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {newParticipants.map((p, i) => (
                        <tr key={i}>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center', color: 'var(--text-muted)' }}>{i + 1}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>{p.role}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>{p.name}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>
                            <button onClick={() => setNewParticipants(ps => ps.filter((_, j) => j !== i))}
                              style={{ display: 'flex', border: 'none', background: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-muted)', margin: '0 auto' }}>
                              <X size={11} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
  );

  if (inline) {
    return (
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, var(--r-12))', boxShadow: 'var(--shadow-card, none)', padding: 'var(--sp-14)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', marginBottom: 'var(--sp-10)' }}>
          <TitleBar>회의구분 선택</TitleBar>
          <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>소분류를 누르면 회의록의 회의구분이 정해져요. + 로 소분류를 추가해요.</span>
        </div>
        {table}
        {addPopup}
      </div>
    );
  }

  return (
    <>
      {/* 협의회 선택창 */}
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        onClick={onClose}>
        <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 14, padding: 24, width: '100%', maxWidth: 680, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TitleBar>협의회 선택</TitleBar>
            </div>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}>
              <X size={18} />
            </button>
          </div>
          {table}
        </div>
      </div>


      {addPopup}
    </>
  );
};

export default CouncilCategoryModal;
