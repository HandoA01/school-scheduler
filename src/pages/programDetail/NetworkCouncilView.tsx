import React, { useEffect, useState } from 'react';
import { readData, writeData, saveAttachment, openAttachment } from '../../lib/storage';
import { auth } from '../../firebase';
import type { Student } from '../../types';
import type { CouncilRecord, CouncilSubCategory } from '../../constants/program';
import { EMPTY_COUNCIL, subDefaultAdults } from '../../constants/program';
import CouncilFormCard from '../councilPage/CouncilFormCard';
import CouncilCategoryModal from '../councilPage/CouncilCategoryModal';
import ActionButton from '../../components/ui/ActionButton';
import { listTh, listTd } from '../councilPage/common';

interface Props {
  councils: CouncilRecord[];
  students: Student[];
  programId: string;
  onSave: (record: CouncilRecord) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const NetworkCouncilView: React.FC<Props> = ({ councils, students, programId, onSave, onDelete }) => {
  const [subCategories, setSubCategories] = useState<CouncilSubCategory[]>([]);
  const [draft, setDraft] = useState<CouncilRecord | null>(
    councils.length > 0 ? { ...councils[0] } : null
  );
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    readData<CouncilSubCategory>('councilSubCategories.json')
      .then(all => setSubCategories(all.filter(s => s.userId === uid)));
  }, []);

  useEffect(() => {
    if (!draft && councils.length > 0) setDraft({ ...councils[0] });
  }, [councils]);

  const set = <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) =>
    setDraft(prev => prev ? { ...prev, [key]: value } : prev);

  const handleNew = () =>
    setDraft({ id: `council-${Date.now()}`, ...EMPTY_COUNCIL(), programId });

  const handleSave = async () => { if (draft) await onSave(draft); };

  const handleDelete = async () => {
    if (!draft) return;
    const id = draft.id;
    await onDelete(id);
    const remaining = councils.filter(c => c.id !== id);
    setDraft(remaining.length ? { ...remaining[0] } : null);
  };

  const handleFilesAdded = async (fileList: FileList | null) => {
    if (!fileList || !draft) return;
    const files = [...(draft.files ?? [])];
    for (const f of Array.from(fileList)) {
      const p = (f as any).path;
      if (!p) continue;
      const saved = await saveAttachment(p);
      if (saved) files.push({ id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath });
    }
    setDraft(prev => prev ? { ...prev, files } : prev);
  };

  const handleRemoveFile = (id: string) =>
    setDraft(prev => prev ? { ...prev, files: (prev.files ?? []).filter(f => f.id !== id) } : prev);

  const handleCategorySelect = (sub: CouncilSubCategory) => {
    setDraft(prev => prev ? {
      ...prev,
      majorCategory: sub.majorCategory,
      minorCategory: sub.middleCategory,
      subCategory: sub.label,
      adultParticipants: prev.adultParticipants.length === 0 ? subDefaultAdults(sub) : prev.adultParticipants,
    } : prev);
    setShowCategoryModal(false);
  };

  const handleSubCategoryAdded = async (entry: CouncilSubCategory) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', [...all, { ...entry, userId: uid }]);
    setSubCategories(prev => [...prev, entry]);
  };

  const isExisting = councils.some(c => c.id === draft?.id);
  const sorted = [...councils].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div style={{ display: 'flex', background: 'var(--surface)', borderRadius: 'var(--r-12)', overflow: 'hidden' }}>
      {/* 왼쪽: 목록 */}
      <div style={{ width: 280, flexShrink: 0, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--border)', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)', borderLeft: '3px solid var(--primary)', paddingLeft: 8 }}>협의회</span>
          <ActionButton variant="primary" onClick={handleNew}>협의회 추가</ActionButton>
        </div>
        <div style={{ padding: '0 8px' }}>
          {sorted.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>등록된 협의회가 없습니다</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={listTh}>날짜</th>
                  <th style={{ ...listTh, textAlign: 'left' }}>회의명</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(c => (
                  <tr key={c.id} onClick={() => setDraft({ ...c })}
                    style={{ cursor: 'pointer', background: draft?.id === c.id ? 'var(--primary-bg, #EEF3FF)' : undefined }}>
                    <td style={{ ...listTd, whiteSpace: 'nowrap', width: 90 }}>{c.date.replace(/-/g, '.')}</td>
                    <td style={{ ...listTd, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>{c.topic || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 오른쪽: 상세 */}
      {draft ? (
        <CouncilFormCard
          selected={draft}
          subCategories={subCategories}
          set={set}
          onFilesAdded={handleFilesAdded}
          removeFile={handleRemoveFile}
          onOpenFile={storedPath => openAttachment(storedPath)}
          onOpenCategoryModal={() => setShowCategoryModal(true)}
          actions={
            <div style={{ display: 'flex', gap: 6 }}>
              <ActionButton variant="primary" onClick={handleSave}>저장</ActionButton>
              {isExisting && <ActionButton variant="danger" onClick={handleDelete}>삭제</ActionButton>}
            </div>
          }
        />
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
          왼쪽에서 협의회를 선택하거나 추가해주세요
        </div>
      )}

      {showCategoryModal && (
        <CouncilCategoryModal
          subCategories={subCategories}
          onSelect={handleCategorySelect}
          onClose={() => setShowCategoryModal(false)}
          onSubCategoryAdded={handleSubCategoryAdded}
        />
      )}
    </div>
  );
};

export default NetworkCouncilView;
