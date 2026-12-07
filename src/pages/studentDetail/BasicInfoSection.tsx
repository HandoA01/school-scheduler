import { useGradeCount } from '../../store/schoolStore';
import React from 'react';
import { ChevronDown } from 'lucide-react';
import RemoveButton from '../../components/ui/RemoveButton';
import { computeHouseholdQualLabel } from '../../lib/householdQual';
import { EMPTY_DETAIL, EMPTY_GRADE_INFO } from '../../constants/student';
import type { Student, GradeInfo, FamilyMember, StudentDetailExtra, TeacherRosterEntry, HomeVisitRecord } from '../../types';
import {
  cardS, inputS, labelS, thL, tdL, grayBoxS, formatPhone,
  CardTitle, CardEditButton, useEditNudge, UpdatedBadge, Tooltip, HoverTip, SiblingPicker, CheckCell, WelfareServicePicker, SubTabBar, ProfilePhoto, MealResolutionFields,
  type FullStudent, type WelfareServiceCategoryGroup,
} from './common';

// ─── 기본정보 탭 전용 스타일 ───────────────────────────────────────────────────

const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 40, resize: 'vertical', lineHeight: 1.4, fontSize: 10.5 };
const TITLE_H = 20;
const SUB_H = 15;
// 머리글은 가로쓰기. 두 줄까지 들어가는 높이만 준다(예: 특수\n교육)
const HEADER_H = 24;
// 항목명 줄은 두 줄만 들어가면 되므로 세로쓰기 때처럼 크게 잡지 않는다
const HEADER_H_TALL = HEADER_H + 4;
const thV: React.CSSProperties = { ...thL, whiteSpace: 'pre-line', wordBreak: 'keep-all', lineHeight: 1.25, padding: '4px 2px', minWidth: 22, height: HEADER_H, verticalAlign: 'middle', letterSpacing: '-0.2px' };
const thV2: React.CSSProperties = { ...thV };
const thVTall: React.CSSProperties = { ...thV, height: HEADER_H_TALL };
const thV2Tall: React.CSSProperties = { ...thV2, height: HEADER_H_TALL };
// 체크 행 셀 높이는 머리글보다 넉넉히 (이전 대비 약 1.5배)
const tdCompact: React.CSSProperties = { ...tdL, padding: '4px', minWidth: 24, height: 35 };
// 묶음 제목 줄이 없는 표(위기군)용 - 옆 표의 머리글 두 줄만큼을 최소 높이로 잡고,
// 실제 높이는 표 전체를 옆 표에 맞춰 늘려서 맞춘다(세로쓰기 글자 크기에 따라 달라지므로)
const thVFull: React.CSSProperties = { ...thV, height: 'auto', minHeight: TITLE_H + HEADER_H_TALL };
const thV2Full: React.CSSProperties = { ...thV2, height: 'auto', minHeight: TITLE_H + HEADER_H_TALL };
// 학년도/학년·반·번호/담임교사/가구자격 표 - 내용 크기 표라 가로 패딩을 넉넉히
const thGrade: React.CSSProperties = { ...thL, padding: '5px 12px' };
const tdGrade: React.CSSProperties = { ...tdL, padding: '5px 12px', whiteSpace: 'nowrap' };
// 학교장(담임) 추천으로 올릴 때 필요한 증빙자료 - 학교장(담임) 칸에 마우스를 가까이 가져가면 보인다
const SCHOOL_HEAD_PROOF = '[증빙자료]\n- 학교장(담임) 추천서\n- 객관적 증빙 자료\n- 보호자 신청서 및 동의서';

const COL_W = 38;
// 학습 정서 행동 위기군 - 학생목록 표(ALL_COLS)의 위기군 묶음과 같은 필드·순서를 쓴다
const RISK_COLS: Array<{ label: string; key: keyof Student; wrap?: boolean }> = [
  { label: '기초\n학력', key: 'risk_기초학력', wrap: true },
  { label: '3RS', key: 'risk_미달' },
  { label: '정서\n행동', key: 'risk_정서', wrap: true },
  { label: '스마\n트폰', key: 'risk_스마트폰', wrap: true },
  { label: '인터넷', key: 'risk_인터넷' },
];
const COL_W_QUAL = 32;
// 연락처·주소 등 회색 입력칸 - 보기/편집 구분 없이 항상 이 모양(색·크기 고정)
const grayInputS: React.CSSProperties = { ...grayBoxS, padding: '5px 12px', width: '100%', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };

