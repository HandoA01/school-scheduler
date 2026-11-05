import React from 'react';
import { S1, S2, COUNCIL_MAJOR_COLORS, COUNCIL_MIDDLE_SHORT } from '../../constants/program';
import type { ProgramRecord, CouncilRecord } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import { thLight, tdLight } from './common';

interface BudgetCouncilCardProps {
  draft: ProgramRecord;
  setExp: (month: string, val: string) => void;
  budgetNum: number;
  execRate: number;
  balance: number;
  curMonth: string;
  activeSubTab: 'budget' | 'council' | 'coop';
  setActiveSubTab: (tab: 'budget' | 'council' | 'coop') => void;
  councils: CouncilRecord[];
  councilSelectMode: boolean;
  onEnterSelectMode: () => void;
  onCancelSelectMode: () => void;
  selectedCouncilIds: string[];
  toggleCouncilSelect: (id: string) => void;
  handleDeleteSelectedCouncils: () => void;
  handleOpenNewCouncil: () => void;
  handleOpenEditCouncil: (record: CouncilRecord) => void;
}

const BudgetCouncilCard: React.FC<BudgetCouncilCardProps> = ({
  draft, setExp, budgetNum, execRate, balance, curMonth, activeSubTab, setActiveSubTab,
  councils, councilSelectMode, onEnterSelectMode, onCancelSelectMode, selectedCouncilIds, toggleCouncilSelect,
  handleDeleteSelectedCouncils, handleOpenNewCouncil, handleOpenEditCouncil,
}) => (
  <div id="program-budget-council-print" style={{ background: 'var(--surface)', borderRadius: 12, padding: 20 }}>
    <div>
      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
        {([['budget', '예산'], ['council', '협의회'], ['coop', '공동추진']] as const).map(([tab, label]) => {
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
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 8, fontSize: 10.5, color: 'var(--text)' }}>
              집행률&nbsp;<strong style={{ fontSize: 12, color: '#16a34a' }}>{budgetNum > 0 ? `${execRate}%` : '-'}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1px solid var(--border)', background: 'var(--surface)', borderRadius: 8, fontSize: 10.5, color: 'var(--text)' }}>
              잔액&nbsp;<strong style={{ fontSize: 12, color: 'var(--primary)' }}>{budgetNum > 0 ? balance.toLocaleString() : '-'}</strong>
            </span>
          </div>
          {[{ label: '1학기', months: S1 }, { label: '2학기', months: S2 }].map(({ label, months }) => (
            <table key={label} style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 6 }}>
              <tbody>
                <tr>
                  <td style={{ ...thLight, width: 60 }}>{label}</td>
                  {months.map(m => <td key={m} style={thLight}>{m}월</td>)}
                </tr>
                <tr>
                  <td style={{ ...tdLight, background: 'var(--surface-2)' }} />
                  {months.map(m => (
                    <td key={m} style={{ ...tdLight, background: m === curMonth ? 'var(--primary-tint)' : 'var(--surface)' }}>
                      <input value={draft.monthlyExpenses[m] ? Number(draft.monthlyExpenses[m]).toLocaleString() : ''} onChange={e => setExp(m, e.target.value.replace(/[^0-9]/g, ''))}
                        style={{ width: '100%', border: 'none', background: 'transparent', fontSize: 12, fontWeight: 700, textAlign: 'center', outline: 'none', fontFamily: 'inherit', color: 'var(--text)', padding: '20px 4px', boxSizing: 'border-box' }} placeholder="0" />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          ))}
        </div>
      )}

      {activeSubTab === 'coop' && (
        <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
          공동추진 기능은 준비 중입니다.
        </div>
      )}

      {activeSubTab === 'council' && (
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
                <ActionButton variant="primary" onClick={handleOpenNewCouncil}>협의회 추가</ActionButton>
                <ActionButton variant="secondary" onClick={onEnterSelectMode}>삭제</ActionButton>
              </>
            )}
          </div>
          {/* 좁은 화면(배율 110~125%)에서는 표가 찌그러지지 않고 카드 안에서 가로 스크롤 */}
          <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              {councilSelectMode && <col style={{ width: 36 }} />}
              <col style={{ width: '13%' }} /><col style={{ width: '10%' }} /><col style={{ width: '14%' }} /><col style={{ width: '13%' }} />
              <col /><col style={{ width: '14%' }} /><col style={{ width: '13%' }} />
            </colgroup>
            <thead>
              <tr>
                {councilSelectMode && <th style={thLight} />}
                {['날짜', '대분류', '중분류', '소분류', '회의 주제', '참여인원', '장소'].map(h => (
                  <th key={h} style={thLight}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {councils.length === 0 ? (
                <tr><td colSpan={councilSelectMode ? 8 : 7} style={{ ...tdLight, padding: '28px 0', color: 'var(--text-muted)' }}>등록된 협의회가 없습니다</td></tr>
              ) : (
                councils.map(c => {
                  const majorColor = COUNCIL_MAJOR_COLORS[c.majorCategory] ?? { bg: 'var(--gray-100)', color: 'var(--text-muted)' };
                  const participantCount = c.participants.split(/[,、\s]+/).filter(Boolean).length;
                  return (
                    <tr key={c.id} onClick={() => councilSelectMode ? toggleCouncilSelect(c.id) : handleOpenEditCouncil(c)} style={{ cursor: 'pointer' }}>
                      {councilSelectMode && (
                        <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'center' }}>
                          <input type="checkbox" checked={selectedCouncilIds.includes(c.id)} onChange={() => toggleCouncilSelect(c.id)} onClick={e => e.stopPropagation()} style={{ accentColor: 'var(--primary)' }} />
                        </td>
                      )}
                      <td style={{ ...tdLight, padding: '10px 8px' }}>{c.date}</td>
                      <td style={{ ...tdLight, padding: '10px 8px' }}>
                        <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: majorColor.color, color: 'var(--on-primary)' }}>{c.majorCategory}</span>
                      </td>
                      <td style={{ ...tdLight, padding: '10px 8px' }}>
                        {c.minorCategory && (
                          <span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: 'var(--surface)', border: `1px solid ${majorColor.color}`, color: majorColor.color }}>
                            {COUNCIL_MIDDLE_SHORT[c.minorCategory] ?? c.minorCategory}
                          </span>
                        )}
                      </td>
                      <td style={{ ...tdLight, padding: '10px 8px' }}>{c.subCategory}</td>
                      <td style={{ ...tdLight, padding: '10px 8px', textAlign: 'left' }}>{c.topic}</td>
                      <td style={{ ...tdLight, padding: '10px 8px' }}>{participantCount > 0 ? `${participantCount}명` : '-'}</td>
                      <td style={{ ...tdLight, padding: '10px 8px' }}>{c.location || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  </div>
);

export default BudgetCouncilCard;
