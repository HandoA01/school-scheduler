import React, { useState, useRef, useEffect } from 'react';
import { TitleBar } from '../components/ui/TitleMark';
import StaffNameInput from '../components/teacher/StaffNameInput';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { HomeVisitRecord, Student, StudentDetailExtra } from '../types';
import { VISIT_TYPE_OPTIONS, INTERVIEW_TARGET_OPTIONS, VISIT_LOCATION_OPTIONS, EMPTY_HOME_VISIT_FORM } from '../constants/homeVisit';
import CalendarPicker from '../components/ui/CalendarPicker';
import TimeRangePicker, { calcDuration } from '../components/ui/TimeRangePicker';
import ActionButton from '../components/ui/ActionButton';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import {
  AttachmentsField, HousingSection, SitePhotosField, BedtimeSection,
  AfterSchoolSection, MealSection, MealRatingChips, FamilySection, OpinionSection, ResultActionsSection,
  grayInputStyle,
} from '../components/student/homevisit/InitialVisitSection';
import {
  RevisitPurposeSection, ServiceCheckSection, addServiceCheck, removeServiceCheck,
  ChangeComparisonSection, ConsultSection, EvaluationSection,
} from '../components/student/homevisit/RevisitSection';
import {
  CheckStatusSection, AbsenceReasonSection, LongTermResultSection,
} from '../components/student/homevisit/LongTermAbsenceSection';
import Select from '../components/ui/Select';
import { studentIdOf, belongsTo } from '../lib/studentLink';

interface Props {
  onClose: () => void;
  onSaved: () => void;
  students: Student[];
  allRecords: HomeVisitRecord[];
  editingRecord?: HomeVisitRecord;
}

const Box: React.FC<{ title: string; titleExtra?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode }> = ({ title, titleExtra, right, children }) => (
  <div data-tour={`box-${title}`} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 12px)', boxShadow: 'var(--shadow-card, none)', padding: '14px 16px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
      <TitleBar>{title}</TitleBar>
      {titleExtra}
      {right && <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>{right}</div>}
    </div>
    {children}
  </div>
);

const iS: React.CSSProperties = {
  width: '100%', padding: '5px 12px', border: '1.5px solid var(--border)',
  borderRadius: 8, fontSize: 12, fontFamily: 'inherit', outline: 'none',
  background: 'var(--surface)', boxSizing: 'border-box' as const,
};
const lS: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', marginBottom: 6, display: 'block' };

// 학생 목록(students.json)에는 상담/프로그램 등에서 쓰는 평탄화된 연락처가 있고,
// 실제 최신 값은 학년별 gradeData 안에 있을 수 있어(ProgramDetail.tsx와 동일 패턴) 둘 다 확인한다.
function studentPhoneOf(s: Student): string {
  const gd = (s as any).gradeData?.[(s as any).currentGrade];
  return gd?.studentPhone || s.studentPhone || '';
}
function guardianPhoneOf(s: Student): string {
  const gd = (s as any).gradeData?.[(s as any).currentGrade];
  return gd?.guardianPhone || s.contact || '';
}
function addressOf(s: Student): string {
  const gd = (s as any).gradeData?.[(s as any).currentGrade];
  return gd?.address || '';
}

