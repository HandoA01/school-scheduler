import { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import type { Student } from '../types';
import { readData, writeData } from '../lib/storage';
import { parseStudentWorkbook, parsePromotionWorkbook, detectWorkbookKind, type ParsedStudent } from '../lib/importStudentExcel';
import { auth } from '../firebase';
import { readWorkbook, isCellFile, CELL_FILE_MESSAGE } from '../lib/readWorkbook';
import { paint } from '../components/ui/LoadingPopup';
import { sameNo } from '../lib/studentLink';
import type { ImportPreviewData, ImportAppRow, ImportChange } from '../components/student/ImportPreviewModal';
import type { RosterPlan } from '../components/student/RosterPreviewModal';
import { blankStudent } from '../lib/importStudentExcel';
import { parseRoster, matchRoster, defaultChoice, rosterYearOf, type ExistingStudent } from '../lib/importRoster';
import { EMPTY_GRADE_INFO } from '../constants/student';

// 학생 불러오기 종류 (#740). auto는 처음 설정처럼 고르지 않고 엑셀 모양으로 신청서/반편성내역을 알아본다
export type ImportKind = 'auto' | 'roster' | 'application';
export const ROSTER_ACCEPT = '.xlsx,.xls,.csv,.hwp,.hwpx,.docx,.pdf';
type Stored = Student & { userId: string; birthDate?: string; currentGrade?: number; gradeData?: Record<number, any> };

// 학생 명단 엑셀 불러오기 (신청서 양식 / 반편성내역 진급). 학생목록과 처음 설정(온보딩)이 같이 쓴다.
// 파일을 고르면 미리보기(preview)를 만들고, confirm에서 실제로 저장한다.
export function useStudentImport(onSaved: () => Promise<void> | void, onMessage: (msg: string) => void) {
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [importing, setImporting] = useState(false);
  const [reading, setReading] = useState(false);
  const [picking, setPicking] = useState(false);
  const kindRef = useRef<ImportKind>('auto');

  // 종류를 고르면 그 종류에 맞는 파일만 보이게 하고 파일 고르기 창을 연다
  const choose = (kind: ImportKind, input: HTMLInputElement | null) => {
    kindRef.current = kind;
    setPicking(false);
    if (!input) return;
    input.accept = kind === 'roster' ? ROSTER_ACCEPT : '.xlsx,.xls';
    input.click();
  };

  // 반편성 명단·학급 명부: 엑셀·한글·PDF에서 학생 줄을 읽고, 학생 목록의 누구와 같은지 맞춰 미리보기를 만든다
  const readRoster = async (file: File, uid: string) => {
    const { extractFile } = await import('../lib/calendarImport');
    let parsed;
    try {
      parsed = parseRoster((await extractFile(file, () => {})).rows);
    } catch (err) {
      onMessage(`파일을 읽지 못했어요.\n${(err as Error).message ?? err}`);
      return;
    }
    if (!parsed.rows.length) { onMessage(parsed.warnings.join('\n')); return; }
    const all = await readData<Stored>('students.json');
    const existing: ExistingStudent[] = all.filter(s => s.userId === uid || s.userId === '');
    const rows = parsed.rows.map(r => {
      const match = matchRoster(r, existing);
      return { r, match, choice: defaultChoice(r, match, existing) };
    });
    // 이번 명단에 없는 재학생 후보: 명단에 나온 반(이전학적이 있으면 그 반)에 지금 있는 학생만 본다.
    // 이전학적이 있는 전교 명단이면 맨 윗학년 반도 넣어서, 졸업할 학생이 후보에 나오게 한다
    const key = (g: string | number, c: string | number) => `${Number(g)}-${Number(c)}`;
    const covered = new Set<string>();
    const hasPrev = parsed.rows.some(r => r.prev);
    if (hasPrev) {
      const top = Math.max(0, ...existing.filter(s => s.enrolled !== false).map(s => Number(s.grade) || 0));
      const maxPrev = Math.max(0, ...parsed.rows.map(r => Number(r.prev?.grade) || 0));
      parsed.rows.forEach(r => {
        if (r.prev?.grade && r.prev.cls) covered.add(key(r.prev.grade, r.prev.cls));
        if (Number(r.grade) === top && top > maxPrev && r.cls) covered.add(key(r.grade, r.cls));
      });
    } else parsed.rows.forEach(r => r.grade && r.cls && covered.add(key(r.grade, r.cls)));
    const missing = existing.filter(s => s.enrolled !== false && covered.has(key(s.grade, s.cls))).map(s => s.id);
    setImportPreview({ kind: 'roster', rows, year: rosterYearOf(parsed.year), warnings: parsed.warnings, existing, missing });
  };

  // 같은 학생인지 판단하는 기준(이름+생년월일, 없으면 학년/반/번호/이름) - 미리보기 계산과 실제 저장에서 동일하게 써야 한다.
  const findExistingStudentIndex = (mine: (Student & { birthDate?: string })[], p: ParsedStudent): number => {
    const byNameBirth = p.birthDate ? mine.findIndex(s => s.name === p.name && s.birthDate === p.birthDate) : -1;
    if (byNameBirth !== -1) return byNameBirth;
    return mine.findIndex(s => sameNo(s.grade, p.grade) && sameNo(s.cls, p.cls) && sameNo(s.num, p.num) && s.name === p.name);
  };

  // 불러오기 버튼을 누르면 바로 저장하지 않고, 먼저 어떻게 읽혔는지 미리보기로 보여준다.
  const readFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isCellFile(file.name)) { onMessage(CELL_FILE_MESSAGE); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (kindRef.current === 'roster') { await readRoster(file, uid); return; }

    const buf = await file.arrayBuffer();
    let wb: XLSX.WorkBook;
    try {
      wb = readWorkbook(buf);
    } catch (err) {
      onMessage(`파일을 열 수 없습니다.\n엑셀(.xlsx) 형식으로 저장된 파일인지 확인해주세요.\n(${(err as Error).message ?? err})`);
      return;
    }
    const kind = detectWorkbookKind(wb);

    if (kind === 'application') {
      const { students: parsed, skipped, warnings, syncableFields } = parseStudentWorkbook(wb);
      if (parsed.length === 0) {
        onMessage(['불러올 학생 데이터를 찾지 못했습니다.', ...warnings].join('\n'));
        return;
      }
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');

      const rows: ImportAppRow[] = parsed.map(p => {
        const existingIdx = findExistingStudentIndex(mine, p);
        if (existingIdx === -1) return { parsed: p, status: 'new', changes: [] };
        const existing = mine[existingIdx];
        const changes: ImportChange[] = [];
        syncableFields.forEach(field => {
          const newValue = (p as any)[field];
          const oldValue = (existing as any)[field];
          // 새 값이 빈 문자열이면 "이 행엔 값이 없다"가 아니라 "열은 찾았는데 이 학생 칸이 비어있다"일 수
          // 있어, 빈 값으로 기존 값을 지우지는 않는다 (체크박스는 false도 유효한 값이라 그대로 비교)
          if (typeof newValue === 'string' && newValue.trim() === '') return;
          if (field === 'gender' && !p.genderRead) return; // 성별을 못 읽은 줄은 기본값(남)이라 덮어쓰지 않는다
          if (newValue !== oldValue) changes.push({ field, oldValue, newValue });
        });
        return { parsed: p, status: changes.length > 0 ? 'updated' : 'unchanged', changes, existingId: existing.id };
      });
      // 신규/수정이 위로, 변경없음은 아래로 (같은 상태 안에서는 원래 순서 유지)
      const statusOrder = { new: 0, updated: 1, unchanged: 2 } as const;
      rows.sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);

      setImportPreview({ kind: 'application', rows, skipped, warnings });
    } else if (kind === 'promotion') {
      const { rows: promoRows, warnings } = parsePromotionWorkbook(wb);
      if (promoRows.length === 0) {
        onMessage(['반편성내역에서 진급 대상을 찾지 못했습니다.', ...warnings].join('\n'));
        return;
      }
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const unmatchedIdx = new Set<number>();
      promoRows.forEach((p, i) => {
        const idx = mine.findIndex(s => sameNo(s.grade, p.oldGrade) && sameNo(s.cls, p.oldCls) && sameNo(s.num, p.oldNum) && s.name === p.oldName);
        if (idx === -1) unmatchedIdx.add(i);
      });
      setImportPreview({ kind: 'promotion', rows: promoRows, warnings, unmatchedIdx });
    } else {
      onMessage('엑셀 양식을 인식하지 못했습니다. 학생 신청서 또는 반편성내역 양식인지 확인해주세요.');
    }
  };

  // 읽는 동안 동그라미 창(LoadingPopup open={busy})을 띄운다
  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    setReading(true);
    await paint();
    try { await readFile(e); } finally { setReading(false); }
  };

  // 미리보기에서 "가져오기"를 눌렀을 때 실제로 저장한다.
  const confirm = async (plan?: RosterPlan) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !importPreview) return;
    setImporting(true);
    await paint();
    try {
      const all = await readData<Student & { userId: string }>('students.json');
      const mine = all.filter(s => s.userId === uid || s.userId === '');
      const others = all.filter(s => !(s.userId === uid || s.userId === ''));

      if (importPreview.kind === 'roster') {
        if (!plan) return;
        const merged = mine.map(s => ({ ...s })) as Stored[];
        let added = 0, moved = 0, left = 0;
        importPreview.rows.forEach(({ r }, i) => {
          const choice = plan.choices[i];
          const g = Number(r.grade) || 0;
          const gradeInfo = (prev?: Record<string, unknown>) => ({ ...EMPTY_GRADE_INFO, ...prev, class: Number(r.cls) || null, number: Number(r.num) || null });
          if (choice === 'new') {
            const s = blankStudent({ id: `roster-${Date.now()}-${i}`, grade: r.grade, cls: r.cls, num: r.num, name: r.name, gender: r.gender || '남' }) as Stored;
            s.userId = uid;
            if (r.birthDate) s.birthDate = r.birthDate;
            if (g) { s.currentGrade = g; s.gradeData = { [g]: gradeInfo() }; }
            merged.push(s);
            added++;
            return;
          }
          const t = merged.find(s => s.id === choice);
          if (!t) return;
          // 새 학년 칸을 만들고(있던 내용은 그대로), 지난 학년 칸은 손대지 않는다
          // 명단에서 학년·반·번호를 못 읽은 칸은 원래 값을 그대로 둔다
          if (r.grade) t.grade = r.grade;
          if (r.cls) t.cls = r.cls;
          if (r.num) t.num = r.num;
          const tg = Number(t.grade) || 0;
          if (tg) {
            t.currentGrade = tg;
            t.gradeData = { ...t.gradeData, [tg]: { ...EMPTY_GRADE_INFO, ...t.gradeData?.[tg], class: Number(t.cls) || null, number: Number(t.num) || null } };
          }
          if (r.birthDate && !t.birthDate) t.birthDate = r.birthDate;
          if (r.gender) t.gender = r.gender;
          t.enrolled = true; t.enrollStatus = '재학';
          moved++;
        });
        Object.entries(plan.leave).forEach(([id, status]) => {
          const t = merged.find(s => s.id === id);
          if (!t) return;
          t.enrolled = false; t.enrollStatus = status;
          if (status === '졸업') t.graduateYear = importPreview.year - 1;
          left++;
        });
        await writeData('students.json', [...others, ...merged]);
        await onSaved();
        setImportPreview(null);
        onMessage(`${added}명 새로 추가, ${moved}명 학년·반 반영${left ? `, ${left}명 졸업·전학 처리` : ''}`);
        return;
      }

      if (importPreview.kind === 'application') {
        let created = 0, updated = 0, unchanged = 0;
        const merged = [...mine];
        importPreview.rows.forEach(row => {
          if (row.status === 'new') {
            const { genderRead: _g, ...parsed } = row.parsed;
            merged.push({ ...parsed, userId: uid } as unknown as Student & { userId: string });
            created++;
          } else if (row.status === 'updated') {
            const idx = merged.findIndex(s => s.id === row.existingId);
            if (idx !== -1) {
              const patch: Record<string, string | boolean> = {};
              row.changes.forEach(c => { patch[c.field] = c.newValue; });
              merged[idx] = { ...merged[idx], ...patch };
              updated++;
            }
          } else {
            unchanged++;
          }
        });
        await writeData('students.json', [...others, ...merged]);
        await onSaved();
        setImportPreview(null);
        onMessage(`${created}명 신규 추가, ${updated}명 정보 갱신, ${unchanged}명 변경사항 없음${importPreview.skipped ? `, ${importPreview.skipped}건 형식 오류로 건너뜀` : ''}`);
      } else {
        let promoted = 0, unmatched = 0;
        const merged = mine.map(s => ({ ...s }));
        importPreview.rows.forEach(p => {
          const idx = merged.findIndex(s => sameNo(s.grade, p.oldGrade) && sameNo(s.cls, p.oldCls) && sameNo(s.num, p.oldNum) && s.name === p.oldName);
          if (idx === -1) { unmatched++; return; }

          const target = merged[idx] as Student & { userId: string; gradeData?: Record<number, any> };
          const oldGradeNum = Number(p.oldGrade) || 0;
          const prevSnapshot = target.gradeData?.[oldGradeNum] ?? {};
          target.gradeData = {
            ...target.gradeData,
            [oldGradeNum]: {
              class: Number(p.oldCls) || null, number: Number(p.oldNum) || null,
              householdQualification: target.householdQual, caseManagement: false,
              contact: '', guardianPhone: '', studentPhone: '', zipCode: '', address: '',
              riskLevel: '', strengths: '', difficulties: '', scholarships: '', opinion: '', memo: '',
              ...prevSnapshot, // 이미 학년별 상세정보가 있으면 그 값을 우선 보존
            },
          };
          target.grade = p.newGrade;
          target.cls = p.newCls;
          target.num = p.newNum;
          target.name = p.newName;
          promoted++;
        });
        await writeData('students.json', [...others, ...merged]);
        await onSaved();
        setImportPreview(null);
        onMessage(`${promoted}명 진급 반영, ${unmatched}명은 학생목록에 없어 무시`);
      }
    } finally {
      setImporting(false);
    }
  };

  return {
    preview: importPreview, importing, busy: reading || importing, busyMessage: importing ? '저장하는 중이에요' : '파일을 읽고 있어요',
    onFileChange, confirm, cancel: () => setImportPreview(null),
    picking, openPicker: () => setPicking(true), closePicker: () => setPicking(false), choose,
  };
}
