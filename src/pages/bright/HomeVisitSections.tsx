import React from 'react';
import { Home, Utensils, Users, MessageSquare, RefreshCw, ClipboardCheck, CalendarX, History } from 'lucide-react';
import type { HomeVisitRecord } from '../../types';
import { Section, Rows, DetailRow, BodyText, Pill, fmtDate, type Tint } from './common';

// 컬러 가정방문 오른쪽: 방문 유형마다 기록지에 적은 내용을 상자로 나눠 보여준다. 적힌 칸만, 다 비면 상자째 숨긴다.

type V = React.ReactNode;
const has = (v: V) => v !== undefined && v !== null && v !== '' && v !== false;
const list = (xs?: string[], other?: string) => (xs ?? []).map(x => x === '기타' && other ? other : x).filter(Boolean).join(', ');
const both = (a?: string, b?: string) => [a, b].filter(Boolean).join(' · ');

// 짧은 값 상자 (두 줄씩)
const Box: React.FC<{ title: string; icon: React.ReactNode; rows: [string, V][]; cols?: 1 | 2 }> = ({ title, icon, rows, cols = 2 }) => {
  const shown = rows.filter(([, v]) => has(v));
  if (!shown.length) return null;
  return <Section title={title} icon={icon}><Rows cols={cols}>{shown.map(([k, v]) => <DetailRow key={k} label={k}>{v}</DetailRow>)}</Rows></Section>;
};
// 긴 글 상자
const Text: React.FC<{ title: string; icon: React.ReactNode; text?: string; tint?: Tint }> = ({ title, icon, text, tint }) =>
  text?.trim() ? <Section title={title} icon={icon} tint={tint}><BodyText>{text}</BodyText></Section> : null;

const CHANGE_TINT = (v?: string): Tint => !v ? { tone: 'neutral' } : v.includes('없') ? { tone: 'neutral' } : v.includes('악화') || v.includes('부정') ? { cat: 'homevisit' } : { cat: 'program' };
const change = (v?: string, detail?: string) => has(v) ? <>{<Pill tint={CHANGE_TINT(v)}>{v}</Pill>}{detail && <span style={{ marginLeft: 6 }}>{detail}</span>}</> : detail;

