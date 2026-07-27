import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, Users } from 'lucide-react';
import PageTitle from '../components/PageTitle';
import LabelBox from '../components/LabelBox';
import ActionButton from '../components/ActionButton';
import { auth } from '../firebase';
import { readData } from '../lib/storage';
import type { HomeVisitRecord, Student } from '../types';
import HomeVisitDetail from './HomeVisitDetail';

// ─── 서브 컴포넌트 ────────────────────────────────────────────────────────────

const StatCard: React.FC<{ label: string; value: number; unit: string; icon: React.ReactNode }> = ({ label, value, unit, icon }) => (
  <div style={{ background: '#2A6EF0', borderRadius: 16, padding: '20px 24px', color: '#fff', flex: 1, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 160 }}>
    <span style={{ fontSize: 15, opacity: 0.85 }}>{label}</span>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1 }}>
        {value}<span style={{ fontSize: 18, fontWeight: 600, marginLeft: 2 }}>{unit}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', color: '#fff' }}>{icon}</span>
    </div>
  </div>
);

const TargetBadge: React.FC<{ target: string }> = ({ target }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '2px 8px', borderRadius: 6, fontSize: 12, fontWeight: 700, background: '#e7edff', color: '#3b5bdb' }}>
    {target}
  </span>
);

const CbBtn: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 6,
    padding: '3px 10px', borderRadius: 6, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
    border: '1px solid rgba(17,17,17,0.32)', background: '#FFFFFF', color: 'var(--text)', whiteSpace: 'nowrap' as const,
  }}>
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 12, height: 12, borderRadius: 2, flexShrink: 0,
      background: active ? '#2A6EF0' : 'rgba(17,17,17,0.32)',
      border: 'none',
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

