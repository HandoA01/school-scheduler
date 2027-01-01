import * as XLSX from 'xlsx';
import type { Student } from '../types';
import { normalizeBirth, genderOf } from './importRoster';

// 신청서 엑셀 "학생자격" 열 이름 -> 앱 필드명 (표 디자인과 동일한 이름 기준)
export const WELFARE_HEADER_MAP: Record<string, keyof Student> = {
  '생계': 'welfare_생계', '의료': 'welfare_의료', '주거': 'welfare_주거', '교육': 'welfare_교육',
  '한부모': 'welfare_한부모', '차상위': 'welfare_차상위',
  '학교장': 'welfare_학교장', '국가유형': 'welfare_국가유형',
  '다자녀': 'welfare_다자녀', '탈북': 'welfare_탈북', '다문화': 'welfare_다문화',
  '조손가정': 'welfare_조손', '소년소녀': 'welfare_소년소녀', '보훈대상': 'welfare_보훈대상',
  '특수교육': 'welfare_특수', '난민': 'welfare_난민', '기타': 'welfare_기타',
};

// 파일마다 문구가 조금 다른 학생자격 열의 별칭 (기본 라벨로 못 찾을 때 추가로 시도)
const WELFARE_HEADER_ALIASES: Record<string, string[]> = {
  '국가유형': ['국가유형', '국가유공'],
};

// 신청서 엑셀에서 앱이 실제로 값을 들고 있는 열만 내보낸다 (순번/신청구분/주민번호/
// 심사결과/결재 등 앱에 저장하지 않는 행정 처리용 열은 애초에 포함하지 않음).
export const APPLICATION_HEADER_ROW = [
  '학년', '반', '번호', '성명',
  ...Object.keys(WELFARE_HEADER_MAP),
  '가구자격', '중위소득(%)',
  '보호자_연락처', '우편번호', '주소',
];

export function buildStudentExportRows(students: Student[]): (string | number)[][] {
  const headers = APPLICATION_HEADER_ROW;
  const at = (label: string) => headers.indexOf(label);

  const dataRows = students.map((s) => {
    const row: (string | number)[] = Array(headers.length).fill('');
    row[at('학년')] = s.grade;
    row[at('반')] = s.cls;
    row[at('번호')] = s.num;
    row[at('성명')] = s.name;
    row[at('가구자격')] = s.householdQual ?? '';
    row[at('중위소득(%)')] = s.incomeRatio ?? '';

    Object.entries(WELFARE_HEADER_MAP).forEach(([label, field]) => {
      if ((s as any)[field]) row[at(label)] = '●';
    });

    const gradeData = (s as any).gradeData as Record<number, { guardianPhone?: string; zipCode?: string; address?: string }> | undefined;
    const gd = gradeData?.[Number(s.grade)];
    if (gd) {
      row[at('보호자_연락처')] = gd.guardianPhone ?? '';
      row[at('우편번호')] = gd.zipCode ?? '';
      row[at('주소')] = gd.address ?? '';
    }
    return row;
  });

  return [headers, ...dataRows];
}

