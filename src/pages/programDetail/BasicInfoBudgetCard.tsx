import React from 'react';
import { CATEGORIES, DIVISION_OPTIONS } from '../../constants/program';
import type { ProgramRecord } from '../../constants/program';
import CalendarPicker from '../../components/ui/CalendarPicker';
import { inputS, labelS, fieldBox, FillTextarea, Donut, budgetRowLabelS, budgetRowValueS } from './common';
import Select from '../../components/ui/Select';
import { JoinTypeSelect } from '../../components/program/JoinTypeBar';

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
  network?: boolean;
  children?: React.ReactNode;
  budgetLocked?: boolean;  // 추경 기록이 있으면 예산은 예산관리 [추경]에서만 고친다 (여기서 고치면 회차 기록과 어긋난다)
  budgetNotes?: string[];  // 예산 칸 아래 작은 글씨 (본예산·추경, 작년 기록)
}

const BasicInfoBudgetCard: React.FC<BasicInfoBudgetCardProps> = ({ draft, set, handleDivisionChange, welfareCnt, regularCnt, budgetNum, execRate, totalExp, balance, network, children, budgetLocked, budgetNotes }) => (
  // 위 정보 칸 : 아래 탭 칸 = 2 : 3 (ProgramDetail). 칸이 커지면 메모 칸이 늘어난다
  <div id="program-basic-print" style={{ background: 'var(--surface)', borderRadius: 'var(--r-12)', padding: 20, flex: '2 1 0', display: 'flex', flexDirection: 'column' }}>
    {/* 좁아지면 오른쪽 예산 박스가 아래로 내려간다 (화면 배율 110~125%) */}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'stretch', flex: 1 }}>
      <div style={{ flex: '999 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, border: '1px solid var(--border)', borderRadius: 12, padding: 16, flex: 1, minHeight: 0 }}>
          {network ? <>
            {/* 네트워크: 프로그램명 | 년도 | 운영회기 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ ...fieldBox(3), minWidth: 140 }}><label style={labelS}>프로그램 명</label><input value={draft.name} onChange={e => set('name', e.target.value)} style={inputS} /></div>
              <div style={{ ...fieldBox(0.7), minWidth: 70 }}><label style={labelS}>년도</label><input value={draft.year} onChange={e => set('year', e.target.value)} style={inputS} /></div>
              <div style={{ ...fieldBox(), flex: '0 0 70px' }}><label style={labelS}>운영회기</label><input value={draft.operationSessions} onChange={e => set('operationSessions', e.target.value)} style={inputS} /></div>
              <div style={{ ...fieldBox(), flex: '0 0 140px' }}><label style={labelS}>참여 방식</label><JoinTypeSelect value={draft.joinType} studentCount={draft.participantStudentIds.length}
                onChange={(v, clear) => { set('joinType', v); if (clear) set('participantStudentIds', []); }} /></div>
            </div>
            {/* 네트워크: 운영기간 | 메모 */}
            <div style={{ display: 'flex', gap: 16, alignItems: 'stretch' }}>
              <div style={{ ...fieldBox(1), minWidth: 160, flexShrink: 0 }}><label style={labelS}>운영기간</label><CalendarPicker value={draft.operationPeriod} onChange={v => set('operationPeriod', v)} style={inputS} /></div>
              <div style={{ flex: '3 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}><label style={labelS}>메모</label><textarea value={draft.memo} onChange={e => set('memo', e.target.value)} style={{ ...inputS, resize: 'none', flex: 1, minHeight: 0, overflowY: 'hidden' }} /></div>
            </div>
            {children}
          </> : <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ ...fieldBox(3), minWidth: 140 }}><label style={labelS}>프로그램 명</label><input value={draft.name} onChange={e => set('name', e.target.value)} style={inputS} /></div>
              <div style={{ ...fieldBox(1), minWidth: 110 }}><label style={labelS}>구분</label><Select value={CATEGORIES.find(c => c.id === draft.categoryId)?.label ?? ''} onChange={handleDivisionChange} options={DIVISION_OPTIONS.map(o => ({ value: o, label: o }))} /></div>
              <div style={{ ...fieldBox(0.7), minWidth: 70 }}><label style={labelS}>년도</label><input value={draft.year} onChange={e => set('year', e.target.value)} style={inputS} /></div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 24, rowGap: 12 }}>
              <div style={{ ...fieldBox(1.7), minWidth: 190 }}><label style={labelS}>운영기간</label><CalendarPicker value={draft.operationPeriod} onChange={v => set('operationPeriod', v)} style={inputS} /></div>
              <div style={{ ...fieldBox(), flex: '0 0 70px' }}><label style={labelS}>운영회기</label><input value={draft.operationSessions} onChange={e => set('operationSessions', e.target.value)} style={inputS} /></div>
              <div style={{ ...fieldBox(), flex: '0 0 140px' }}><label style={labelS}>참여 방식</label><JoinTypeSelect value={draft.joinType} studentCount={draft.participantStudentIds.length}
                onChange={(v, clear) => { set('joinType', v); if (clear) set('participantStudentIds', []); }} /></div>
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
          </>}
        </div>
      </div>

      <div style={{ flex: `1 0 ${network ? 180 : 260}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: network ? 8 : 14, border: '1px solid var(--border)', borderRadius: 12, padding: network ? 10 : 16 }}>
        <Donut percent={budgetNum > 0 ? execRate : 0} size={network ? 90 : 136} />
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: network ? '5px 10px' : '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>예산</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
              {budgetLocked
                ? <span style={budgetRowValueS} title="추경이 있어 예산관리 [추경]에서 고쳐요">{budgetNum.toLocaleString()}</span>
                : <input value={budgetNum.toLocaleString()} onChange={e => set('budget', e.target.value.replace(/[^0-9]/g, ''))} placeholder="0"
                    style={{ ...budgetRowValueS, border: 'none', outline: 'none', fontFamily: 'inherit', width: 100, textAlign: 'right', padding: 0 }} />}
              <span style={budgetRowValueS}>원</span>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: network ? '5px 10px' : '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>집행액</span>
            <span style={budgetRowValueS}>{totalExp.toLocaleString()}원</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, border: '1px solid var(--border)', borderRadius: 10, padding: network ? '5px 10px' : '10px 14px', background: 'var(--surface)' }}>
            <span style={budgetRowLabelS}>{budgetNum > 0 && balance < 0 ? '초과' : '잔액'}</span>
            <span style={{ ...budgetRowValueS, color: budgetNum > 0 && balance < 0 ? 'var(--danger)' : 'var(--primary)' }}>{(budgetNum > 0 ? Math.abs(balance) : 0).toLocaleString()}원</span>
          </div>
          {budgetNotes?.map(n => <div key={n} style={{ fontSize: 'var(--fs-9)', color: 'var(--text-muted)', lineHeight: 1.5 }}>{n}</div>)}
        </div>
      </div>
    </div>
  </div>
);

export default BasicInfoBudgetCard;
