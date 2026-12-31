import React from 'react';
import { User } from 'lucide-react';
import type { Student } from '../../types';
import type { ProgramRecord, ParticipantView } from '../../constants/program';
import { isWelfare, isWholeSchool } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import RemoveButton from '../../components/ui/RemoveButton';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import StaffNameInput from '../../components/teacher/StaffNameInput';
import type { FullStudent } from '../studentDetail/common';
import { inputS } from './common';
import JoinTypeBar, { sortParticipants, useParticipantSort } from '../../components/program/JoinTypeBar';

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
  participantView: ParticipantView;
  onChangeParticipantView: (v: ParticipantView) => void;
  allStudents: Student[];
  addParticipant: (id: string) => void;
  removeParticipant: (id: string) => void;
  onStudentCreated?: (s: FullStudent) => void;
  onOpenStudent: (id: string) => void;
  studentTel: (s: Student) => string;
  guardianTel: (s: Student) => string;
  adultNameInput: string;
  onAdultNameInputChange: (v: string) => void;
  handleAddAdult: (picked?: string) => void;
  handleRemoveAdult: (id: string) => void;
  onShowAttendance: () => void;
  onDeleteProgram: () => void;
  onPatchDraft: (patch: Partial<ProgramRecord>) => void;
}

const ParticipantsPanel: React.FC<ParticipantsPanelProps> = ({
  draft, savedMsg, onSave, onClose, welfareCnt, regularCnt, participants,
  editParticipants, onToggleEditParticipants, participantView, onChangeParticipantView,
  allStudents, addParticipant, removeParticipant, onStudentCreated, onOpenStudent,
  studentTel, guardianTel, adultNameInput, onAdultNameInputChange, handleAddAdult, handleRemoveAdult,
  onShowAttendance, onDeleteProgram, onPatchDraft,
}) => {
  const [sort, setSort] = useParticipantSort();
  const sorted = sortParticipants(participants, draft.participantStudentIds, sort);
  return (
  <div style={{ width: 340, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
    <div style={{ display: 'flex', gap: 8 }}>
      <ActionButton variant="primary" onClick={onSave} style={{ flex: 1, fontSize: 12 }}>{savedMsg ? '저장됨 ✓' : '저장'}</ActionButton>
      <ActionButton variant="secondary" onClick={onClose} style={{ flex: 1, fontSize: 12 }}>닫기</ActionButton>
    </div>
    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>
      대상 : <strong style={{ color: 'var(--primary)' }}>{welfareCnt}</strong>&nbsp;&nbsp;일반 : <strong>{regularCnt}</strong>&nbsp;&nbsp;성인 : <strong>{draft.adultParticipants.length}</strong>
    </div>

    <div id="program-participants-print" style={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--surface)', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
        <ActionButton variant="secondary" onClick={onToggleEditParticipants}
          style={editParticipants ? { background: 'var(--accent-light)', color: 'var(--primary)', border: '1px solid var(--primary)' } : undefined}>
          <User size={12} />수정
        </ActionButton>
      </div>
      <div style={{ fontSize: 9.5, color: 'var(--text-muted)', marginBottom: 10 }}>대상 {welfareCnt}명 · 일반 {regularCnt}명</div>
      <div style={{ marginBottom: 10 }}>
        <JoinTypeBar p={draft} students={allStudents} onPatch={onPatchDraft} sort={sort} onSort={setSort} showJoin={draft.categoryId !== 'cat-network'} />
      </div>

      <div style={{ display: 'flex', background: 'var(--surface-th)', borderRadius: 'var(--r-8)', padding: 2, marginBottom: 10  }}>
        {([['all', '전체'], ['student', '학생'], ['adult', '성인']] as const).map(([v, lbl]) => (
          <div key={v} onClick={() => onChangeParticipantView(v)}
            style={{ flex: 1, padding: '5px 0', fontSize: 11, fontWeight: participantView === v ? 700 : 400, borderRadius: 'var(--r-6)', textAlign: 'center', fontFamily: 'inherit', cursor: 'pointer', background: participantView === v ? 'var(--surface)' : 'transparent', color: participantView === v ? 'var(--primary)' : 'var(--text)' }}>
            {lbl}
          </div>
        ))}
      </div>

      {/* 전체: 학생과 성인을 같이 보기만 (추가 입력은 학생·성인 탭에서) */}
      {/* 전교생 대상은 학생 명단을 안 쓴다 (성인만) */}
      {participantView !== 'adult' && !isWholeSchool(draft) && (
        <>
          {participantView === 'student' && <>
          <div style={{ marginBottom: 10 }}>
            <StudentSearchAdd students={allStudents} excludeIds={draft.participantStudentIds}
              onPick={s => addParticipant(s.id)} onCreated={onStudentCreated} placeholder="이름 검색..." />
          </div>
          </>}
          {participantView === 'all' && <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 2px 4px' }}>학생 {participants.length}명</div>}
          <div style={{ flex: participantView === 'all' ? undefined : 1, minHeight: 0, overflowY: 'auto' }}>
            {participants.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
            ) : (
              sorted.map(s => (
                <div key={s.id} onDoubleClick={() => onOpenStudent(s.id)} title="더블클릭하면 학생세부정보로 이동합니다"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid var(--gray-100)', cursor: 'pointer' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                  </div>
                  {(studentTel(s) || guardianTel(s)) && (
                    <div style={{ flexShrink: 0, textAlign: 'right', fontSize: 9 }}>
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
                  <span style={{ flexShrink: 0, padding: '2px 10px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: isWelfare(s) ? 'var(--accent-light)' : 'var(--gray-100)', color: isWelfare(s) ? 'var(--primary)' : 'var(--text-muted)' }}>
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
      )}
      {participantView !== 'student' && (
        <>
          {participantView === 'adult' && <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {/* 이름·직책으로 교직원 명단에서 찾아 바로 추가 (협의회 참석자와 같은 칸). 명단에 없는 사람은 적고 추가 */}
            <StaffNameInput value={adultNameInput} onChange={onAdultNameInputChange}
              onPick={name => handleAddAdult(name)} onEnter={() => handleAddAdult()} exclude={draft.adultParticipants.map(a => a.name)}
              placeholder="이름·직책 검색 또는 입력" style={{ ...inputS, background: 'var(--surface-th)', border: '1px solid var(--surface-th)', fontSize: 11 }} />
            <ActionButton variant="primary" onClick={() => handleAddAdult()}>추가</ActionButton>
          </div>
          </>}
          {participantView === 'all' && <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 2px 4px' }}>성인 {draft.adultParticipants.length}명</div>}
          <div style={{ flex: participantView === 'all' ? undefined : 1, minHeight: 0, overflowY: 'auto' }}>
            {draft.adultParticipants.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
            ) : (
              draft.adultParticipants.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid var(--gray-100)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={18} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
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

    <ActionButton variant="primary" onClick={onShowAttendance} style={{ width: '100%', flexShrink: 0, padding: '13px 16px' }}>출석부</ActionButton>
    <ActionButton variant="danger" onClick={onDeleteProgram} style={{ width: '100%', flexShrink: 0 }}>프로그램 삭제</ActionButton>
  </div>
  );
};

export default ParticipantsPanel;
