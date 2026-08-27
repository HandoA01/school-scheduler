import React from 'react';
import { User } from 'lucide-react';
import type { Student } from '../../types';
import type { AdultParticipant } from '../../constants/program';
import { isWelfare } from '../../constants/program';
import ActionButton from '../../components/ActionButton';
import RemoveButton from '../../components/RemoveButton';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import type { FullStudent } from '../../pages/studentDetail/common';
import { inputS } from './common';

interface CouncilParticipantsPanelProps {
  showSaveDelete: boolean;
  isExisting: boolean;
  onSave: () => void;
  onDelete: () => void;
  welfareCnt: number;
  regularCnt: number;
  participants: Student[];
  editParticipants: boolean;
  onToggleEditParticipants: () => void;
  participantView: 'student' | 'adult';
  onToggleParticipantView: () => void;
  allStudents: Student[];
  activeStudentIds: string[];
  addParticipant: (id: string) => void;
  removeParticipant: (id: string) => void;
  onStudentCreated?: (s: FullStudent) => void;
  activeAdults: AdultParticipant[];
  adultNameInput: string;
  onAdultNameInputChange: (v: string) => void;
  handleAddAdult: () => void;
  handleRemoveAdult: (id: string) => void;
}

const CouncilParticipantsPanel: React.FC<CouncilParticipantsPanelProps> = ({
  showSaveDelete, isExisting, onSave, onDelete, welfareCnt, regularCnt, participants,
  editParticipants, onToggleEditParticipants, participantView, onToggleParticipantView,
  allStudents, activeStudentIds, addParticipant, removeParticipant, onStudentCreated,
  activeAdults, adultNameInput, onAdultNameInputChange, handleAddAdult, handleRemoveAdult,
}) => (
  <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
    {showSaveDelete && (
      <div style={{ display: 'flex', gap: 8 }}>
        <ActionButton variant="primary" onClick={onSave} style={{ flex: 1 }}>저장</ActionButton>
        {isExisting && (
          <ActionButton variant="danger" onClick={onDelete} style={{ flex: 1 }}>삭제</ActionButton>
        )}
      </div>
    )}

    <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, background: '#fff', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
        <ActionButton variant="secondary" onClick={onToggleEditParticipants}
          style={editParticipants ? { background: '#EBF2FF', color: '#2A6EF0', border: '1px solid #2A6EF0' } : undefined}>
          <User size={12} />수정
        </ActionButton>
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>대상 {welfareCnt}명 · 일반 {regularCnt}명</div>

      <div onClick={onToggleParticipantView}
        style={{ display: 'flex', background: '#F4F6FA', borderRadius: 8, padding: 2, marginBottom: 10, cursor: 'pointer' }}>
        {([['adult', '성인'], ['student', '학생']] as const).map(([v, lbl]) => (
          <div key={v}
            style={{ flex: 1, padding: '5px 0', fontSize: 14, fontWeight: participantView === v ? 700 : 400, borderRadius: 6, textAlign: 'center', fontFamily: 'inherit', background: participantView === v ? '#fff' : 'transparent', color: participantView === v ? '#2A6EF0' : '#4B5563' }}>
            {lbl}
          </div>
        ))}
      </div>

      {participantView === 'student' ? (
        <>
          <div style={{ marginBottom: 10 }}>
            <StudentSearchAdd students={allStudents} excludeIds={activeStudentIds}
              onPick={s => addParticipant(s.id)} onCreated={onStudentCreated} placeholder="이름 검색..." />
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {participants.length === 0 ? (
              <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
            ) : (
              participants.map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                  </div>
                  <span style={{ flexShrink: 0, padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: isWelfare(s) ? '#EBF2FF' : '#F0F2F5', color: isWelfare(s) ? '#2A6EF0' : 'var(--text-muted)' }}>
                    {isWelfare(s) ? '대상' : '일반'}
                  </span>
                  {editParticipants && (
                    <RemoveButton onClick={() => removeParticipant(s.id)} />
                  )}
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <input value={adultNameInput} onChange={e => onAdultNameInputChange(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleAddAdult(); }}
              placeholder="이름 입력 후 추가" style={{ ...inputS, background: '#F4F6FA', border: '1px solid #F4F6FA', fontSize: 14, flex: 1 }} />
            <ActionButton variant="primary" onClick={handleAddAdult}>추가</ActionButton>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {activeAdults.length === 0 ? (
              <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
            ) : (
              activeAdults.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
                  {editParticipants && (
                    <RemoveButton onClick={() => handleRemoveAdult(a.id)} />
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  </div>
);

export default CouncilParticipantsPanel;
