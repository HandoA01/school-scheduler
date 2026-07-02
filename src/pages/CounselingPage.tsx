import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, Users } from 'lucide-react';
import PageTitle from '../components/PageTitle';
import { auth } from '../firebase';
import { readData } from '../lib/storage';
import type { CounselingRecord, Student } from '../types';
import { RELATION_OPTIONS } from '../constants/counseling';
import AddCounselingModal from '../components/student/AddCounselingModal';

// ─── 서브 컴포넌트 ────────────────────────────────────────────────────────────

const StatCard: React.FC<{ label: string; value: number; unit: string; icon: React.ReactNode }> = ({ label, value, unit, icon }) => (
  <div style={{ background: '#2A6EF0', borderRadius: 16, padding: '20px 24px', color: '#fff', flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 160 }}>
    <span style={{ fontSize: 13, opacity: 0.85 }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>
        {value}<span style={{ fontSize: 16, fontWeight: 600, marginLeft: 2 }}>{unit}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>{icon}</span>
    </div>
  </div>
);

const RelationBadge: React.FC<{ rel: string }> = ({ rel }) => {
  const opt = RELATION_OPTIONS.find(o => o.key === rel);
  if (!opt) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, fontSize: 11, fontWeight: 700, background: opt.bg, color: opt.color }}>
      {opt.short}
    </span>
  );
};