// 재학상태 뱃지 색상 (재학은 기존 role 뱃지와 같은 파란색 유지)
const ENROLL_STATUS_META: Record<'재학' | '전학' | '유예' | '졸업', { color: string; bg: string }> = {
  재학: { color: 'var(--on-primary)', bg: 'var(--primary)' },
  전학: { color: 'var(--tone-neutral-fg, var(--text-muted))', bg: 'var(--tone-neutral-bg, #f0f0f0)' },
  유예: { color: 'var(--tone-warning-fg, var(--warning))', bg: 'var(--tone-warning-bg, #fff7ed)' },
  졸업: { color: 'var(--tone-success-fg, #166534)', bg: 'var(--tone-success-bg, #dcfce7)' },
};

// 관리유형 드롭다운(교육복지사/기관연계/프로그램/해당없음) 선택 색상
const ROLE_DROPDOWN_OPTIONS = ["W'er", 'Agt', 'PM', ''] as const;
const ROLE_META: Record<string, { label: string; bg: string; color: string }> = {
  "W'er": { label: '교육복지사', bg: '#4F5FE0', color: 'var(--on-primary)' },
  Agt:    { label: '기관연계',   bg: '#C9A227', color: 'var(--on-primary)' },
  PM:     { label: '프로그램',   bg: 'var(--surface)',    color: 'var(--text)' },
  '':     { label: '해당없음',   bg: 'var(--surface)',    color: 'var(--text-muted)' },
};

const Req: React.FC = () => <span style={{ color: '#e11d48', fontSize: 11, fontWeight: 700, marginRight: 3 }}>*</span>;

const formatBirthDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 4) return d;
  if (d.length <= 6) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
};