export function parseResidentId(raw: string): { gender: '남' | '여' | null; birthDate: string } {
  let digits = (raw || '').replace(/[^0-9]/g, '');
  // 엑셀이 주민번호를 숫자로 바꾸면 2000년대생(04…)의 앞 0이 빠져 12자리가 된다 → 한 자리씩 밀려 성별·생일이 틀어지던 원인
  if (digits.length === 12) digits = '0' + digits;
  if (digits.length < 7) return { gender: null, birthDate: '' };
  const yy = digits.slice(0, 2);
  const mm = digits.slice(2, 4);
  const dd = digits.slice(4, 6);
  const g = digits[6];
  const centuryMap: Record<string, number> = {
    '9': 1800, '0': 1800, '1': 1900, '2': 1900, '5': 1900, '6': 1900, '3': 2000, '4': 2000, '7': 2000, '8': 2000,
  };
  const century = centuryMap[g] ?? 1900;
  if (!(Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31)) return { gender: null, birthDate: '' };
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

function findAllIndices(cells: string[], candidates: string[]): number[] {
  const res: number[] = [];
  cells.forEach((c, i) => { if (matchesAny(c, candidates)) res.push(i); });
  return res;
}

// 열 순서(위치)는 전혀 보지 않고 이름만 본다. 파일마다 "보호자_연락처"/"학부모 연락처"/"전화번호"처럼
// 열 이름이 조금씩 달라서, 정확히 일치하는 이름이 없으면 공백·기호를 무시하고 후보 단어들로 유사 매칭한다.
const normalizeHeader = (s: string) => s.replace(/[\s_()（）〔〕\-·./]/g, '');

function findColumn(headers: string[], candidates: string[]): number {
  const normHeaders = headers.map(normalizeHeader);
  for (const cand of candidates) {
    const nc = normalizeHeader(cand);
    const i = normHeaders.findIndex(h => h === nc);
    if (i !== -1) return i;
  }
  for (const cand of candidates) {
    const nc = normalizeHeader(cand);
    const i = normHeaders.findIndex(h => h.includes(nc));
    if (i !== -1) return i;
  }
  return -1;
}

const GUARDIAN_PHONE_CANDIDATES = ['보호자_연락처', '보호자연락처', '보호자전화번호', '학부모연락처', '학부모전화번호', '연락처', '전화번호', '휴대폰번호', '휴대전화', '핸드폰번호'];
const ZIPCODE_CANDIDATES = ['우편번호', '우편'];
const ADDR_CANDIDATES = ['주소', '거주지', '소재지', '자택주소'];
const ADDR2_CANDIDATES = ['구체주소', '상세주소', '나머지주소'];
const HOUSEHOLD_QUAL_CANDIDATES = ['가구자격'];
const INCOME_RATIO_CANDIDATES = ['중위소득'];
const RESIDENT_ID_CANDIDATES = ['학생주민번호', '학생주민등록번호', '주민번호', '주민등록번호'];
// 보호자 주민번호 열이 학생 것보다 왼쪽에 있으면 그 열을 읽어 생년월일·성별이 부모 것으로 들어갔다 → 보호자 열은 빼고 찾는다
const GUARDIAN_HEADER = /보호자|학부모|부모|아버지|어머니|부친|모친/;
const findStudentColumn = (headers: string[], candidates: string[]) =>
  findColumn(headers.map(h => (GUARDIAN_HEADER.test(h) ? '' : h)), candidates);
export const findResidentIdColumn = (headers: string[]) => findStudentColumn(headers, RESIDENT_ID_CANDIDATES);
const BIRTH_CANDIDATES = ['생년월일', '학생생년월일', '생일', '출생일'];
const GENDER_CANDIDATES = ['성별', '학생성별'];

/** 생년월일 칸: 2004-05-12 · 2004.5.12 · 20040512 · 040512 · 엑셀 날짜 · 040512-4****** 모두 읽는다 */
export function parseBirthCell(raw: unknown): { gender: '남' | '여' | null; birthDate: string } {
  // 엑셀 날짜 서식 칸은 날짜 일련번호(예: 38119)로 읽힌다
  if (typeof raw === 'number' && raw > 10000 && raw < 80000) {
    const d = XLSX.SSF.parse_date_code(raw);
    return { gender: null, birthDate: `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` };
  }
  const t = String(raw ?? '').trim();
  if (/^\d{6}\s*-\s*\d/.test(t)) return parseResidentId(t); // 주민번호 앞자리 모양이면 성별도 같이
  return { gender: null, birthDate: normalizeBirth(t) };
}

// 학생자격 O/X 열에서 "미체크"로 흔히 쓰이는 표기들. 이 중 하나와 (공백 무시하고) 일치하면 미체크로 본다.
const UNCHECKED_MARKERS = ['X', 'Ｘ', '0', 'N', 'NO', 'FALSE', '아니오', '미체크', '미선택', '해당없음'];
const isUncheckedMarker = (v: string): boolean => UNCHECKED_MARKERS.includes(v.trim().toUpperCase());

// 학년/반/번호/성명은 파일 종류 판별(신청서 vs 반편성) 기준이라 정확한 이름이 특히 중요하다.
// "성명" 대신 "학생명"을 쓰는 등 흔한 변형을 후보로 넣어둔다.
const GRADE_HEADER_CANDIDATES = ['학년'];
const CLASS_HEADER_CANDIDATES = ['반', '학급'];
const NUM_HEADER_CANDIDATES = ['번호', '순번'];
const NAME_HEADER_CANDIDATES = ['성명', '이름', '학생명', '학생성명'];

const matchesAny = (cell: string, candidates: string[]): boolean => {
  const nc = normalizeHeader(cell);
  return candidates.some(c => nc === normalizeHeader(c));
};
const hasMatch = (cells: string[], candidates: string[]): boolean => cells.some(c => matchesAny(c, candidates));
const countMatches = (cells: string[], candidates: string[]): number => cells.filter(c => matchesAny(c, candidates)).length;

function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < rows.length; i++) {
    const cells = (rows[i] || []).map(c => String(c ?? '').trim());
    if (hasMatch(cells, GRADE_HEADER_CANDIDATES) && hasMatch(cells, CLASS_HEADER_CANDIDATES) &&
        hasMatch(cells, NUM_HEADER_CANDIDATES) && hasMatch(cells, NAME_HEADER_CANDIDATES)) return i;
  }
  return -1;
}