export default function HomeVisitDetail({ onClose, onSaved, students, allRecords, editingRecord }: Props) {
  const [form, setForm] = useState({ ...(editingRecord ?? EMPTY_HOME_VISIT_FORM) });
  const [saving, setSaving] = useState(false);

  // 저장 안 한 편집이 있으면 사이드바 이동 시 확인 팝업
  useUnsavedGuard(JSON.stringify(form) !== JSON.stringify({ ...(editingRecord ?? EMPTY_HOME_VISIT_FORM) }));

  const [searchQuery, setSearchQuery] = useState(editingRecord?.studentName ?? '');
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filteredStudents = searchQuery
    ? students.filter(s => s.name?.includes(searchQuery)).slice(0, 8)
    : [];

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const selectStudent = (s: Student) => {
    // 이 학생(동명이인 말고)에게 초기방문 기록이 있으면 재방문으로
    const hasInitialVisit = allRecords.some(r => belongsTo(r, s.id, students) && r.visitType === '초기방문' && r.id !== editingRecord?.id);
    const d = (s as any).detail as StudentDetailExtra | undefined;
    setForm(prev => ({
      ...prev,
      studentName: s.name, studentId: s.id, grade: String(s.grade ?? ''), classNum: String(s.cls ?? ''), number: String(s.num ?? ''),
      studentPhone: studentPhoneOf(s) || prev.studentPhone,
      guardianPhone: guardianPhoneOf(s) || prev.guardianPhone,
      address: addressOf(s) || prev.address,
      visitType: hasInitialVisit ? '재방문' : prev.visitType,
      // 학생 상세정보(사정 섹션)의 값을 초기값으로 채운다 — 이 방문기록에서 따로 수정해도 학생 데이터엔 영향 없음
      bedTime: d?.bedTime || prev.bedTime,
      wakeTime: d?.wakeTime || prev.wakeTime,
      mealRating: d?.assessMealRating || prev.mealRating,
      mealWeekday: d?.assessMealWeekday || prev.mealWeekday,
      mealWeekend: d?.assessMealWeekend || prev.mealWeekend,
      mealVacation: d?.assessMealVacation || prev.mealVacation,
      mealWeekdayMenuType: d?.assessMealWeekdayMenuType || prev.mealWeekdayMenuType,
      mealWeekendMenuType: d?.assessMealWeekendMenuType || prev.mealWeekendMenuType,
      mealVacationMenuType: d?.assessMealVacationMenuType || prev.mealVacationMenuType,
      afterSchoolPrimary: d?.assessAfterSchoolPrimary || prev.afterSchoolPrimary,
      afterSchoolSecondary: d?.assessAfterSchoolSecondary || prev.afterSchoolSecondary,
      homeAloneCompanion: d?.assessHomeAloneCompanion || prev.homeAloneCompanion,
    }));
    setSearchQuery(s.name);
    setShowDropdown(false);
  };

  const toggleTarget = (key: string) => {
    setForm(prev => ({
      ...prev,
      interviewTargets: prev.interviewTargets.includes(key)
        ? prev.interviewTargets.filter(t => t !== key)
        : [...prev.interviewTargets, key],
    }));
  };

  const [openPicker, setOpenPicker] = useState<'from' | 'to' | null>(null);
  const duration = calcDuration(form.timeFrom, form.timeTo);

  const [validationAlert, setValidationAlert] = useState<string | null>(null);

  const handleSave = async () => {
    if (!form.studentName || !form.date) { setValidationAlert('학생 이름과 방문일시는 필수입니다.'); return; }
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    try {
      const all = await readData<HomeVisitRecord>('homeVisit.json');
      // 학생 id를 같이 저장한다 (고른 학생, 아니면 이름·학년·번호로 하나로 정해질 때)
      const rec = { ...form, studentId: studentIdOf(form, students) ?? undefined };
      if (editingRecord) {
        await writeData('homeVisit.json', all.map(r => r.id === editingRecord.id ? { ...rec, id: editingRecord.id, userId: uid } : r));
      } else {
        const newRecord: HomeVisitRecord = { ...rec, id: Date.now().toString(), userId: uid };
        await writeData('homeVisit.json', [...all, newRecord]);
      }
      onSaved();
      onClose();
    } catch (e) {
      // 아무 말 없이 창만 남으면 저장된 줄 알고 넘어가서, 안 됐다고 알린다 (적은 내용은 창에 그대로 있다)
      console.error(e);
      setValidationAlert('저장하지 못했어요. 적은 내용은 그대로 있어요.\n잠시 뒤 [저장]을 다시 눌러 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-help="homevisit-detail" style={{ position: 'fixed', top: 'var(--view-top)', left: 'var(--sidebar-width)', right: 0, bottom: 0, background: 'var(--bg)', zIndex: 100, overflowY: 'auto' }}>
      <div style={{ padding: '20px 24px 24px' }}>

        {/* 헤더 */}
        <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, height: 60, boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <span onClick={onClose} style={{ fontSize: 19, fontWeight: 700, color: 'var(--text)', cursor: 'pointer', lineHeight: 1 }}>
              {editingRecord ? '가정방문 기록 수정' : '가정방문 기록'}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 12, lineHeight: 1 }}>
              <span onClick={onClose} style={{ cursor: 'pointer' }}>학생관리</span> {'>'} <span onClick={onClose} style={{ cursor: 'pointer' }}>가정방문</span>
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ActionButton variant="primary" onClick={handleSave} disabled={saving}>{saving ? '저장 중...' : '저장'}</ActionButton>
              <ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>
            </div>
          </div>
          <div style={{ height: 1, background: 'var(--border)' }} />
        </div>

        {/* 본문 */}
        <div style={{ marginTop: 14 }}>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>

            {/* 왼쪽 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Box title="방문 개요">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

                  {/* 학년/반/이름 / 방문구분 + 방문목적 */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
                    <div ref={searchRef} style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>학년</label>
                        <input value={form.grade} onChange={e => set('grade', e.target.value)} style={{ ...iS, width: 40 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>반</label>
                        <input value={form.classNum} onChange={e => set('classNum', e.target.value)} style={{ ...iS, width: 40 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>이름</label>
                        <div style={{ position: 'relative', flex: 1 }}>
                          <input
                            value={searchQuery}
                            onChange={e => { setSearchQuery(e.target.value); setShowDropdown(true); setForm(prev => ({ ...prev, studentName: e.target.value, studentId: undefined })); }}
                            onFocus={() => setShowDropdown(true)}
                            placeholder="이름으로 검색"
                            style={{ ...iS, fontWeight: 700 }}
                          />
                          {showDropdown && filteredStudents.length > 0 && (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface)', border: '1.5px solid var(--border)', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,0.1)', zIndex: 50, maxHeight: 220, overflowY: 'auto' }}>
                              {filteredStudents.map(s => (
                                <div key={s.id} onClick={() => selectStudent(s)}
                                  style={{ padding: '9px 14px', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--gray-100)' }}
                                  onMouseEnter={e => (e.currentTarget.style.background = '#f0f4ff')}
                                  onMouseLeave={e => (e.currentTarget.style.background = '')}>
                                  <span style={{ fontWeight: 700, color: 'var(--dark)' }}>{s.name}</span>
                                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.grade}학년 {s.cls}반 {s.num}번</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,5fr)', gap: 10 }}>
                      <div data-tour="visit-type">
                        <label style={lS}>방문구분</label>
                        <Select value={form.visitType} onChange={v => set('visitType', v)} style={{ background: 'var(--primary-tint)', color: 'var(--program)', fontWeight: 700 }}
                          options={VISIT_TYPE_OPTIONS.map(v => ({ value: v as HomeVisitRecord['visitType'], label: v }))} />
                      </div>
                      <div>
                        <label style={lS}>방문목적</label>
                        <input value={form.purpose} onChange={e => set('purpose', e.target.value)} placeholder="입력" style={{ ...iS, ...grayInputStyle }} />
                      </div>
                    </div>
                  </div>

                  {/* 왼쪽 네모: 연락처 / 면담대상 / 장소, 오른쪽 네모: 방문일시 / 동행자 */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
                    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12, marginTop: -18 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>학생</label>
                          <input value={form.studentPhone} onChange={e => set('studentPhone', e.target.value)} placeholder="010-0000-0000" style={{ ...iS, ...grayInputStyle, fontSize: 10, width: 120 }} />
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <label style={{ fontSize: 9, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>주양육자</label>
                          <input value={form.guardianPhone} onChange={e => set('guardianPhone', e.target.value)} placeholder="010-0000-0000" style={{ ...iS, ...grayInputStyle, fontSize: 10, width: 120 }} />
                        </div>
                      </div>

                      <div>
                        <label style={lS}>면담대상 (중복체크)</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                          {INTERVIEW_TARGET_OPTIONS.map(opt => {
                            const active = form.interviewTargets.includes(opt);
                            return (
                              <button key={opt} onClick={() => toggleTarget(opt)}
                                style={{ padding: '5px 10px', borderRadius: 16, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? 'var(--program)' : 'var(--border)'}`, background: active ? '#e7edff' : 'var(--surface)', color: active ? 'var(--program)' : 'var(--text-light)' }}>
                                {opt}
                              </button>
                            );
                          })}
                          {form.interviewTargets.includes('기타') && (
                            <input value={form.interviewTargetOther} onChange={e => set('interviewTargetOther', e.target.value)} placeholder="기타 입력"
                              style={{ ...iS, ...grayInputStyle, width: 160 }} />
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>장소 (면담장소)</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                          {VISIT_LOCATION_OPTIONS.map(opt => {
                            const active = form.location === opt;
                            return (
                              <button key={opt} onClick={() => set('location', opt)}
                                style={{ padding: '5px 10px', borderRadius: 16, fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? 'var(--program)' : 'var(--border)'}`, background: active ? '#e7edff' : 'var(--surface)', color: active ? 'var(--program)' : 'var(--text-light)' }}>
                                {opt}
                              </button>
                            );
                          })}
                          {form.location === '기타' && (
                            <input value={form.locationOther} onChange={e => set('locationOther', e.target.value)} placeholder="기타 입력"
                              style={{ ...iS, ...grayInputStyle, width: 200 }} />
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '14px 15px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div>
                        <label style={lS}>방문일시</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <CalendarPicker singleDate value={form.date} onChange={v => set('date', v)} style={{ ...iS, ...grayInputStyle, padding: '5px 8px', width: 100, flexShrink: 0, fontSize: 11 }} />
                          <TimeRangePicker value={form.timeFrom} onChange={v => set('timeFrom', v)}
                            open={openPicker === 'from'} onOpen={() => setOpenPicker(openPicker === 'from' ? null : 'from')} onClose={() => setOpenPicker(null)} iS={{ ...iS, ...grayInputStyle }} />
                          <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>부터</span>
                          <TimeRangePicker value={form.timeTo} onChange={v => set('timeTo', v)}
                            open={openPicker === 'to'} onOpen={() => setOpenPicker(openPicker === 'to' ? null : 'to')} onClose={() => setOpenPicker(null)} iS={{ ...iS, ...grayInputStyle }} />
                          <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>까지</span>
                          <div style={{ padding: '5px 8px', background: duration !== null ? 'var(--program)' : 'var(--border)', color: duration !== null ? 'var(--surface)' : 'var(--text-light)', borderRadius: 7, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0, minWidth: 40, textAlign: 'center' }}>
                            {duration !== null ? `${duration}분` : '--분'}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label style={lS}>동행자 (복지사를 제외한 인원)</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input value={form.companionCount} onChange={e => set('companionCount', e.target.value)} placeholder="인원" style={{ ...iS, ...grayInputStyle, width: 80, fontSize: 12.5, padding: '4px 10px' }} />
                          <StaffNameInput value={form.companionNames} onChange={v => set('companionNames', v)} placeholder="예) 담임교사, 1학년 부장 (이름·직책으로 검색)" style={{ ...iS, ...grayInputStyle, fontSize: 12.5, padding: '4px 10px' }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 주소 (학생 선택 시 자동 입력, 필요하면 직접 수정 가능) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-700)', flexShrink: 0 }}>주소</label>
                    <input value={form.address} onChange={e => set('address', e.target.value)} placeholder="입력" style={{ ...iS, ...grayInputStyle, flex: 1 }} />
                  </div>
                </div>
              </Box>

              {form.visitType === '초기방문' && (
                <>
                  <Box title="첨부파일"><AttachmentsField form={form} set={set} /></Box>
                  <Box title="주거환경"><HousingSection form={form} set={set} /></Box>
                  <Box title="현장 사진"><SitePhotosField form={form} set={set} /></Box>
                </>
              )}

              {form.visitType === '재방문' && (
                <>
                  <Box title="재방문 목적 및 점검 사항"><RevisitPurposeSection form={form} set={set} /></Box>
                  <Box title="서비스 점검" right={
                    <>
                      <ActionButton variant="primary" onClick={() => addServiceCheck(form, set)} style={{ padding: '4px 12px', fontSize: 10 }}>추가</ActionButton>
                      <ActionButton variant="secondary" onClick={() => removeServiceCheck(form, set)} style={{ padding: '4px 12px', fontSize: 10 }}>삭제</ActionButton>
                    </>
                  }>
                    <ServiceCheckSection form={form} set={set} />
                  </Box>
                </>
              )}

              {form.visitType === '장기결석' && (
                <Box title="점검 결과"><CheckStatusSection form={form} set={set} /></Box>
              )}
            </div>

            {/* 오른쪽 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {form.visitType === '초기방문' && (
                <>
                  <Box title="취침시간"><BedtimeSection form={form} set={set} /></Box>
                  <Box title="식사 해결 방법" titleExtra={<MealRatingChips form={form} set={set} />}><MealSection form={form} set={set} /></Box>
                  <Box title="방과후 보호"><AfterSchoolSection form={form} set={set} /></Box>
                  <Box title="가정 내 생활 모습 및 보호자 요청사항"><FamilySection form={form} set={set} /></Box>
                  <Box title="방문자 의견 (종합소견 및 향후계획)"><OpinionSection form={form} set={set} /></Box>
                  <Box title="가정방문 결과 조치사항"><ResultActionsSection form={form} set={set} /></Box>
                </>
              )}

              {form.visitType === '재방문' && (
                <>
                  <Box title="지난 방문 대비 변화 (이전 방문 시점과 비교)"><ChangeComparisonSection form={form} set={set} /></Box>
                  <Box title="금회 상담 및 개입내용"><ConsultSection form={form} set={set} /></Box>
                  <Box title="평가 및 향후 모니터링 계획"><EvaluationSection form={form} set={set} /></Box>
                  <Box title="현장 사진"><SitePhotosField form={form} set={set} /></Box>
                </>
              )}

              {form.visitType === '장기결석' && (
                <>
                  <Box title="결석사유 ※주된 사유에 체크"><AbsenceReasonSection form={form} set={set} /></Box>
                  <Box title="가정방문 결과 조치사항"><LongTermResultSection form={form} set={set} /></Box>
                  <Box title="현장 사진"><SitePhotosField form={form} set={set} /></Box>
                  <Box title="첨부파일"><AttachmentsField form={form} set={set} /></Box>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <ConfirmDialog open={validationAlert !== null} title="가정방문" hideCancel confirmVariant="primary"
        message={validationAlert ?? ''} onConfirm={() => setValidationAlert(null)} />
    </div>
  );
}
