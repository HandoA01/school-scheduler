import React, { useState } from 'react';
import TitleMark, { TitleBar } from '../../components/ui/TitleMark';
import { BarChart3, Plus, X } from 'lucide-react';
import { readData, writeData } from '../../lib/storage';
import { auth } from '../../firebase';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ActionButton from '../../components/ui/ActionButton';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  SUBCATEGORY_COLORS, SUBCATEGORY_DEFAULT_COLOR,
} from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import { cardS, statTh, statTd } from './common';

interface NetworkStatusCardProps {
  records: CouncilRecord[];
  subCategories: CouncilSubCategory[];
  onSubCategoryAdded: (entry: CouncilSubCategory) => void;
  onSubCategoryRemoved: (id: string) => void;
  onSubCategoryUpdated: (entry: CouncilSubCategory) => void;
}

const NetworkStatusCard: React.FC<NetworkStatusCardProps> = ({ records, subCategories, onSubCategoryAdded, onSubCategoryRemoved, onSubCategoryUpdated }) => {
  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const [addSubTarget, setAddSubTarget] = useState<{ major: string; mid: string } | null>(null);
  const [editSub, setEditSub] = useState<CouncilSubCategory | null>(null); // 있으면 추가 대신 기본 참여자·색 수정
  const [newSubLabel, setNewSubLabel] = useState('');
  const [newSubColor, setNewSubColor] = useState('');
  const [newSubParticipants, setNewSubParticipants] = useState<{ name: string; role: string }[]>([]);
  const [newSubNameInput, setNewSubNameInput] = useState('');
  const [newSubRoleInput, setNewSubRoleInput] = useState('');
  const [removeTarget, setRemoveTarget] = useState<CouncilSubCategory | null>(null);

  const curYM = `${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const curMonthLabel = `${new Date().getFullYear()}년 ${new Date().getMonth() + 1}월`;

  const curMonthRecords = records.filter(r => r.date.startsWith(curYM));
  const countFor = (major: string, mid: string) =>
    curMonthRecords.filter(r => r.majorCategory === major && r.minorCategory === mid).length;
  const totalParticipants = curMonthRecords.reduce(
    (s, r) => s + r.participantStudentIds.length + r.adultParticipants.length, 0
  );

  const openAddSub = (major: string, mid: string) => {
    setEditSub(null);
    setAddSubTarget({ major, mid });
    setNewSubLabel('');
    setNewSubColor('');
    setNewSubParticipants([]);
    setNewSubNameInput('');
    setNewSubRoleInput('');
  };
  // 이미 있는 소분류를 누르면 같은 창에서 색·기본 참여자를 고친다.
  // 이름은 지난 회의록이 이름으로 연결돼 있어 바꾸지 않는다.
  const openEditSub = (t: CouncilSubCategory) => {
    setEditSub(t);
    setAddSubTarget({ major: t.majorCategory, mid: t.middleCategory });
    setNewSubLabel(t.label);
    setNewSubColor(t.color === SUBCATEGORY_DEFAULT_COLOR ? '' : t.color);
    setNewSubParticipants(t.defaultParticipants ?? []);
    setNewSubNameInput('');
    setNewSubRoleInput('');
  };
  const saveNewSub = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !addSubTarget || !newSubLabel.trim()) return;
    if (editSub) {
      const updated: CouncilSubCategory = { ...editSub, color: newSubColor || SUBCATEGORY_DEFAULT_COLOR, defaultParticipants: newSubParticipants };
      const all = await readData<CouncilSubCategory>('councilSubCategories.json');
      await writeData('councilSubCategories.json', all.map(s => s.id === updated.id ? updated : s));
      onSubCategoryUpdated(updated);
      setAddSubTarget(null);
      return;
    }
    const entry: CouncilSubCategory = {
      id: `sub-${Date.now()}`, userId: uid,
      majorCategory: addSubTarget.major, middleCategory: addSubTarget.mid,
      label: newSubLabel.trim(), color: newSubColor || SUBCATEGORY_DEFAULT_COLOR,
      defaultParticipants: newSubParticipants,
    };
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', [...all, entry]);
    onSubCategoryAdded(entry);
    setAddSubTarget(null);
  };
  const removeSub = async () => {
    if (!removeTarget) return;
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', all.filter(s => s.id !== removeTarget.id));
    onSubCategoryRemoved(removeTarget.id);
    setRemoveTarget(null);
  };

  return (
    <>
      <div style={{ ...cardS, marginBottom: 16 }}>
        {/* 헤더 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TitleMark icon={
              <BarChart3 size={16} color="var(--text-muted)" />} />
            <div>
              <div style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)' }}>사업 연도별 회의 통계</div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1 }}>최근 1년간 회의 현황을 확인할 수 있습니다.</div>
            </div>
          </div>
          <button onClick={() => setShowTaxonomy(v => !v)}
            style={{ fontSize: 10, color: 'var(--text-muted)', background: 'none', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer' }}>
            {showTaxonomy ? '◂ 통계 보기' : '소분류 관리 ▸'}
          </button>
        </div>

        {showTaxonomy ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10, tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 90 }} /><col style={{ width: 160 }} /><col />
            </colgroup>
            <tbody>
              {COUNCIL_MAJOR_OPTIONS.flatMap(major => {
                const mids = COUNCIL_MIDDLE_OPTIONS[major];
                return mids.map((mid, mi) => {
                  const tags = subCategories.filter(s => s.majorCategory === major && s.middleCategory === mid);
                  return (
                    <tr key={`${major}-${mid}`}>
                      {mi === 0 && (
                        <td rowSpan={mids.length} style={{ width: 90, padding: '10px 8px', border: '1px solid var(--border)', background: 'var(--surface-2)', fontSize: 10, fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', verticalAlign: 'middle' }}>
                          {COUNCIL_MAJOR_LABELS[major]}
                        </td>
                      )}
                      <td style={{ padding: '8px 10px', border: '1px solid var(--border)', background: 'var(--surface-2)', width: 160, position: 'relative' }}>
                        <div style={{ textAlign: 'center' }}>{mid}</div>
                        <button onClick={() => openAddSub(major, mid)} title="소분류 추가"
                          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)', borderRadius: 4, background: 'var(--surface)', cursor: 'pointer', color: 'var(--text-muted)' }}>
                          <Plus size={11} />
                        </button>
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid var(--border)' }}>
                        {tags.length === 0 ? (
                          <span style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>—</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {tags.map(t => (
                              <span key={t.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px 3px 10px', borderRadius: 'var(--r-10)', fontSize: 'var(--fs-8)', fontWeight: 600, background: t.color, color: 'var(--on-primary)' }}>
                                <span onClick={() => openEditSub(t)} title="눌러서 기본 참여자 정하기" style={{ cursor: 'pointer' }}>
                                  {t.label}{t.defaultParticipants?.length ? ` · ${t.defaultParticipants.length}명` : ''}
                                </span>
                                <button onClick={() => setRemoveTarget(t)} title="소분류 삭제"
                                  style={{ display: 'flex', alignItems: 'center', padding: 0, border: 'none', background: 'none', color: 'inherit', cursor: 'pointer' }}>
                                  <X size={10} />
                                </button>
                              </span>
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
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...statTh, width: 110 }} rowSpan={2}>구분</th>
                {COUNCIL_MAJOR_OPTIONS.map(major => (
                  <th key={major} style={statTh} colSpan={COUNCIL_MIDDLE_OPTIONS[major].length}>
                    {COUNCIL_MAJOR_LABELS[major]}
                  </th>
                ))}
                <th style={{ ...statTh, width: 60 }} rowSpan={2}>인원수</th>
                <th style={{ ...statTh, width: 60 }} rowSpan={2}>실적수</th>
              </tr>
              <tr>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <th key={`${major}-${mid}`} style={{ ...statTh, fontSize: 9 }}>{mid}</th>
                )))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...statTd, fontWeight: 600 }}>{curMonthLabel}</td>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <td key={`${major}-${mid}`} style={statTd}>{countFor(major, mid)}</td>
                )))}
                <td style={{ ...statTd, fontWeight: 600, color: 'var(--primary)' }}>{totalParticipants}</td>
                <td style={{ ...statTd, fontWeight: 600, color: 'var(--primary)' }}>{curMonthRecords.length}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog open={!!removeTarget} title="소분류 삭제"
        message={`'${removeTarget?.label ?? ''}' 소분류를 삭제할까요?\n이미 등록된 협의회 기록에는 소분류 이름이 그대로 남습니다.`}
        confirmLabel="삭제" confirmVariant="warning"
        onConfirm={removeSub} onCancel={() => setRemoveTarget(null)} />

      {addSubTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setAddSubTarget(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 14, padding: 28, width: '100%', maxWidth: 760, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}>
            {/* 헤더 */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TitleBar>{editSub ? '소분류 수정' : '소분류 추가'}</TitleBar>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {COUNCIL_MAJOR_LABELS[addSubTarget.major]} &gt; {addSubTarget.mid}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>색상선택</span>
                {SUBCATEGORY_COLORS.map(c => (
                  <button key={c} onClick={() => setNewSubColor(c)}
                    style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: newSubColor === c ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                ))}
                <button onClick={() => setNewSubColor('')}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: SUBCATEGORY_DEFAULT_COLOR, border: newSubColor === '' ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                <ActionButton variant="primary" onClick={saveNewSub} disabled={!newSubLabel.trim()}>저장</ActionButton>
                <ActionButton variant="secondary" onClick={() => setAddSubTarget(null)}>취소</ActionButton>
              </div>
            </div>
            {/* 2열 본문 */}
            <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
              {/* 왼쪽: 소분류 입력 */}
              <div style={{ flex: 1, padding: '10px 14px', borderRight: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6 }}>소분류 (협의회명)</div>
                <input value={newSubLabel} onChange={e => setNewSubLabel(e.target.value)} placeholder="소분류명 입력"
                  autoFocus={!editSub} readOnly={!!editSub} title={editSub ? '이름은 지난 회의록과 이어져 있어 바꿀 수 없어요' : undefined}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', background: 'var(--surface)' }} />
              </div>
              {/* 오른쪽: 참여자 */}
              <div style={{ flex: 1.6, padding: '10px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 2 }}>기본 참여자</div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6 }}>이 협의회로 회의록을 새로 쓰면 성인 참여자로 미리 들어가요.</div>
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <input value={newSubRoleInput} onChange={e => setNewSubRoleInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        const name = newSubNameInput.replace(/,/g, '').trim();
                        const role = newSubRoleInput.replace(/,/g, '').trim();
                        if (name) { setNewSubParticipants(p => [...p, { name, role }]); setNewSubNameInput(''); setNewSubRoleInput(''); }
                      }
                    }}
                    placeholder="직책"
                    style={{ width: 80, flexShrink: 0, padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, outline: 'none', fontFamily: 'inherit', background: 'var(--surface)' }} />
                  <input value={newSubNameInput} onChange={e => setNewSubNameInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        const name = newSubNameInput.replace(/,/g, '').trim();
                        const role = newSubRoleInput.replace(/,/g, '').trim();
                        if (name) { setNewSubParticipants(p => [...p, { name, role }]); setNewSubNameInput(''); setNewSubRoleInput(''); }
                      }
                    }}
                    placeholder="이름"
                    style={{ flex: 1, padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 11, outline: 'none', fontFamily: 'inherit', background: 'var(--surface)' }} />
                  <button onClick={() => {
                    const name = newSubNameInput.replace(/,/g, '').trim();
                    const role = newSubRoleInput.replace(/,/g, '').trim();
                    if (name) { setNewSubParticipants(p => [...p, { name, role }]); setNewSubNameInput(''); setNewSubRoleInput(''); }
                  }}
                    style={{ padding: '6px 12px', border: 'none', borderRadius: 7, background: 'var(--primary)', color: 'white', fontSize: 14, cursor: 'pointer', fontWeight: 700 }}>+</button>
                </div>
                {newSubParticipants.length > 0 && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                    <thead>
                      <tr>
                        {(['순번', '직책', '이름', ''] as const).map((h, i) => (
                          <th key={i} style={{ padding: '4px 6px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, color: 'var(--text-muted)', textAlign: 'center', width: h === '순번' ? 32 : h === '' ? 24 : undefined }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {newSubParticipants.map((p, i) => (
                        <tr key={i}>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center', color: 'var(--text-muted)' }}>{i + 1}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>{p.role}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>{p.name}</td>
                          <td style={{ padding: '4px 6px', border: '1px solid var(--border)', textAlign: 'center' }}>
                            <button onClick={() => setNewSubParticipants(ps => ps.filter((_, j) => j !== i))}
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
      )}
    </>
  );
};

export default NetworkStatusCard;