// "학생자격"처럼 여러 열을 묶는 큰 제목이 위 줄에 있고, 실제 세부 열 이름(생계급여/의료급여 등)은
// 그 아래 줄(때로는 두 줄 아래)에 있는 다단 헤더 양식이 있다. 몇 줄짜리 헤더인지는 파일마다 달라서,
// 학년/반/번호/성명이 있는 줄(headerRowIdx) 다음부터 그 네 자리가 전부 비어있는 동안은 계속 "헤더가
// 이어지는 줄"로 보고, 실제 값이 채워진 첫 줄을 데이터 시작 줄로 삼는다.
// 각 열의 최종 이름은 헤더로 판단된 모든 줄의 글자를 합쳐서 만든다 (예: "학생자격" + "생계급여" -> "학생자격 생계급여") -
// 위치가 아니라 글자 포함 여부로 찾는 findColumn과 맞물려, 큰 제목 칸과 세부 칸이 서로 다른 줄에 있어도 찾아진다.
function buildEffectiveHeaders(rows: unknown[][], headerRowIdx: number): { headers: string[]; dataStartRow: number; headerRowCount: number } {
  const row0 = (rows[headerRowIdx] || []).map(c => String(c ?? '').trim());
  const gradeI = row0.findIndex(c => matchesAny(c, GRADE_HEADER_CANDIDATES));
  const clsI = row0.findIndex(c => matchesAny(c, CLASS_HEADER_CANDIDATES));
  const numI = row0.findIndex(c => matchesAny(c, NUM_HEADER_CANDIDATES));
  const nameI = row0.findIndex(c => matchesAny(c, NAME_HEADER_CANDIDATES));
  const coreIdxs = [gradeI, clsI, numI, nameI].filter(i => i !== -1);

  const MAX_EXTRA_HEADER_ROWS = 4;
  const headerRows: string[][] = [row0];
  let extra = 0;
  while (extra < MAX_EXTRA_HEADER_ROWS) {
    const nextRaw = rows[headerRowIdx + 1 + extra];
    if (!nextRaw) break;
    const next = nextRaw.map(c => String(c ?? '').trim());
    const stillHeader = coreIdxs.every(i => !next[i]);
    if (!stillHeader) break;
    headerRows.push(next);
    extra++;
  }

  const width = Math.max(...headerRows.map(r => r.length));
  const headers = Array.from({ length: width }, (_, i) =>
    headerRows.map(r => r[i] || '').filter(Boolean).join(' ')
  );
  return { headers, dataStartRow: headerRowIdx + headerRows.length, headerRowCount: headerRows.length };
}

// 파일에 따라 "신청자주소"처럼 하나의 헤더 칸(병합)이 실제로는 우편번호/주소/상세주소 등 여러 데이터 열에
// 걸쳐 있고, 그 여러 열을 구분하는 세부 열 이름은 따로 없는 경우가 있다. 이런 경우 헤더 셀이 실제로 몇 열까지
// 병합되어 있는지를 시트의 병합 정보(!merges)에서 직접 찾아 우편번호(첫 열)/주소(나머지 열)로 나눠 읽는다.
function findHeaderMergeSpan(sheet: XLSX.WorkSheet, headerRowIdx: number, headerRowCount: number, col: number): number {
  if (col === -1) return col;
  const merges = (sheet['!merges'] || []) as Array<{ s: { r: number; c: number }; e: { r: number; c: number } }>;
  const merge = merges.find(m => m.s.c === col && m.s.r >= headerRowIdx && m.s.r < headerRowIdx + headerRowCount && m.e.c > m.s.c);
  return merge ? merge.e.c : col;
}

