import React, { useState, useEffect } from 'react';
import { readData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import type { ProgramRecord } from '../constants/program';
import ProgramOverview from './ProgramOverview';
import ProgramDetail from './ProgramDetail';

const ProgramManagePage: React.FC = () => {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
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
    };
    loadData();
  }, []);

  return (
    <div style={{ display: 'flex', height: '100%', background: '#F4F6FA', overflow: 'hidden' }}>
      {selectedId ? (
        <ProgramDetail
          programs={programs}
          students={students}
          selectedId={selectedId}
          onSelectId={setSelectedId}
          onProgramsChange={setPrograms}
        />
      ) : (
        <ProgramOverview
          programs={programs}
          students={students}
          onSelectProgram={setSelectedId}
        />
      )}
    </div>
  );
};

export default ProgramManagePage;