const HomeVisitPage: React.FC = () => {
  const [records, setRecords]     = useState<HomeVisitRecord[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);
  const [loading, setLoading]     = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HomeVisitRecord | null>(null);
  const [statusTab, setStatusTab] = useState<'enrolled' | 'transfer' | 'all'>('enrolled');

  const [filterGrade, setFilterGrade] = useState<Record<string, boolean>>({ '1': false, '2': false, '3': false });
  const [filterName, setFilterName]   = useState('');
  const [filterMonth, setFilterMonth] = useState<number | null>(null);

  const loadData = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const [allVisits, allStudents] = await Promise.all([
      readData<HomeVisitRecord>('homeVisit.json'),
      readData<Student & { userId: string }>('students.json'),
    ]);
    setRecords(allVisits.filter(r => r.userId === uid).sort((a, b) => {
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
    const activeGrades = Object.entries(filterGrade).filter(([, v]) => v).map(([k]) => k);
    if (activeGrades.length && !activeGrades.includes(r.grade)) return false;
    if (filterName && !r.studentName.includes(filterName)) return false;
    if (filterMonth !== null && new Date(r.date).getMonth() + 1 !== filterMonth) return false;
    return true;
  }), [records, statusTab, filterGrade, filterName, filterMonth]);

  const totalCount = filtered.length;
  const now = new Date();
  const monthCount = filtered.filter(r => {
    const d = new Date(r.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;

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
  const counts = { enrolled: records.filter(r => r.enrolled !== false).length, transfer: records.filter(r => r.enrolled === false).length, all: records.length };

  const thS: React.CSSProperties = { padding: '6px 8px', background: '#F4F6FA', border: '1px solid var(--border)', fontSize: 13, fontWeight: 500, color: 'var(--text-muted)', textAlign: 'center', whiteSpace: 'nowrap' };
  const tdS: React.CSSProperties = { padding: '6px 8px', border: '1px solid var(--border)', fontSize: 13, textAlign: 'center', verticalAlign: 'middle' };

  const closeModal = () => { setShowModal(false); setEditingRecord(null); };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="가정방문" breadcrumb={['학생관리', '가정방문']} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>

        {/* 왼쪽: 통계 + 조건검색 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* 1. 상담내역 */}
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '12px 14px', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
              <span style={{ fontSize: 16, fontWeight: 700 }}>상담내역</span>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <StatCard label="총 가정방문 건수" value={totalCount} unit="건" icon={<BarChart3 size={28} color="#fff" />} />
              <StatCard label="이번달 가정방문 건수" value={monthCount} unit="건" icon={<Users size={28} color="#fff" />} />
            </div>
          </div>

          {/* 2. 조건검색 */}
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '12px 14px', border: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
              <span style={{ fontSize: 16, fontWeight: 700 }}>조건검색</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LabelBox>학년</LabelBox>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {['1', '2', '3'].map(g => (
                    <CbBtn key={g} active={filterGrade[g]} onClick={() => setFilterGrade(p => ({ ...p, [g]: !p[g] }))}>
                      {g}학년
                    </CbBtn>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LabelBox>이름</LabelBox>
                <input value={filterName} onChange={e => setFilterName(e.target.value)} placeholder="이름"
                  style={{ padding: '5px 10px', border: '1px solid rgba(17,17,17,0.32)', borderRadius: 7, fontSize: 14, background: '#FFFFFF', fontFamily: 'inherit', outline: 'none', width: 120 }} />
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
                      style={{ border: '1px solid var(--border)', padding: '5px 2px', fontSize: 13, textAlign: 'center', fontWeight: isSelected ? 700 : 500, color: isSelected ? '#2A6EF0' : 'var(--text-muted)', background: isSelected ? '#EBF2FF' : '#f8f9fa', cursor: 'pointer', userSelect: 'none' as const }}>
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
                      style={{ border: '1px solid var(--border)', padding: '6px 2px', fontSize: 13, textAlign: 'center', color: 'var(--text)', height: 32, cursor: 'pointer', background: isSelected ? '#EBF2FF' : '' }}>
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
        {([['enrolled', '재학중'], ['transfer', '전학, 유예'], ['all', '전체']] as const).map(([key, label]) => {
          const active = statusTab === key;
          return (
            <button key={key} onClick={() => setStatusTab(key)}
              style={{ padding: '9px 22px', fontSize: 15, cursor: 'pointer', fontFamily: 'inherit', border: 'none', borderRadius: 8, background: active ? '#2A6EF0' : 'transparent', color: active ? '#fff' : 'var(--text-muted)', fontWeight: active ? 600 : 400, transition: 'all 0.15s' }}>
              {label}({counts[key]})
            </button>
          );
        })}
      </div>

      {/* 3. 가정방문 내역 */}
      <div style={{ background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700 }}>가정방문 내역</span>
          </div>
          <ActionButton variant="primary" onClick={() => setShowModal(true)}>추가</ActionButton>
        </div>

        <div style={{ padding: '12px 14px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '10%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
            <thead>
              <tr>
                <th style={thS}>방문날짜</th>
                <th style={thS}>시간</th>
                <th style={thS}>내담자</th>
                <th style={thS}>면담대상</th>
                <th style={thS}>면담 장소</th>
                <th style={thS}>방문구분</th>
                <th style={thS}>방문목적</th>
                <th style={thS}>동행자</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} style={{ ...tdS, padding: 32, color: 'var(--text-muted)' }}>불러오는 중...</td></tr>
              ) : (
                <>
                  {filtered.map(r => (
                    <tr key={r.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setEditingRecord(r)}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f8f9ff')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}>
                      <td style={{ ...tdS, fontSize: 13 }}>{r.date}</td>
                      <td style={{ ...tdS, fontSize: 13 }}>{r.timeFrom}{r.timeTo ? `~${r.timeTo}` : ''}</td>
                      <td style={tdS}>
                        {(r.grade || r.classNum) && (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.3, marginBottom: 2 }}>
                            {r.grade}{r.classNum ? `-${r.classNum}` : ''}
                          </div>
                        )}
                        <div style={{ fontWeight: 600 }}>{r.studentName}</div>
                      </td>
                      <td style={tdS}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, justifyContent: 'center' }}>{r.interviewTargets.map(t => <TargetBadge key={t} target={t} />)}</div></td>
                      <td style={tdS}>{r.location}</td>
                      <td style={tdS}>{r.visitType}</td>
                      <td style={{ ...tdS, textAlign: 'left' }}>{r.purpose}</td>
                      <td style={tdS}>{r.companionNames}</td>
                    </tr>
                  ))}
                  {Array.from({ length: Math.max(0, 10 - filtered.length) }, (_, i) => (
                    <tr key={`empty-${i}`}>{Array.from({ length: 8 }, (__, j) => <td key={j} style={{ ...tdS, height: 40 }} />)}</tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(showModal || editingRecord) && (
        <HomeVisitDetail
          onClose={closeModal}
          onSaved={loadData}
          students={students}
          allRecords={records}
          editingRecord={editingRecord ?? undefined}
        />
      )}
    </div>
  );
};

export default HomeVisitPage;