const formatTime = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}:${d.slice(2)}`;
};

const parseHM = (s: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};

const sleepDuration = (bedTime: string, wakeTime: string): string => {
  const bed = parseHM(bedTime);
  const wake = parseHM(wakeTime);
  if (bed === null || wake === null) return '';
  let diff = wake - bed;
  if (diff <= 0) diff += 24 * 60;
  return `평균 ${Math.floor(diff / 60)}시간 ${String(diff % 60).padStart(2, '0')}분`;
};

// ─── 기본정보 영역 ────────────────────────────────────────────────────────────

interface BasicInfoCardProps {
  cur: FullStudent;
  detail: StudentDetailExtra;
  editMode: boolean;
  isNew: boolean;
  studentId: string | null;
  studentDirectory: FullStudent[];
  welfareCategories: WelfareServiceCategoryGroup[];
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
  setField: <K extends keyof FullStudent>(key: K, value: FullStudent[K]) => void;
  setGradeField: <K extends keyof GradeInfo>(grade: number, key: K, value: GradeInfo[K]) => void;
  handleGradeChange: (g: number) => void;
  activeGrade: number;
  gd: GradeInfo;
  gradeData: Record<number, GradeInfo>;
  gradeNums: number[];
  gradeYear: (g: number) => number;
  curEnrollStatus: '전학' | '유예' | '재학' | '졸업';
  computedHouseholdQual: string;
  computedFamilyType: string;
  computedGuardianRelation: string;
  autoProgramCount: number;
  autoScholarshipCount: number;
  familyTypeGroups: Array<{ title: string; tooltip?: string; cols: Array<{ label: string; key: keyof Student; wrap?: boolean }> }>;
  boolField: (key: keyof Student) => boolean;
  qualified60: boolean;
  isPotential: boolean;
  isGeneralQual: boolean;
  teacherRoster: TeacherRosterEntry[];
  // 수정 버튼과 무관하게 바로 반영/저장 (save=false면 타이핑 중이라 화면만, blur 등에서 save=true)
  patchNow: (mut: (s: FullStudent) => FullStudent, save?: boolean) => void;
  // 영역 연필 버튼 (신규 입력 땐 없음 — 머리말 저장 버튼을 쓴다)
  edit?: { onEdit: () => void; onCancel: () => void; onSave: () => void; saving: boolean };
}

export const BasicInfoCard: React.FC<BasicInfoCardProps> = ({
  edit, cur, detail, editMode, isNew, studentId, studentDirectory, welfareCategories, setDetail, setField, setGradeField, handleGradeChange,
  activeGrade, gd, gradeData, gradeNums, gradeYear, curEnrollStatus,
  computedHouseholdQual, computedFamilyType, computedGuardianRelation, autoProgramCount, autoScholarshipCount,
  familyTypeGroups, boolField, qualified60, isPotential, isGeneralQual,
  teacherRoster, patchNow,
}) => {
  // 묶음 구분 없이 한 표로 보여주므로 열만 이어 붙이고, 설명(?)은 묶음에 달려 있던 것을 쓴다
  const familyTypeCols = familyTypeGroups.flatMap(g => g.cols);
  const familyTypeTooltip = familyTypeGroups.find(g => g.tooltip);
  const gradeCount = useGradeCount();
  const age = cur.birthDate ? (new Date().getFullYear() - Number(cur.birthDate.slice(0, 4)) + 1) : null;

  // 항상 편집 가능한 항목용 헬퍼
  const detailPatch = (patch: Partial<StudentDetailExtra>, save = true) =>
    patchNow(s => ({ ...s, detail: { ...EMPTY_DETAIL(), ...s.detail, ...patch } }), save);
  const gradePatch = (grade: number, patch: Partial<GradeInfo>, save = true) =>
    patchNow(s => { const g = s.gradeData ?? {}; return { ...s, gradeData: { ...g, [grade]: { ...EMPTY_GRADE_INFO, ...g[grade], ...patch } } }; }, save);
  const fieldPatch = (patch: Partial<FullStudent>, save = true) => patchNow(s => ({ ...s, ...patch }), save);
  const boolNow = (key: keyof Student) => patchNow(s => ({ ...s, [key]: !(s as any)[key] }));
  const roleNow = (role: GradeInfo['role']) =>
    patchNow(s => { const g = s.gradeData ?? {}; return { ...s, manageType: role ?? '', gradeData: { ...g, [activeGrade]: { ...EMPTY_GRADE_INFO, ...g[activeGrade], role } } }; });
  const commit = () => patchNow(s => s, true);
  const today = () => new Date().toISOString().slice(0, 10);

  // curEnrollStatus도 예전 데이터에 4개 값 외의 것이 들어있을 수 있어 안전하게 기본값(재학)으로 대체
  const enrollMeta = ENROLL_STATUS_META[curEnrollStatus] ?? ENROLL_STATUS_META['재학'];

  // 예전 데이터에 저장된 role 값이 W'er/Agt/PM/'' 중 하나가 아닐 수도 있어(오타, 마이그레이션 전 값 등)
  // ROLE_META에 없는 값이면 "해당없음"으로 취급해 화면이 깨지지 않도록 한다.
  const roleMeta = ROLE_META[gd.role] ?? ROLE_META[''];

  const { nudge, onClickCapture } = useEditNudge(editMode || !edit);

  return (
    <div style={cardS} onClickCapture={onClickCapture}>
      <CardTitle right={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', borderRadius: 999, overflow: 'hidden', border: '1px solid var(--border)', minWidth: 260 }}>
          <div style={{ position: 'relative' }}>
            <ChevronDown size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: roleMeta.color, pointerEvents: 'none' }} />
            <select value={ROLE_META[gd.role] ? gd.role : ''}
              onChange={e => roleNow(e.target.value as GradeInfo['role'])}
              style={{
                WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none',
                border: 'none', outline: 'none', padding: '3px 20px 3px 26px', minWidth: 130,
                fontSize: 9, fontWeight: 700, textAlign: 'center', fontFamily: 'inherit', cursor: 'pointer',
                background: roleMeta.bg, color: roleMeta.color,
              }}>
              {ROLE_DROPDOWN_OPTIONS.map(v => <option key={v} value={v} style={{ background: 'var(--surface)', color: 'var(--text)' }}>{ROLE_META[v].label}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, background: 'var(--surface)' }} />
        </div>
        {edit && <CardEditButton editing={editMode} onEdit={edit.onEdit} onDone={edit.onCancel} onSave={edit.onSave} saving={edit.saving} nudge={nudge} />}
        </div>
      }>기본정보 영역</CardTitle>

      <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {editMode ? (
                  <>
                    <Req />
                    <input value={cur.name} onChange={e => setField('name', e.target.value)} placeholder="이름"
                      style={{ ...inputS, fontSize: 15, fontWeight: 800, width: 90, padding: '3px 6px' }} />
                    {isNew && (
                      <>
                        <Req />
                        <select value={cur.currentGrade ?? 1} onChange={e => handleGradeChange(Number(e.target.value))}
                          style={{ ...inputS, fontSize: 10, width: 62, padding: '3px 4px' }}>
                          {Array.from({ length: gradeCount }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}학년</option>)}
                        </select>
                      </>
                    )}
                  </>
                ) : (
                  <span style={{ fontSize: 17, fontWeight: 800 }}>{cur.name}</span>
                )}
                {editMode ? (
                  <select value={ENROLL_STATUS_META[curEnrollStatus] ? curEnrollStatus : '재학'}
                    onChange={e => { const v = e.target.value as typeof curEnrollStatus; setField('enrollStatus', v); setField('enrolled', v === '재학'); }}
                    style={{ padding: '2px 6px', borderRadius: 6, fontSize: 9, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${enrollMeta.color}`, background: enrollMeta.bg, color: enrollMeta.color }}>
                    {(['재학', '전학', '유예', '졸업'] as const).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 9, fontWeight: 700, background: enrollMeta.bg, color: enrollMeta.color }}>{curEnrollStatus}</span>
                )}
              </div>
              {editMode ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Req />
                  <select value={cur.gender ?? '남'} onChange={e => setField('gender', e.target.value as FullStudent['gender'])}
                    style={{ ...inputS, padding: '2px 4px', fontSize: 9, width: 48 }}>
                    <option value="남">남</option>
                    <option value="여">여</option>
                  </select>
                  <input value={cur.birthDate ?? ''} onChange={e => setField('birthDate', formatBirthDate(e.target.value))} placeholder="생년월일(0000-00-00)"
                    style={{ ...inputS, padding: '2px 6px', fontSize: 9, width: 108 }} maxLength={10} />
                </div>
              ) : (
                <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
              )}
              <div style={{ height: 8 }} />
              <SiblingPicker refs={detail.siblingRefs} editable={editMode} students={studentDirectory} selfId={studentId ?? ''} onChange={t => setDetail('siblingRefs', t)} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'flex-start', gap: 14, flexShrink: 0, whiteSpace: 'nowrap', borderLeft: '1px solid var(--border)', paddingLeft: 14 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>가구자격</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{computedHouseholdQual}</div>
                {cur.incomeRatio && <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>가정유형</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{computedFamilyType}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>주양육자</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{computedGuardianRelation}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>참여P/G</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{autoProgramCount}개</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>장학금</div>
                <div style={{ fontSize: 12, fontWeight: 700 }}>{autoScholarshipCount}회</div>
              </div>
            </div>

            <div style={{ flexShrink: 0, marginLeft: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <table style={{ borderCollapse: 'collapse', height: 'fit-content', border: '1px solid var(--border)' }}>
              <thead>
                <tr>
                  <th style={{ ...thGrade, width: 52 }} rowSpan={2}>학년도</th>
                  <th style={{ ...thGrade, width: 78 }} rowSpan={2}>{editMode ? <><Req />학년·반·번호</> : '학년·반·번호'}</th>
                  <th style={{ ...thGrade, width: 58 }} rowSpan={2}>담임교사</th>
                  <th style={{ ...thGrade, width: 52 }} rowSpan={2}>가구자격</th>
                </tr>
              </thead>
              <tbody>
                {gradeNums.slice().reverse().map(g => {
                  const row = gradeData[g] ?? gd;
                  return (
                    <tr key={g}>
                      <td style={tdGrade}>{gradeYear(g)}</td>
                      <td style={tdGrade}>
                        {editMode ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                            {g}-
                            <input value={row.class ?? ''} onChange={e => {
                              const cls = e.target.value === '' ? null : Number(e.target.value);
                              setGradeField(g, 'class', cls);
                              // 반을 입력/변경하면 그 반에 등록된 담임교사로 맞춰준다.
                              // 단, 사용자가 직접 입력한 담임(비어있지도 않고 이전 반 명단값도 아님)은 지우지 않는다.
                              if (cls != null) {
                                const teacherOf = (c: number) => teacherRoster.find(e2 => e2.year === gradeYear(g) && e2.grade === g && e2.cls === c)?.teacher ?? '';
                                const nextTeacher = teacherOf(cls);
                                const prevTeacher = row.class != null ? teacherOf(row.class) : '';
                                if (nextTeacher && nextTeacher !== row.teacher && (!row.teacher || row.teacher === prevTeacher)) {
                                  setGradeField(g, 'teacher', nextTeacher);
                                }
                              }
                            }}
                              placeholder="반" style={{ ...inputS, width: 26, textAlign: 'center', padding: '4px 2px', fontSize: 9.5, borderRadius: 0 }} />
                            -
                            <input value={row.number ?? ''} onChange={e => setGradeField(g, 'number', e.target.value === '' ? null : Number(e.target.value))}
                              placeholder="번호" style={{ ...inputS, width: 30, textAlign: 'center', padding: '4px 2px', fontSize: 9.5, borderRadius: 0 }} />
                          </div>
                        ) : `${g}-${row.class ?? '—'}-${row.number ?? '—'}`}
                      </td>
                      {/* 담임교사는 명단(설정)에서 불러온 값만 표시 - 직접 입력 없음 */}
                      <td style={tdGrade}>{row.teacher || '—'}</td>
                      {/* 학생목록 표와 동일하게 축약 라벨(생계/의료/한부모 등)로 표시 — 렌더 시점 계산이라 기존 학생도 자동 반영 */}
                      <td style={tdGrade}>{computeHouseholdQualLabel(row.householdQualification ? { ...cur, householdQual: row.householdQualification } : cur) || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {editMode && (() => {
              const missing = Array.from({ length: gradeCount }, (_, i) => i + 1).filter(n => !gradeNums.includes(n));
              if (missing.length === 0) return null;
              return (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {missing.map(n => (
                    <button key={n} type="button" onClick={() => setGradeField(n, 'teacher', gradeData[n]?.teacher ?? '')}
                      style={{ padding: '3px 8px', border: '1px dashed var(--border)', borderRadius: 6, background: 'var(--surface)', color: 'var(--text-muted)', fontSize: 9, cursor: 'pointer', fontFamily: 'inherit' }}>
                      + {n}학년 추가
                    </button>
                  ))}
                </div>
              );
            })()}
            </div>
          </div>

          {editMode && (
            <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>가구자격/가정유형은 아래 표 체크값, 주양육자는 가족 영역 가족관계 표 체크값, 참여P/G·장학금은 자동 집계됩니다</div>
          )}

          <div style={{ height: 1, background: 'var(--border)' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 9, fontWeight: 700, flexShrink: 0 }}>필요 복지서비스</span>
            <WelfareServicePicker categories={welfareCategories} tags={detail.welfareServices} editable onChange={t => detailPatch({ welfareServices: t, assessNeededSupport: t })} />
          </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 0.48, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>학생 연락처</span>
          <input value={gd.studentPhone} onChange={e => gradePatch(activeGrade, { studentPhone: formatPhone(e.target.value) }, false)} onBlur={commit} placeholder="—" style={grayInputS} />
        </div>
        <div style={{ flex: 0.48, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>주양육자 연락처</span>
          <input value={gd.guardianPhone} onChange={e => gradePatch(activeGrade, { guardianPhone: formatPhone(e.target.value) }, false)} onBlur={commit} placeholder="—" style={grayInputS} />
        </div>
        <div style={{ flex: 2.1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>주소</span>
          <div style={{ display: 'flex', gap: 6 }}>
            <input value={gd.zipCode} onChange={e => gradePatch(activeGrade, { zipCode: e.target.value }, false)} onBlur={commit} placeholder="우편번호" style={{ ...grayInputS, width: 65, flexShrink: 0, padding: '5px 8px' }} />
            <input value={gd.address} onChange={e => gradePatch(activeGrade, { address: e.target.value }, false)} onBlur={commit} placeholder="—" style={{ ...grayInputS, flex: 1 }} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, alignItems: 'stretch', marginTop: 10 }}>
        <ProfilePhoto path={detail.photoPath} editable={editMode} onPick={p => setDetail('photoPath', p)} />

        {/* 윗줄: 학생자격 + 위기군 / 아랫줄: 유형별 현황 */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
        <div style={{ flex: 10, minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
            학생자격
            <span style={{ fontWeight: 700, fontSize: 9, color: 'var(--text-muted)' }}>(중위소득:</span>
            <input value={cur.incomeRatio ?? ''} onChange={e => fieldPatch({ incomeRatio: e.target.value.replace(/[^\d.]/g, '') }, false)} onBlur={commit}
              placeholder="00" style={{ border: 'none', outline: 'none', background: 'transparent', width: 22, padding: 0, fontSize: 9, fontWeight: 700, color: 'var(--text)', fontFamily: 'inherit', textAlign: 'center' }} />
            <span style={{ fontWeight: 700, fontSize: 9, color: 'var(--text-muted)' }}>%)</span>
          </div>
          <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed', marginTop: 3, width: '100%' }}>
            <colgroup>{Array.from({ length: 10 }, (_, i) => <col key={i} style={{ minWidth: COL_W_QUAL }} />)}</colgroup>
            <thead>
              <tr>
                <th style={{ ...thL, height: TITLE_H }} colSpan={4}>수급자</th>
                <th style={thV} rowSpan={2}>한부모</th>
                <th style={thV} rowSpan={2}>차상위</th>
                <th style={thV} rowSpan={2}>60%</th>
                <th style={thV} rowSpan={2}>
                  <HoverTip text={SCHOOL_HEAD_PROOF}>
                    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.15 }}>
                      학교장
                      <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>(담임)</span>
                    </span>
                  </HoverTip>
                </th>
                <th style={thV} rowSpan={2}>잠재적</th>
                <th style={thV} rowSpan={2}>일반</th>
              </tr>
              <tr>
                <th style={thVTall}>생계</th><th style={thVTall}>의료</th><th style={thVTall}>주거</th><th style={thVTall}>교육</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_생계')} editable onToggle={() => boolNow('welfare_생계')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_의료')} editable onToggle={() => boolNow('welfare_의료')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_주거')} editable onToggle={() => boolNow('welfare_주거')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_교육')} editable onToggle={() => boolNow('welfare_교육')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_한부모')} editable onToggle={() => boolNow('welfare_한부모')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_차상위')} editable onToggle={() => boolNow('welfare_차상위')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_60이하') || qualified60} editable onToggle={() => boolNow('welfare_60이하')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_학교장')} editable onToggle={() => boolNow('welfare_학교장')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_잠재적') || isPotential} editable onToggle={() => boolNow('welfare_잠재적')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_일반') || isGeneralQual} editable onToggle={() => boolNow('welfare_일반')} /></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 학습 정서 행동 위기군 - 학생목록 표의 같은 열과 같은 필드를 쓴다 */}
        <div style={{ flex: 5, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {/* 이 묶음은 flex 열이라 제목 아래 여백과 표 위 여백이 합쳐지지 않는다.
              옆 학생자격(일반 블록)은 합쳐져 10px이 되므로 여기서는 제목 여백을 0으로 둔다 */}
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 0, whiteSpace: 'nowrap' }}>
            학습 정서 행동 위기군
          </div>
          <table style={{ borderCollapse: 'collapse', border: '1px solid var(--border)', tableLayout: 'fixed', width: '100%', marginTop: 3, flex: 1 }}>
            <colgroup>{RISK_COLS.map((c, i) => <col key={i} style={{ minWidth: COL_W }} />)}</colgroup>
            <thead>
              <tr>{RISK_COLS.map(c => <th key={c.key} style={c.wrap ? thV2Full : thVFull}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              <tr>{RISK_COLS.map(c => (
                <td key={c.key} style={tdCompact}>
                  <CheckCell checked={boolField(c.key)} editable onToggle={() => boolNow(c.key)} />
                </td>
              ))}</tr>
            </tbody>
          </table>
        </div>
        </div>

        {/* 가정유형 - 묶음 없이 한 표로, 국가명 입력은 제목 줄에 둔다 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 'var(--fs-10)', fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span>가정유형 <span style={{ fontWeight: 400, fontSize: 'var(--fs-8)', color: 'var(--text-muted)' }}>(일반가정 포함)중복체크 가능</span></span>
            <span style={{ fontWeight: 400, fontSize: 'var(--fs-8)', color: 'var(--text-muted)', marginLeft: 6 }}>국가명</span>
            <input value={detail.migrationCountry} onChange={e => detailPatch({ migrationCountry: e.target.value }, false)} onBlur={commit} placeholder="국가명"
              style={{ ...inputS, fontSize: 'var(--fs-8)', padding: '2px 8px', width: 90, borderRadius: 'var(--r-10)' }} />
          </div>
          <table style={{ borderCollapse: 'collapse', border: '1px solid var(--border)', tableLayout: 'fixed', width: '100%' }}>
            <colgroup>{familyTypeCols.map((c, i) => <col key={i} style={{ minWidth: COL_W }} />)}</colgroup>
            <thead>
              <tr>
                <th style={{ ...thL, whiteSpace: 'nowrap', height: TITLE_H }} colSpan={familyTypeCols.length}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>유형별 현황{familyTypeTooltip && <Tooltip text={`[${familyTypeTooltip.title}]
${familyTypeTooltip.tooltip}`} />}</span>
                </th>
              </tr>
              <tr>{familyTypeCols.map(c => <th key={c.label} style={c.wrap ? thV2Tall : thVTall}>{c.label}</th>)}</tr>
            </thead>
            <tbody>
              <tr>{familyTypeCols.map(c => (
                <td key={c.label} style={tdCompact}>
                  <CheckCell checked={boolField(c.key)} editable onToggle={() => boolNow(c.key)} />
                </td>
              ))}</tr>
            </tbody>
          </table>
        </div>

        </div>
      </div>

    </div>
  );
};

// ─── 의견·비고 영역 ──────────────────────────────────────────────────────────
// 가족 영역에 속한 내용이 아니라 카드를 따로 둔다.

export const OpinionNoteCard: React.FC<{
  detail: StudentDetailExtra;
  patchDetail: (patch: Partial<StudentDetailExtra>) => void;
}> = ({ detail, patchDetail }) => {
  const today = () => new Date().toISOString().slice(0, 10);
  // 의견 두 칸이 위, 비고가 아래.
  // 카드가 남는 높이를 받으면 입력칸이 나눠 가져 카드 안에 빈 자리가 남지 않는다.
  const col: React.CSSProperties = { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' };
  const head: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 };
  const headLabel: React.CSSProperties = { fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' };
  const area: React.CSSProperties = { ...textareaS, ...grayBoxS, flex: 1, minHeight: 72, resize: 'vertical' };
  return (
    <div style={{ ...cardS, flex: 1, minHeight: 0, gap: 6 }}>
      <div style={{ display: 'flex', gap: 10, flex: 1, minHeight: 0 }}>
        <div style={col}>
          <div style={head}>
            <span style={headLabel}>교육복지사 의견</span>
            <UpdatedBadge date={detail.welfareOpinionUpdatedAt} />
          </div>
          <textarea value={detail.welfareOpinion} placeholder="—"
            onChange={e => patchDetail({ welfareOpinion: e.target.value, welfareOpinionUpdatedAt: today() })} style={area} />
        </div>
        <div style={col}>
          <div style={head}>
            <span style={headLabel}>담임교사 및 외부담당자 의견</span>
            <UpdatedBadge date={detail.teacherOpinionUpdatedAt} />
          </div>
          <textarea value={detail.teacherOpinion} placeholder="—"
            onChange={e => patchDetail({ teacherOpinion: e.target.value, teacherOpinionUpdatedAt: today() })} style={area} />
        </div>
      </div>

      <div style={{ ...col, flex: 0.7 }}>
        <div style={head}>
          <span style={headLabel}>비고</span>
          <UpdatedBadge date={detail.noteUpdatedAt} />
        </div>
        <textarea value={detail.note} placeholder="—"
          onChange={e => patchDetail({ note: e.target.value, noteUpdatedAt: today() })}
          style={{ ...area, minHeight: 52 }} />
      </div>
    </div>
  );
};

// ─── 가족 영역 ───────────────────────────────────────────────────────────────

interface FamilyAreaCardProps {
  detail: StudentDetailExtra;
  editMode: boolean;         // 가족관계 표(행 추가/삭제)만 이 값에 따름
  onToggleEdit?: () => void; // 가족 영역 연필 버튼 (입력은 바로 저장되므로 완료만)
  alwaysEdit: boolean;       // 그 외 항목(가정형태·취침시간·식사·주거환경)은 항상 편집
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
  patchDetail: (patch: Partial<StudentDetailExtra>) => void; // 여러 필드 동시 변경(가정형태 세부)
  familyTab: string;
  setFamilyTab: (t: string) => void;
  homeVisits: HomeVisitRecord[];
  onNavigateToHomeVisit?: (recordId: string) => void;
}

export const FamilyAreaCard: React.FC<FamilyAreaCardProps> = ({ detail, editMode, onToggleEdit, alwaysEdit, setDetail, patchDetail, familyTab, setFamilyTab, homeVisits, onNavigateToHomeVisit }) => {
  const latestVisit = homeVisits.slice().sort((a, b) => {
    const dc = b.date.localeCompare(a.date);
    return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
  })[0];
  const { nudge, onClickCapture } = useEditNudge(editMode || !onToggleEdit);

  return (
  <div style={cardS} onClickCapture={onClickCapture}>
    <CardTitle right={onToggleEdit && <CardEditButton editing={editMode} onEdit={onToggleEdit} onDone={onToggleEdit} nudge={nudge} />}>가족 영역</CardTitle>

    <div>
      <div style={{ fontSize: 11, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>가정형태</div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 10.5, alignItems: 'center' }}>
        {([
          { key: '한부모' as const, subs: ['부', '모'] },
          { key: '조손' as const, subs: ['조부', '조모'] },
          { key: '일반' as const, subs: ['부', '모'] },
          { key: '친인척/위탁' as const, subs: [] as string[] },
          { key: '보호시설(그룹홈 등)' as const, subs: [] as string[] },
        ]).map(opt => (
          <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
              <input type="checkbox" checked={detail.familyEnvType === opt.key} onChange={() => patchDetail({ familyEnvType: opt.key })} style={{ accentColor: 'var(--primary)' }} />
              {opt.key}
            </label>
            {opt.subs.length > 0 && (
              <span style={{ display: 'flex', alignItems: 'center' }}>
                (
                {opt.subs.map((sub, i) => {
                  // 부·모 / 조부·조모는 둘 다 고를 수 있어 쉼표로 이어 저장 (예: "부,모")
                  const picked = detail.familyEnvType === opt.key ? detail.familyEnvSub.split(',').filter(Boolean) : [];
                  const on = picked.includes(sub);
                  return (
                    <label key={sub} style={{ display: 'flex', alignItems: 'center', gap: 2, cursor: 'pointer', marginLeft: i > 0 ? 4 : 0 }}>
                      <input type="checkbox" checked={on}
                        onChange={() => patchDetail({ familyEnvType: opt.key, familyEnvSub: opt.subs.filter(x => x === sub ? !on : picked.includes(x)).join(',') })}
                        style={{ accentColor: 'var(--primary)' }} />
                      {sub}
                    </label>
                  );
                })}
                )
              </span>
            )}
          </div>
        ))}
      </div>
    </div>


    <div>
      <SubTabBar tabs={['가족관계', '주거환경', '취침시간', '식사 해결 방법']} active={familyTab} onChange={setFamilyTab} />
      <div style={{ paddingTop: 10 }}>
        {familyTab === '가족관계' ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <colgroup>
                <col style={{ width: 44 }} /><col style={{ width: 70 }} /><col style={{ width: 64 }} /><col style={{ width: 50 }} />
                <col style={{ width: 70 }} /><col style={{ width: 40 }} /><col style={{ width: 125 }} /><col />
                {editMode && <col style={{ width: 28 }} />}
              </colgroup>
              <thead>
                <tr>
                  <th style={thL}>주양육자</th>
                  <th style={thL}>성명</th><th style={thL}>관계</th><th style={thL}>연령</th><th style={thL}>직업</th>
                  <th style={thL}>동거</th><th style={thL}>연락처</th><th style={thL}>비고 (건강·국적·형제)</th>
                  {editMode && <th style={thL} />}
                </tr>
              </thead>
              <tbody>
                {detail.familyMembers.map((m, i) => (
                  <tr key={m.id}>
                    <td style={tdL}>
                      <CheckCell checked={m.isPrimary} editable={editMode} onToggle={() => setDetail('familyMembers', detail.familyMembers.map((x, j) => ({ ...x, isPrimary: j === i })))} />
                    </td>
                    {(['name', 'relation', 'age', 'job'] as const).map(k => (
                      <td key={k} style={tdL}>
                        {editMode ? <input value={m[k]} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m[k] || '—'}
                      </td>
                    ))}
                    <td style={tdL}>
                      <span onClick={() => editMode && setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, cohabiting: !x.cohabiting } : x))} style={{ cursor: editMode ? 'pointer' : 'default' }}>
                        {m.cohabiting ? 'O' : 'X'}
                      </span>
                    </td>
                    <td style={tdL}>
                      {editMode ? <input value={m.contact} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, contact: formatPhone(e.target.value) } : x))} style={{ ...inputS, width: '100%', textAlign: 'center' }} /> : m.contact || '—'}
                    </td>
                    <td style={{ ...tdL, textAlign: 'left' }}>
                      {editMode ? <input value={m.note} onChange={e => setDetail('familyMembers', detail.familyMembers.map((x, j) => j === i ? { ...x, note: e.target.value } : x))} style={{ ...inputS, width: '100%' }} /> : m.note || '—'}
                    </td>
                    {editMode && (
                      <td style={tdL}>
                        <RemoveButton onClick={() => setDetail('familyMembers', detail.familyMembers.filter((_, j) => j !== i))} />
                      </td>
                    )}
                  </tr>
                ))}
                {/* 내용이 적어도 표 모양이 유지되도록 기본 3줄을 채운다 */}
                {Array.from({ length: Math.max(0, 3 - detail.familyMembers.length) }, (_, i) => (
                  <tr key={`blank-${i}`}>
                    {Array.from({ length: editMode ? 9 : 8 }, (_, j) => <td key={j} style={{ ...tdL, height: 26 }} />)}
                  </tr>
                ))}
              </tbody>
            </table>
            {editMode && (
              <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '', isPrimary: detail.familyMembers.length === 0 } as FamilyMember])}
                style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed var(--border-strong)', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 9.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
            )}
          </div>
        ) : familyTab === '주거환경' ? (
          <textarea value={detail.housingEnv} onChange={e => setDetail('housingEnv', e.target.value)} placeholder="—" style={textareaS} />
        ) : familyTab === '취침시간' ? (
          <div style={{ ...grayBoxS, display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5 }}>
            <span>취침</span>
            <input value={detail.bedTime} onChange={e => setDetail('bedTime', formatTime(e.target.value))} placeholder="00:00" style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 10.5, width: 42, textAlign: 'center' }} maxLength={5} />
            <span>~ 기상</span>
            <input value={detail.wakeTime} onChange={e => setDetail('wakeTime', formatTime(e.target.value))} placeholder="00:00" style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 10.5, width: 42, textAlign: 'center' }} maxLength={5} />
            {sleepDuration(detail.bedTime, detail.wakeTime) && <span style={{ color: 'var(--text-muted)', fontSize: 9.5 }}>({sleepDuration(detail.bedTime, detail.wakeTime)})</span>}
          </div>
        ) : (
          <MealResolutionFields detail={detail} editMode={alwaysEdit} setDetail={setDetail} />
        )}
      </div>
    </div>

    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 4 }}>
        <div style={{ width: 4, height: 18, background: 'var(--primary)', borderRadius: 2 }} />
        <span style={{ fontSize: 11, fontWeight: 700 }}>가정방문 기록지</span>
      </div>
      <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
        <colgroup><col style={{ width: 60 }} /><col /><col style={{ width: 64 }} /></colgroup>
        <thead>
          <tr>
            <th style={thL}>횟수</th>
            <th style={thL}>가장 최근 방문일</th>
            <th style={thL} />
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={tdL}>{homeVisits.length}건</td>
            <td style={tdL}>{latestVisit?.date || '—'}</td>
            <td style={tdL}>
              <span onClick={() => latestVisit && onNavigateToHomeVisit?.(latestVisit.id)}
                style={{ fontWeight: 700, color: latestVisit ? 'var(--primary)' : 'var(--text-muted)', cursor: latestVisit ? 'pointer' : 'default' }}>이동</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

  </div>
  );
};

