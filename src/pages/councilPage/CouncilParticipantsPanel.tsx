import React from 'react';
import TitleMark from '../../components/ui/TitleMark';
import { User, Users } from 'lucide-react';
import type { Student } from '../../types';
import type { AdultParticipant, ParticipantView } from '../../constants/program';
import { isWelfare } from '../../constants/program';
import ActionButton from '../../components/ui/ActionButton';
import RemoveButton from '../../components/ui/RemoveButton';
import StudentSearchAdd from '../../components/student/StudentSearchAdd';
import StaffNameInput from '../../components/teacher/StaffNameInput';
import type { FullStudent } from '../studentDetail/common';
import { inputS } from './common';

interface CouncilParticipantsPanelProps {
  welfareCnt: number;
  regularCnt: number;
  participants: Student[];
  editParticipants: boolean;
  onToggleEditParticipants: () => void;
  participantView: ParticipantView;
  onChangeParticipantView: (v: ParticipantView) => void;
  allStudents: Student[];
  activeStudentIds: string[];
  addParticipant: (id: string) => void;
  removeParticipant: (id: string) => void;
  onStudentCreated?: (s: FullStudent) => void;
  activeAdults: AdultParticipant[];
  adultNameInput: string;
  onAdultNameInputChange: (v: string) => void;
  handleAddAdult: (name?: string) => void;
  handleRemoveAdult: (id: string) => void;
}

const CouncilParticipantsPanel: React.FC<CouncilParticipantsPanelProps> = ({
  welfareCnt, regularCnt, participants,
  editParticipants, onToggleEditParticipants, participantView, onChangeParticipantView,
  allStudents, activeStudentIds, addParticipant, removeParticipant, onStudentCreated,
  activeAdults, adultNameInput, onAdultNameInputChange, handleAddAdult, handleRemoveAdult,
}) => (
  <div style={{ width: 250, flexShrink: 0, borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', padding: '16px 14px', minHeight: 0 }}>
      {/* 헤더 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <TitleMark icon={
          <Users size={16} color="var(--text-muted)" />} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)', whiteSpace: 'nowrap' }}>참여자 목록</div>
          <div style={{ fontSize: 9.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>대상 {welfareCnt}명 · 일반 {regularCnt}명</div>
        </div>
        <ActionButton variant="secondary" onClick={onToggleEditParticipants}
          style={{ flexShrink: 0, whiteSpace: 'nowrap', ...(editParticipants ? { background: 'var(--accent-light)', color: 'var(--primary)', border: '1px solid var(--primary)' } : {}) }}>
          <User size={12} />수정
        </ActionButton>
      </div>

      {/* 학생 / 성인 토글 */}
      <div style={{ display: 'flex', background: 'var(--surface-th)', borderRadius: 'var(--r-8)', padding: 2, marginBottom: 10, marginTop: 8 }}>
        {([['all', '전체'], ['adult', '성인'], ['student', '학생']] as const).map(([v, lbl]) => (
          <div key={v} onClick={() => onChangeParticipantView(v)}
            style={{ flex: 1, padding: '5px 0', fontSize: 11, fontWeight: participantView === v ? 700 : 400, borderRadius: 'var(--r-6)', textAlign: 'center', fontFamily: 'inherit', cursor: 'pointer', background: participantView === v ? 'var(--surface)' : 'transparent', color: participantView === v ? 'var(--primary)' : 'var(--text)' }}>
            {lbl}
          </div>
        ))}
      </div>

      {/* 전체: 학생과 성인을 같이 보기만 (추가 입력은 학생·성인 탭에서) */}
      {participantView !== 'adult' && (
        <>
          {participantView === 'student' && <>
          <div style={{ marginBottom: 10 }}>
            <StudentSearchAdd students={allStudents} excludeIds={activeStudentIds}
              onPick={s => addParticipant(s.id)} onCreated={onStudentCreated} placeholder="이름 검색..." />
          </div>
          </>}
          {participantView === 'all' && <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 2px 4px' }}>학생 {participants.length}명</div>}
          <div style={{ overflowY: 'auto' }}>
            {participants.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
            ) : (
              participants.map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 2px', borderBottom: '1px solid var(--gray-100)' }}>
                  <div style={{ width: 34, height: 34, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={16} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                    <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                  </div>
                  <span style={{ flexShrink: 0, padding: '2px 8px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: isWelfare(s) ? 'var(--accent-light)' : 'var(--gray-100)', color: isWelfare(s) ? 'var(--primary)' : 'var(--text-muted)' }}>
                    {isWelfare(s) ? '대상' : '일반'}
                  </span>
                  {editParticipants && <RemoveButton onClick={() => removeParticipant(s.id)} />}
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
            {/* 이름·직책으로 교직원 명단에서 찾아 바로 추가. 명단에 없는 사람은 적고 추가 */}
            <StaffNameInput value={adultNameInput} onChange={onAdultNameInputChange}
              onPick={name => handleAddAdult(name)} onEnter={() => handleAddAdult()} exclude={activeAdults.map(a => a.name)}
              placeholder="이름·직책 검색 또는 입력" style={{ ...inputS, background: 'var(--surface-th)', border: '1px solid var(--surface-th)', fontSize: 11 }} />
            <ActionButton variant="primary" onClick={() => handleAddAdult()}>추가</ActionButton>
          </div>
          </>}
          {participantView === 'all' && <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 2px 4px' }}>성인 {activeAdults.length}명</div>}
          <div style={{ overflowY: 'auto' }}>
            {activeAdults.length === 0 ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
            ) : (
              activeAdults.map(a => (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 2px', borderBottom: '1px solid var(--gray-100)' }}>
                  <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={16} color="#fff" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
                    {a.role && <div style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{a.role}</div>}
                  </div>
                  {editParticipants && <RemoveButton onClick={() => handleRemoveAdult(a.id)} />}
                </div>
              ))
            )}
          </div>
        </>
      )}
  </div>
);

export default CouncilParticipantsPanel;
