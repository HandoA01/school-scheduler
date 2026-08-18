import React, { useState, useEffect } from 'react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import type { ProgramRecord, CouncilRecord } from '../constants/program';
import ProgramOverview from './ProgramOverview';
import ProgramDetail from './ProgramDetail';

const ProgramManagePage: React.FC = () => {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [view, setView] = useState<'overview' | 'detail'>('overview');
  // 마지막으로 열어본 프로그램 id — 목록에서 "프로그램 상세정보"로 다시 들어오면 이걸 이어서 보여줌
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const [allProgs, allStudents] = await Promise.all([
        readData<ProgramRecord>('programs.json'),
        readData<Student & { userId: string }>('students.json'),
      ]);
      setPrograms(allProgs.filter(p => p.userId === uid || p.userId === ''));
      setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));

      // 예전에 프로그램 안에 중첩되어 저장되던 협의회 기록을 전역 councils.json으로 1회 이관
      const existingCouncils = await readData<CouncilRecord & { userId: string }>('councils.json');
      const existingIds = new Set(existingCouncils.map(c => c.id));
      const toMigrate: (CouncilRecord & { userId: string })[] = [];
      allProgs.forEach(p => {
        const nested = (p as any).councils as CouncilRecord[] | undefined;
        if (Array.isArray(nested)) {
          nested.forEach(c => {
            if (!existingIds.has(c.id)) {
              toMigrate.push({
                ...c,
                programId: p.id,
                userId: (p as any).userId || uid,
                participantStudentIds: c.participantStudentIds ?? [],
                adultParticipants: c.adultParticipants ?? [],
              });
            }
          });
        }
      });
      if (toMigrate.length > 0) {
        await writeData('councils.json', [...existingCouncils, ...toMigrate]);
      }
    };
    loadData();
  }, []);

  return (
    <div style={{ display: 'flex', height: '100%', background: '#F4F6FA', overflow: 'hidden' }}>
      {view === 'detail' ? (
        <ProgramDetail
          programs={programs}
          students={students}
          selectedId={selectedId ?? ''}
          onSelectId={setSelectedId}
          onProgramsChange={setPrograms}
          onStudentsChange={setStudents}
          onClose={() => setView('overview')}
        />
      ) : (
        <ProgramOverview
          programs={programs}
          students={students}
          onSelectProgram={id => { setSelectedId(id); setView('detail'); }}
          onOpenDetail={() => setView('detail')}
        />
      )}
    </div>
  );
};

export default ProgramManagePage;
