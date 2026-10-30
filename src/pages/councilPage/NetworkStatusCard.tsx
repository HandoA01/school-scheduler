import React, { useState } from 'react';
import { Search, Plus, X } from 'lucide-react';
import { readData, writeData } from '../../lib/storage';
import { auth } from '../../firebase';
import LabelBox from '../../components/ui/LabelBox';
import CalendarPicker from '../../components/ui/CalendarPicker';
import ActionButton from '../../components/ui/ActionButton';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { CheckBtn } from '../../components/search/SearchControls';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS,
  SUBCATEGORY_COLORS, SUBCATEGORY_DEFAULT_COLOR,
} from '../../constants/program';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import { cardS, statTh, statTd, inputS, BlueBar } from './common';

interface NetworkStatusCardProps {
  records: CouncilRecord[];
  subCategories: CouncilSubCategory[];
  onSubCategoryAdded: (entry: CouncilSubCategory) => void;
  onSubCategoryRemoved: (id: string) => void;
  periodRange: string;
  setPeriodRange: (v: string) => void;
  typeFilter: Record<string, boolean>;
  setTypeFilter: (fn: (prev: Record<string, boolean>) => Record<string, boolean>) => void;
  onSearch: () => void;
}

const NetworkStatusCard: React.FC<NetworkStatusCardProps> = ({ records, subCategories, onSubCategoryAdded, onSubCategoryRemoved, periodRange, setPeriodRange, typeFilter, setTypeFilter, onSearch }) => {
  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const [addSubTarget, setAddSubTarget] = useState<{ major: string; mid: string } | null>(null);
  const [newSubLabel, setNewSubLabel] = useState('');
  const [newSubColor, setNewSubColor] = useState('');
  const [removeTarget, setRemoveTarget] = useState<CouncilSubCategory | null>(null);

  const curYM = `${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const curMonthLabel = `${new Date().getMonth() + 1}월`;
  const countFor = (major: string, mid: string) =>
    records.filter(r => r.majorCategory === major && r.minorCategory === mid && r.date.startsWith(curYM)).length;

  const openAddSub = (major: string, mid: string) => {
    setAddSubTarget({ major, mid });
    setNewSubLabel('');
    setNewSubColor('');
  };
  const saveNewSub = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !addSubTarget || !newSubLabel.trim()) return;
    const entry: CouncilSubCategory = {
      id: `sub-${Date.now()}`, userId: uid,
      majorCategory: addSubTarget.major, middleCategory: addSubTarget.mid,
      label: newSubLabel.trim(), color: newSubColor || SUBCATEGORY_DEFAULT_COLOR,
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
      <div style={{ ...cardS, marginTop: 16, marginBottom: 16 }}>
        <div onClick={() => setShowTaxonomy(v => !v)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{showTaxonomy ? '소분류 관리' : '이번 달 네트워크 실적 (자동 집계)'}</span>
            {!showTaxonomy && <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>협의회를 등록하면 자동으로 세어집니다</span>}
          </div>
          <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{showTaxonomy ? '◂ 실적 현황 보기' : '소분류 관리 ▸'}</span>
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
                                {t.label}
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
                <th style={{ ...statTh, width: 70 }} rowSpan={2}>구분</th>
                {COUNCIL_MAJOR_OPTIONS.map(major => (
                  <th key={major} style={statTh} colSpan={COUNCIL_MIDDLE_OPTIONS[major].length}>{COUNCIL_MAJOR_LABELS[major]}</th>
                ))}
              </tr>
              <tr>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <th key={`${major}-${mid}`} style={statTh}>{mid}</th>
                )))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...statTd, fontWeight: 600 }}>{curMonthLabel}</td>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <td key={`${major}-${mid}`} style={statTd}>{countFor(major, mid)}</td>
                )))}
              </tr>
            </tbody>
          </table>
        )}

        <div style={{ height: 1, background: 'var(--border)', margin: '18px 0 16px' }} />

        <BlueBar title="네트워크 검색" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <LabelBox>기간</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 320px' }}>
            <CalendarPicker split value={periodRange} onChange={setPeriodRange} style={{ ...inputS, fontSize: 10 }} />
          </div>
          <div style={{ width: 284, flexShrink: 0 }} />
          <LabelBox width={90}>네트워크 유형</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {COUNCIL_MAJOR_OPTIONS.map(major => (
              <CheckBtn key={major} active={typeFilter[major]} onClick={() => setTypeFilter(prev => ({ ...prev, [major]: !prev[major] }))}>
                {COUNCIL_MAJOR_LABELS[major]}
              </CheckBtn>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <ActionButton variant="primary" onClick={onSearch}><Search size={13} /> 조회</ActionButton>
        </div>
      </div>

      <ConfirmDialog open={!!removeTarget} title="소분류 삭제"
        message={`'${removeTarget?.label ?? ''}' 소분류를 삭제할까요?
이미 등록된 협의회 기록에는 소분류 이름이 그대로 남습니다.`}
        confirmLabel="삭제" confirmVariant="warning"
        onConfirm={removeSub} onCancel={() => setRemoveTarget(null)} />

      {addSubTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setAddSubTarget(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 14, padding: 32, width: '100%', maxWidth: 920, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 5, height: 22, background: 'var(--primary)', borderRadius: 2 }} />
                <span style={{ fontWeight: 700, fontSize: 17 }}>소분류 추가</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>색상선택</span>
                {SUBCATEGORY_COLORS.map(c => (
                  <button key={c} onClick={() => setNewSubColor(c)}
                    style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: newSubColor === c ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                ))}
                <button key="default" onClick={() => setNewSubColor('')}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: SUBCATEGORY_DEFAULT_COLOR, border: newSubColor === '' ? '2.5px solid var(--dark)' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                <ActionButton variant="primary" onClick={saveNewSub} disabled={!newSubLabel.trim()}>저장</ActionButton>
                <ActionButton variant="secondary" onClick={() => setAddSubTarget(null)}>취소</ActionButton>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <tbody>
                <tr>
                  <td style={{ padding: '16px 14px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 90 }}>대분류</td>
                  <td style={{ padding: '16px 14px', border: '1px solid var(--border)', background: 'var(--surface)', textAlign: 'center', width: 120 }}>{COUNCIL_MAJOR_LABELS[addSubTarget.major]}</td>
                  <td style={{ padding: '16px 14px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 90 }}>중분류</td>
                  <td style={{ padding: '16px 14px', border: '1px solid var(--border)', background: 'var(--surface)', textAlign: 'center', width: 170 }}>{addSubTarget.mid}</td>
                  <td style={{ padding: '16px 14px', border: '1px solid var(--border)', background: 'var(--surface-th)', fontWeight: 600, color: 'var(--gray-700)', textAlign: 'center', width: 180, whiteSpace: 'nowrap' }}>소분류 (협의회명)</td>
                  <td style={{ padding: '6px 14px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
                    <input value={newSubLabel} onChange={e => setNewSubLabel(e.target.value)} placeholder="입력"
                      style={{ width: '100%', padding: '8px 0', border: 'none', outline: 'none', fontSize: 13, fontFamily: 'inherit', background: 'transparent', textAlign: 'center' }} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
};

export default NetworkStatusCard;
