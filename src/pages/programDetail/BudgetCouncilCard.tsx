import React from 'react';
import { Paperclip } from 'lucide-react';
import type { Student } from '../../types';
import type { ProgramRecord, CouncilRecord, ExpenseRow, BudgetItem } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import { thLight, tdLight } from './common';
import UnitActivities from './UnitActivities';
import BudgetTab from './BudgetTab';
import type { UnitActivity } from '../../constants/program';

export type ProgramSubTab = 'budget' | 'council' | 'coop' | 'unit';
const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

interface BudgetCouncilCardProps {
  draft: ProgramRecord;
  setExp: (month: string, val: string) => void;
  setExpenses: (rows: ExpenseRow[]) => void;
  budgetItems: BudgetItem[];
  addBudgetItem: (label: string) => Promise<BudgetItem | null>;
  initialBudgetView?: 'month' | 'list';
  budgetNum: number;
  execRate: number;
  balance: number;
  curMonth: string;
  activeSubTab: ProgramSubTab;
  setActiveSubTab: (tab: ProgramSubTab) => void;
  students: Student[];
  councils: CouncilRecord[];
  councilSelectMode: boolean;
  onEnterSelectMode: () => void;
  onCancelSelectMode: () => void;
  selectedCouncilIds: string[];
  toggleCouncilSelect: (id: string) => void;
  handleDeleteSelectedCouncils: () => void;
  handleOpenNewCouncil: (coop: boolean) => void;
  handleOpenEditCouncil: (record: CouncilRecord) => void;
  onAddUnit: (item: UnitActivity) => string | void;
  onRemoveUnit: (id: string) => void;
  hideCouncilTab?: boolean;
}

const BudgetCouncilCard: React.FC<BudgetCouncilCardProps> = ({
  draft, setExp, setExpenses, budgetItems, addBudgetItem, initialBudgetView, budgetNum, execRate, balance, curMonth, activeSubTab, setActiveSubTab,
  students, councils, councilSelectMode, onEnterSelectMode, onCancelSelectMode, selectedCouncilIds, toggleCouncilSelect,
  handleDeleteSelectedCouncils, handleOpenNewCouncil, handleOpenEditCouncil, onAddUnit, onRemoveUnit, hideCouncilTab,
}) => (
  <div id="program-budget-council-print" style={{ background: 'var(--surface)', borderRadius: 'var(--r-12)', padding: 20, flex: '3 1 0' }}>
    <div>
      <div data-tour="program-tabs" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
        {([['budget', '예산'], ['council', '협의회'], ['coop', '공동추진'], ['unit', '단위사업']] as const).filter(([tab]) => !(hideCouncilTab && tab === 'council')).map(([tab, label]) => {
          const active = activeSubTab === tab;
          return (
            <button key={tab} onClick={() => setActiveSubTab(tab)}
              style={{ padding: '8px 14px', fontSize: 13, fontWeight: active ? 700 : 400, cursor: 'pointer', background: 'none', border: 'none', color: active ? 'var(--primary)' : 'var(--text-muted)', borderBottom: active ? '2px solid var(--primary)' : '2px solid transparent', marginBottom: -1, fontFamily: 'inherit' }}>
              {label}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'budget' && (
        <BudgetTab key={draft.id} draft={draft} setExp={setExp} setExpenses={setExpenses} items={budgetItems} addItem={addBudgetItem}
          budgetNum={budgetNum} execRate={execRate} balance={balance} curMonth={curMonth} initialView={initialBudgetView} />
      )}

      {activeSubTab === 'unit' && (
        <UnitActivities items={draft.unitActivities ?? []} onAdd={onAddUnit} onRemove={onRemoveUnit} />
      )}

      {/* 협의회와 공동추진은 같은 양식. 공동추진은 중분류가 '공동추진'인 협의회 기록 */}
      {(activeSubTab === 'council' || activeSubTab === 'coop') && (() => {
        const coop = activeSubTab === 'coop';
        const list = councils.filter(c => (c.minorCategory === '공동추진') === coop);
        const kind = coop ? '공동추진' : '협의회';
        const nameOf = (id: string) => students.find(s => s.id === id)?.name;
        return (
          <div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
              {councilSelectMode ? (
                <>
                  <ActionButton variant="secondary" onClick={onCancelSelectMode}>취소</ActionButton>
                  <ActionButton variant="danger" onClick={handleDeleteSelectedCouncils} disabled={selectedCouncilIds.length === 0}>
                    선택 삭제{selectedCouncilIds.length > 0 ? ` (${selectedCouncilIds.length})` : ''}
                  </ActionButton>
                </>
              ) : (
                <>
                  <ActionButton variant="primary" onClick={() => handleOpenNewCouncil(coop)}>{kind} 추가</ActionButton>
                  <ActionButton variant="secondary" onClick={onEnterSelectMode}>삭제</ActionButton>
                </>
              )}
            </div>
            {/* 좁은 화면(배율 110~125%)에서는 표가 찌그러지지 않고 카드 안에서 가로 스크롤 */}
            <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                {councilSelectMode && <col style={{ width: 36 }} />}
                <col style={{ width: '13%' }} /><col /><col style={{ width: '26%' }} /><col style={{ width: '14%' }} /><col style={{ width: '10%' }} />
              </colgroup>
              <thead>
                <tr>
                  {councilSelectMode && <th style={thLight} />}
                  {['날짜', coop ? '추진내용' : '회의명', '참여자', '장소', '첨부파일'].map(h => (
                    <th key={h} style={thLight}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.length === 0 ? (
                  <tr><td colSpan={councilSelectMode ? 6 : 5} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 {kind}가 없습니다</td></tr>
                ) : (
                  list.map(c => {
                    // 참여자: 성인(교직원 등) + 학생 이름, 예전 기록은 참석자 글자
                    const names = [...c.adultParticipants.map(a => a.name), ...c.participantStudentIds.map(nameOf).filter(Boolean)];
                    const who = names.length ? names.join(', ') : c.participants;
                    return (
                      <tr key={c.id} onClick={() => councilSelectMode ? toggleCouncilSelect(c.id) : handleOpenEditCouncil(c)} style={{ cursor: 'pointer' }}>
                        {councilSelectMode && (
                          <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'center' }}>
                            <input type="checkbox" checked={selectedCouncilIds.includes(c.id)} onChange={() => toggleCouncilSelect(c.id)} onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} />
                          </td>
                        )}
                        <td style={{ ...tdLight, padding: '10px 8px' }}>{c.date}</td>
                        <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'left', ...ellipsis }} title={c.topic}>{c.topic}</td>
                        <td style={{ ...tdLight, padding: '10px 8px', ...ellipsis }} title={who}>{who || '-'}</td>
                        <td style={{ ...tdLight, padding: '10px 8px', ...ellipsis }}>{c.location || '-'}</td>
                        <td style={{ ...tdLight, padding: '10px 8px' }}>
                          {c.files.length ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Paperclip size={11} />{c.files.length}</span> : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>
        );
      })()}
    </div>
  </div>
);

export default BudgetCouncilCard;
