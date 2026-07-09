import { useEffect, useState } from 'react';
import { readData } from './storage';
import { auth } from '../firebase';
import type { Student } from '../types';

export interface StudentStats {
  total: number; 기초: number; 한부모: number; 차상위: number; 중위60: number;
  담임: number; 잠재적지원대상: number; 계: number;
  남일반: number; 남우선: number; 여일반: number; 여우선: number;
}

const EMPTY_STATS: StudentStats = {
  total: 0, 기초: 0, 한부모: 0, 차상위: 0, 중위60: 0,
  담임: 0, 잠재적지원대상: 0, 계: 0,
  남일반: 0, 남우선: 0, 여일반: 0, 여우선: 0,
};

const hasWelfare = (s: Student) =>
  s.welfare_생계 || s.welfare_한부모 || s.welfare_차상위 || s.welfare_의료 ||
  s.welfare_주거 || s.welfare_교육 || s.welfare_학교장 || s.welfare_국가유형 ||
  s.welfare_다문화 || s.welfare_조손 || s.welfare_특수 || s.welfare_기타;

export function computeStudentStats(students: Student[]): StudentStats {
  const en = students.filter(s => s.enrolled !== false);
  const hq = (s: Student) => (s.householdQual || '');
  const 기초 = en.filter(s => hq(s).includes('생계')).length;
  const 한부모 = en.filter(s => hq(s).includes('한부모')).length;
  const 차상위 = en.filter(s => hq(s).includes('차상위')).length;
  const 중위60 = en.filter(s => {
    if (hq(s).includes('생계') || hq(s).includes('한부모') || hq(s).includes('차상위')) return false;
    const r = parseFloat(s.incomeRatio); return !isNaN(r) && r <= 60;
  }).length;
  const 계 = 기초 + 한부모 + 차상위 + 중위60;
  const 담임 = en.filter(s => (s.manageType || '').includes('추천')).length;
  const 잠재적지원대상 = en.filter(s => { const r = parseFloat(s.incomeRatio); return !isNaN(r) && r > 60; }).length;
  const 남일반 = en.filter(s => s.gender === '남' && !hasWelfare(s)).length;
  const 남우선 = en.filter(s => s.gender === '남' && hasWelfare(s)).length;
  const 여일반 = en.filter(s => s.gender === '여' && !hasWelfare(s)).length;
  const 여우선 = en.filter(s => s.gender === '여' && hasWelfare(s)).length;
  return { total: en.length, 기초, 한부모, 차상위, 중위60, 담임, 잠재적지원대상, 계, 남일반, 남우선, 여일반, 여우선 };
}

async function loadOwnStudents(): Promise<Student[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const all = await readData<Student & { userId: string }>('students.json');
  const mine = all.filter(s => s.userId === uid || s.userId === '');
  const deduped = new Map<string, Student & { userId: string }>();
  for (const s of mine) {
    if (!deduped.has(s.id) || s.userId === uid) deduped.set(s.id, s);
  }
  return [...deduped.values()].map(s => ({ ...s, enrolled: s.enrolled !== false }));
}

/** 현재 로그인한 사용자의 학생 데이터를 불러와 통계를 계산하는 훅 (월간/연간 보고서 등에서 사용) */
export function useStudentStats(): StudentStats {
  const [stats, setStats] = useState<StudentStats>(EMPTY_STATS);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await loadOwnStudents();
        if (!cancelled) setStats(computeStudentStats(list));
      } catch {
        if (!cancelled) setStats(EMPTY_STATS);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return stats;
}
