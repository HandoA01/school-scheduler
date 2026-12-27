import React, { useState, useEffect, useMemo, useRef } from 'react';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TimeRangePicker from '../components/ui/TimeRangePicker';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { DutyRecord, DutySetting } from '../types';

// ─── 상수 ─────────────────────────────────────────────────────────────────────

const DUTY_TYPES = [
  '연차',
  '조퇴', '외출', '지각',
  '병가', '경조휴가', '공가', '학습휴가', '가족돌봄휴가',
  '출장', '기타',
] as const;

const HOUR_TYPES = new Set(['조퇴', '외출', '지각']);
const HAS_DAYS   = new Set(['병가', '경조휴가', '공가', '학습휴가', '가족돌봄휴가', '출장', '기타']);

// fallback: default 테마용 색 (bright 테마에서는 --cat-* 토큰이 덮어씀)
const TYPE_META: Record<string, { bg: string; fg: string }> = {
  '연차':         { bg: 'var(--cat-counsel-bg,   #EBF2FF)', fg: 'var(--cat-counsel-fg,   #2A6EF0)' },
  // 반차 항목은 기존 기록 표시용으로 유지
  '반차(오전)':   { bg: 'var(--cat-counsel-bg,   #EBF2FF)', fg: 'var(--cat-counsel-fg,   #2A6EF0)' },
  '반차(오후)':   { bg: 'var(--cat-counsel-bg,   #EBF2FF)', fg: 'var(--cat-counsel-fg,   #2A6EF0)' },
  '조퇴':        { bg: 'var(--cat-resource-bg,  #FEF3C7)', fg: 'var(--cat-resource-fg,  #D97706)' },
  '외출':        { bg: 'var(--cat-resource-bg,  #FEF3C7)', fg: 'var(--cat-resource-fg,  #D97706)' },
  '지각':        { bg: 'var(--cat-resource-bg,  #FEF3C7)', fg: 'var(--cat-resource-fg,  #D97706)' },
  '병가':        { bg: 'var(--cat-homevisit-bg, #FEE2E2)', fg: 'var(--cat-homevisit-fg, #DC2626)' },
  '경조휴가':    { bg: 'var(--cat-caseconf-bg,  #F5F3FF)', fg: 'var(--cat-caseconf-fg,  #7C3AED)' },
  '공가':        { bg: 'var(--cat-program-bg,   #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '학습휴가':    { bg: 'var(--cat-program-bg,   #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '가족돌봄휴가': { bg: 'var(--cat-program-bg,  #D1FAE5)', fg: 'var(--cat-program-fg,   #059669)' },
  '출장':        { bg: 'var(--cat-council-bg,   #E0F2FE)', fg: 'var(--cat-council-fg,   #0369A1)' },
  '기타':        { bg: '#f0f0f0',                           fg: '#666'                             },
};

// ─── 계산 유틸 ────────────────────────────────────────────────────────────────

function timeDiffHours(from: string, to: string): number {
  const [fh, fm] = from.split(':').map(Number);
  const [th, tm] = to.split(':').map(Number);
  return Math.max(0, (th * 60 + tm - (fh * 60 + fm)) / 60);
}

function calcUsedDays(records: DutyRecord[]): number {
  let days = 0;
  let hours = 0;
  for (const r of records) {
    if (r.type === '연차') days += 1;
    else if (r.type === '반차(오전)' || r.type === '반차(오후)') days += 0.5;
    else if (HOUR_TYPES.has(r.type) && r.timeFrom && r.timeTo)
      hours += timeDiffHours(r.timeFrom, r.timeTo);
  }
  return days + hours / 8;
}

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

function displayAmount(r: DutyRecord): string {
  if (HOUR_TYPES.has(r.type)) {
    if (r.timeFrom && r.timeTo) return fmtHours(r.timeFrom, r.timeTo);
    return '—';
  }
  if (r.type === '반차(오전)' || r.type === '반차(오후)') return '반일';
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
        <div style={{ marginTop: 8, padding: '8px 12px', background: 'var(--cat-homevisit-bg)', borderRadius: 6, fontSize: 11, color: 'var(--cat-homevisit-fg)', lineHeight: 1.6 }}>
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
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden', background: 'var(--surface)' }}>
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
// 10년씩 보여주는 작은 팝오버. 기록·설정이 있는 해엔 아래에 점이 찍힌다.

const YearGrid: React.FC<{ selected: number; hasData: Set<number>; onPick: (y: number) => void }> = ({ selected, hasData, onPick }) => {
  const now = new Date().getFullYear();
  const [base, setBase] = useState(selected - (selected % 10));
  const years = Array.from({ length: 10 }, (_, i) => base + i);
  return (
    <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, zIndex: 200,
      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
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
              padding: '8px 0', borderRadius: 8, border: 'none', cursor: 'pointer',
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

const DutyPersonalPage: React.FC = () => {
  const [records,  setRecords]  = useState<DutyRecord[]>([]);
  const [settings, setSettings] = useState<DutySetting[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [year,     setYear]     = useState(new Date().getFullYear());
  const [filterTypes, setFilterTypes] = useState<Record<string, boolean>>(
    Object.fromEntries(DUTY_TYPES.map(t => [t, true]))
  );
  const [showModal,     setShowModal]     = useState(false);
  const [editingRecord, setEditingRecord] = useState<DutyRecord | null>(null);
  const [form,          setForm]          = useState(BLANK);
  const [selectMode,    setSelectMode]    = useState(false);
  const [selectedIds,   setSelectedIds]   = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [openPicker,    setOpenPicker]    = useState<string | null>(null);
  const yearPickerRef   = useRef<HTMLDivElement>(null);
  const quotaTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPatch  = useRef<Partial<Omit<DutySetting, 'id' | 'userId' | 'year'>>>({});

  const uid = auth.currentUser?.uid ?? '';

  const loadData = async () => {
    if (!uid) { setLoading(false); return; }
    const [allRecords, allSettings] = await Promise.all([
      readData<DutyRecord>('duty.json'),
      readData<DutySetting>('dutySettings.json'),
    ]);
    setRecords(
      allRecords.filter(r => r.userId === uid).sort((a, b) => b.date.localeCompare(a.date))
    );
    setSettings(allSettings.filter(s => s.userId === uid));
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

  const filtered = useMemo(
    () => yearRecords.filter(r => filterTypes[r.type] !== false),
    [yearRecords, filterTypes]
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

  const usedDays  = calcUsedDays(yearRecords);
  const remaining = Math.max(0, quota - usedDays);
  const sickDays  = yearRecords.filter(r => r.type === '병가').reduce((s, r) => s + (r.days ?? 1), 0);
  const familyDays = yearRecords.filter(r => r.type === '가족돌봄휴가').reduce((s, r) => s + (r.days ?? 1), 0);
  const tripCount = yearRecords.filter(r => r.type === '출장').length;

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

  const openAdd  = () => {
    setForm({ ...BLANK, timeFrom: nowTime(), timeTo: nowTime() });
    setEditingRecord(null);
    setShowModal(true);
  };
  const openEdit = (r: DutyRecord) => {
    setForm({ date: r.date, type: r.type, timeFrom: r.timeFrom ?? '', timeTo: r.timeTo ?? '', days: String(r.days ?? 1), note: r.note });
    setEditingRecord(r);
    setShowModal(true);
  };
  const closeModal = () => { setShowModal(false); setEditingRecord(null); };

  const saving = useRef(false); // 저장을 빠르게 두 번 눌러도 한 건만 (휴가 일수가 두 번 세지지 않게)
  const saveRecord = async () => {
    if (!form.date || !form.type || saving.current) return;
    saving.current = true;
    try {
      const rec: DutyRecord = {
        id:     editingRecord?.id ?? crypto.randomUUID(),
        userId: uid,
        date:   form.date,
        type:   form.type,
        note:   form.note,
        ...(HOUR_TYPES.has(form.type) ? { timeFrom: form.timeFrom, timeTo: form.timeTo } : {}),
        ...(HAS_DAYS.has(form.type)   ? { days: Number(form.days) || 1 }                : {}),
      };
      const all = await readData<DutyRecord>('duty.json');
      await writeData('duty.json', editingRecord
        ? all.map(r => r.id === editingRecord.id ? rec : r)
        : [...all, rec]
      );
      closeModal();
      await loadData();
    } finally { saving.current = false; }
  };

  const toggleSelect    = (id: string) => setSelectedIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const cancelSelectMode = () => { setSelectMode(false); setSelectedIds([]); };
  const deleteSelected  = async () => {
    const all = await readData<DutyRecord>('duty.json');
    await writeData('duty.json', all.filter(r => !selectedIds.includes(r.id)));
    setConfirmDelete(false);
    cancelSelectMode();
    await loadData();
  };

  const thS: React.CSSProperties = { padding: '5px 4px', background: 'var(--surface-th)', border: '1px solid var(--border)', fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
  const tdS: React.CSSProperties = { padding: '6px 8px', border: '1px solid var(--border)', fontSize: 10, textAlign: 'center', verticalAlign: 'middle' };
  const timeIS: React.CSSProperties = { border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', background: 'var(--surface)' };

  // 기록·설정이 있는 해 — 그리드에서 점으로 표시
  const yearDataSet = useMemo(() => {
    const ys = new Set<number>();
    records.forEach(r => ys.add(new Date(r.date).getFullYear()));
    settings.forEach(s => ys.add(s.year));
    return ys;
  }, [records, settings]);
  const isLow = remaining <= 3;

  // ─── 렌더 ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="개별 복무" breadcrumb={['복무·개인연수', '개별 복무']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* ── 왼쪽: 연도 + 기본정보 + 현황 + 필터 ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 연도 선택 — 연도 달력(10년 그리드) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LabelBox>연도</LabelBox>
            <div ref={yearPickerRef} style={{ position: 'relative' }}>
              <button onClick={() => setOpenPicker(openPicker === 'year' ? null : 'year')} style={{
                padding: '5px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer',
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

          {/* 기본정보 */}
          <SectionCard title="기본정보">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

              {/* 첫 출근일 + 채용전 근속일수 */}
              <div style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>첫 출근일</div>
                  <input type="date" value={hireDate}
                    onChange={e => {
                      const val = e.target.value;
                      const auto = val ? calcAutoQuota(val, prevServiceDays, year) : null;
                      patchSetting({ hireDate: val, ...(auto !== null ? { annualQuota: auto } : {}) });
                    }}
                    style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' as const }}
                  />
                </div>
                <div style={{ width: 100 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>채용전 근속일수</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input type="number" min={0} key={`prev-${curSetting?.id ?? year}`} defaultValue={prevServiceDays}
                      onChange={e => {
                        const val = parseInt(e.target.value, 10);
                        if (isNaN(val) || val < 0) return;
                        const auto = hireDate ? calcAutoQuota(hireDate, val, year) : null;
                        patchSetting({ prevServiceDays: val, ...(auto !== null ? { annualQuota: auto } : {}) });
                      }}
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit' }}
                    />
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>일</span>
                  </div>
                </div>
              </div>

              {/* 자녀수 + 만4세미만 */}
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <div style={{ width: 80 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>자녀수</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input type="number" min={0} key={`child-${curSetting?.id ?? year}`} defaultValue={childCount}
                      onChange={e => {
                        const val = parseInt(e.target.value, 10);
                        if (isNaN(val) || val < 0) return;
                        patchSetting({ childCount: val });
                      }}
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit' }}
                    />
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>명</span>
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>만 4세 미만 자녀</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['유', '무'] as const).map(v => {
                      const active = v === '유' ? hasYoungChildren : !hasYoungChildren;
                      return (
                        <button key={v} onClick={() => patchSetting({ hasYoungChildren: v === '유' })}
                          style={{
                            padding: '5px 14px', borderRadius: 6, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit',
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

              {/* 가족돌봄휴가 안내 뱃지 */}
              {hasYoungChildren && (
                <div style={{ padding: '6px 10px', background: 'var(--cat-program-bg)', borderRadius: 6, fontSize: 11, color: 'var(--cat-program-fg)' }}>
                  만 4세 미만 자녀 있음 → 가족돌봄휴가 부모휴가(5일) + 자녀돌봄(3일) 추가 발생
                </div>
              )}
            </div>
          </SectionCard>

          {/* 연차 현황 */}
          <SectionCard title="연차 현황">
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>

              {/* 도넛 차트 */}
              {(() => {
                const r = 40;
                const circ = 2 * Math.PI * r;
                const ratio = quota > 0 ? Math.min(usedDays / quota, 1) : 0;
                const arcColor = ratio >= 0.85
                  ? 'var(--cat-homevisit-fg)'
                  : ratio >= 0.6
                    ? 'var(--cat-resource-fg)'
                    : 'var(--cat-program-fg)';
                return (
                  <svg width="110" height="110" viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
                    <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="13" />
                    {quota > 0 && (
                      <circle cx="50" cy="50" r={r} fill="none"
                        stroke={arcColor} strokeWidth="13" strokeLinecap="round"
                        strokeDasharray={circ}
                        strokeDashoffset={circ * (1 - ratio)}
                        transform="rotate(-90 50 50)"
                        style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                      />
                    )}
                    <text x="50" y="46" textAnchor="middle" fontSize="18" fontWeight="800"
                      fill={isLow ? 'var(--cat-homevisit-fg)' : 'var(--text)'}>
                      {fmtDays(remaining)}
                    </text>
                    <text x="50" y="60" textAnchor="middle" fontSize="9" fill="var(--text-muted)">잔여 (일)</text>
                  </svg>
                );
              })()}

              {/* 오른쪽: 수치 + 프로그레스 바 + 미니 현황 */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>

                {/* 부여/사용/잔여 수치 */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1, background: 'var(--primary)', borderRadius: 10, padding: '10px 12px', color: 'var(--on-primary)' }}>
                    <div style={{ fontSize: 9, opacity: 0.85, marginBottom: 2 }}>부여</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                      <input type="number" min={0} max={100} value={quota}
                        onChange={e => patchSetting({ annualQuota: Number(e.target.value) })}
                        style={{ width: 40, fontSize: 20, fontWeight: 800, letterSpacing: -1, background: 'transparent', border: 'none', color: 'var(--on-primary)', outline: 'none', fontFamily: 'inherit' }}
                      />
                      <span style={{ fontSize: 11, fontWeight: 600 }}>일</span>
                    </div>
                    {autoQuota !== null && autoQuota !== quota && (
                      <div style={{ fontSize: 9, opacity: 0.75, marginTop: 2 }}>
                        자동계산 {autoQuota}일
                        <button onClick={() => patchSetting({ annualQuota: autoQuota })}
                          style={{ marginLeft: 4, fontSize: 9, background: 'rgba(255,255,255,0.25)', border: 'none', borderRadius: 3, padding: '1px 4px', cursor: 'pointer', color: 'var(--on-primary)', fontFamily: 'inherit' }}>
                          적용
                        </button>
                      </div>
                    )}
                  </div>
                  <div style={{ flex: 1, background: 'var(--surface)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', marginBottom: 2 }}>사용</div>
                    <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -1 }}>
                      {fmtDays(usedDays)}<span style={{ fontSize: 11, fontWeight: 600, marginLeft: 1 }}>일</span>
                    </div>
                  </div>
                  <div style={{ flex: 1, borderRadius: 10, padding: '10px 12px', background: isLow ? 'var(--cat-homevisit-bg)' : 'var(--surface)', border: `1px solid ${isLow ? 'var(--cat-homevisit-fg)' : 'var(--border)'}` }}>
                    <div style={{ fontSize: 9, marginBottom: 2, color: isLow ? 'var(--cat-homevisit-fg)' : 'var(--text-muted)' }}>잔여</div>
                    <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -1, color: isLow ? 'var(--cat-homevisit-fg)' : 'var(--text)' }}>
                      {fmtDays(remaining)}<span style={{ fontSize: 11, fontWeight: 600, marginLeft: 1 }}>일</span>
                    </div>
                  </div>
                </div>

                {/* 프로그레스 바 */}
                {(() => {
                  const pct = quota > 0 ? Math.min(usedDays / quota, 1) : 0;
                  const barColor = pct >= 0.85
                    ? 'var(--cat-homevisit-fg)'
                    : pct >= 0.6
                      ? 'var(--cat-resource-fg)'
                      : 'var(--cat-program-fg)';
                  return (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-muted)', marginBottom: 4 }}>
                        <span>연차 소진율</span>
                        <span style={{ color: barColor, fontWeight: 700 }}>{Math.round(pct * 100)}%</span>
                      </div>
                      <div style={{ height: 8, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct * 100}%`, background: barColor, borderRadius: 4, transition: 'width 0.4s ease' }} />
                      </div>
                    </div>
                  );
                })()}

                {/* 출근/퇴근 시간 설정 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>출근</span>
                  <TimeRangePicker value={workStart} onChange={v => patchSetting({ workStart: v })}
                    open={openPicker === 'workStart'} onOpen={() => setOpenPicker(openPicker === 'workStart' ? null : 'workStart')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>~</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>퇴근</span>
                  <TimeRangePicker value={workEnd} onChange={v => patchSetting({ workEnd: v })}
                    open={openPicker === 'workEnd'} onOpen={() => setOpenPicker(openPicker === 'workEnd' ? null : 'workEnd')} onClose={() => setOpenPicker(null)} iS={timeIS} />
                </div>

                {/* 유형별 미니 현황 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {[
                    { label: '병가', used: sickDays, limit: 30, unit: '일' },
                    { label: '학습휴가', used: yearRecords.filter(r => r.type === '학습휴가').reduce((s, r) => s + (r.days ?? 1), 0), limit: 4, unit: '일' },
                    { label: '가족돌봄', used: familyDays, limit: 10, unit: '일' },
                    ...(hasYoungChildren ? [
                      { label: '부모휴가', used: 0, limit: 5, unit: '일' },
                      { label: '자녀돌봄', used: 0, limit: 3, unit: '일' },
                    ] : []),
                    { label: '출장', used: tripCount, limit: null, unit: '회' },
                  ].map(({ label, used, limit, unit }) => (
                    <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 9, color: 'var(--text-muted)', width: 46, flexShrink: 0 }}>{label}</span>
                      {limit !== null ? (
                        <>
                          <div style={{ flex: 1, height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(used / limit, 1) * 100}%`, background: 'var(--cat-counsel-fg)', borderRadius: 3, transition: 'width 0.4s ease' }} />
                          </div>
                          <span style={{ fontSize: 9, color: 'var(--text)', whiteSpace: 'nowrap', minWidth: 42, textAlign: 'right' }}>
                            {used}<span style={{ color: 'var(--text-muted)' }}>/{limit}{unit}</span>
                          </span>
                        </>
                      ) : (
                        <span style={{ fontSize: 9, color: 'var(--text)', fontWeight: 700 }}>{used}{unit}</span>
                      )}
                    </div>
                  ))}
                </div>

              </div>
            </div>
          </SectionCard>

          {/* 유형 필터 */}
          <SectionCard title="유형 필터">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                onClick={() => {
                  const allOn = DUTY_TYPES.every(t => filterTypes[t] !== false);
                  setFilterTypes(Object.fromEntries(DUTY_TYPES.map(t => [t, allOn ? false : true])));
                }}
                style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit', border: '1.5px solid var(--primary)', background: 'var(--accent-light)', color: 'var(--primary)' }}
              >
                전체
              </button>
              {DUTY_TYPES.map(t => {
                const meta   = TYPE_META[t] ?? { bg: '#f0f0f0', fg: '#666' };
                const active = filterTypes[t] !== false;
                return (
                  <button key={t} onClick={() => setFilterTypes(p => ({ ...p, [t]: !p[t] }))}
                    style={{
                      padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                      border:     `1.5px solid ${active ? meta.fg : 'rgba(17,17,17,0.14)'}`,
                      background: active ? meta.bg : 'var(--surface)',
                      color:      active ? meta.fg : 'var(--text-muted)',
                    }}>
                    {t}
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>

        {/* ── 오른쪽: 기록 목록 ── */}
        <SectionCard
          title="복무 기록"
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
              <div style={{ display: 'flex', gap: 6 }} data-tour="duty-add">
                <ActionButton variant="primary" onClick={openAdd}>추가</ActionButton>
                <ActionButton variant="secondary" onClick={() => setSelectMode(true)}>삭제</ActionButton>
              </div>
            )
          }
        >
          {loading ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>불러오는 중...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>기록이 없습니다.</div>
          ) : (
            <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {selectMode && <th style={thS}></th>}
                    <th style={thS}>날짜</th>
                    <th style={thS}>유형</th>
                    <th style={{ ...thS, textAlign: 'left', paddingLeft: 10 }}>내용</th>
                    <th style={thS}>시간·일수</th>
                    <th style={thS}></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => {
                    const meta       = TYPE_META[r.type] ?? { bg: '#f0f0f0', fg: '#666' };
                    const isSelected = selectedIds.includes(r.id);
                    return (
                      <tr key={r.id}
                        onClick={selectMode ? () => toggleSelect(r.id) : undefined}
                        style={{ cursor: selectMode ? 'pointer' : 'default', background: isSelected ? 'var(--accent-light)' : '' }}
                      >
                        {selectMode && (
                          <td style={tdS}>
                            <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(r.id)} onClick={e => e.stopPropagation()} />
                          </td>
                        )}
                        <td style={{ ...tdS, whiteSpace: 'nowrap' }}>{r.date}</td>
                        <td style={tdS}>
                          <span style={{ display: 'inline-flex', padding: '2px 7px', borderRadius: 5, fontSize: 10, fontWeight: 700, background: meta.bg, color: meta.fg, whiteSpace: 'nowrap' }}>
                            {r.type}
                          </span>
                        </td>
                        <td style={{ ...tdS, textAlign: 'left', paddingLeft: 10, maxWidth: 160 }}>
                          <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.note || '—'}
                          </span>
                        </td>
                        <td style={{ ...tdS, whiteSpace: 'nowrap' }}>{displayAmount(r)}</td>
                        <td style={tdS}>
                          {!selectMode && (
                            <button onClick={() => openEdit(r)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 10, fontFamily: 'inherit', padding: '2px 6px' }}>
                              수정
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      {/* ── 안내글 (전체 너비) ── */}
      <GuideAccordion />

      {/* ── 추가/수정 모달 ── */}
      {showModal && (
        <Modal
          title={editingRecord ? '복무 기록 수정' : '복무 기록 추가'}
          onClose={closeModal}
          sizing="max"
          maxWidth={440}
          barColor="var(--cat-counsel-fg)"
        >
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>

            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>날짜</div>
                <input type="date" value={form.date}
                  onChange={e => setForm(p => ({ ...p, date: e.target.value }))}
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' as const }}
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
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', background: 'var(--surface)', boxSizing: 'border-box' as const }}
                >
                  {DUTY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {HOUR_TYPES.has(form.type) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {form.type === '외출' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>외출 시각</div>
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
                ) : form.type === '조퇴' ? (
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>조퇴 시각</div>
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
                  return (
                    <div style={{ fontSize: 11, color: 'var(--cat-counsel-fg)', fontWeight: 600 }}>
                      {h === Math.floor(h) ? h : h.toFixed(1)}시간 → 연차 {fmtDays(h / 8)}일 차감
                    </div>
                  );
                })()}
              </div>
            )}

            {HAS_DAYS.has(form.type) && (
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>일수</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="number" min={1} value={form.days}
                    onChange={e => setForm(p => ({ ...p, days: e.target.value }))}
                    style={{ width: 80, padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit' }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>일</span>
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4, color: 'var(--text-muted)' }}>내용 / 사유</div>
              <textarea value={form.note} rows={3} placeholder="내용이나 사유를 입력하세요"
                onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' as const }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <ActionButton variant="secondary" onClick={closeModal}>취소</ActionButton>
              <ActionButton variant="primary" onClick={saveRecord}>저장</ActionButton>
            </div>
          </div>
        </Modal>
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
