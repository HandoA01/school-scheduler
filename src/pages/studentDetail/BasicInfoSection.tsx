import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Users, ChevronDown } from 'lucide-react';
import RemoveButton from '../../components/RemoveButton';
import ActionButton from '../../components/ActionButton';
import type { Student, GradeInfo, FamilyMember, StudentDetailExtra, TeacherRosterEntry, HomeVisitRecord } from '../../types';
import {
  cardS, inputS, labelS, thL, tdL, grayBoxS, formatPhone,
  CardTitle, UpdatedBadge, Tooltip, SiblingPicker, Dot, CheckCell, WelfareServicePicker, SubTabBar, ProfilePhoto, MealResolutionFields,
  type FullStudent, type WelfareServiceCategoryGroup,
} from './common';

// ─── 기본정보 탭 전용 스타일 ───────────────────────────────────────────────────

const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 40, resize: 'vertical', lineHeight: 1.4, fontSize: 13.5 };
const textDisplayS: React.CSSProperties = { ...textareaS, border: '1px solid transparent', background: 'transparent', whiteSpace: 'pre-wrap' };
const TITLE_H = 24;
const SUB_H = 18;
const HEADER_H = 46;
const HEADER_H_TALL = HEADER_H + SUB_H;
const thV: React.CSSProperties = { ...thL, writingMode: 'vertical-rl', textOrientation: 'upright', padding: '5px 2px', letterSpacing: 1, minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thV2: React.CSSProperties = { ...thL, whiteSpace: 'pre-line', lineHeight: 1.25, padding: '4px 3px', minWidth: 22, height: HEADER_H, verticalAlign: 'middle' };
const thVTall: React.CSSProperties = { ...thV, height: HEADER_H_TALL };
const thV2Tall: React.CSSProperties = { ...thV2, height: HEADER_H_TALL };
const tdCompact: React.CSSProperties = { ...tdL, padding: '5px 4px', minWidth: 22 };
const COL_W = 38;
const COL_W_QUAL = 32;
const inputGrayS: React.CSSProperties = { ...inputS, padding: '5px 12px', fontSize: 14, borderRadius: 8 };

// 재학상태 뱃지 색상 (재학은 기존 role 뱃지와 같은 파란색 유지)
const ENROLL_STATUS_META: Record<'재학' | '전학' | '유예' | '졸업', { color: string; bg: string }> = {
  재학: { color: '#fff', bg: '#2A6EF0' },
  전학: { color: '#6b7280', bg: '#f0f0f0' },
  유예: { color: '#c2410c', bg: '#fff7ed' },
  졸업: { color: '#166534', bg: '#dcfce7' },
};

// 관리유형 드롭다운(교육복지사/기관연계/프로그램/해당없음) 선택 색상
const ROLE_DROPDOWN_OPTIONS = ["W'er", 'Agt', 'PM', ''] as const;
const ROLE_META: Record<string, { label: string; bg: string; color: string }> = {
  "W'er": { label: '교육복지사', bg: '#4F5FE0', color: '#fff' },
  Agt:    { label: '기관연계',   bg: '#C9A227', color: '#fff' },
  PM:     { label: '프로그램',   bg: '#fff',    color: 'var(--text)' },
  '':     { label: '해당없음',   bg: '#fff',    color: 'var(--text-muted)' },
};

const Req: React.FC = () => <span style={{ color: '#e11d48', fontSize: 14, fontWeight: 700, marginRight: 3 }}>*</span>;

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

// 담임교사 입력칸 — 클릭하면 표 오른쪽에 연도별 학년.반 담임 명단이 플라이아웃으로 뜬다.
// 명단은 학교(사용자) 공용이라 여기서 고치면 다른 학생 화면에도 바로 반영됨.
const TeacherCell: React.FC<{
  grade: number; year: number; value: string; editable: boolean;
  onChange: (v: string) => void;
  roster: TeacherRosterEntry[];
  onRosterUpsert: (year: number, grade: number, cls: number, teacher: string) => void;
}> = ({ grade, year, value, editable, onChange, roster, onRosterUpsert }) => {
  const [show, setShow] = useState(false);
  const [anchor, setAnchor] = useState({ top: 0, left: 0 });
  const [newGrade, setNewGrade] = useState('');
  const [newCls, setNewCls] = useState('');
  const [newYear, setNewYear] = useState('');
  const [extraYears, setExtraYears] = useState<number[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    if (!show && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      setAnchor({ top: rect.top, left: rect.right + 10 });
    }
    setShow(p => !p);
  };

  const rows = Array.from(new Set(roster.map(e => `${e.grade}-${e.cls}`)))
    .map(k => { const [g, c] = k.split('-').map(Number); return { grade: g, cls: c }; })
    .sort((a, b) => a.grade - b.grade || a.cls - b.cls);
  const years = Array.from(new Set([year, ...roster.map(e => e.year), ...extraYears])).sort((a, b) => a - b);

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 3 }}>
      {editable ? (
        <input value={value} onChange={e => onChange(e.target.value)}
          style={{ ...inputS, width: '100%', textAlign: 'center', padding: '4px 6px', fontSize: 12.5, borderRadius: 0 }} />
      ) : (
        <span style={{ flex: 1 }}>{value || '—'}</span>
      )}
      <button type="button" onClick={toggle} title="담임교사 명단"
        style={{ flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer', color: show ? '#2A6EF0' : 'var(--text-muted)', display: 'flex' }}>
        <Users size={12} />
      </button>
      {show && createPortal(
        <>
          <div onClick={() => setShow(false)} style={{ position: 'fixed', inset: 0, zIndex: 2999 }} />
          <div style={{ position: 'fixed', top: anchor.top, left: anchor.left, zIndex: 3000, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 13, boxShadow: '0 8px 24px rgba(0,0,0,.18)', padding: 16, maxHeight: '70vh', overflowY: 'auto' }}>
            <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 26 }}>
              담임교사 명단
              <button onClick={() => setShow(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#999', display: 'flex' }}><X size={18} /></button>
            </div>
            <table style={{ borderCollapse: 'collapse', fontSize: 15.5 }}>
              <thead>
                <tr>
                  <th style={{ ...thL, minWidth: 57 }} />
                  {years.map(y => <th key={y} style={{ ...thL, minWidth: 83 }}>{y}학년도</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={years.length + 1} style={{ ...tdL, color: 'var(--text-muted)' }}>등록된 학급이 없습니다</td></tr>
                ) : rows.map(r => (
                  <tr key={`${r.grade}-${r.cls}`}>
                    <td style={{ ...tdL, fontWeight: 700 }}>{r.grade}-{r.cls}</td>
                    {years.map(y => {
                      const t = roster.find(e => e.year === y && e.grade === r.grade && e.cls === r.cls)?.teacher ?? '';
                      return (
                        <td key={y} style={tdL}>
                          <input key={`${y}-${r.grade}-${r.cls}-${t}`} defaultValue={t}
                            onBlur={e => onRosterUpsert(y, r.grade, r.cls, e.target.value)}
                            style={{ ...inputS, width: 73, textAlign: 'center', padding: '3px 6px', fontSize: 15.5 }} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: 'flex', gap: 5, marginTop: 13, alignItems: 'center', flexWrap: 'wrap' }}>
              <input value={newGrade} onChange={e => setNewGrade(e.target.value)} placeholder="학년" style={{ ...inputS, width: 57, fontSize: 15.5, padding: '4px 7px' }} />
              <input value={newCls} onChange={e => setNewCls(e.target.value)} placeholder="반" style={{ ...inputS, width: 57, fontSize: 15.5, padding: '4px 7px' }} />
              <button type="button" onClick={() => {
                if (!newGrade || !newCls) return;
                onRosterUpsert(year, Number(newGrade), Number(newCls), '');
                setNewGrade(''); setNewCls('');
              }} style={{ padding: '4px 10px', fontSize: 15, cursor: 'pointer', border: '1px dashed #E7E7ED', borderRadius: 6, background: '#fff', color: 'var(--text-muted)', fontFamily: 'inherit' }}>+ 학급 추가</button>
            </div>
            <div style={{ display: 'flex', gap: 5, marginTop: 8, alignItems: 'center' }}>
              <input value={newYear} onChange={e => setNewYear(e.target.value)} placeholder="연도" style={{ ...inputS, width: 73, fontSize: 15.5, padding: '4px 7px' }} />
              <button type="button" onClick={() => {
                const y = Number(newYear);
                if (!y || years.includes(y)) return;
                setExtraYears(p => [...p, y]);
                setNewYear('');
              }} style={{ padding: '4px 10px', fontSize: 15, cursor: 'pointer', border: '1px dashed #E7E7ED', borderRadius: 6, background: '#fff', color: 'var(--text-muted)', fontFamily: 'inherit' }}>+ 연도 추가</button>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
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
  toggleBool: (key: keyof Student) => void;
  qualified60: boolean;
  isPotential: boolean;
  isGeneralQual: boolean;
  teacherRoster: TeacherRosterEntry[];
  onTeacherRosterUpsert: (year: number, grade: number, cls: number, teacher: string) => void;
}

export const BasicInfoCard: React.FC<BasicInfoCardProps> = ({
  cur, detail, editMode, isNew, studentId, studentDirectory, welfareCategories, setDetail, setField, setGradeField, handleGradeChange,
  activeGrade, gd, gradeData, gradeNums, gradeYear, curEnrollStatus,
  computedHouseholdQual, computedFamilyType, computedGuardianRelation, autoProgramCount, autoScholarshipCount,
  familyTypeGroups, boolField, toggleBool, qualified60, isPotential, isGeneralQual,
  teacherRoster, onTeacherRosterUpsert,
}) => {
  const age = cur.birthDate ? (new Date().getFullYear() - Number(cur.birthDate.slice(0, 4)) + 1) : null;

  // curEnrollStatus도 예전 데이터에 4개 값 외의 것이 들어있을 수 있어 안전하게 기본값(재학)으로 대체
  const enrollMeta = ENROLL_STATUS_META[curEnrollStatus] ?? ENROLL_STATUS_META['재학'];

  // 예전 데이터에 저장된 role 값이 W'er/Agt/PM/'' 중 하나가 아닐 수도 있어(오타, 마이그레이션 전 값 등)
  // ROLE_META에 없는 값이면 "해당없음"으로 취급해 화면이 깨지지 않도록 한다.
  const roleMeta = ROLE_META[gd.role] ?? ROLE_META[''];

  return (
    <div style={cardS}>
      <CardTitle right={
        <div style={{ display: 'flex', borderRadius: 999, overflow: 'hidden', border: '1px solid #E7E7ED', minWidth: 260 }}>
          {editMode ? (
            <div style={{ position: 'relative' }}>
              <ChevronDown size={12} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: roleMeta.color, pointerEvents: 'none' }} />
              <select value={ROLE_META[gd.role] ? gd.role : ''}
                onChange={e => setGradeField(activeGrade, 'role', e.target.value as GradeInfo['role'])}
                style={{
                  WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none',
                  border: 'none', outline: 'none', padding: '6px 20px 6px 26px', minWidth: 130,
                  fontSize: 12, fontWeight: 700, textAlign: 'center', fontFamily: 'inherit', cursor: 'pointer',
                  background: roleMeta.bg, color: roleMeta.color,
                }}>
                {ROLE_DROPDOWN_OPTIONS.map(v => <option key={v} value={v} style={{ background: '#fff', color: 'var(--text)' }}>{ROLE_META[v].label}</option>)}
              </select>
            </div>
          ) : (
            // disabled 상태의 select는 브라우저가 자동으로 색을 흐리게 만들어버려서, 보기 모드에서는
            // select 대신 같은 스타일의 일반 텍스트로 보여준다 (색이 연해지는 문제 방지)
            <span style={{
              padding: '6px 20px', minWidth: 130, fontSize: 12, fontWeight: 700, textAlign: 'center',
              background: roleMeta.bg, color: roleMeta.color,
            }}>
              {roleMeta.label}
            </span>
          )}
          <div style={{ flex: 1, background: '#fff' }} />
        </div>
      }>기본정보 영역</CardTitle>

      <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', minWidth: 100, flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {editMode ? (
                  <>
                    <Req />
                    <input value={cur.name} onChange={e => setField('name', e.target.value)} placeholder="이름"
                      style={{ ...inputS, fontSize: 18, fontWeight: 800, width: 90, padding: '3px 6px' }} />
                    {isNew && (
                      <>
                        <Req />
                        <select value={cur.currentGrade ?? 1} onChange={e => handleGradeChange(Number(e.target.value))}
                          style={{ ...inputS, fontSize: 13, width: 62, padding: '3px 4px' }}>
                          {[1, 2, 3].map(n => <option key={n} value={n}>{n}학년</option>)}
                        </select>
                      </>
                    )}
                  </>
                ) : (
                  <span style={{ fontSize: 20, fontWeight: 800 }}>{cur.name}</span>
                )}
                {editMode ? (
                  <select value={ENROLL_STATUS_META[curEnrollStatus] ? curEnrollStatus : '재학'}
                    onChange={e => { const v = e.target.value as typeof curEnrollStatus; setField('enrollStatus', v); setField('enrolled', v === '재학'); }}
                    style={{ padding: '2px 6px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${enrollMeta.color}`, background: enrollMeta.bg, color: enrollMeta.color }}>
                    {(['재학', '전학', '유예', '졸업'] as const).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <span style={{ padding: '2px 9px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: enrollMeta.bg, color: enrollMeta.color }}>{curEnrollStatus}</span>
                )}
              </div>
              {editMode ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Req />
                  <select value={cur.gender ?? '남'} onChange={e => setField('gender', e.target.value as FullStudent['gender'])}
                    style={{ ...inputS, padding: '2px 4px', fontSize: 12, width: 48 }}>
                    <option value="남">남</option>
                    <option value="여">여</option>
                  </select>
                  <input value={cur.birthDate ?? ''} onChange={e => setField('birthDate', formatBirthDate(e.target.value))} placeholder="생년월일(0000-00-00)"
                    style={{ ...inputS, padding: '2px 6px', fontSize: 12, width: 108 }} maxLength={10} />
                </div>
              ) : (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{cur.gender} · {age !== null ? `${age}세` : '나이 미상'}{cur.birthDate ? `(${cur.birthDate})` : ''}</span>
              )}
              <div style={{ height: 8 }} />
              <SiblingPicker refs={detail.siblingRefs} editable={editMode} students={studentDirectory} selfId={studentId ?? ''} onChange={t => setDetail('siblingRefs', t)} />
            </div>

            <div style={{ width: 1, background: '#E7E7ED', flexShrink: 0 }} />

            <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 22 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{computedHouseholdQual}</div>
                {cur.incomeRatio && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>({cur.incomeRatio}%)</div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가정유형</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{computedFamilyType}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>주양육자</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{computedGuardianRelation}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>참여P/G</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{autoProgramCount}개</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>장학금</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{autoScholarshipCount}회</div>
              </div>
            </div>

            <div style={{ flex: 1.1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <table style={{ borderCollapse: 'collapse', height: 'fit-content', border: '1px solid #E7E7ED' }}>
              <thead>
                <tr>
                  <th style={{ ...thL, width: 60 }} rowSpan={2}>학년도</th>
                  <th style={{ ...thL, width: 92 }} rowSpan={2}>{editMode ? <><Req />학년·반·번호</> : '학년·반·번호'}</th>
                  <th style={{ ...thL, width: 68 }} rowSpan={2}>담임교사</th>
                  <th style={{ ...thL, width: 68 }} rowSpan={2}>가구자격</th>
                </tr>
              </thead>
              <tbody>
                {gradeNums.slice().reverse().map(g => {
                  const row = gradeData[g] ?? gd;
                  return (
                    <tr key={g}>
                      <td style={tdL}>{gradeYear(g)}</td>
                      <td style={tdL}>
                        {editMode ? (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                            {g}-
                            <input value={row.class ?? ''} onChange={e => {
                              const cls = e.target.value === '' ? null : Number(e.target.value);
                              setGradeField(g, 'class', cls);
                              // 반을 입력하면 명단에 등록된 담임을 자동으로 채워준다 (이미 입력돼 있으면 덮어쓰지 않음)
                              if (cls != null && !row.teacher) {
                                const match = teacherRoster.find(e2 => e2.year === gradeYear(g) && e2.grade === g && e2.cls === cls)?.teacher;
                                if (match) setGradeField(g, 'teacher', match);
                              }
                            }}
                              placeholder="반" style={{ ...inputS, width: 26, textAlign: 'center', padding: '4px 2px', fontSize: 12.5, borderRadius: 0 }} />
                            -
                            <input value={row.number ?? ''} onChange={e => setGradeField(g, 'number', e.target.value === '' ? null : Number(e.target.value))}
                              placeholder="번호" style={{ ...inputS, width: 30, textAlign: 'center', padding: '4px 2px', fontSize: 12.5, borderRadius: 0 }} />
                          </div>
                        ) : `${g}-${row.class ?? '—'}-${row.number ?? '—'}`}
                      </td>
                      <td style={tdL}>
                        <TeacherCell grade={g} year={gradeYear(g)} value={row.teacher} editable={editMode}
                          onChange={v => setGradeField(g, 'teacher', v)}
                          roster={teacherRoster} onRosterUpsert={onTeacherRosterUpsert} />
                      </td>
                      <td style={tdL}>{row.householdQualification || cur.householdQual || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {editMode && (() => {
              const missing = [1, 2, 3].filter(n => !gradeNums.includes(n));
              if (missing.length === 0) return null;
              return (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {missing.map(n => (
                    <button key={n} type="button" onClick={() => setGradeField(n, 'teacher', gradeData[n]?.teacher ?? '')}
                      style={{ padding: '3px 8px', border: '1px dashed #E7E7ED', borderRadius: 6, background: '#fff', color: 'var(--text-muted)', fontSize: 11.5, cursor: 'pointer', fontFamily: 'inherit' }}>
                      + {n}학년 추가
                    </button>
                  ))}
                </div>
              );
            })()}
            </div>
          </div>

          {editMode && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>가구자격/가정유형은 아래 표 체크값, 주양육자는 가족 영역 가족관계 표 체크값, 참여P/G·장학금은 자동 집계됩니다</div>
          )}

          <div style={{ height: 1, background: '#E7E7ED' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, flexShrink: 0 }}>필요 복지서비스</span>
            <WelfareServicePicker categories={welfareCategories} tags={detail.welfareServices} editable={editMode} onChange={t => { setDetail('welfareServices', t); setDetail('assessNeededSupport', t); }} />
          </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>학생 연락처</span>
          {editMode ? <input value={gd.studentPhone} onChange={e => setGradeField(activeGrade, 'studentPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.studentPhone || '—'}</div>}
        </div>
        <div style={{ flex: 0.6, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>주양육자 연락처</span>
          {editMode ? <input value={gd.guardianPhone} onChange={e => setGradeField(activeGrade, 'guardianPhone', formatPhone(e.target.value))} style={inputGrayS} /> : <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.guardianPhone || '—'}</div>}
        </div>
        <div style={{ flex: 2.1, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={labelS}>주소</span>
          {editMode ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={gd.zipCode} onChange={e => setGradeField(activeGrade, 'zipCode', e.target.value)} placeholder="우편번호" style={{ ...inputGrayS, width: 90 }} />
              <input value={gd.address} onChange={e => setGradeField(activeGrade, 'address', e.target.value)} style={{ ...inputGrayS, flex: 1 }} />
            </div>
          ) : (
            <div style={{ ...grayBoxS, padding: '5px 12px' }}>{gd.address ? `${gd.zipCode ? `(우.${gd.zipCode}) ` : ''}${gd.address}` : '—'}</div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, alignItems: 'stretch', marginTop: 10 }}>
        <ProfilePhoto path={detail.photoPath} editable={editMode} onPick={p => setDetail('photoPath', p)} />

        {/* 학생자격 */}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
            {editMode && <Req />}학생자격 <span style={{ fontWeight: 700, fontSize: 11.5, color: 'var(--text-muted)' }}>(중위소득: <span style={{ color: 'var(--text)' }}>{cur.incomeRatio || '00'}%</span>)</span>
          </div>
          <table style={{ borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>{Array.from({ length: 10 }, (_, i) => <col key={i} style={{ width: COL_W_QUAL }} />)}</colgroup>
            <thead>
              <tr>
                <th style={{ ...thL, height: TITLE_H }} colSpan={4}>수급자</th>
                <th style={thV} rowSpan={2}>한부모</th>
                <th style={thV} rowSpan={2}>차상위</th>
                <th style={thV} rowSpan={2}>60%</th>
                <th style={thV} rowSpan={2}>학교장</th>
                <th style={thV} rowSpan={2}>잠재적</th>
                <th style={thV} rowSpan={2}>일반</th>
              </tr>
              <tr>
                <th style={thVTall}>생계</th><th style={thVTall}>의료</th><th style={thVTall}>주거</th><th style={thVTall}>교육</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_생계')} editable={editMode} onToggle={() => toggleBool('welfare_생계')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_의료')} editable={editMode} onToggle={() => toggleBool('welfare_의료')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_주거')} editable={editMode} onToggle={() => toggleBool('welfare_주거')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_교육')} editable={editMode} onToggle={() => toggleBool('welfare_교육')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_한부모')} editable={editMode} onToggle={() => toggleBool('welfare_한부모')} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_차상위')} editable={editMode} onToggle={() => toggleBool('welfare_차상위')} /></td>
                <td style={tdCompact}><Dot on={qualified60} /></td>
                <td style={tdCompact}><CheckCell checked={boolField('welfare_학교장')} editable={editMode} onToggle={() => toggleBool('welfare_학교장')} /></td>
                <td style={tdCompact}><Dot on={isPotential} /></td>
                <td style={tdCompact}><Dot on={isGeneralQual} /></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 가정유형: 돌봄취약/이주배경/예우/양육가중 4개 표 */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
            가정유형 <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--text-muted)' }}>(일반가정 포함)중복체크 가능</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'nowrap' }}>
            {familyTypeGroups.map(group => (
              <table key={group.title} style={{ borderCollapse: 'collapse', border: '1px solid #E7E7ED', tableLayout: 'fixed' }}>
                <colgroup>{group.cols.map((c, i) => <col key={i} style={{ width: COL_W }} />)}</colgroup>
                <thead>
                  <tr>
                    <th style={{ ...thL, whiteSpace: 'nowrap', height: TITLE_H }} colSpan={group.cols.length}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>{group.title}{group.tooltip && <Tooltip text={group.tooltip} />}</span>
                    </th>
                  </tr>
                  {group.title === '이주배경' && (
                    <tr>
                      <th style={{ ...thL, fontWeight: 400, padding: '0 4px', fontSize: 10.5, height: SUB_H }} colSpan={group.cols.length}>
                        {editMode ? (
                          <input value={detail.migrationCountry} onChange={e => setDetail('migrationCountry', e.target.value)} placeholder="국가명" style={{ ...inputS, fontSize: 10.5, padding: '0px 3px', width: 40, height: 14, textAlign: 'center' }} />
                        ) : (
                          <>국가: {detail.migrationCountry || '—'}</>
                        )}
                      </th>
                    </tr>
                  )}
                  <tr>{group.cols.map(c => {
                    const isCountry = group.title === '이주배경';
                    const s = c.wrap ? (isCountry ? thV2 : thV2Tall) : (isCountry ? thV : thVTall);
                    return <th key={c.label} style={s}>{c.label}</th>;
                  })}</tr>
                </thead>
                <tbody>
                  <tr>{group.cols.map(c => (
                    <td key={c.label} style={tdCompact}>
                      <CheckCell checked={boolField(c.key)} editable={editMode} onToggle={() => toggleBool(c.key)} />
                    </td>
                  ))}</tr>
                </tbody>
              </table>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>비고</span>
          <UpdatedBadge date={detail.noteUpdatedAt} />
        </div>
        {editMode ? (
          <textarea value={detail.note} onChange={e => setDetail('note', e.target.value)} style={{ ...textareaS, ...grayBoxS }} />
        ) : (
          <div style={{ ...grayBoxS, fontSize: 13.5, whiteSpace: 'pre-wrap', minHeight: 40 }}>{detail.note || '—'}</div>
        )}
      </div>
    </div>
  );
};

// ─── 가족 영역 ───────────────────────────────────────────────────────────────

interface FamilyAreaCardProps {
  detail: StudentDetailExtra;
  editMode: boolean;
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
  familyTab: string;
  setFamilyTab: (t: string) => void;
  homeVisits: HomeVisitRecord[];
  onNavigateToHomeVisit?: (recordId: string) => void;
}

export const FamilyAreaCard: React.FC<FamilyAreaCardProps> = ({ detail, editMode, setDetail, familyTab, setFamilyTab, homeVisits, onNavigateToHomeVisit }) => {
  const latestVisit = homeVisits.slice().sort((a, b) => {
    const dc = b.date.localeCompare(a.date);
    return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
  })[0];

  return (
  <div style={cardS}>
    <CardTitle>가족 영역</CardTitle>

    <div>
      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, marginBottom: 4 }}>가정형태</div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13.5, alignItems: 'center' }}>
        {([
          { key: '한부모' as const, subs: ['부', '모'] },
          { key: '조손' as const, subs: ['조부', '조모'] },
          { key: '일반' as const, subs: ['부', '모'] },
          { key: '친인척/위탁' as const, subs: [] as string[] },
          { key: '보호시설(그룹홈 등)' as const, subs: [] as string[] },
        ]).map(opt => (
          <div key={opt.key} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: editMode ? 'pointer' : 'default' }}>
              <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1} checked={detail.familyEnvType === opt.key} onChange={() => editMode && setDetail('familyEnvType', opt.key)} style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
              {opt.key}
            </label>
            {opt.subs.length > 0 && (
              <span style={{ display: 'flex', alignItems: 'center' }}>
                (
                {opt.subs.map((sub, i) => (
                  <label key={sub} style={{ display: 'flex', alignItems: 'center', gap: 2, cursor: editMode ? 'pointer' : 'default', marginLeft: i > 0 ? 4 : 0 }}>
                    <input type="checkbox" readOnly={!editMode} tabIndex={editMode ? 0 : -1}
                      checked={detail.familyEnvType === opt.key && detail.familyEnvSub === sub}
                      onChange={() => { if (!editMode) return; setDetail('familyEnvType', opt.key); setDetail('familyEnvSub', sub); }}
                      style={{ accentColor: '#2A6EF0', pointerEvents: editMode ? 'auto' : 'none' }} />
                    {sub}
                  </label>
                ))}
                )
              </span>
            )}
          </div>
        ))}
      </div>
    </div>

    <div style={{ border: '1px solid #E7E7ED', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
      <CardTitle>취침시간</CardTitle>
      <div style={{ ...grayBoxS, display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5 }}>
        {editMode ? (
          <>
            <span>취침</span>
            <input value={detail.bedTime} onChange={e => setDetail('bedTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
            <span>~ 기상</span>
            <input value={detail.wakeTime} onChange={e => setDetail('wakeTime', formatTime(e.target.value))} style={{ ...inputS, background: 'transparent', border: 'none', padding: 0, fontSize: 13.5, width: 36, textAlign: 'center' }} maxLength={5} />
          </>
        ) : (
          <span>{detail.bedTime || detail.wakeTime ? `취침 ${detail.bedTime || '—'} ~ 기상 ${detail.wakeTime || '—'}` : '—'}</span>
        )}
        {sleepDuration(detail.bedTime, detail.wakeTime) && <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>({sleepDuration(detail.bedTime, detail.wakeTime)})</span>}
      </div>

      <div style={{ height: 1, background: '#E7E7ED' }} />

      <MealResolutionFields detail={detail} editMode={editMode} setDetail={setDetail} />
    </div>

    <div>
      <SubTabBar tabs={['가족관계', '주거환경']} active={familyTab} onChange={setFamilyTab} />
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
                {detail.familyMembers.length === 0 && !editMode && (
                  <tr><td style={tdL} colSpan={8}>등록된 가족관계가 없습니다.</td></tr>
                )}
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
              </tbody>
            </table>
            {editMode && (
              <button onClick={() => setDetail('familyMembers', [...detail.familyMembers, { id: `fm-${Date.now()}`, name: '', relation: '', age: '', job: '', cohabiting: false, contact: '', note: '', isPrimary: detail.familyMembers.length === 0 } as FamilyMember])}
                style={{ marginTop: 6, padding: '5px 12px', border: '1px dashed #C7CBD6', borderRadius: 6, background: 'none', cursor: 'pointer', fontSize: 12.5, color: 'var(--text-muted)' }}>+ 가족 추가</button>
            )}
          </div>
        ) : (
          editMode ? <textarea value={detail.housingEnv} onChange={e => setDetail('housingEnv', e.target.value)} style={textareaS} /> : <div style={textDisplayS}>{detail.housingEnv || '—'}</div>
        )}
      </div>
    </div>

    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 4 }}>
        <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
        <span style={{ fontSize: 14, fontWeight: 700 }}>가정방문 기록지</span>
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
            <td style={{ ...tdL, padding: 4 }}>
              <ActionButton variant="secondary" onClick={() => latestVisit && onNavigateToHomeVisit?.(latestVisit.id)} disabled={!latestVisit}
                style={{ width: '100%', padding: '5px 0', fontSize: 12.5, whiteSpace: 'nowrap' }}>이동</ActionButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
  );
};

