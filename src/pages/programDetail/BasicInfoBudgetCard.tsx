import React from 'react';
import { CATEGORIES, DIVISION_OPTIONS } from '../../constants/program';
import type { ProgramRecord } from '../../constants/program';
import CalendarPicker from '../../components/ui/CalendarPicker';
import { inputS, labelS, fieldBox, FillTextarea, Donut, budgetRowLabelS, budgetRowValueS } from './common';

interface BasicInfoBudgetCardProps {
  draft: ProgramRecord;
  set: <K extends keyof ProgramRecord>(key: K, value: ProgramRecord[K]) => void;
  handleDivisionChange: (label: string) => void;
  welfareCnt: number;
  regularCnt: number;
  budgetNum: number;
  execRate: number;
  totalExp: number;
  balance: number;
}

const BasicInfoBudgetCard: React.FC<BasicInfoBudgetCardProps> = ({ draft, set, handleDivisionChange, welfareCnt, regularCnt, budgetNum, execRate, totalExp, balance }) => (
  <div id="program-basic-print" style={{ background: 'var(--surface)', borderRadius: 12, padding: 20 }}>
    {/* 좁아지면 오른쪽 예산 박스가 아래로 내려간다 (화면 배율 110~125%) */}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'stretch' }}>
      <div style={{ flex: '999 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>프로그램 기본 정보</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, border: '1px solid var(--border)', borderRadius: 12, padding: 16, flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ ...fieldBox(3), minWidth: 140 }}><label style={labelS}>프로그램 명</label><input value={draft.name} onChange={e => set('name', e.target.value)} style={inputS} /></div>
            <div style={{ ...fieldBox(1), minWidth: 110 }}><label style={labelS}>구분</label><select value={CATEGORIES.find(c => c.id === draft.categoryId)?.label ?? ''} onChange={e => handleDivisionChange(e.target.value)} style={{ ...inputS, cursor: 'pointer' }}>{DIVISION_OPTIONS.map(o => <option key={o}>{o}</option>)}</select></div>
            <div style={{ ...fieldBox(0.7), minWidth: 70 }}><label style={labelS}>년도</label><input value={draft.year} onChange={e => set('year', e.target.value)} style={inputS} /></div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 12 }}>
            <div style={{ ...fieldBox(1.7), minWidth: 190 }}><label style={labelS}>운영기간</label><CalendarPicker value={draft.operationPeriod} onChange={v => set('operationPeriod', v)} style={inputS} /></div>
            <div style={{ ...fieldBox(), flex: '0 0 70px' }}><label style={labelS}>운영회기</label><input value={draft.operationSessions} onChange={e => set('operationSessions', e.target.value)} style={inputS} /></div>
            <div style={{ ...fieldBox(2.6), minWidth: 190 }}>
              <label style={labelS}>참여인원(실인원)</label>
              <div style={{ display: 'flex', gap: 8, minWidth: 0 }}>
                {[['대상', welfareCnt], ['일반', regularCnt], ['성인', draft.adultParticipants.length]].map(([lbl, n]) => (
                  <div key={lbl as string} style={{ flex: '0 1 72px', minWidth: 56, textAlign: 'center', padding: '8px 2px', border: '1px solid var(--border)', borderRadius: 7 }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lbl}</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{n}명</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div style={{ ...fieldBox(), minHeight: 90, maxWidth: '92%' }}><label style={labelS}>메모</label><FillTextarea value={draft.memo} onChange={v => set('memo', v)} /></div>
        </div>
      </div>

      <div style={{ flex: '1 0 260px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
        <Donut percent={budgetNum > 0 ? execRate : 0} />
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>예산</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
              <input value={budgetNum.toLocaleString()} onChange={e => set('budget', e.target.value.replace(/[^0-9]/g, ''))} placeholder="0"
                style={{ ...budgetRowValueS, border: 'none', outline: 'none', fontFamily: 'inherit', width: 100, textAlign: 'right', padding: 0 }} />
              <span style={budgetRowValueS}>원</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>집행액</span>
            <span style={budgetRowValueS}>{totalExp.toLocaleString()}원</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>잔액</span>
            <span style={{ ...budgetRowValueS, color: 'var(--primary)' }}>{(budgetNum > 0 ? balance : 0).toLocaleString()}원</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default BasicInfoBudgetCard;
