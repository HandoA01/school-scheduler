import React from 'react';
import { Search, User, UserPlus, X } from 'lucide-react';
import type { Student } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { isWelfare } from '../../constants/program';
import ActionButton from '../../components/ActionButton';
import { inputS } from './common';

interface ParticipantsPanelProps {
  draft: ProgramRecord;
  savedMsg: boolean;
  onSave: () => void;
  onClose: () => void;
  welfareCnt: number;
  regularCnt: number;
  participants: Student[];
  editParticipants: boolean;
  onToggleEditParticipants: () => void;
  participantView: 'student' | 'adult';
  onToggleParticipantView: () => void;
  stuSearch: string;
  onStuSearchChange: (v: string) => void;
  showStuDrop: boolean;
  onShowStuDrop: () => void;
  searchResults: Student[];
  addParticipant: (id: string) => void;
  removeParticipant: (id: string) => void;
  onAddNewStudent: () => void;
  onOpenStudent: (id: string) => void;
  studentTel: (s: Student) => string;
  guardianTel: (s: Student) => string;
  adultNameInput: string;
  onAdultNameInputChange: (v: string) => void;
  handleAddAdult: () => void;
  handleRemoveAdult: (id: string) => void;
  onShowAttendance: () => void;
  onDeleteProgram: () => void;
}

const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({
  draft, savedMsg, onSave, onClose, welfareCnt, regularCnt, participants,
  editParticipants, onToggleEditParticipants, participantView, onToggleParticipantView,
  stuSearch, onStuSearchChange, showStuDrop, onShowStuDrop, searchResults, addParticipant, removeParticipant,
  onAddNewStudent, onOpenStudent,
  studentTel, guardianTel, adultNameInput, onAdultNameInputChange, handleAddAdult, handleRemoveAdult,
  onShowAttendance, onDeleteProgram,
}) => (
  <div style={{ width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', gap: 8 }}>
      <button onClick={onSave}
        style={{ flex: 1, padding: '9px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
        {savedMsg ? '저장됨 ✓' : '저장'}
      </button>
      <button onClick={onClose}
        style={{ flex: 1, padding: '9px', background: '#fff', color: 'var(--text)', border: '1px solid #E7E7ED', borderRadius: 8, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}>
        닫기
      </button>
    </div>
    <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'right' }}>
      대상 : <strong style={{ color: '#2A6EF0' }}>{welfareCnt}</strong>&nbsp;&nbsp;일반 : <strong>{regularCnt}</strong>&nbsp;&nbsp;성인 : <strong>{draft.adultParticipants.length}</strong>
    </div>

    <div id="program-participants-print" style={{ border: '1px solid #E7E7ED', borderRadius: 12, background: '#fff', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
        <button onClick={onToggleEditParticipants}
          style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 14, background: editParticipants ? '#EBF2FF' : '#fff', color: editParticipants ? '#2A6EF0' : 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>
          <User size={12} />수정
        </button>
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
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
              <input value={stuSearch} onChange={e => { onStuSearchChange(e.target.value); onShowStuDrop(); }} onFocus={onShowStuDrop}
                placeholder="이름 검색..." style={{ ...inputS, width: '100%', background: '#F4F6FA', border: '1px solid #F4F6FA', paddingLeft: 30, fontSize: 14 }} />
              {showStuDrop && searchResults.length > 0 && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
                  {searchResults.map(s => (
                    <div key={s.id} onClick={() => addParticipant(s.id)}
                      style={{ padding: '7px 12px', fontSize: 14, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text)' }}
                      onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#EBF2FF'}
                      onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}>
                      <span style={{ fontWeight: 500 }}>{s.name}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{s.grade}-{s.cls}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button onClick={onAddNewStudent} title="명단에 없는 학생 추가"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, flexShrink: 0, border: '1px solid #E7E7ED', borderRadius: 7, background: '#fff', color: '#2A6EF0', cursor: 'pointer' }}>
              <UserPlus size={16} />
            </button>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {participants.length === 0 ? (
              <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
            ) : (
              participants.map(s => (
                <div key={s.id} onDoubleClick={() => onOpenStudent(s.id)} title="더블클릭하면 학생세부정보로 이동합니다"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5', cursor: 'pointer' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                  </div>
                  {(studentTel(s) || guardianTel(s)) && (
                    <div style={{ flexShrink: 0, textAlign: 'right', fontSize: 12 }}>
                      {studentTel(s) && (
                        <div style={{ color: 'var(--text-muted)' }}>
                          <span style={{ display: 'inline-block', width: 36, textAlign: 'right' }}>학생</span> : <span style={{ color: 'var(--text)' }}>{studentTel(s)}</span>
                        </div>
                      )}
                      {guardianTel(s) && (
                        <div style={{ color: 'var(--text-muted)' }}>
                          <span style={{ display: 'inline-block', width: 36, textAlign: 'right' }}>보호자</span> : <span style={{ color: 'var(--text)' }}>{guardianTel(s)}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <span style={{ flexShrink: 0, padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: isWelfare(s) ? '#EBF2FF' : '#F0F2F5', color: isWelfare(s) ? '#2A6EF0' : 'var(--text-muted)' }}>
                    {isWelfare(s) ? '대상' : '일반'}
                  </span>
                  {editParticipants && (
                    <button onClick={() => removeParticipant(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                      <X size={13} />
                    </button>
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
            {draft.adultParticipants.length === 0 ? (
              <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
            ) : (
              draft.adultParticipants.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
                  {editParticipants && (
                    <button onClick={() => handleRemoveAdult(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                      <X size={13} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>

    <ActionButton variant="primary" onClick={onShowAttendance} style={{ width: '100%', flexShrink: 0, padding: '13px 16px' }}>출석부</ActionButton>
    <ActionButton variant="danger" onClick={onDeleteProgram} style={{ width: '100%', flexShrink: 0 }}>프로그램 삭제</ActionButton>
  </div>
);

export default ParticipantsPanel;
