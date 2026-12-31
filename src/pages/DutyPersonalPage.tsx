import React, { useState, useEffect, useMemo, useRef } from 'react';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import { Table, Th, Td, Tr } from '../components/ui/Table';
import Tabs from '../components/ui/Tabs';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TimeRangePicker from '../components/ui/TimeRangePicker';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { DutyRecord, DutySetting, DutyCategory } from '../types';

// ─── 상수 ─────────────────────────────────────────────────────────────────────

// 연차 쿼터에서 차감되는 하위 유형들 (지각·조퇴·외출은 시간 단위, 반일연차는 0.5일, 연차는 1일)
const ANNUAL_SUB_TYPES = ['연차', '반일연차', '지각', '조퇴', '외출'] as const;
// 병가 쿼터에서 차감되는 하위 유형들 (병지각·병조퇴·병외출은 시간 단위, 반일병가는 0.5일, 병가는 1일)
const SICK_SUB_TYPES   = ['병가', '반일병가', '병지각', '병조퇴', '병외출'] as const;

const ANNUAL_HOUR = new Set<string>(['조퇴', '외출', '지각']);
const SICK_HOUR   = new Set<string>(['병조퇴', '병외출', '병지각']);
const HOUR_TYPES  = new Set<string>([...ANNUAL_HOUR, ...SICK_HOUR]);
const ANNUAL_HALF = new Set<string>(['반일연차', '반차(오전)', '반차(오후)']);
const SICK_HALF   = new Set<string>(['반일병가']);
const HALF_TYPES  = new Set<string>([...ANNUAL_HALF, ...SICK_HALF]);
// 연차·병가·반일·시간형이 아닌 모든 유형(커스텀 포함)은 일수 입력을 받는다.
// 연차·병가·재량휴업일·학습휴가는 무조건 1일이라 일수 입력을 받지 않는다
const DAY_ONE_TYPES = new Set<string>(['연차', '병가', '재량휴업일', '학습휴가', '재량휴업일·학습휴가']);
const needsDaysInput = (t: string) => !HOUR_TYPES.has(t) && !HALF_TYPES.has(t) && !DAY_ONE_TYPES.has(t);

const COUNSEL  = { bg: 'var(--cat-counsel-bg,   #EBF2FF)', fg: 'var(--cat-counsel-fg,   #2A6EF0)' };
const RESOURCE = { bg: 'var(--cat-resource-bg,  #FEF3C7)', fg: 'var(--cat-resource-fg,  #D97706)' };
const HOMEVIS  = { bg: 'var(--cat-homevisit-bg, #FEE2E2)', fg: 'var(--cat-homevisit-fg, #DC2626)' };

