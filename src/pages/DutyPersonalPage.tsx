import React, { useState, useEffect, useMemo, useRef } from 'react';
import PageTitle from '../components/ui/PageTitle';
import LabelBox from '../components/ui/LabelBox';
import ActionButton from '../components/ui/ActionButton';
import SectionCard from '../components/ui/SectionCard';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { auth } from '../firebase';
import { readData, writeData } from '../lib/storage';
import type { DutyRecord, DutySetting } from '../types';

// ─── 상수 ─────────────────────────────────────────────────────────────────────

const DUTY_TYPES = [
  '연차', '반차(오전)', '반차(오후)',
  '조퇴', '외출', '지각',
  '병가', '경조휴가', '공가', '학습휴가', '가족돌봄휴가',
  '출장', '기타',
] as const;

const HOUR_TYPES = new Set(['조퇴', '외출', '지각']);
const HAS_DAYS   = new Set(['병가', '경조휴가', '공가', '학습휴가', '가족돌봄휴가', '출장', '기타']);

const TYPE_META: Record<string, { bg: string; fg: string }> = {
  '연차':         { bg: 'var(--cat-counsel-bg)',   fg: 'var(--cat-counsel-fg)'   },
  '반차(오전)':   { bg: 'var(--cat-counsel-bg)',   fg: 'var(--cat-counsel-fg)'   },
  '반차(오후)':   { bg: 'var(--cat-counsel-bg)',   fg: 'var(--cat-counsel-fg)'   },
  '조퇴':        { bg: 'var(--cat-resource-bg)',   fg: 'var(--cat-resource-fg)'  },
  '외출':        { bg: 'var(--cat-resource-bg)',   fg: 'var(--cat-resource-fg)'  },
  '지각':        { bg: 'var(--cat-resource-bg)',   fg: 'var(--cat-resource-fg)'  },
  '병가':        { bg: 'var(--cat-homevisit-bg)',  fg: 'var(--cat-homevisit-fg)' },
  '경조휴가':    { bg: 'var(--cat-caseconf-bg)',   fg: 'var(--cat-caseconf-fg)'  },
  '공가':        { bg: 'var(--cat-program-bg)',    fg: 'var(--cat-program-fg)'   },
  '학습휴가':    { bg: 'var(--cat-program-bg)',    fg: 'var(--cat-program-fg)'   },
  '가족돌봄휴가': { bg: 'var(--cat-program-bg)',   fg: 'var(--cat-program-fg)'   },
  '출장':        { bg: 'var(--cat-council-bg)',    fg: 'var(--cat-council-fg)'   },
  '기타':        { bg: '#f0f0f0',                  fg: '#666'                    },
};

// ─── TimeInput ────────────────────────────────────────────────────────────────

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINS  = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

const selS: React.CSSProperties = {
  border: 'none', background: 'transparent', fontSize: 15, fontWeight: 700,
  fontFamily: 'inherit', outline: 'none', cursor: 'pointer', color: 'var(--text)',
  padding: '0 2px', appearance: 'none' as const,
};