function sheetRows(workbook: XLSX.WorkBook, sheetNameHint: string): { sheet: XLSX.WorkSheet; rows: unknown[][] } {
  const sheetName = workbook.SheetNames.find(n => n.includes(sheetNameHint)) ?? workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  return { sheet, rows };
}

/** 업로드된 워크북이 "반편성내역(진급)" 양식인지, 신청서(학생자격) 양식인지 판별한다.
 *  반편성내역은 헤더 행에 학년/반/번호/성명이 이전반+진급학적로 두 번씩 나온다. */
export function detectWorkbookKind(workbook: XLSX.WorkBook): 'promotion' | 'application' | 'unknown' {
  const { rows } = sheetRows(workbook, '');
  for (const row of rows) {
    const cells = (row || []).map(c => String(c ?? '').trim());
    if (!hasMatch(cells, CLASS_HEADER_CANDIDATES) || !hasMatch(cells, NUM_HEADER_CANDIDATES) || !hasMatch(cells, NAME_HEADER_CANDIDATES)) continue;
    const gradeCount = countMatches(cells, GRADE_HEADER_CANDIDATES);
    if (gradeCount >= 2) return 'promotion';
    if (gradeCount === 1) return 'application';
  }
  return 'unknown';
}

export interface ParsedStudent extends Student {
  gradeData?: Record<number, {
    class: number | null; number: number | null; householdQualification: string;
    caseManagement: boolean; contact: string; guardianPhone: string; studentPhone: string;
    zipCode: string; address: string; riskLevel: string; strengths: string;
    difficulties: string; scholarships: string; opinion: string; memo: string;
  }>;
  birthDate?: string;
  genderRead?: boolean; // 파일에서 성별을 읽었는지 (못 읽으면 gender는 기본값 남이라 기존 학생을 덮어쓰지 않는다). 저장하지 않는다
}

/** 불러오기로 새로 만드는 학생의 기본값 (신청서·반편성 명단이 같이 쓴다). 체크 항목은 모두 꺼진 '일반' 학생 */
export function blankStudent(base: Pick<Student, 'id' | 'grade' | 'cls' | 'num' | 'name' | 'gender'> & Partial<Student>): ParsedStudent {
  return {
    manageType: '', householdQual: '', incomeRatio: '',
    welfare_생계: false, welfare_의료: false, welfare_주거: false, welfare_교육: false,
    welfare_한부모: false, welfare_차상위: false, welfare_학교장: false, welfare_국가유형: false,
    welfare_다문화: false, welfare_조손: false, welfare_특수: false, welfare_기타: false,
    welfare_다자녀: false, welfare_탈북: false, welfare_소년소녀: false, welfare_보훈대상: false, welfare_난민: false,
    welfare_위탁: false, welfare_외국인: false, welfare_한부모가정: false,
    risk_기초학력: false,
    risk_미달: false, risk_정서: false, risk_스마트폰: false, risk_인터넷: false,
    risk_가족수: '', risk_형제수: '', risk_SR: false, risk_기타: false,
    siblings: '', scholarship: false, programCount: '',
    afterSchool: '', homeVisit: '', summary: '', enrolled: true,
    ...base,
  };
}

export interface ImportResult {
  students: ParsedStudent[];
  skipped: number;
  warnings: string[];
  // 이 파일에서 실제로 열을 인식한 필드들 (가구자격/중위소득/학생자격 체크 항목).
  // 재불러오기로 기존 학생을 갱신할 때, 열을 못 찾은 필드는 비교/덮어쓰기 대상에서 아예 제외해야
  // "파일에 그 열이 없어서 빈 값으로 읽힌 것"과 "실제로 체크가 해제된 것"이 섞이지 않는다.
  syncableFields: (keyof Student)[];
}

