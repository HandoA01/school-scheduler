import type { ProgramSubTab } from './programDetail/BudgetCouncilCard';
import React, { useState, useEffect } from 'react';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import { EMPTY_FORM, CASE_SEED_KEY, CASE_SEED_NAME, isSeedId } from '../constants/program';
import type { ProgramRecord, CouncilRecord } from '../constants/program';
import ProgramOverview from './ProgramOverview';
import ProgramDetail from './ProgramDetail';

type ProgramSeed = { userId: string; key: string };

interface Props {
  initialView?: 'overview' | 'detail';
  // 컬러 디자인 프로그램 화면(ProgramBright)에서 고른 프로그램 상세를 바로 열고, 닫으면 그 화면으로 돌아가게 (#511)
  initialSelectedId?: string;
  onExitDetail?: () => void;
  openAttendance?: boolean;   // 상세를 열면서 출석부도 바로 연다
  initialSubTab?: ProgramSubTab;
  initialBudgetView?: 'month' | 'list';
}

const ProgramManagePage: React.FC<Props> = ({ initialView = 'overview', initialSelectedId, onExitDetail, openAttendance, initialSubTab, initialBudgetView }) => {
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [view, setView] = useState<'overview' | 'detail'>(initialView);
  // 마지막으로 열어본 프로그램 id — 사이드바의 "프로그램 상세"로 다시 들어오면 이걸 이어서 보여줌
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? null);

  useEffect(() => {
    const loadData = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const [allProgs, allStudents, seeds] = await Promise.all([
        readData<ProgramRecord>('programs.json'),
        readData<Student & { userId: string }>('students.json'),
        readData<ProgramSeed>('programSeeds.json'),
      ]);
      let mine = allProgs.filter(p => p.userId === uid || p.userId === '');
      setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));

      // 계정당 1회: 사례관리에 "맞춤형 통합사례관리" 기본 항목을 넣어준다 (지우면 다시 안 생김)
      // 인수인계로 받은 것처럼 이미 있으면 새로 만들지 않고 넣었다고만 적는다
      if (!seeds.some(s => s.userId === uid && s.key === CASE_SEED_KEY) && mine.some(p => isSeedId(p.id))) {
        await writeData('programSeeds.json', [...seeds, { userId: uid, key: CASE_SEED_KEY }]);
      } else if (!seeds.some(s => s.userId === uid && s.key === CASE_SEED_KEY)) {
        const seedProg: ProgramRecord = {
          ...EMPTY_FORM(), id: `prog-seed-${CASE_SEED_KEY}-${Date.now()}`,
          categoryId: 'cat-case', userId: uid, name: CASE_SEED_NAME,
        };
        mine = [...mine, seedProg];
        await writeData('programs.json', [...allProgs, seedProg]);
        await writeData('programSeeds.json', [...seeds, { userId: uid, key: CASE_SEED_KEY }]);
      }
      setPrograms(mine);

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

  // 기존 프로그램을 복제한다. 다음 년도용으로 다시 쓰기 위한 것이라
  // 이름·구분·운영회기·메모만 가져오고 나머지(운영기간·예산·집행·출석·결과 등)는 비운다.
  // 예산은 해마다 추경으로 바뀌어 직접 적게 하고, 원본(copiedFrom)을 남겨 작년 예산 기록을 보여 준다.
  const handleCopyProgram = async (sourceIds: string[], year: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || sourceIds.length === 0) return;
    const srcs = sourceIds.map(id => programs.find(p => p.id === id)).filter(Boolean) as ProgramRecord[];
    const yr = year || new Date().getFullYear().toString();
    const key = (s: string) => s.replace(/\s+/g, '');
    const dups = srcs.filter(src => programs.some(p => p.year === yr && key(p.name || '') === key(src.name || '')));
    if (dups.length > 0) {
      const names = dups.map(d => `'${d.name}'`).join(', ');
      if (!window.confirm(`${yr}년에 이미 같은 이름의 프로그램이 있습니다: ${names}\n그래도 복사할까요?`)) return;
    }
    const copies: ProgramRecord[] = srcs.map((src, i) => ({
      ...EMPTY_FORM(), id: `prog-${Date.now()}-${i}`, categoryId: src.categoryId, userId: uid,
      name: src.name, division: src.division,
      operationSessions: src.operationSessions, memo: src.memo, year: yr, copiedFrom: src.id,
    }));
    const all = await readData<ProgramRecord>('programs.json');
    await writeData('programs.json', [...all, ...copies]);
    setPrograms([...programs, ...copies]);
  };

  return (
    <div style={{ display: 'flex', height: '100%', background: 'var(--surface-th)', overflow: 'hidden' }}>
      {view === 'detail' ? (
        <ProgramDetail
          programs={programs}
          students={students}
          selectedId={selectedId ?? ''}
          onSelectId={setSelectedId}
          onProgramsChange={setPrograms}
          onStudentsChange={setStudents}
          onCopyProgram={handleCopyProgram}
          onClose={() => onExitDetail ? onExitDetail() : setView('overview')}
          openAttendance={openAttendance}
          initialSubTab={initialSubTab}
          initialBudgetView={initialBudgetView}
        />
      ) : (
        <ProgramOverview
          programs={programs}
          students={students}
          onSelectProgram={id => { setSelectedId(id); setView('detail'); }}
          onCopyProgram={handleCopyProgram}
        />
      )}
    </div>
  );
};

export default ProgramManagePage;
