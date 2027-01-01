// 상담·가정방문 기록이 어느 학생 것인지 정한다 (모든 화면이 이 함수로 찾는다).
// studentId가 있으면 그 학생. 없으면(예전 기록·명단에 없던 학생) 이름으로:
// 같은 이름이 한 명이면 그 학생, 동명이인이면 기록의 학년+번호(지금 또는 지난 학년 정보)로, 학년+반으로도 못 가리면 정하지 않는다.
// 예전 기록 파일은 고치지 않고 읽을 때만 이렇게 맞춘다. 점검: npx esbuild src/lib/studentLink.check.ts --bundle --platform=node | node

export interface LinkStudent {
  id: string; name: string; grade?: string; cls?: string; num?: string;
  gradeData?: { [grade: number]: { class: number | null; number: number | null } };
}
export interface LinkRecord { studentId?: string; studentName: string; grade?: string; classNum?: string; number?: string }

const s = (v: unknown) => (v == null ? '' : String(v).trim());

/** 학년·반·번호가 같은지: "07"과 "7"은 같다 (빠른 추가는 "7", 불러오기는 "07"로 저장돼 왔다) */
export const sameNo = (a: unknown, b: unknown) => {
  const x = s(a), y = s(b);
  return x === y || (x !== '' && y !== '' && Number(x) === Number(y));
};

// 그 학년일 때 이 학생의 반·번호 (지금 학년이면 명단 값, 지난 학년이면 gradeData)
const atGrade = (st: LinkStudent, g: string) => {
  const gd = st.gradeData?.[Number(g)];
  if (gd) return { cls: s(gd.class), num: s(gd.number) };
  return s(st.grade) === g ? { cls: s(st.cls), num: s(st.num) } : null;
};

export function studentIdOf(r: LinkRecord, students: LinkStudent[]): string | null {
  // 명단에 없는 id(학생을 지웠다 다시 넣은 경우 등)면 이름으로 다시 찾는다
  if (r.studentId && students.some(st => st.id === r.studentId)) return r.studentId;
  const named = students.filter(st => st.name === r.studentName);
  if (named.length <= 1) return named[0]?.id ?? null;
  const g = s(r.grade), n = s(r.number), c = s(r.classNum);
  if (!g) return null;
  const pick = (ok: (a: { cls: string; num: string }) => boolean) => {
    const hits = named.filter(st => { const a = atGrade(st, g); return !!a && ok(a); });
    return hits.length === 1 ? hits[0].id : null;
  };
  return (n && pick(a => sameNo(a.num, n) && (!c || !a.cls || sameNo(a.cls, c)))) || (c && pick(a => sameNo(a.cls, c))) || null;
}

export const belongsTo = (r: LinkRecord, studentId: string, students: LinkStudent[]) => studentIdOf(r, students) === studentId;

// 기록을 학생별로 묶을 때 쓰는 열쇠: 정해진 학생이면 그 id, 못 정하면(명단에 없음·동명이인을 못 가림) 이름+학년+반
export const ownerKey = (r: LinkRecord, students: LinkStudent[]) => {
  const id = studentIdOf(r, students);
  return id ? `id:${id}` : `nm:${r.studentName}|${s(r.grade)}|${s(r.classNum)}`;
};

/** 학년·반·번호·이름이 같은 학생 묶음 ("07"과 "7"은 같은 번호) */
export function findDuplicateStudents<T extends { grade?: string; cls?: string; num?: string; name?: string }>(list: T[]): T[][] {
  const key = (s: T) => [s.grade, s.cls, s.num].map(v => String(Number(v) || String(v ?? '').trim())).join('|') + '|' + (s.name ?? '').trim();
  const groups = new Map<string, T[]>();
  for (const s of list) {
    if (!(s.name ?? '').trim()) continue;
    const k = key(s);
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.values()].filter(g => g.length > 1);
}
