import React from 'react';
import { Paperclip } from 'lucide-react';
import { S1, S2 } from '../../constants/program';
import type { Student } from '../../types';
import type { ProgramRecord, CouncilRecord } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import { thLight, tdLight } from './common';
import UnitActivities from './UnitActivities';
import type { UnitActivity } from '../../constants/program';

export type ProgramSubTab = 'budget' | 'council' | 'coop' | 'unit';
const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

interface BudgetCouncilCardProps {
  draft: ProgramRecord;
  setExp: (month: string, val: string) => void;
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
  /** 맞춤형 통합사례관리·네트워크: 협의회·공동추진·단위사업은 아래 전용 화면에서 하므로 예산 탭만 */
  budgetOnly?: boolean;
}

const BudgetCouncilCard: React.FC<BudgetCouncilCardProps> = ({
  draft, setExp, budgetNum, execRate, balance, curMonth, activeSubTab, setActiveSubTab,
  students, councils, councilSelectMode, onEnterSelectMode, onCancelSelectMode, selectedCouncilIds, toggleCouncilSelect,
  handleDeleteSelectedCouncils, handleOpenNewCouncil, handleOpenEditCouncil, onAddUnit, onRemoveUnit, budgetOnly,
}) => (
  <div id="program-budget-council-print" style={{ background: 'var(--surface)', borderRadius: 'var(--r-12)', padding: 20, flex: '3 1 0' }}>
    <div>
      <div data-tour="program-tabs" style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
        {([['budget', '예산'], ['council', '협의회'], ['coop', '공동추진'], ['unit', '단위사업']] as const).filter(([tab]) => !budgetOnly || tab === 'budget').map(([tab, label]) => {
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