const TimeInput: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const [h, m] = value?.match(/^(\d{2}):(\d{2})$/) ? value.split(':') : ['09', '00'];
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 10px', gap: 1 }}>
      <select value={h} onChange={e => onChange(`${e.target.value}:${m}`)} style={selS}>
        {HOURS.map(hh => <option key={hh} value={hh}>{hh}</option>)}
      </select>
      <span style={{ fontWeight: 800, color: 'var(--text-muted)', fontSize: 15, userSelect: 'none' as const }}>:</span>
      <select value={m} onChange={e => onChange(`${h}:${e.target.value}`)} style={selS}>
        {MINS.map(mm => <option key={mm} value={mm}>{mm}</option>)}
      </select>
    </div>
  );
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
// 유형에 따라 기본 시각 반환: [timeFrom, timeTo]
function defaultTimes(type: string, workStart: string, workEnd: string): [string, string] {
  const now = nowTime();
  if (type === '조퇴') return [now, workEnd];
  if (type === '지각') return [workStart, now];
  return [now, now];
}
const BLANK = { date: today(), type: '연차' as string, timeFrom: '', timeTo: '', days: '1', note: '' };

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
  const quotaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const yearRecords = useMemo(
    () => records.filter(r => new Date(r.date).getFullYear() === year),
    [records, year]
  );

  const filtered = useMemo(
    () => yearRecords.filter(r => filterTypes[r.type] !== false),
    [yearRecords, filterTypes]
  );

  const curSetting = settings.find(s => s.year === year);
  const quota     = curSetting?.annualQuota ?? 15;
  const workStart = curSetting?.workStart ?? '09:00';
  const workEnd   = curSetting?.workEnd   ?? '18:00';
  const usedDays  = calcUsedDays(yearRecords);
  const remaining = Math.max(0, quota - usedDays);
  const sickDays  = yearRecords.filter(r => r.type === '병가').reduce((s, r) => s + (r.days ?? 1), 0);
  const tripCount = yearRecords.filter(r => r.type === '출장').length;

  const saveSetting = async (patch: Partial<Pick<DutySetting, 'annualQuota' | 'workStart' | 'workEnd'>>) => {
    const all = await readData<DutySetting>('dutySettings.json');
    const ex  = settings.find(s => s.year === year);
    const next: DutySetting = {
      id: ex?.id ?? crypto.randomUUID(), userId: uid, year,
      annualQuota: quota, workStart, workEnd,
      ...patch,
    };
    await writeData('dutySettings.json', [...all.filter(s => !(s.userId === uid && s.year === year)), next]);
  };

  const handleQuotaChange = (val: number) => {
    setSettings(prev => {
      const ex = prev.find(s => s.year === year);
      return [...prev.filter(s => s.year !== year), { ...(ex ?? { id: crypto.randomUUID(), userId: uid, year, workStart: '09:00', workEnd: '18:00' }), annualQuota: val }];
    });
    if (quotaTimer.current) clearTimeout(quotaTimer.current);
    quotaTimer.current = setTimeout(() => saveSetting({ annualQuota: val }), 600);
  };

  const handleWorkHoursChange = (field: 'workStart' | 'workEnd', val: string) => {
    setSettings(prev => {
      const ex = prev.find(s => s.year === year);
      return [...prev.filter(s => s.year !== year), { ...(ex ?? { id: crypto.randomUUID(), userId: uid, year, annualQuota: quota }), [field]: val }];
    });
    if (quotaTimer.current) clearTimeout(quotaTimer.current);
    quotaTimer.current = setTimeout(() => saveSetting({ [field]: val }), 600);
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

  const saveRecord = async () => {
    if (!form.date || !form.type) return;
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

  const yearOptions = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);
  const isLow = remaining <= 3;

  // ─── 렌더 ──────────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="개별 복무" breadcrumb={['복무·개인연수', '개별 복무']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* ── 왼쪽: 현황 + 필터 ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 연도 선택 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LabelBox>연도</LabelBox>
            {yearOptions.map(y => (
              <button key={y} onClick={() => setYear(y)} style={{
                padding: '4px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer',
                fontFamily: 'inherit',
                border:      `1.5px solid ${y === year ? 'var(--primary)' : 'rgba(17,17,17,0.14)'}`,
                background:  y === year ? 'var(--accent-light)' : 'var(--surface)',
                color:       y === year ? 'var(--primary)' : 'var(--text)',
                fontWeight:  y === year ? 700 : 400,
              }}>
                {y}
              </button>
            ))}
          </div>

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
                  {/* 부여 — 직접 입력 */}
                  <div style={{ flex: 1, background: 'var(--primary)', borderRadius: 10, padding: '10px 12px', color: 'var(--on-primary)' }}>
                    <div style={{ fontSize: 9, opacity: 0.85, marginBottom: 2 }}>부여</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                      <input type="number" min={0} max={100} value={quota}
                        onChange={e => handleQuotaChange(Number(e.target.value))}
                        style={{ width: 40, fontSize: 20, fontWeight: 800, letterSpacing: -1, background: 'transparent', border: 'none', color: 'var(--on-primary)', outline: 'none', fontFamily: 'inherit' }}
                      />
                      <span style={{ fontSize: 11, fontWeight: 600 }}>일</span>
                    </div>
                  </div>
                  {/* 사용 */}
                  <div style={{ flex: 1, background: 'var(--surface)', borderRadius: 10, padding: '10px 12px', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 9, color: 'var(--text-muted)', marginBottom: 2 }}>사용</div>
                    <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -1 }}>
                      {fmtDays(usedDays)}<span style={{ fontSize: 11, fontWeight: 600, marginLeft: 1 }}>일</span>
                    </div>
                  </div>
                  {/* 잔여 */}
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
                  <TimeInput value={workStart} onChange={v => handleWorkHoursChange('workStart', v)} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>~</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>퇴근</span>
                  <TimeInput value={workEnd} onChange={v => handleWorkHoursChange('workEnd', v)} />
                </div>

                {/* 유형별 미니 현황 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {[
                    { label: '병가', used: sickDays, limit: 30, unit: '일' },
                    { label: '학습휴가', used: yearRecords.filter(r => r.type === '학습휴가').reduce((s, r) => s + (r.days ?? 1), 0), limit: 4, unit: '일' },
                    { label: '가족돌봄', used: yearRecords.filter(r => r.type === '가족돌봄휴가').reduce((s, r) => s + (r.days ?? 1), 0), limit: 10, unit: '일' },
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
            <div style={{ overflowY: 'auto', maxHeight: 480 }}>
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
                            <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(r.id)} />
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
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', boxSizing: 'border-box' }}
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
                  style={{ width: '100%', padding: '7px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', background: 'var(--surface)', boxSizing: 'border-box' }}
                >
                  {DUTY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            {HOUR_TYPES.has(form.type) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* 조퇴: 나간 시각만 / 지각: 도착 시각만 / 외출: 둘 다 */}
                {form.type === '외출' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>외출 시각</div>
                      <TimeInput value={form.timeFrom} onChange={v => setForm(p => ({ ...p, timeFrom: v }))} />
                    </div>
                    <span style={{ color: 'var(--text-muted)', marginTop: 18 }}>~</span>
                    <div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>복귀 시각</div>
                      <TimeInput value={form.timeTo} onChange={v => setForm(p => ({ ...p, timeTo: v }))} />
                    </div>
                  </div>
                ) : form.type === '조퇴' ? (
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>조퇴 시각</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <TimeInput value={form.timeFrom} onChange={v => setForm(p => ({ ...p, timeFrom: v, timeTo: workEnd }))} />
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>~ 퇴근 {workEnd}</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 4 }}>도착 시각</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>출근 {workStart} ~</span>
                      <TimeInput value={form.timeTo} onChange={v => setForm(p => ({ ...p, timeFrom: workStart, timeTo: v }))} />
                    </div>
                  </div>
                )}
                {/* 계산된 시간 표시 */}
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
                style={{ width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 12, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' }}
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