export const VisitSections: React.FC<{ r: HomeVisitRecord }> = ({ r }) => {
  if (r.visitType === '초기방문') return <>
    <Box title="주거 환경" icon={<Home size={14} />} rows={[
      ['소유형태', r.housingOwnership], ['주택유형', r.housingType],
      ['청결상태', both(r.housingCleanliness, r.housingCleanlinessDetail)],
      ['평수·방', both(r.housingPyeong && `약 ${r.housingPyeong}평`, r.housingRoomCount && `방 ${r.housingRoomCount}개`)],
      ['주방·욕실', [r.kitchenLocation && `주방 ${r.kitchenLocation}`, r.bathLocation && `욕실 ${r.bathLocation}`, r.toiletLocation && `화장실 ${r.toiletLocation}`].filter(Boolean).join(' · ')],
      ['공부환경', list(r.studyEnvironment)],
      ['특이사항', r.housingNote],
    ]} />
    <Box title="생활" icon={<Utensils size={14} />} rows={[
      ['취침·기상', both(r.bedTime && `취침 ${r.bedTime}`, r.wakeTime && `기상 ${r.wakeTime}`)],
      ['방과후', both(r.afterSchoolPrimary, r.afterSchoolSecondary)],
      ['집에 있을 때', r.homeAloneCompanion],
      ['식사 평가', r.mealRating],
      ['평일 저녁', both(r.mealWeekday, r.mealWeekdayMenuType)],
      ['주말', both(r.mealWeekend, r.mealWeekendMenuType)],
      ['방학', both(r.mealVacation, r.mealVacationMenuType)],
    ]} />
    <Box title="가족" icon={<Users size={14} />} cols={1} rows={[
      ['학생의 모습', r.familyMood],
      ['원하는 도움', both(list(r.familyNeeds), r.familyNeedsDetail)],
    ]} />
    <Text title="방문자 의견" icon={<MessageSquare size={14} />} text={r.visitorOpinion} />
  </>;

  if (r.visitType === '재방문') return <>
    <Box title="재방문 목적" icon={<RefreshCw size={14} />} cols={1} rows={[['목적·점검', list(r.revisitPurpose, r.revisitPurposeOther)]]} />
    <Box title="변화" icon={<RefreshCw size={14} />} cols={1} rows={[
      ['주거·위생', change(r.changeHousing, r.changeHousingDetail)],
      ['양육 태도', change(r.changeParenting, r.changeParentingDetail)],
      ['생활 태도', change(r.changeStudent, r.changeStudentDetail)],
      ['방과후·식사', change(r.changeAfterschool, r.changeAfterschoolDetail)],
    ]} />
    <Box title="서비스 점검" icon={<ClipboardCheck size={14} />} cols={1}
      rows={(r.serviceChecks ?? []).filter(c => c.type).map(c => [c.type, both(c.status, c.reason)] as [string, V])} />
    <Text title="제공 및 지원 내용" icon={<MessageSquare size={14} />} text={r.consultSupportContent} />
    <Text title="보호자·학생 면담" icon={<MessageSquare size={14} />} text={r.consultInterview} />
    <Box title="평가와 향후 계획" icon={<ClipboardCheck size={14} />} cols={1} rows={[
      ['목표 달성도', r.goalAchievement],
      ['향후 조치', both(list(r.futureActions), r.futureActionReason)],
      ['차기 재방문', both(r.nextVisitPlanDate && fmtDate(r.nextVisitPlanDate), r.nextVisitPlanReason)],
    ]} />
  </>;

  // 장기결석
  return <>
    <Box title="결석 정보" icon={<CalendarX size={14} />} rows={[
      ['결석 시작일', r.absenceStartDate && fmtDate(r.absenceStartDate)],
      ['거주 여부', r.studentResiding],
    ]} />
    <Box title="결석 사유" icon={<CalendarX size={14} />} cols={1} rows={[
      ['가사', list(r.absenceReasonHome, r.absenceReasonHomeOther)],
      ['품행', list(r.absenceReasonConduct, r.absenceReasonConductOther)],
      ['부적응', list(r.absenceReasonMaladapt, r.absenceReasonMaladaptOther)],
      ['기타', list(r.absenceReasonEtc, r.absenceReasonEtcOther)],
    ]} />
    <Text title="가정 환경" icon={<Home size={14} />} text={r.homeEnvironmentNote} />
    <Text title="학생 면담" icon={<MessageSquare size={14} />} text={r.studentInterviewNote} />
    <Text title="보호자 면담" icon={<MessageSquare size={14} />} text={r.guardianInterviewNote} />
    <Box title="결과 조치" icon={<ClipboardCheck size={14} />} cols={1} rows={[
      ['조치', list(r.longTermResultActions)], ['기타 조치', r.longTermResultNote],
    ]} />
  </>;
};

// 이 학생의 다른 방문: 최근 순, 누르면 그 기록으로
export const OtherVisits: React.FC<{ all: HomeVisitRecord[]; current: HomeVisitRecord; rounds: Record<string, number>; typeTint: Record<string, Tint>; onPick: (id: string) => void }> = ({ all, current, rounds, typeTint, onPick }) => {
  const mine = all.filter(r => r.studentName === current.studentName && r.grade === current.grade && r.classNum === current.classNum)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (mine.length < 2) return null;
  return (
    <Section title="이 학생의 방문" icon={<History size={14} />} extra={<span style={{ fontSize: 11, color: 'var(--text-muted)' }}>총 {mine.length}회</span>}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {mine.slice(0, 5).map(r => {
          const on = r.id === current.id;
          return (
            <div key={r.id} onClick={() => onPick(r.id)} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 'var(--r-6)', cursor: 'pointer', fontSize: 12,
              background: on ? 'var(--primary-tint)' : undefined, borderLeft: `3px solid ${on ? 'var(--primary)' : 'var(--border)'}`, minWidth: 0,
            }}>
              <span style={{ width: 72, flexShrink: 0, fontWeight: 700, color: 'var(--gray-700)' }}>{fmtDate(r.date).slice(2)}</span>
              <span style={{ width: 44, flexShrink: 0, color: 'var(--text-muted)' }}>{rounds[r.id] ? `${rounds[r.id]}회차` : ''}</span>
              <Pill tint={typeTint[r.visitType] ?? { tone: 'neutral' }}>{r.visitType}</Pill>
              <span style={{ flex: 1, minWidth: 0, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.purpose}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
};