// fallback: default 테마용 색 (bright 테마에서는 --cat-* 토큰이 덮어씀)
// 조퇴·외출·지각은 연가 화면에 같이 나와서 서로 다른 색 (조퇴 주황, 외출 청록, 지각 보라)
const TYPE_META: Record<string, { bg: string; fg: string }> = {
  '연차':         COUNSEL,
  '반일연차':     COUNSEL,
  '반차(오전)':   COUNSEL,
  '반차(오후)':   COUNSEL,
  '조퇴':        { bg: 'var(--cat-resource-bg,  #FEF3C7)', fg: 'var(--cat-resource-fg,  #D97706)' },
  '외출':        { bg: 'var(--cat-council-bg,   #E0F2FE)', fg: 'var(--cat-council-fg,   #0369A1)' },
  '지각':        { bg: 'var(--cat-caseconf-bg,  #F5F3FF)', fg: 'var(--cat-caseconf-fg,  #7C3AED)' },
  '병가':        HOMEVIS,
  '반일병가':    HOMEVIS,
  '병지각':      HOMEVIS,
  '병조퇴':      HOMEVIS,
  '병외출':      HOMEVIS,
  '경조휴가':    { bg: 'var(--cat-caseconf-bg,  #F5F3FF)', fg: 'var(--cat-caseconf-fg,  #7C3AED)' },
  '공가':        { bg: 'var(--cat-program-bg,   #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '학습휴가':    { bg: 'var(--cat-program-bg,   #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '재량휴업일':  { bg: 'var(--cat-program-bg,   #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '재량휴업일·학습휴가': { bg: 'var(--cat-program-bg, #D1FAE5)', fg: 'var(--cat-program-fg, #059669)' },
  '가족돌봄휴가': { bg: 'var(--cat-program-bg,  #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '출장':        { bg: 'var(--cat-council-bg,   #E0F2FE)', fg: 'var(--cat-council-fg,   #0369A1)' },
  '기타':        { bg: '#f0f0f0',                           fg: '#666'                             },
};

const metaFor = (t: string) => TYPE_META[t] ?? { bg: 'var(--surface-th)', fg: 'var(--text-muted)' };
// 바·도넛처럼 면으로 칠할 때는 글씨용 -fg 대신 밝은 -chart 색 (컬러 모드에만 있고, 기본 디자인은 원래 색)
const chartOf = (fg: string) => fg.replace('-fg,', '-chart,');

// 왼쪽 카드 종류별 색(컬러 모드만, --cat-{키}-*): 연차 파랑, 병가 분홍, 직접 만든 카테고리는 차례로 돌려 씀.
// 기본 디자인에는 --cat-* 가 없어 대체값(지금 모양)이 그대로 쓰인다
const CUSTOM_ACCENTS = ['caseconf', 'program', 'council', 'resource'];
const accentOf = (name: string, customIdx: number) =>
  name === '연차' ? 'counsel' : name === '병가' ? 'homevisit' : CUSTOM_ACCENTS[Math.max(0, customIdx) % CUSTOM_ACCENTS.length];

// ─── 계산 유틸 ────────────────────────────────────────────────────────────────

function timeDiffHours(from: string, to: string): number {
  const [fh, fm] = from.split(':').map(Number);
  const [th, tm] = to.split(':').map(Number);
  return Math.max(0, (th * 60 + tm - (fh * 60 + fm)) / 60);
}

function recordDays(r: DutyRecord): number {
  if (r.type === '연차') return 1;
  if (HALF_TYPES.has(r.type)) return 0.5;
  if (HOUR_TYPES.has(r.type) && r.timeFrom && r.timeTo) return timeDiffHours(r.timeFrom, r.timeTo) / 8;
  return r.days ?? 1;
}

// 연차 쿼터에서 차감되는 기록인지 (지각/조퇴/외출/반일연차/연차/반차)
const consumesAnnual = (t: string) =>
  t === '연차' || ANNUAL_HOUR.has(t) || ANNUAL_HALF.has(t);
// 병가 쿼터에서 차감되는 기록인지 (병지각/병조퇴/병외출/반일병가/병가)
const consumesSick = (t: string) =>
  t === '병가' || SICK_HOUR.has(t) || SICK_HALF.has(t);

// 근로기준법 연차 자동 계산: 1년 이상 15일, 3년 이상 2년마다 +1일, 최대 25일
function calcAutoQuota(hireDate: string, prevServiceDays: number, year: number): number {
  const hire = new Date(hireDate);
  const ref  = new Date(`${year}-03-01`);
  if (isNaN(hire.getTime()) || ref <= hire) return 15;
  const totalDays = prevServiceDays + Math.floor((ref.getTime() - hire.getTime()) / 86400000);
  const years = totalDays / 365.25;
  if (years < 1) return Math.min(11, Math.floor(years * 12));
  return Math.min(25, 15 + Math.max(0, Math.floor((years - 1) / 2)));
}

function fmtDays(n: number): string {
  return n === Math.floor(n) ? String(n) : n.toFixed(1);
}

function fmtHours(from: string, to: string): string {
  const h = timeDiffHours(from, to);
  const label = h === Math.floor(h) ? `${h}시간` : `${h.toFixed(1)}시간`;
  return `${from}~${to} (${label})`;
}

// 분 합계를 "N일 N시간 N분"으로 표시 (1일 = 8시간 기준)
function fmtDHMFromMin(totalMin: number): string {
  const d = Math.floor(totalMin / (8 * 60));
  let rem = totalMin - d * 8 * 60;
  const h = Math.floor(rem / 60);
  const m = Math.round(rem - h * 60);
  return `${d}일 ${h}시간 ${m}분`;
}

function displayAmount(r: DutyRecord): string {
  if (HOUR_TYPES.has(r.type)) {
    if (r.timeFrom && r.timeTo) return fmtHours(r.timeFrom, r.timeTo);
    return '—';
  }
  if (HALF_TYPES.has(r.type)) return '반일';
  if (r.type === '연차') return '1일';
  return `${r.days ?? 1}일`;
}

const today = () => new Date().toISOString().slice(0, 10);
const nowTime = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
function defaultTimes(type: string, workStart: string, workEnd: string): [string, string] {
  const now = nowTime();
  if (type === '조퇴') return [now, workEnd];
  if (type === '지각') return [workStart, now];
  return [now, now];
}
const BLANK = { date: today(), type: '연차' as string, timeFrom: '', timeTo: '', days: '1', note: '' };

// ─── 안내글 아코디언 ───────────────────────────────────────────────────────────

const SPECIAL_VACATION_ROWS = [
  { category: '경사',    details: ['결혼: 본인 5일, 자녀결혼 1일', '출산: 배우자출산 10일, 자녀입양 20일'] },
  { category: '조사',    details: ['부모·배우자 사망 5일', '조부모·외조부모 사망 3일', '형제자매 사망 1일', '배우자의 부모 사망 5일', '자녀와 그 배우자 사망 3일', '(신설 25.08.13) 부모의 형제자매·형제자매 배우자 각 1일'] },
  { category: '군입대',  details: ['자녀 입영일 1일'] },
  { category: '부보휴가', details: ['신청 순서: 특별휴가 → 가족돌봄휴가(유급) → 부모휴가'] },
  { category: '학습휴가', details: ['재량휴일 2일', '1일차: 학부모총회 참여', '2일차: 국립중앙박물관 관람'] },
  { category: '포상휴가', details: ['교육감 표창: 특별휴가 1일'] },
];

const GUIDE_SECTIONS = [
  {
    title: '내 연차 일수가 자동 계산과 다를 수 있나요?',
    render: () => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          '근속년수가 1년 미만이거나, 3월 1일자 계약이 아닌 경우',
          '채용전 근속연수가 있는 경우',
          '전년도 질병휴직을 사용한 경우',
          '전년도 육아휴직을 사용한 경우',
        ].map((line, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.6 }}>
            <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>·</span>
            <span>{line}</span>
          </div>
        ))}
        <div style={{ marginTop: 8, padding: '8px 12px', background: 'var(--cat-homevisit-bg)', borderRadius: 'var(--r-6)', fontSize: 11, color: 'var(--cat-homevisit-fg)', lineHeight: 1.6 }}>
          위 경우 연가가 자동 계산과 다를 수 있으니 행정실에서 정확한 연가를 확인 후 직접 입력하세요.
        </div>
      </div>
    ),
  },
  {
    title: '경조사·특별휴가는 며칠이나 되나요? (25.08.13. 기준)',
    render: () => (
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <colgroup>
          <col style={{ width: 72 }} />
          <col />
        </colgroup>
        <tbody>
          {SPECIAL_VACATION_ROWS.map(({ category, details }, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '8px 12px 8px 0', verticalAlign: 'top', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap' }}>
                {category}
              </td>
              <td style={{ padding: '8px 0', verticalAlign: 'top', color: 'var(--text)' }}>
                {details.map((d, j) => (
                  <div key={j} style={{ lineHeight: 1.7 }}>{d}</div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    ),
  },
  {
    title: '육아휴직 후 복직하면 연차가 달라지나요?',
    render: () => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {[
          '육아휴직 기간은 근속연수에 포함되지만, 복직 연도의 연차는 실제 근무 비율로 감소할 수 있습니다.',
          '정확한 연차 일수는 복직 후 행정실에 반드시 확인하세요.',
          '자동 계산된 연차는 참고용이며, 직접 수정 가능합니다.',
        ].map((line, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.6 }}>
            <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>·</span>
            <span>{line}</span>
          </div>
        ))}
      </div>
    ),
  },
];

const GuideAccordion: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--r-10)', overflow: 'hidden', background: 'var(--surface)' }}>
      <div style={{ padding: '10px 16px', background: 'var(--surface-th)', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>자주 묻는 질문</span>
      </div>
      {GUIDE_SECTIONS.map((section, i) => (
        <div key={i} style={{ borderBottom: i < GUIDE_SECTIONS.length - 1 ? '1px solid var(--border)' : 'none' }}>
          <button
            onClick={() => setOpenIdx(openIdx === i ? null : i)}
            style={{
              width: '100%', textAlign: 'left', padding: '10px 16px',
              background: openIdx === i ? 'var(--accent-light)' : 'transparent',
              border: 'none', cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 600, color: openIdx === i ? 'var(--primary)' : 'var(--text)' }}>{section.title}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 8 }}>{openIdx === i ? '▲' : '▼'}</span>
          </button>
          {openIdx === i && (
            <div style={{ padding: '10px 16px 14px', background: 'var(--bg)' }}>
              {section.render()}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

// ─── 연도 그리드 피커 ─────────────────────────────────────────────────────────

const YearGrid: React.FC<{ selected: number; hasData: Set<number>; onPick: (y: number) => void }> = ({ selected, hasData, onPick }) => {
  const now = new Date().getFullYear();
  const [base, setBase] = useState(selected - (selected % 10));
  const years = Array.from({ length: 10 }, (_, i) => base + i);
  return (
    <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, zIndex: 200,
      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-12)',
      boxShadow: '0 6px 24px rgba(0,0,0,0.13)', padding: 12, width: 220, fontFamily: 'inherit' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <button onClick={() => setBase(b => b - 10)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--text-muted)', padding: '2px 8px' }}>{'<'}</button>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)' }}>{base} – {base + 9}</span>
        <button onClick={() => setBase(b => b + 10)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--text-muted)', padding: '2px 8px' }}>{'>'}</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4 }}>
        {years.map(y => {
          const isSel = y === selected;
          const isNow = y === now;
          return (
            <button key={y} onClick={() => onPick(y)} style={{
              padding: '8px 0', borderRadius: 'var(--r-8)', border: 'none', cursor: 'pointer',
              fontSize: 11, fontWeight: isSel ? 700 : 400, fontFamily: 'inherit',
              background: isSel ? 'var(--primary)' : isNow ? 'var(--accent-light)' : 'var(--gray-100)',
              color: isSel ? 'var(--surface)' : isNow ? 'var(--primary)' : 'var(--gray-700)',
              position: 'relative',
            }}>
              {y}
              {hasData.has(y) && !isSel && (
                <span style={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)',
                  width: 4, height: 4, borderRadius: '50%', background: 'var(--primary)' }} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

type TabKey = 'dashboard' | 'basic';

// 첫 접속 시 기본 제공할 커스텀 카테고리 (학교 공통)
// 재량휴업일과 학습휴가는 합산 4일 공유 쿼터 → 한 카테고리로 묶는다
const COMBINED_DISCRETION = '재량휴업일·학습휴가';
const DISCRETION_PARTS    = new Set<string>(['재량휴업일', '학습휴가', COMBINED_DISCRETION]);
const SEED_CATEGORIES = [
  { name: COMBINED_DISCRETION, quota: 4 },
];

// 병가 참고 한도 (프로그레스 바 표시용, 교육공무원 단기병가 통상치)
const SICK_LEAVE_LIMIT = 60;

// 사용률에 따른 경고색 (85%↑ 빨강, 60%↑ 주황, 그 외 녹색)
function usageColor(ratio: number): string {
  if (ratio >= 0.85) return 'var(--cat-homevisit-fg)';
  if (ratio >= 0.60) return 'var(--cat-resource-fg)';
  return 'var(--cat-program-fg)';
}

// 사이드바 카드: 하단에 사용률 프로그레스 바, 85%↑ 빨강·60%↑ 주황으로 테두리 경고.
// 페이지 밖에 둔다: 안에 두면 화면이 바뀔 때마다 새로 만들어져 골라진 카드가 계속 뽀용 한다
const CardShell: React.FC<{
  active: boolean; onClick: () => void; children: React.ReactNode;
  actions?: React.ReactNode; ratio?: number; accent: string;
}> = ({ active, onClick, children, actions, ratio, accent }) => {
  const pct = ratio !== undefined ? Math.min(Math.max(ratio, 0), 1) : null;
  const warnColor = pct !== null ? usageColor(pct) : null;
  const borderColor = active ? `var(--cat-${accent}-chart, var(--primary))`
    : (warnColor && pct !== null && pct >= 0.60) ? warnColor
    : 'var(--border)';
  // 바: 많이 쓰면(60%↑) 경고색, 아니면 카드 색
  const barColor = pct !== null && pct >= 0.60 ? warnColor! : `var(--cat-${accent}-chart, ${warnColor})`;
  return (
    <div
      onClick={onClick}
      className="press-pop" data-on={active || undefined} // base.css 움직임: 누르면 쏙, 골라지면 뽀용
      style={{
        padding: '10px 12px', borderRadius: 'var(--r-10)', cursor: 'pointer',
        background: active ? `var(--cat-${accent}-bg, var(--accent-light))` : `color-mix(in srgb, var(--cat-${accent}-bg, var(--surface)) 45%, var(--surface))`,
        border: `1.5px solid ${borderColor}`,
        display: 'flex', flexDirection: 'column', gap: 4,
      }}
    >
      {children}
      {pct !== null && (
        <div style={{ height: 4, background: 'var(--border)', borderRadius: 'var(--r-2)', overflow: 'hidden', marginTop: 4 }}>
          <div style={{ height: '100%', width: `${pct * 100}%`, background: barColor, transition: 'width 0.3s ease' }} />
        </div>
      )}
      {actions && (
        <div
          style={{
            display: 'flex', gap: 2, marginTop: 6, paddingTop: 6,
            borderTop: '1px dashed var(--border)', justifyContent: 'flex-end',
          }}
          onClick={e => e.stopPropagation()}
        >
          {actions}
        </div>
      )}
    </div>
  );
};

const DutyPersonalPage: React.FC = () => {
  const [records,    setRecords]    = useState<DutyRecord[]>([]);
  const [settings,   setSettings]   = useState<DutySetting[]>([]);
  const [categories, setCategories] = useState<DutyCategory[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [year,       setYear]       = useState(new Date().getFullYear());
  const [tab,        setTab]        = useState<TabKey>('dashboard');
  const [selectedCat, setSelectedCat] = useState<string>('연차');
  const [subFilter,  setSubFilter]  = useState<string | null>(null); // 연가 패널의 하위 필터
  const [form,       setForm]       = useState(BLANK);
  const [editingId,  setEditingId]  = useState<string | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  const [showModal,  setShowModal]  = useState(false); // 복무 기록 입력 모달
  const [catModal,   setCatModal]   = useState<{ mode: 'add' | 'edit'; id?: string; name: string; quota: string } | null>(null);
  const yearPickerRef = useRef<HTMLDivElement>(null);
  const quotaTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPatch = useRef<Partial<Omit<DutySetting, 'id' | 'userId' | 'year'>>>({});

  const uid = auth.currentUser?.uid ?? '';

  const loadData = async () => {
    if (!uid) { setLoading(false); return; }
    const [allRecordsRaw, allSettings, allCats] = await Promise.all([
      readData<DutyRecord>('duty.json'),
      readData<DutySetting>('dutySettings.json'),
      readData<DutyCategory>('dutyCategories.json'),
    ]);
    // 과거 이름 → 신규 이름 일회성 마이그레이션 (연가/반일연가는 더 이상 유효한 type이 아님)
    const RENAME: Record<string, string> = { '연가': '연차', '반일연가': '반일연차' };
    const needsMigration = allRecordsRaw.some(r => RENAME[r.type]);
    const allRecords = needsMigration
      ? allRecordsRaw.map(r => RENAME[r.type] ? { ...r, type: RENAME[r.type] } : r)
      : allRecordsRaw;
    if (needsMigration) await writeData('duty.json', allRecords);

    setRecords(
      allRecords.filter(r => r.userId === uid).sort((a, b) => b.date.localeCompare(a.date))
    );
    setSettings(allSettings.filter(s => s.userId === uid));

    // 사용자가 처음 접속해서 카테고리가 하나도 없으면 기본 시드(재량휴업일·학습휴가 합산 4일)를 현재 연도로 심는다.
    // 삭제한 뒤 다시 자동 복구되는 걸 막기 위해 "전 연도 통틀어 하나도 없을 때"만 시드한다.
    const myCats = allCats.filter(c => c.userId === uid);

    // 기존 사용자 마이그레이션: 연도별로 '재량휴업일' 또는 '학습휴가' 카테고리가 따로 있으면 묶어서 하나로
    const splitByYear = new Map<number, DutyCategory[]>();
    for (const c of myCats) {
      if (c.name === '재량휴업일' || c.name === '학습휴가') {
        if (!splitByYear.has(c.year)) splitByYear.set(c.year, []);
        splitByYear.get(c.year)!.push(c);
      }
    }
    if (splitByYear.size > 0) {
      const removeIds = new Set<string>();
      const additions: DutyCategory[] = [];
      for (const [y, parts] of splitByYear) {
        const alreadyCombined = myCats.some(c => c.year === y && c.name === COMBINED_DISCRETION);
        parts.forEach(p => removeIds.add(p.id));
        if (!alreadyCombined) {
          additions.push({ id: crypto.randomUUID(), userId: uid, year: y, name: COMBINED_DISCRETION, quota: 4 });
        }
      }
      const nextAll = [...allCats.filter(c => !removeIds.has(c.id)), ...additions];
      await writeData('dutyCategories.json', nextAll);
      setCategories(nextAll.filter(c => c.userId === uid));
    } else if (myCats.length === 0) {
      const seeds: DutyCategory[] = SEED_CATEGORIES.map(s => ({
        id: crypto.randomUUID(), userId: uid, year, name: s.name, quota: s.quota,
      }));
      await writeData('dutyCategories.json', [...allCats, ...seeds]);
      setCategories(seeds);
    } else {
      setCategories(myCats);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (openPicker !== 'year') return;
    const handler = (e: MouseEvent) => {
      if (yearPickerRef.current && !yearPickerRef.current.contains(e.target as Node)) setOpenPicker(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [openPicker]);

  const yearRecords = useMemo(
    () => records.filter(r => new Date(r.date).getFullYear() === year),
    [records, year]
  );

  const yearCategories = useMemo(
    () => categories.filter(c => c.year === year),
    [categories, year]
  );

  const curSetting = settings.find(s => s.year === year);
  const quota      = curSetting?.annualQuota ?? 15;
  const workStart  = curSetting?.workStart ?? '09:00';
  const workEnd    = curSetting?.workEnd   ?? '18:00';
  const hireDate   = curSetting?.hireDate  ?? '';
  const prevServiceDays  = curSetting?.prevServiceDays  ?? 0;
  const childCount       = curSetting?.childCount       ?? 0;
  const hasYoungChildren = curSetting?.hasYoungChildren ?? false;

  const autoQuota = hireDate ? calcAutoQuota(hireDate, prevServiceDays, year) : null;

  // 카테고리별 사용 일수
  const usedBy = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of yearRecords) {
      const key = consumesAnnual(r.type)      ? '연차'
                : consumesSick(r.type)        ? '병가'
                : DISCRETION_PARTS.has(r.type) ? COMBINED_DISCRETION
                : r.type;
      m[key] = (m[key] ?? 0) + recordDays(r);
    }
    return m;
  }, [yearRecords]);

  // 연차 패널의 유형별 소계 (시간형은 분, 일형은 일)
  const annualBreakdown = useMemo(() => {
    const b = { 연차: 0, 반일연차: 0, 지각: 0, 조퇴: 0, 외출: 0 };
    for (const r of yearRecords) {
      if (ANNUAL_HOUR.has(r.type) && r.timeFrom && r.timeTo) {
        b[r.type as '지각' | '조퇴' | '외출'] += timeDiffHours(r.timeFrom, r.timeTo) * 60;
      } else if (r.type === '반일연차') {
        b.반일연차 += 0.5;
      } else if (r.type === '연차') {
        b.연차 += 1;
      }
    }
    return b;
  }, [yearRecords]);

  // 병가 패널의 유형별 소계 (시간형은 분, 일형은 일)
  const sickBreakdown = useMemo(() => {
    const b = { 병가: 0, 반일병가: 0, 병지각: 0, 병조퇴: 0, 병외출: 0 };
    for (const r of yearRecords) {
      if (SICK_HOUR.has(r.type) && r.timeFrom && r.timeTo) {
        b[r.type as '병지각' | '병조퇴' | '병외출'] += timeDiffHours(r.timeFrom, r.timeTo) * 60;
      } else if (r.type === '반일병가') {
        b.반일병가 += 0.5;
      } else if (r.type === '병가') {
        b.병가 += r.days ?? 1;  // 기존 데이터 호환: days 필드가 있으면 그 값, 없으면 1일
      }
    }
    return b;
  }, [yearRecords]);

  const annualUsed = usedBy['연차'] ?? 0;
  const annualRemaining = Math.max(0, quota - annualUsed);

  const saveSetting = async (patch: Partial<Omit<DutySetting, 'id' | 'userId' | 'year'>>) => {
    const all = await readData<DutySetting>('dutySettings.json');
    const ex  = settings.find(s => s.year === year);
    const next: DutySetting = {
      id: ex?.id ?? crypto.randomUUID(), userId: uid, year,
      annualQuota: quota, workStart, workEnd,
      hireDate, prevServiceDays, childCount, hasYoungChildren,
      ...patch,
    };
    await writeData('dutySettings.json', [...all.filter(s => !(s.userId === uid && s.year === year)), next]);
  };

  // 디바운스 중에 쌓인 patch를 즉시 저장. 연도 전환 전에 반드시 호출해야 다른 해로 섞여 저장되지 않는다.
  const flushPending = () => {
    if (quotaTimer.current) { clearTimeout(quotaTimer.current); quotaTimer.current = null; }
    if (Object.keys(pendingPatch.current).length === 0) return;
    const patch = pendingPatch.current;
    pendingPatch.current = {};
    saveSetting(patch);
  };

  const patchSetting = (patch: Partial<Omit<DutySetting, 'id' | 'userId' | 'year'>>) => {
    pendingPatch.current = { ...pendingPatch.current, ...patch };
    setSettings(prev => {
      const ex = prev.find(s => s.year === year);
      return [
        ...prev.filter(s => s.year !== year),
        { id: ex?.id ?? crypto.randomUUID(), userId: uid, year, annualQuota: quota, workStart, workEnd, hireDate, prevServiceDays, childCount, hasYoungChildren, ...pendingPatch.current },
      ];
    });
    if (quotaTimer.current) clearTimeout(quotaTimer.current);
    quotaTimer.current = setTimeout(() => {
      saveSetting(pendingPatch.current);
      pendingPatch.current = {};
    }, 600);
  };

  const beginAdd = (type?: string) => {
    // 통합 카테고리는 기록 유형이 아니므로 기본값을 '재량휴업일'로
    const raw = type ?? selectedCat;
    const t = raw === COMBINED_DISCRETION ? '재량휴업일' : raw;
    const [tf, tt] = HOUR_TYPES.has(t) ? defaultTimes(t, workStart, workEnd) : ['', ''];
    setForm({ ...BLANK, type: t, timeFrom: tf, timeTo: tt });
    setEditingId(null);
    setShowModal(true);
  };

  const beginEdit = (r: DutyRecord) => {
    setForm({ date: r.date, type: r.type, timeFrom: r.timeFrom ?? '', timeTo: r.timeTo ?? '', days: String(r.days ?? 1), note: r.note });
    setEditingId(r.id);
    setShowModal(true);
  };

  const closeModal = () => { setShowModal(false); setEditingId(null); };

  const saving = useRef(false);
  const saveRecord = async () => {
    if (!form.date || !form.type || saving.current) return;
    saving.current = true;
    try {
      const rec: DutyRecord = {
        id:     editingId ?? crypto.randomUUID(),
        userId: uid,
        date:   form.date,
        type:   form.type,
        note:   form.note,
        ...(HOUR_TYPES.has(form.type) ? { timeFrom: form.timeFrom, timeTo: form.timeTo } : {}),
        ...(needsDaysInput(form.type) ? { days: Number(form.days) || 1 }                 : {}),
      };
      const all = await readData<DutyRecord>('duty.json');
      await writeData('duty.json', editingId
        ? all.map(r => r.id === editingId ? rec : r)
        : [...all, rec]
      );
      await loadData();
      closeModal();
    } finally { saving.current = false; }
  };

  const toggleSelect     = (id: string) => setSelectedIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const cancelSelectMode = () => { setSelectMode(false); setSelectedIds([]); };
  const deleteSelected   = async () => {
    const all = await readData<DutyRecord>('duty.json');
    await writeData('duty.json', all.filter(r => !selectedIds.includes(r.id)));
    setConfirmDelete(false);
    cancelSelectMode();
    await loadData();
  };

  // ── 카테고리 CRUD ──────────────────────────────────────────────────────────
  const saveCategory = async () => {
    if (!catModal) return;
    const name = catModal.name.trim();
    const quotaN = Number(catModal.quota);
    if (!name || isNaN(quotaN) || quotaN < 0) return;
    const all = await readData<DutyCategory>('dutyCategories.json');
    if (catModal.mode === 'add') {
      const next: DutyCategory = { id: crypto.randomUUID(), userId: uid, year, name, quota: quotaN };
      await writeData('dutyCategories.json', [...all, next]);
    } else if (catModal.id) {
      await writeData('dutyCategories.json',
        all.map(c => c.id === catModal.id ? { ...c, name, quota: quotaN } : c));
    }
    setCatModal(null);
    await loadData();
  };
  const copyCategory = async (c: DutyCategory) => {
    const all = await readData<DutyCategory>('dutyCategories.json');
    const next: DutyCategory = { ...c, id: crypto.randomUUID(), name: `${c.name} 복사` };
    await writeData('dutyCategories.json', [...all, next]);
    await loadData();
  };
  const deleteCategory = async (id: string) => {
    const all = await readData<DutyCategory>('dutyCategories.json');
    await writeData('dutyCategories.json', all.filter(c => c.id !== id));
    if (selectedCat !== '연차' && selectedCat !== '병가' &&
        !yearCategories.filter(c => c.id !== id).some(c => c.name === selectedCat)) {
      setSelectedCat('연차');
    }
    await loadData();
  };

  // 기록·설정이 있는 해 — 그리드에서 점으로 표시
  const yearDataSet = useMemo(() => {
    const ys = new Set<number>();
    records.forEach(r => ys.add(new Date(r.date).getFullYear()));
    settings.forEach(s => ys.add(s.year));
    categories.forEach(c => ys.add(c.year));
    return ys;
  }, [records, settings, categories]);

  const timeIS: React.CSSProperties = { border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', background: 'var(--surface)' };

  // ─── 사이드바 카드 렌더 ────────────────────────────────────────────────────

  const textBtn = (label: string, onClick: () => void) => (
    <button
      onClick={onClick}
      style={{
        background: 'none', border: 'none', cursor: 'pointer',
        fontSize: 10, color: 'var(--text-muted)', padding: '2px 4px', fontFamily: 'inherit',
        textDecoration: 'underline', textUnderlineOffset: 2,
      }}
    >{label}</button>
  );

  const renderSidebar = () => {
    const 병가Used = usedBy['병가'] ?? 0;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* 연차 */}
        <CardShell
          active={selectedCat === '연차'} accent="counsel"
          onClick={() => { setSelectedCat('연차'); setSubFilter(null); }}
          ratio={quota > 0 ? annualUsed / quota : 0}
        >
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>연차</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{fmtDays(quota)}일 중 {fmtDays(annualUsed)}일 사용</div>
          <div style={{ fontSize: 11, color: 'var(--cat-counsel-fg, var(--primary))', fontWeight: 700 }}>잔여: {fmtDays(annualRemaining)}일</div>
        </CardShell>

        {/* 병가 — 참고 한도 60일 기준 프로그레스 바 */}
        <CardShell
          active={selectedCat === '병가'} accent="homevisit"
          onClick={() => { setSelectedCat('병가'); setSubFilter(null); }}
          ratio={병가Used / SICK_LEAVE_LIMIT}
        >
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>병가</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{SICK_LEAVE_LIMIT}일 중 {fmtDays(병가Used)}일 사용</div>
          <div style={{ fontSize: 11, color: 'var(--cat-homevisit-fg, var(--primary))', fontWeight: 700 }}>잔여: {fmtDays(Math.max(0, SICK_LEAVE_LIMIT - 병가Used))}일</div>
        </CardShell>

        {/* 구분선 */}
        <div style={{ height: 1, background: 'var(--text)', margin: '6px 0' }} />

        {/* 커스텀 카테고리 */}
        {yearCategories.map((c, ci) => {
          const used = usedBy[c.name] ?? 0;
          const accent = accentOf(c.name, ci);
          const remain = Math.max(0, c.quota - used);
          return (
            <CardShell
              key={c.id}
              active={selectedCat === c.name} accent={accent}
              onClick={() => { setSelectedCat(c.name); setSubFilter(null); }}
              ratio={c.quota > 0 ? used / c.quota : 0}
              actions={
                <>
                  {textBtn('수정', () => setCatModal({ mode: 'edit', id: c.id, name: c.name, quota: String(c.quota) }))}
                  {textBtn('복사', () => copyCategory(c))}
                  {textBtn('삭제', () => { if (confirm(`"${c.name}" 카테고리를 삭제합니까? 기록은 유지됩니다.`)) deleteCategory(c.id); })}
                </>
              }
            >
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{c.name}</div>
              <div style={{ display: 'flex', gap: 10, fontSize: 11 }}>
                <span style={{ color: `var(--cat-${accent}-fg, var(--primary))`, fontWeight: 700 }}>잔여: {fmtDays(remain)}일</span>
                <span style={{ color: 'var(--text-muted)' }}>사용: {fmtDays(used)}일</span>
              </div>
            </CardShell>
          );
        })}

        <button
          onClick={() => setCatModal({ mode: 'add', name: '', quota: '20' })}
          style={{
            padding: '8px 12px', borderRadius: 'var(--r-10)', cursor: 'pointer', fontFamily: 'inherit',
            background: 'var(--surface)', border: '1.5px dashed var(--border)',
            color: 'var(--text-muted)', fontSize: 12, fontWeight: 600,
          }}
        >+ 카테고리 추가</button>
      </div>
    );
  };

  // ─── 상세 패널 렌더 ───────────────────────────────────────────────────────

  // 연차/병가 공용 breakdown 렌더러 — 그룹별 하위 유형을 "N일 N시간 N분"으로 표시
  const renderBreakdown = (
    b: Record<string, number>,
    order: readonly string[],
    hourSet: Set<string>,
    quotaDays: number,
  ) => {
    const minutesOf = (k: string) => hourSet.has(k) ? b[k] : b[k] * 8 * 60;
    const totalMin = order.reduce((a, k) => a + minutesOf(k), 0);
    const remainMin = Math.max(0, quotaDays * 8 * 60 - totalMin);
    const maxMin = Math.max(totalMin, remainMin, 1);
    const col = (label: string, min: number, key?: string) => {
      const meta = key ? metaFor(key) : null;
      return (
        <div key={label} style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>{fmtDHMFromMin(min)}</div>
          <div style={{ marginTop: 6, height: 3, background: 'var(--border)', borderRadius: 'var(--r-2)', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${Math.min(min / maxMin, 1) * 100}%`,
              background: meta ? chartOf(meta.fg) : 'var(--cat-counsel-chart, var(--primary))',
              transition: 'width 0.3s ease',
            }} />
          </div>
        </div>
      );
    };
    return (
      <div style={{ display: 'flex', gap: 8, padding: '12px 4px', borderBottom: '1px solid var(--border)' }}>
        {order.map(k => col(k, minutesOf(k), k))}
        {col('합계', totalMin)}
        {col('잔여일수', remainMin)}
      </div>
    );
  };

  // 상세 패널 헤더: 큰 도넛 + 부여/사용/잔여 숫자
  const renderSummaryHeader = () => {
    let used = 0, quotaN = 0, showQuota = true;
    if (selectedCat === '연차') { used = annualUsed; quotaN = quota; }
    else if (selectedCat === '병가') { used = usedBy['병가'] ?? 0; quotaN = SICK_LEAVE_LIMIT; }
    else {
      const c = yearCategories.find(c => c.name === selectedCat);
      used = usedBy[selectedCat] ?? 0;
      quotaN = c?.quota ?? 0;
    }
    const ratio = showQuota && quotaN > 0 ? Math.min(used / quotaN, 1) : 0;
    const remain = Math.max(0, quotaN - used);
    // 고른 카드 색을 따라간다 (많이 쓰면 경고색은 그대로)
    const accent = accentOf(selectedCat, yearCategories.findIndex(c => c.name === selectedCat));
    const tint = `var(--cat-${accent}-chart, var(--primary))`;
    const arcColor = showQuota ? (ratio >= 0.60 ? usageColor(ratio) : `var(--cat-${accent}-chart, ${usageColor(ratio)})`) : tint;
    const r = 38, circ = 2 * Math.PI * r;

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '10px 4px 14px', borderBottom: '1px solid var(--border)' }}>
        <svg width="100" height="100" viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="12" />
          {showQuota && quotaN > 0 && (
            <circle cx="50" cy="50" r={r} fill="none"
              stroke={arcColor} strokeWidth="12" strokeLinecap="round"
              strokeDasharray={circ} strokeDashoffset={circ * (1 - ratio)}
              transform="rotate(-90 50 50)"
              style={{ transition: 'stroke-dashoffset 0.4s ease' }}
            />
          )}
          <text x="50" y="47" textAnchor="middle" fontSize="16" fontWeight="800" fill="var(--text)">
            {showQuota ? fmtDays(remain) : fmtDays(used)}
          </text>
          <text x="50" y="62" textAnchor="middle" fontSize="9" fill="var(--text-muted)">
            {showQuota ? '잔여(일)' : '누적(일)'}
          </text>
        </svg>
        <div style={{ display: 'flex', gap: 10, flex: 1 }}>
          {showQuota && (
            <div style={{ flex: 1, background: tint, borderRadius: 'var(--r-10)', padding: '10px 12px', color: 'var(--on-primary)' }}>
              <div style={{ fontSize: 10, opacity: 0.85, marginBottom: 2 }}>부여</div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>{fmtDays(quotaN)}<span style={{ fontSize: 12, fontWeight: 600, marginLeft: 2 }}>일</span></div>
            </div>
          )}
          <div style={{ flex: 1, background: `color-mix(in srgb, var(--cat-${accent}-bg, var(--surface)) 55%, var(--surface))`, borderRadius: 'var(--r-10)', padding: '10px 12px', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>사용</div>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>{fmtDays(used)}<span style={{ fontSize: 12, fontWeight: 600, marginLeft: 2 }}>일</span></div>
          </div>
          {showQuota && (
            <div style={{ flex: 1, borderRadius: 'var(--r-10)', padding: '10px 12px', background: ratio >= 0.85 ? 'var(--cat-homevisit-bg)' : 'var(--surface)', border: `1px solid ${ratio >= 0.85 ? 'var(--cat-homevisit-fg)' : 'var(--border)'}` }}>
              <div style={{ fontSize: 10, marginBottom: 2, color: ratio >= 0.85 ? 'var(--cat-homevisit-fg)' : 'var(--text-muted)' }}>잔여</div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1, color: ratio >= 0.85 ? 'var(--cat-homevisit-fg)' : 'var(--text)' }}>{fmtDays(remain)}<span style={{ fontSize: 12, fontWeight: 600, marginLeft: 2 }}>일</span></div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // 선택된 카테고리에 속하는 기록들
  const panelRecords = useMemo(() => {
    const list = selectedCat === '연차'              ? yearRecords.filter(r => consumesAnnual(r.type))
               : selectedCat === '병가'              ? yearRecords.filter(r => consumesSick(r.type))
               : selectedCat === COMBINED_DISCRETION ? yearRecords.filter(r => DISCRETION_PARTS.has(r.type))
               : yearRecords.filter(r => r.type === selectedCat);
    return subFilter ? list.filter(r => r.type === subFilter) : list;
  }, [yearRecords, selectedCat, subFilter]);

  const renderRecordsTable = () => {
    if (loading) return <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>불러오는 중...</div>;
    if (panelRecords.length === 0) return <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>기록이 없습니다.</div>;
    return (
      <div style={{ overflowY: 'auto' }}>
        {/* 공용 목록 표 (컬러 학생현황 표 기준) */}
        <Table>
          <thead>
            <tr>
              {selectMode && <Th style={{ width: 36 }}></Th>}
              <Th>날짜</Th>
              <Th>유형</Th>
              <Th style={{ textAlign: 'left', paddingLeft: 'var(--sp-10)' }}>내용</Th>
              <Th>시간·일수</Th>
              <Th style={{ width: 60 }}></Th>
            </tr>
          </thead>
          <tbody>
            {panelRecords.map(r => {
              const meta = metaFor(r.type);
              const isSelected = selectedIds.includes(r.id);
              return (
                <Tr key={r.id} className="row-in" selected={isSelected} onClick={selectMode ? () => toggleSelect(r.id) : undefined}>
                  {selectMode && (
                    <Td>
                      <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(r.id)} onClick={e => e.stopPropagation()} />
                    </Td>
                  )}
                  <Td style={{ whiteSpace: 'nowrap' }}>{r.date}</Td>
                  <Td>
                    <span style={{ display: 'inline-flex', padding: '2px 7px', borderRadius: 'var(--r-6)', fontSize: 10, fontWeight: 700, background: meta.bg, color: meta.fg, whiteSpace: 'nowrap' }}>
                      {r.type}
                    </span>
                  </Td>
                  <Td style={{ textAlign: 'left', paddingLeft: 'var(--sp-10)', maxWidth: 220 }}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.note || '—'}
                    </span>
                  </Td>
                  <Td style={{ whiteSpace: 'nowrap' }}>{displayAmount(r)}</Td>
                  <Td>
                    {!selectMode && (
                      <button onClick={() => beginEdit(r)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 10, fontFamily: 'inherit', padding: '2px 6px' }}>
                        수정
                      </button>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </div>
    );
  };

  const renderDetailPanel = () => {
    const isAnnual = selectedCat === '연차';
    const isSick   = selectedCat === '병가';
    const subTypes: readonly string[] = isAnnual ? ANNUAL_SUB_TYPES : isSick ? SICK_SUB_TYPES : [];
    return (
      <SectionCard
        title={selectedCat}
        fill
        action={
          selectMode ? (
            <div style={{ display: 'flex', gap: 6 }}>
              <ActionButton variant="secondary" onClick={cancelSelectMode}>취소</ActionButton>
              <ActionButton variant="danger" onClick={() => setConfirmDelete(true)} disabled={selectedIds.length === 0}>
                선택 삭제 ({selectedIds.length})
              </ActionButton>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <ActionButton variant="primary" onClick={() => beginAdd(selectedCat)}>추가</ActionButton>
              <ActionButton variant="secondary" onClick={() => setSelectMode(true)}>삭제</ActionButton>
            </div>
          )
        }
      >
        {renderSummaryHeader()}
        {isAnnual && renderBreakdown(annualBreakdown, ANNUAL_SUB_TYPES, ANNUAL_HOUR, quota)}
        {isSick   && renderBreakdown(sickBreakdown,   SICK_SUB_TYPES,   SICK_HOUR,   SICK_LEAVE_LIMIT)}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px', fontSize: 12, color: 'var(--text-muted)' }}>
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>사용 기록</span>
          <span>{panelRecords.length}</span>
          {subTypes.length > 0 && (
            <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
              <button
                onClick={() => setSubFilter(null)}
                style={{
                  padding: '4px 10px', borderRadius: 'var(--r-6)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                  border: `1.5px solid ${subFilter === null ? 'var(--primary)' : 'var(--border)'}`,
                  background: subFilter === null ? 'var(--accent-light)' : 'var(--surface)',
                  color: subFilter === null ? 'var(--primary)' : 'var(--text-muted)',
                  fontWeight: subFilter === null ? 700 : 400,
                }}
              >전체</button>
              {subTypes.map(t => {
                const active = subFilter === t;
                const meta = metaFor(t);
                return (
                  <button key={t} onClick={() => setSubFilter(active ? null : t)}
                    style={{
                      padding: '4px 10px', borderRadius: 'var(--r-6)', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                      border: `1.5px solid ${active ? meta.fg : 'var(--border)'}`,
                      background: active ? meta.bg : 'var(--surface)',
                      color: active ? meta.fg : 'var(--text-muted)',
                      fontWeight: active ? 700 : 400,
                    }}>{t}</button>
                );
              })}
            </div>
          )}
        </div>
        {renderRecordsTable()}
      </SectionCard>
    );
  };

  // ─── 입력 모달 폼 렌더 ─────────────────────────────────────────────────────

  const renderInputForm = () => (
    <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>날짜</div>
            <input type="date" value={form.date}
              onChange={e => setForm(p => ({ ...p, date: e.target.value }))}
              style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>유형</div>
            <select value={form.type}
              onChange={e => {
                const t = e.target.value;
                const [tf, tt] = HOUR_TYPES.has(t) ? defaultTimes(t, workStart, workEnd) : ['', ''];
                setForm(p => ({ ...p, type: t, timeFrom: tf, timeTo: tt }));
              }}
              style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', background: 'var(--surface)', boxSizing: 'border-box' }}
            >
              <optgroup label="연차 그룹">
                {ANNUAL_SUB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              <optgroup label="병가 그룹">
                {SICK_SUB_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              <optgroup label="기타 휴가">
                {['경조휴가', '공가', '가족돌봄휴가', '출장', '기타'].map(t => <option key={t} value={t}>{t}</option>)}
              </optgroup>
              {yearCategories.length > 0 && (
                <optgroup label="커스텀">
                  {yearCategories.flatMap(c =>
                    // 통합 카테고리는 입력 시 두 개로 분리해 선택하게
                    c.name === COMBINED_DISCRETION
                      ? [<option key={`${c.id}-d`} value="재량휴업일">재량휴업일</option>,
                         <option key={`${c.id}-s`} value="학습휴가">학습휴가</option>]
                      : [<option key={c.id} value={c.name}>{c.name}</option>]
                  )}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {HOUR_TYPES.has(form.type) && (() => {
          const kind = (form.type === '외출' || form.type === '병외출') ? 'out'
                     : (form.type === '조퇴' || form.type === '병조퇴') ? 'early'
                     : 'late';
          return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {kind === 'out' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>{form.type} 시각</div>
                  <TimeRangePicker value={form.timeFrom} onChange={v => setForm(p => ({ ...p, timeFrom: v }))}
                    open={openPicker === 'out-from'} onOpen={() => setOpenPicker(openPicker === 'out-from' ? null : 'out-from')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                </div>
                <span style={{ color: 'var(--text-muted)', marginTop: 18 }}>~</span>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>복귀 시각</div>
                  <TimeRangePicker value={form.timeTo} onChange={v => setForm(p => ({ ...p, timeTo: v }))}
                    open={openPicker === 'out-to'} onOpen={() => setOpenPicker(openPicker === 'out-to' ? null : 'out-to')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                </div>
              </div>
            ) : kind === 'early' ? (
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>{form.type} 시각</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <TimeRangePicker value={form.timeFrom} onChange={v => setForm(p => ({ ...p, timeFrom: v, timeTo: workEnd }))}
                    open={openPicker === 'early'} onOpen={() => setOpenPicker(openPicker === 'early' ? null : 'early')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>~ 퇴근 {workEnd}</span>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>도착 시각</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>출근 {workStart} ~</span>
                  <TimeRangePicker value={form.timeTo} onChange={v => setForm(p => ({ ...p, timeFrom: workStart, timeTo: v }))}
                    open={openPicker === 'late'} onOpen={() => setOpenPicker(openPicker === 'late' ? null : 'late')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                </div>
              </div>
            )}
            {form.timeFrom && form.timeTo && (() => {
              const h = timeDiffHours(form.timeFrom, form.timeTo);
              if (h <= 0) return null;
              const quotaLabel = SICK_HOUR.has(form.type) ? '병가' : '연차';
              const color = SICK_HOUR.has(form.type) ? 'var(--cat-homevisit-fg)' : 'var(--cat-counsel-fg)';
              return (
                <div style={{ fontSize: 11, color, fontWeight: 600 }}>
                  {h === Math.floor(h) ? h : h.toFixed(1)}시간 → {quotaLabel} {fmtDays(h / 8)}일 차감
                </div>
              );
            })()}
          </div>
          );
        })()}

        {needsDaysInput(form.type) && (
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>일수</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="number" min={0} step={0.5} value={form.days}
                onChange={e => setForm(p => ({ ...p, days: e.target.value }))}
                style={{ width: 80, padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit' }}
              />
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>일</span>
            </div>
          </div>
        )}

        <div>
          <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>내용 / 사유</div>
          <textarea value={form.note} rows={3} placeholder="내용이나 사유를 입력하세요"
            onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
            style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <ActionButton variant="secondary" onClick={closeModal}>취소</ActionButton>
          <ActionButton variant="primary" onClick={saveRecord}>저장</ActionButton>
        </div>
    </div>
  );

  // ─── 기본정보 탭 렌더 ─────────────────────────────────────────────────────

  const renderBasicInfoTab = () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
    <SectionCard title="기본정보">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>첫 출근일</div>
            <input type="date" value={hireDate}
              onChange={e => {
                const val = e.target.value;
                const auto = val ? calcAutoQuota(val, prevServiceDays, year) : null;
                patchSetting({ hireDate: val, ...(auto !== null ? { annualQuota: auto } : {}) });
              }}
              style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' }}
            />
          </div>
          <div style={{ width: 130 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>채용전 근속일수</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input type="number" min={0} key={`prev-${curSetting?.id ?? year}`} defaultValue={prevServiceDays}
                onChange={e => {
                  const val = parseInt(e.target.value, 10);
                  if (isNaN(val) || val < 0) return;
                  const auto = hireDate ? calcAutoQuota(hireDate, val, year) : null;
                  patchSetting({ prevServiceDays: val, ...(auto !== null ? { annualQuota: auto } : {}) });
                }}
                style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit' }}
              />
              <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>일</span>
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>부여 연차</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="number" min={0} max={100} value={quota}
              onChange={e => patchSetting({ annualQuota: Number(e.target.value) })}
              style={{ width: 100, padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit' }}
            />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>일</span>
            {autoQuota !== null && autoQuota !== quota && (
              <button onClick={() => patchSetting({ annualQuota: autoQuota })}
                style={{ fontSize: 11, background: 'var(--accent-light)', border: '1px solid var(--primary)', borderRadius: 'var(--r-6)', padding: '4px 10px', cursor: 'pointer', color: 'var(--primary)', fontFamily: 'inherit', fontWeight: 600 }}>
                자동계산 {autoQuota}일 적용
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <div style={{ width: 100 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>자녀수</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input type="number" min={0} key={`child-${curSetting?.id ?? year}`} defaultValue={childCount}
                onChange={e => {
                  const val = parseInt(e.target.value, 10);
                  if (isNaN(val) || val < 0) return;
                  patchSetting({ childCount: val });
                }}
                style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit' }}
              />
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>명</span>
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>만 4세 미만 자녀</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['유', '무'] as const).map(v => {
                const active = v === '유' ? hasYoungChildren : !hasYoungChildren;
                return (
                  <button key={v} onClick={() => patchSetting({ hasYoungChildren: v === '유' })}
                    style={{
                      padding: '6px 16px', borderRadius: 'var(--r-6)', fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
                      border:     `1.5px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                      background: active ? 'var(--accent-light)' : 'var(--surface)',
                      color:      active ? 'var(--primary)' : 'var(--text-muted)',
                      fontWeight: active ? 700 : 400,
                    }}>{v}</button>
                );
              })}
            </div>
          </div>
        </div>

        {hasYoungChildren && (
          <div style={{ padding: '8px 12px', background: 'var(--cat-program-bg)', borderRadius: 'var(--r-6)', fontSize: 11, color: 'var(--cat-program-fg)' }}>
            만 4세 미만 자녀 있음 → 가족돌봄휴가 부모휴가(5일) + 자녀돌봄(3일) 추가 발생
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>출근</span>
          <TimeRangePicker value={workStart} onChange={v => patchSetting({ workStart: v })}
            open={openPicker === 'workStart'} onOpen={() => setOpenPicker(openPicker === 'workStart' ? null : 'workStart')} onClose={() => setOpenPicker(null)} iS={timeIS} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>~</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>퇴근</span>
          <TimeRangePicker value={workEnd} onChange={v => patchSetting({ workEnd: v })}
            open={openPicker === 'workEnd'} onOpen={() => setOpenPicker(openPicker === 'workEnd' ? null : 'workEnd')} onClose={() => setOpenPicker(null)} iS={timeIS} />
        </div>
      </div>
    </SectionCard>
    <GuideAccordion />
    </div>
  );

  // ─── 렌더 ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="개별 복무" breadcrumb={['복무·개인연수', '개별 복무']} />

      {/* 연도 + 탭 네비게이션 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LabelBox>연도</LabelBox>
          <div ref={yearPickerRef} style={{ position: 'relative' }}>
            <button onClick={() => setOpenPicker(openPicker === 'year' ? null : 'year')} style={{
              padding: '5px 12px', borderRadius: 'var(--r-6)', fontSize: 12, cursor: 'pointer',
              fontFamily: 'inherit', fontWeight: 700,
              border: '1.5px solid var(--primary)',
              background: openPicker === 'year' ? 'var(--primary)' : 'var(--accent-light)',
              color: openPicker === 'year' ? 'var(--surface)' : 'var(--primary)',
            }}>{year}년 ▾</button>
            {openPicker === 'year' && (
              <YearGrid selected={year} hasData={yearDataSet}
                onPick={y => { flushPending(); setYear(y); setOpenPicker(null); }} />
            )}
          </div>
        </div>
        <Tabs
          tabs={[['dashboard', '대시보드'], ['basic', '기본정보']] as const}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'dashboard' && (
        <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 16, marginBottom: 16, minHeight: 520 }}>
          <div>{renderSidebar()}</div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>{renderDetailPanel()}</div>
        </div>
      )}

      {tab === 'basic' && (
        <div style={{ marginBottom: 16 }}>{renderBasicInfoTab()}</div>
      )}

      {/* 복무 기록 입력 모달 */}
      {showModal && (
        <Modal
          title={editingId ? '복무 기록 수정' : '복무 기록 추가'}
          onClose={closeModal}
          sizing="max"
          maxWidth={440}
          barColor={consumesSick(form.type) ? 'var(--cat-homevisit-fg)' : 'var(--cat-counsel-fg)'}
        >
          {renderInputForm()}
        </Modal>
      )}

      {/* 카테고리 추가/수정 모달 */}
      {catModal && (
        <div
          onClick={() => setCatModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div onClick={e => e.stopPropagation()}
            style={{ background: 'var(--surface)', borderRadius: 'var(--r-12)', padding: 20, width: 340, display: 'flex', flexDirection: 'column', gap: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.2)' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
              {catModal.mode === 'add' ? '카테고리 추가' : '카테고리 수정'}
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>이름</div>
              <input type="text" value={catModal.name} autoFocus
                placeholder="예: 재량휴업일"
                onChange={e => setCatModal(p => p ? { ...p, name: e.target.value } : p)}
                style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>부여 일수</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="number" min={0} value={catModal.quota}
                  onChange={e => setCatModal(p => p ? { ...p, quota: e.target.value } : p)}
                  style={{ width: 100, padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 'var(--r-7)', fontSize: 12, fontFamily: 'inherit' }}
                />
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>일</span>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <ActionButton variant="secondary" onClick={() => setCatModal(null)}>취소</ActionButton>
              <ActionButton variant="primary" onClick={saveCategory}>저장</ActionButton>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        message={`선택한 ${selectedIds.length}건을 삭제하시겠습니까?`}
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
};

export default DutyPersonalPage;
