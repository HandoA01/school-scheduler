import * as XLSX from 'xlsx';
import type { Student } from '../types';

// 신청서 엑셀 "학생자격" 열 이름 -> 앱 필드명 (표 디자인과 동일한 이름 기준)
const WELFARE_HEADER_MAP: Record<string, keyof Student> = {
  '생계': 'welfare_생계', '의료': 'welfare_의료', '주거': 'welfare_주거', '교육': 'welfare_교육',
  '한부모': 'welfare_한부모', '차상위': 'welfare_차상위',
  '학교장': 'welfare_학교장', '국가유형': 'welfare_국가유형',
  '다자녀': 'welfare_다자녀', '탈북': 'welfare_탈북', '다문화': 'welfare_다문화',
  '조손가정': 'welfare_조손', '소년소녀': 'welfare_소년소녀', '보훈대상': 'welfare_보훈대상',
  '특수교육': 'welfare_특수', '난민': 'welfare_난민', '기타': 'welfare_기타',
};

const REQUIRED_HEADERS = ['학년', '반', '번호', '성명'];

function parseResidentId(raw: string): { gender: '남' | '여' | null; birthDate: string } {
  const digits = (raw || '').replace(/[^0-9]/g, '');
  if (digits.length < 7) return { gender: null, birthDate: '' };
  const yy = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const dd = digits.slice(4, 6);
  const g = digits[6];
  const centuryMap: Record<string, number> = {
    '9': 1800, '0': 1800, '1': 1900, '2': 1900, '5': 1900, '6': 1900, '3': 2000, '4': 2000, '7': 2000, '8': 2000,
  };
  const century = centuryMap[g] ?? 1900;
  const gender: '남' | '여' | null = ['1', '3', '5', '7'].includes(g) ? '남' : ['2', '4', '6', '8'].includes(g) ? '여' : null;
  return { gender, birthDate: `${century + Number(yy)}-${mm}-${dd}` };
}

// 셀 서식이 반영된 표시 텍스트를 우선 사용 (퍼센트 서식 셀은 raw 값이 0.55처럼 나오는데,
// .w는 화면에 보이는 "55%" 그대로라 이걸 쓰면 스케일이 어긋나지 않는다)
function formattedCellText(sheet: XLSX.WorkSheet, r: number, c: number, fallback: string): string {
  const cellObj = sheet[XLSX.utils.encode_cell({ r, c })];
  if (cellObj && typeof cellObj.w === 'string' && cellObj.w.trim()) return cellObj.w.trim();
  return fallback;
}

function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < rows.length; i++) {
    const cells = (rows[i] || []).map(c => String(c ?? '').trim());
    if (REQUIRED_HEADERS.every(h => cells.includes(h))) return i;
  }
  return -1;
}

export interface ParsedStudent extends Student {
  gradeData?: Record<number, {
    class: number | null; number: number | null; householdQualification: string;
    caseManagement: boolean; contact: string; guardianPhone: string; studentPhone: string;
    zipCode: string; address: string; riskLevel: string; strengths: string;
    difficulties: string; scholarships: string; opinion: string; memo: string;
  }>;
  birthDate?: string;
}

export interface ImportResult {
  students: ParsedStudent[];
  skipped: number;
  warnings: string[];
}