const CbBtn: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 6,
    padding: '3px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
    border: '1px solid rgba(17,17,17,0.32)', background: '#FFFFFF', color: 'var(--text)', whiteSpace: 'nowrap' as const,
  }}>
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 12, height: 12, borderRadius: 2, flexShrink: 0,
      background: active ? '#2A6EF0' : 'rgba(17,17,17,0.32)',
      border: `1.5px solid ${active ? '#2A6EF0' : 'rgba(17,17,17,0.32)'}`,
    }}>
      {active && (
        <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
          <path d="M1 3L2.8 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
    {children}
  </button>
);

// ─── 상수 ────────────────────────────────────────────────────────────────────

const MONTHS = ['3월','4월','5월','6월','7월','8월','9월','10월','11월','12월','1월','2월'];

// ─── 메인 컴포넌트 ────────────────────────────────────────────────────────────

const CounselingPage: React.FC = () => {
  const [records, setRecords]     = useState<CounselingRecord[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CounselingRecord | null>(null);
  const [statusTab, setStatusTab] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');

  const [filterGrade, setFilterGrade]       = useState<Record<string, boolean>>({ '1': false, '2': false, '3': false });
  const [filterName, setFilterName]         = useState('');
  const [filterRelations, setFilterRelations] = useState<Record<string, boolean>>(
    Object.fromEntries(RELATION_OPTIONS.map(o => [o.key, false]))
  );
  const [filterMonth, setFilterMonth] = useState<number | null>(null);

  const loadData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const [allCounseling, allStudents] = await Promise.all([
      readData<CounselingRecord>('counseling.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allCounseling.filter(r => r.userId === uid).sort((a, b) => {
      const dc = b.date.localeCompare(a.date);
      return dc !== 0 ? dc : (b.timeFrom || '').localeCompare(a.timeFrom || '');
    }));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const filtered = useMemo(() => records.filter(r => {
    const isEnrolled = r.enrolled !== false;
    if (statusTab === 'enrolled' && !isEnrolled) return false;
    if (statusTab === 'transfer' && isEnrolled)  return false;
    const activeGrades = Object.entries(filterGrade).filter(([,v]) => v).map(([k]) => k);
    if (activeGrades.length && !activeGrades.includes(r.grade)) return false;
    if (filterName && !r.studentName.includes(filterName)) return false;
    const activeRels = Object.entries(filterRelations).filter(([,v]) => v).map(([k]) => k);
    if (activeRels.length && !activeRels.some(rel => r.relations.includes(rel))) return false;
    if (filterMonth !== null && new Date(r.date).getMonth() + 1 !== filterMonth) return false;
    return true;
  }), [records, statusTab, filterGrade, filterName, filterRelations, filterMonth]);

  const totalCount  = filtered.length;
  const totalPeople = new Set(filtered.map(r => r.studentName)).size;
  const monthCounts = MONTHS.map(m => {
    const mon = m.replace('월', '');
    return records.filter(r => {
      const isEnrolled = r.enrolled !== false;
      if (statusTab === 'enrolled' && !isEnrolled) return false;
      if (statusTab === 'transfer' && isEnrolled)  return false;
      return String(new Date(r.date).getMonth() + 1) === mon;
    }).length;
  });
  const maxCount = Math.max(...monthCounts, 1);
  const curMon = new Date().getMonth() + 1;
  const sessionCountMap = useMemo(() => {
    const byStudent: Record<string, CounselingRecord[]> = {};
    records.forEach(r => { (byStudent[r.studentName] ??= []).push(r); });
    const map: Record<string, number> = {};
    Object.values(byStudent).forEach(recs =>
      [...recs].sort((a, b) => a.date.localeCompare(b.date)).forEach((r, i) => { map[r.id] = i + 1; })
    );
    return map;
  }, [records]);
  const counts = { enrolled: records.filter(r => r.enrolled !== false).length, transfer: records.filter(r => r.enrolled === false).length, all: records.length };

  const thS: React.CSSProperties = { padding: '8px 10px', background: '#f8f9fa', border: '1px solid var(--border)', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
  const tdS: React.CSSProperties = { padding: '8px 10px', border: '1px solid var(--border)', fontSize: 12, textAlign: 'center', verticalAlign: 'middle' };

  const closeModal = () => { setShowModal(false); setEditingRecord(null); };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="상담일지" breadcrumb={['학생관리', '상담일지']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* 왼쪽: 통계 + 조건검색 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 1. 상담내역 */}
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '18px 20px', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
              <span style={{ fontSize: 14, fontWeight: 700 }}>1. 상담내역</span>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <StatCard label="총 상담 건수" value={totalCount} unit="건" icon={<BarChart3 size={28} color="#fff" />} />
              <StatCard label="총 상담인원" value={totalPeople} unit="명" icon={<Users size={28} color="#fff" />} />
            </div>
          </div>

          {/* 2. 조건검색 */}
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '18px 20px', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
              <span style={{ fontSize: 14, fontWeight: 700 }}>2. 조건검색</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', width: 28 }}>학년</span>
                {['1','2','3'].map(g => (
                  <CbBtn key={g} active={filterGrade[g]} onClick={() => setFilterGrade(p => ({ ...p, [g]: !p[g] }))}>
                    {g}학년
                  </CbBtn>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', width: 28 }}>이름</span>
                <input value={filterName} onChange={e => setFilterName(e.target.value)} placeholder="이름"
                  style={{ padding: '5px 10px', border: '1px solid rgba(17,17,17,0.32)', borderRadius: 7, fontSize: 12, background: '#FFFFFF', fontFamily: 'inherit', outline: 'none', width: 120 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' as const }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', width: 28 }}>대상</span>
                {RELATION_OPTIONS.map(opt => {
                  const active = filterRelations[opt.key];
                  return (
                    <button key={opt.key} onClick={() => setFilterRelations(p => ({ ...p, [opt.key]: !p[opt.key] }))}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit', border: `1.5px solid ${active ? opt.color : 'rgba(17,17,17,0.32)'}`, background: active ? opt.bg : '#FFFFFF', color: active ? opt.color : 'var(--text)', whiteSpace: 'nowrap' as const }}>
                      <span style={{ width: 13, height: 13, borderRadius: 3, background: opt.bg, color: opt.color, fontSize: 9, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{opt.short}</span>
                      {opt.key}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 오른쪽: 월별 차트 */}
        <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '18px 20px', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'auto' }}>
            <tbody>
              <tr>
                {MONTHS.map((m, i) => {
                  const h = monthCounts[i] === 0 ? 8 : Math.max(16, (monthCounts[i] / maxCount) * 160);
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  const isCurrent = mon === curMon;
                  return (
                    <td key={m} style={{ verticalAlign: 'bottom', padding: '0 3px', height: 168, border: 'none' }}>
                      <div style={{ width: '100%', height: h, borderRadius: 4, background: isSelected ? '#1a4fa0' : isCurrent ? '#2A6EF0' : '#c5d0f0', transition: 'height 0.3s' }} />
                    </td>
                  );
                })}
              </tr>
              <tr>
                {MONTHS.map(m => {
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  return (
                    <th key={m} onClick={() => setFilterMonth(isSelected ? null : mon)}
                      style={{ border: '1px solid var(--border)', padding: '5px 2px', fontSize: 11, textAlign: 'center', fontWeight: isSelected ? 700 : 500, color: isSelected ? '#2A6EF0' : 'var(--text-muted)', background: isSelected ? '#EBF2FF' : '#f8f9fa', cursor: 'pointer', userSelect: 'none' as const }}>
                      {m}
                    </th>
                  );
                })}
              </tr>
              <tr>
                {MONTHS.map((m, i) => {
                  const mon = Number(m.replace('월', ''));
                  const isSelected = filterMonth === mon;
                  return (
                    <td key={m} onClick={() => setFilterMonth(isSelected ? null : mon)}
                      style={{ border: '1px solid var(--border)', padding: '6px 2px', fontSize: 11, textAlign: 'center', color: 'var(--text)', height: 32, cursor: 'pointer', background: isSelected ? '#EBF2FF' : '' }}>
                      {monthCounts[i] || ''}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 재학중 탭 */}
      <div style={{ display: 'flex', marginBottom: 12 }}>
        {([['enrolled','재학중'], ['transfer','전학, 유예'], ['all','전체']] as const).map(([key, label]) => {
          const active = statusTab === key;
          return (
            <button key={key} onClick={() => setStatusTab(key)}
              style={{ padding: '9px 22px', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', border: 'none', borderRadius: 8, background: active ? '#2A6EF0' : 'transparent', color: active ? '#fff' : 'var(--text-muted)', fontWeight: active ? 600 : 400, transition: 'all 0.15s' }}>
              {label}({counts[key]})
            </button>
          );
        })}
      </div>

      {/* 3. 최근 상담내역 */}
      <div style={{ background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 14, fontWeight: 700 }}>3. 최근 상담내역</span>
          </div>
          <button onClick={() => setShowModal(true)}
            style={{ padding: '8px 20px', background: '#2A6EF0', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
            추가
          </button>
        </div>

        <div style={{ padding: '0 16px 16px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', background: '#fff', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <colgroup>
              <col style={{ width: '9%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '28%' }} />
              <col style={{ width: '8%' }} />
            </colgroup>
            <thead>
              <tr>
                <th style={thS} rowSpan={2}>날짜</th>
                <th style={thS} rowSpan={2}>시간</th>
                <th style={thS} colSpan={1}>내담자</th>
                <th style={thS} colSpan={3}>상담 대상 정보</th>
                <th style={thS} rowSpan={2}>상담방법</th>
                <th style={thS} rowSpan={2}>상담유형</th>
                <th style={thS} rowSpan={2}>상담내용</th>
                <th style={thS} rowSpan={2}>비고</th>
              </tr>
              <tr>
                <th style={thS}>이름</th>
                <th style={thS}>관계</th>
                <th style={thS}>회기</th>
                <th style={thS}>대상상세</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} style={{ ...tdS, padding: 32, color: 'var(--text-muted)' }}>불러오는 중...</td></tr>
              ) : (
                <>
                  {filtered.map(r => (
                    <tr key={r.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setEditingRecord(r)}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8f9ff')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <td style={{ ...tdS, fontSize: 11 }}>{r.date}</td>
                      <td style={{ ...tdS, fontSize: 11 }}>{r.timeFrom}{r.timeTo ? `~${r.timeTo}` : ''}</td>
                      <td style={{ ...tdS }}>
                        {(r.grade || r.classNum) && (
                          <div style={{ fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.3, marginBottom: 2 }}>
                            {r.grade}{r.classNum ? ` - ${r.classNum}` : ''}
                          </div>
                        )}
                        <div style={{ fontWeight: 600 }}>{r.studentName}</div>
                      </td>
                      <td style={tdS}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>{r.relations.map(rel => <RelationBadge key={rel} rel={rel} />)}</div></td>
                      <td style={tdS}>{sessionCountMap[r.id] ?? ''}</td>
                      <td style={tdS}>{r.targetDetail}</td>
                      <td style={tdS}>{r.method}</td>
                      <td style={tdS}>{r.counselingType}</td>
                      <td style={{ ...tdS, textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-all' as const }}>{r.content}</td>
                      <td style={tdS}>{r.note}</td>
                    </tr>
                  ))}
                  {Array.from({ length: Math.max(0, 10 - filtered.length) }, (_, i) => (
                    <tr key={`empty-${i}`}>{Array.from({length: 10}, (__, j) => <td key={j} style={{ ...tdS, height: 40 }} />)}</tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(showModal || editingRecord) && (
        <AddCounselingModal
          onClose={closeModal}
          onSaved={loadData}
          allRecords={records}
          students={students}
          editingRecord={editingRecord ?? undefined}
        />
      )}
    </div>
  );
};

export default CounselingPage;