export function parseStudentWorkbook(workbook: XLSX.WorkBook): ImportResult {
  const warnings: string[] = [];
  const { sheet, rows } = sheetRows(workbook, '학생명단');

  const headerRowIdx = findHeaderRow(rows);
  if (headerRowIdx === -1) {
    return { students: [], skipped: 0, warnings: ['학년/반/번호/성명 헤더 행을 찾지 못했습니다. 엑셀 양식을 확인해주세요.'], syncableFields: [] };
  }
  const { headers, dataStartRow, headerRowCount } = buildEffectiveHeaders(rows, headerRowIdx);

  const addr1Idx = findColumn(headers, ADDR_CANDIDATES);
  // "신청자주소"처럼 헤더 한 칸이 우편번호/주소/상세주소 등 여러 데이터 열에 걸쳐 병합되어 있고
  // 세부 열 이름은 따로 없는 경우, 병합 범위를 직접 찾아 우편번호(첫 열)/주소(나머지 열)로 나눈다.
  const addrMergeEnd = findHeaderMergeSpan(sheet, headerRowIdx, headerRowCount, addr1Idx);
  const addrIsMergedSpan = addr1Idx !== -1 && addrMergeEnd > addr1Idx;

  const addr2IdxRaw = findColumn(headers, ADDR2_CANDIDATES);
  // '주소'가 '구체주소' 같은 열에도 부분일치해 addr1/addr2가 같은 열을 중복으로 가리킬 수 있어 방지
  const addr2Idx = addr2IdxRaw === addr1Idx ? -1 : addr2IdxRaw;

  const idx = {
    grade: findColumn(headers, GRADE_HEADER_CANDIDATES), cls: findColumn(headers, CLASS_HEADER_CANDIDATES),
    num: findColumn(headers, NUM_HEADER_CANDIDATES), name: findColumn(headers, NAME_HEADER_CANDIDATES),
    residentId: findResidentIdColumn(headers),
    birth: findStudentColumn(headers, BIRTH_CANDIDATES),
    gender: findStudentColumn(headers, GENDER_CANDIDATES),
    householdQual: findColumn(headers, HOUSEHOLD_QUAL_CANDIDATES),
    incomeRatio: findColumn(headers, INCOME_RATIO_CANDIDATES),
    guardianPhone: findColumn(headers, GUARDIAN_PHONE_CANDIDATES),
    zipCode: addrIsMergedSpan ? addr1Idx : findColumn(headers, ZIPCODE_CANDIDATES),
    addr1: addr1Idx,
    addr2: addr2Idx,
  };

  const welfareIdx = Object.entries(WELFARE_HEADER_MAP)
    .map(([label, field]) => [findColumn(headers, WELFARE_HEADER_ALIASES[label] ?? [label]), field, label] as [number, keyof Student, string]);
  welfareIdx.forEach(([i, , label]) => { if (i === -1) warnings.push(`'${label}'에 대응하는 열을 찾지 못해 건너뜁니다.`); });

  if (idx.householdQual === -1) warnings.push("'가구자격' 열을 찾지 못했습니다.");
  if (idx.incomeRatio === -1) warnings.push("'중위소득(%)' 열을 찾지 못했습니다.");

  const syncableFields: (keyof Student)[] = [
    ...(idx.householdQual !== -1 ? (['householdQual'] as const) : []),
    ...(idx.incomeRatio !== -1 ? (['incomeRatio'] as const) : []),
    // 주민번호 열이 있으면 성별·생년월일도 다시 맞춘다 (전엔 빠져 있어, 한 번 틀리게 들어간 성별은 다시 불러와도 그대로였다)
    ...(idx.residentId !== -1 || idx.gender !== -1 || idx.birth !== -1 ? (['gender'] as (keyof Student)[]) : []),
    ...(idx.residentId !== -1 || idx.birth !== -1 ? (['birthDate'] as unknown as (keyof Student)[]) : []),
    ...welfareIdx.filter(([i]) => i !== -1).map(([, field]) => field),
  ];

  const students: ParsedStudent[] = [];
  let skipped = 0;

  for (let r = dataStartRow; r < rows.length; r++) {
    const row = (rows[r] || []) as unknown[];
    const cell = (i: number) => (i === -1 ? '' : String(row[i] ?? '').trim());

    const grade = cell(idx.grade), cls = cell(idx.cls), name = cell(idx.name);
    const numRaw = cell(idx.num);
    const num = numRaw ? numRaw.padStart(2, '0') : ''; // 번호는 항상 2자리로 고정("8" -> "08")
    if (!grade && !cls && !numRaw && !name) continue; // 빈 행
    if (!name) { skipped++; continue; }

    // 주민번호가 먼저, 못 읽으면 생년월일·성별 열
    const rid = parseResidentId(cell(idx.residentId));
    const bc = idx.birth === -1 ? { gender: null, birthDate: '' } : parseBirthCell(row[idx.birth]);
    const birthDate = rid.birthDate || bc.birthDate;
    const gender = rid.gender ?? (idx.gender === -1 ? null : genderOf(cell(idx.gender)) || null) ?? bc.gender;
    const guardianPhone = cell(idx.guardianPhone);
    const zipCode = cell(idx.zipCode);
    const address = addrIsMergedSpan
      ? Array.from({ length: addrMergeEnd - addr1Idx }, (_, k) => cell(addr1Idx + 1 + k)).filter(Boolean).join(' ')
      : [cell(idx.addr1), cell(idx.addr2)].filter(Boolean).join(' ');
    const householdQual = cell(idx.householdQual);
    const incomeRatio = idx.incomeRatio !== -1
      ? formattedCellText(sheet, r, idx.incomeRatio, cell(idx.incomeRatio)).replace(/%$/, '').trim()
      : '';

    const student = blankStudent({ id: `imp-${Date.now()}-${r}`, grade, cls, num, name, gender: gender ?? '남', householdQual, incomeRatio });

    if (birthDate) student.birthDate = birthDate;
    if (gender) student.genderRead = true;

    // 신청서 양식은 O(선택)/X(비선택)로 표시되는데, 값이 있으면 무조건 체크로 처리하면 X도 체크되어버린다.
    // 미체크로 흔히 쓰이는 표기(X, 0, N, FALSE 등)만 명시적으로 미체크 처리하고,
    // 그 외 값(O, ●, ㅇ, V, 1 등)이 있으면 체크로 본다.
    welfareIdx.forEach(([i, field]) => {
      if (i === -1) return;
      const v = cell(i);
      if (v && !isUncheckedMarker(v)) (student as any)[field] = true;
    });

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

  return { students, skipped, warnings, syncableFields };
}

// ─── 반편성내역(진급) 엑셀 ────────────────────────────────────────────────────

export interface PromotionRow {
  oldGrade: string; oldCls: string; oldNum: string; oldName: string;
  newGrade: string; newCls: string; newNum: string; newName: string;
}

export interface PromotionResult {
  rows: PromotionRow[];
  warnings: string[];
}

export function parsePromotionWorkbook(workbook: XLSX.WorkBook): PromotionResult {
  const { rows } = sheetRows(workbook, '반편성');

  let headerRowIdx = -1;
  let headers: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const cells = (rows[i] || []).map(c => String(c ?? '').trim());
    const gradeCount = countMatches(cells, GRADE_HEADER_CANDIDATES);
    if (gradeCount >= 2 && hasMatch(cells, CLASS_HEADER_CANDIDATES) && hasMatch(cells, NUM_HEADER_CANDIDATES) && hasMatch(cells, NAME_HEADER_CANDIDATES)) {
      headerRowIdx = i; headers = cells; break;
    }
  }
  if (headerRowIdx === -1) {
    return { rows: [], warnings: ['반편성내역 헤더 행(이전반/진급학적)을 찾지 못했습니다. 엑셀 양식을 확인해주세요.'] };
  }

  const gradeIdxs = findAllIndices(headers, GRADE_HEADER_CANDIDATES);
  const clsIdxs = findAllIndices(headers, CLASS_HEADER_CANDIDATES);
  const numIdxs = findAllIndices(headers, NUM_HEADER_CANDIDATES);
  const nameIdxs = findAllIndices(headers, NAME_HEADER_CANDIDATES);

  const warnings: string[] = [];
  if (gradeIdxs.length < 2 || clsIdxs.length < 2 || numIdxs.length < 2 || nameIdxs.length < 2) {
    warnings.push('이전반/진급학적 열 중 일부를 찾지 못해 정확하지 않을 수 있습니다.');
  }
  const [oldGradeI, newGradeI] = gradeIdxs;
  const [oldClsI, newClsI] = clsIdxs;
  const [oldNumI, newNumI] = numIdxs;
  const [oldNameI, newNameI] = nameIdxs;

  const padNum = (v: string) => (v ? v.padStart(2, '0') : '');
  const result: PromotionRow[] = [];

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = (rows[r] || []) as unknown[];
    const cell = (i: number | undefined) => (i === undefined || i === -1 ? '' : String(row[i] ?? '').trim());

    const oldName = cell(oldNameI);
    if (!oldName) continue; // 빈 행 / 이전반 정보 없는 행은 건너뜀

    result.push({
      oldGrade: cell(oldGradeI), oldCls: cell(oldClsI), oldNum: padNum(cell(oldNumI)), oldName,
      newGrade: cell(newGradeI), newCls: cell(newClsI), newNum: padNum(cell(newNumI)),
      newName: cell(newNameI) || oldName,
    });
  }

  return { rows: result, warnings };
}
