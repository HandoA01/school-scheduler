import { useEffect, useState } from 'react';
import { readData } from './storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import { computeHouseholdQualLabel } from './householdQual';

export interface StudentStats {
  total: number; 기초: number; 한부모: number; 차상위: number; 중위60: number;
  학교장: number; 잠재적지원대상: number; 일반: number; 계: number;
  남일반: number; 남우선: number; 여일반: number; 여우선: number;
  hh한부모: number; // 법정 한부모급여(welfare_한부모) 전체 수. 한부모(가구자격 기준)와 같이 "전체(가구자격)"로 적는다
}

const EMPTY_STATS: StudentStats = {
  total: 0, 기초: 0, 한부모: 0, 차상위: 0, 중위60: 0,
  학교장: 0, 잠재적지원대상: 0, 일반: 0, 계: 0,
  남일반: 0, 남우선: 0, 여일반: 0, 여우선: 0, hh한부모: 0,
};

const hasWelfare = (s: Student) =>
  s.welfare_생계 || s.welfare_한부모 || s.welfare_차상위 || s.welfare_의료 ||
  s.welfare_주거 || s.welfare_교육 || s.welfare_학교장 || s.welfare_국가유형 ||
  s.welfare_다문화 || s.welfare_조손 || s.welfare_특수 || s.welfare_기타;

// onlyEnrolled=false면 넘겨받은 목록 전체를 센다 (학생현황 화면이 조건검색 결과로 직접 계산할 때)
export function computeStudentStats(students: Student[], onlyEnrolled = true): StudentStats {
  const en = onlyEnrolled ? students.filter(s => s.enrolled !== false) : students;
  const hq = (s: Student) => computeHouseholdQualLabel(s);
  // 기초생활수급 = 생계/의료/주거/교육 급여(국민기초생활보장 4대 급여) 합산
  const 기초 = en.filter(s => ['생계', '의료', '주거', '교육'].includes(hq(s))).length;
  const 한부모 = en.filter(s => hq(s) === '한부모').length;
  const 차상위 = en.filter(s => hq(s) === '차상위').length;
  // 가구자격이 "중위소득"인 학생을 소득비율(%) 기준으로 3단계 분류
  const midRatio = (s: Student) => parseFloat(s.incomeRatio || '');
  const 중위60 = en.filter(s => hq(s) === '중위소득' && !isNaN(midRatio(s)) && midRatio(s) <= 60).length;
  const 잠재적지원대상 = en.filter(s => hq(s) === '중위소득' && !isNaN(midRatio(s)) && midRatio(s) > 60 && midRatio(s) <= 80).length;
  const 계 = 기초 + 한부모 + 차상위 + 중위60;
  // 학교장 추천 (가구자격 텍스트가 "담임추천"인 경우도 학교장 추천으로 인식됨 — computeHouseholdQualLabel 참고)
  const 학교장 = en.filter(s => s.welfare_학교장 || hq(s) === '학교장').length;
  // 기초/한부모/차상위/중위60%/잠재적지원대상/학교장 어디에도 해당하지 않는 학생 = 일반 학생
  const 일반 = en.length - (기초 + 한부모 + 차상위 + 중위60 + 잠재적지원대상 + 학교장);
  const 남일반 = en.filter(s => s.gender === '남' && !hasWelfare(s)).length;
  const 남우선 = en.filter(s => s.gender === '남' && hasWelfare(s)).length;
  const 여일반 = en.filter(s => s.gender === '여' && !hasWelfare(s)).length;
  const 여우선 = en.filter(s => s.gender === '여' && hasWelfare(s)).length;
  const hh한부모 = en.filter(s => s.welfare_한부모).length;
  return { total: en.length, 기초, 한부모, 차상위, 중위60, 학교장, 잠재적지원대상, 일반, 계, 남일반, 남우선, 여일반, 여우선, hh한부모 };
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