export function parseStudentWorkbook(workbook: XLSX.WorkBook): ImportResult {
  const warnings: string[] = [];
  const sheetName = workbook.SheetNames.find(n => n.includes('학생명단')) ?? workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  const headerRowIdx = findHeaderRow(rows);
  if (headerRowIdx === -1) {
    return { students: [], skipped: 0, warnings: ['학년/반/번호/성명 헤더 행을 찾지 못했습니다. 엑셀 양식을 확인해주세요.'] };
  }
  const headers = (rows[headerRowIdx] || []).map(c => String(c ?? '').trim());
  const colIndex = (label: string) => headers.indexOf(label);
  const fuzzyIndex = (part: string) => headers.findIndex(h => h.replace(/\s/g, '').includes(part));

  const idx = {
    grade: colIndex('학년'), cls: colIndex('반'), num: colIndex('번호'), name: colIndex('성명'),
    residentId: colIndex('주민번호'),
    householdQual: colIndex('가구자격'),
    incomeRatio: fuzzyIndex('중위소득'),
    guardianPhone: colIndex('보호자_연락처'),
    zipCode: colIndex('우편번호'),
    addr1: colIndex('주소'),
    addr2: headers.findIndex(h => h.includes('구체주소')),
  };

  const welfareIdx = Object.entries(WELFARE_HEADER_MAP)
    .map(([label, field]) => [colIndex(label), field] as [number, keyof Student]);
  welfareIdx.forEach(([i, field]) => { if (i === -1) warnings.push(`'${field}'에 대응하는 열을 찾지 못해 건너뜁니다.`); });

  if (idx.householdQual === -1) warnings.push("'가구자격' 열을 찾지 못했습니다.");
  if (idx.incomeRatio === -1) warnings.push("'중위소득(%)' 열을 찾지 못했습니다.");

  const students: ParsedStudent[] = [];
  let skipped = 0;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = (rows[r] || []) as unknown[];
    const cell = (i: number) => (i === -1 ? '' : String(row[i] ?? '').trim());

    const grade = cell(idx.grade), cls = cell(idx.cls), name = cell(idx.name);
    const numRaw = cell(idx.num);
    const num = numRaw ? numRaw.padStart(2, '0') : ''; // 번호는 항상 2자리로 고정("8" -> "08")
    if (!grade && !cls && !numRaw && !name) continue; // 빈 행
    if (!name) { skipped++; continue; }

    const { gender, birthDate } = parseResidentId(cell(idx.residentId));
    const guardianPhone = cell(idx.guardianPhone);
    const zipCode = cell(idx.zipCode);
    const address = [cell(idx.addr1), cell(idx.addr2)].filter(Boolean).join(' ');
    const householdQual = cell(idx.householdQual);
    const incomeRatio = idx.incomeRatio !== -1
      ? formattedCellText(sheet, r, idx.incomeRatio, cell(idx.incomeRatio)).replace(/%$/, '').trim()
      : '';

    const student = {
      id: `imp-${Date.now()}-${r}`,
      grade, cls, num, name,
      gender: gender ?? '남',
      manageType: '', householdQual, incomeRatio,
      welfare_생계: false, welfare_의료: false, welfare_주거: false, welfare_교육: false,
      welfare_한부모: false, welfare_차상위: false, welfare_학교장: false, welfare_국가유형: false,
      welfare_다문화: false, welfare_조손: false, welfare_특수: false, welfare_기타: false,
      welfare_다자녀: false, welfare_탈북: false, welfare_소년소녀: false, welfare_보훈대상: false, welfare_난민: false,
      risk_미달: false, risk_정서: false, risk_스마트폰: false, risk_인터넷: false,
      risk_가족수: '', risk_형제수: '', risk_SR: false, risk_기타: false,
      siblings: '', scholarship: false, programCount: '',
      afterSchool: '', homeVisit: '', summary: '', enrolled: true,
    } as ParsedStudent;

    if (birthDate) student.birthDate = birthDate;

    welfareIdx.forEach(([i, field]) => { if (i !== -1 && cell(i)) (student as any)[field] = true; });

    if (guardianPhone || zipCode || address || cls || num) {
      const g = Number(grade) || 0;
      student.gradeData = {
        [g]: {
          class: Number(cls) || null, number: Number(num) || null,
          householdQualification: householdQual, caseManagement: false,
          contact: '', guardianPhone, studentPhone: '', zipCode, address,
          riskLevel: '', strengths: '', difficulties: '', scholarships: '', opinion: '', memo: '',
        },
      };
    }

    students.push(student);
  }

  return { students, skipped, warnings };
}
