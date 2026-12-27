import React, { useEffect, useMemo, useState } from 'react';
import { TitleBar } from '../components/ui/TitleMark';
import { X } from 'lucide-react';
import { auth } from '../firebase';
import { readData } from '../lib/storage';
import { loadWelfareServiceItems, addWelfareServiceItem, removeWelfareServiceItem } from '../lib/welfareServiceItems';
import { computeHouseholdQualLabel } from '../lib/householdQual';
import { SERVICE_CATEGORY_OPTIONS } from '../constants/resource';
import type { Student, WelfareServiceItem, StudentDetailExtra } from '../types';
import PageTitle from '../components/ui/PageTitle';
import { thL, tdL } from './studentDetail/common';
import { useTheme } from '../store/themeStore';
import { Table, Th, Td, Tr, EmptyRow } from '../components/ui/Table';
import { Pill } from './bright/common';
import { SERVICE_CATEGORY_CAT } from '../constants/resource';

// 컬러 모드: 구분(대분류)마다 색
const CAT_OF = SERVICE_CATEGORY_OPTIONS.map(c => SERVICE_CATEGORY_CAT[c]);

type FullStudent = Student & { detail?: StudentDetailExtra; userId?: string };

const cardS: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card, 12px)', boxShadow: 'var(--shadow-card, none)', padding: 14 };

const CardHeader: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
    <TitleBar>{children}</TitleBar>
  </div>
);

const WelfareServiceStatusPage: React.FC = () => {
  const [students, setStudents] = useState<FullStudent[]>([]);
  const [items, setItems]       = useState<WelfareServiceItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [checked, setChecked]   = useState<Set<string>>(new Set());
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [addingCategory, setAddingCategory]   = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const isBright = useTheme(t => t.theme) === 'bright';

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoading(true);
    const [allStudents, welfareItems] = await Promise.all([
      readData<FullStudent>('students.json'),
      loadWelfareServiceItems(uid),
    ]);
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setItems(welfareItems);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const needsService = (s: FullStudent, label: string) =>
    (s.detail?.welfareServices ?? []).includes(label) || (s.detail?.assessNeededSupport ?? []).includes(label);

  const countFor = (label: string) => students.filter(s => needsService(s, label)).length;

  const filteredStudents = useMemo(() => {
    if (checked.size === 0) return [];
    return students.filter(s => Array.from(checked).some(label => needsService(s, label)));
  }, [students, checked]);

  const toggleChecked = (label: string) => {
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      return next;
    });
  };

  const handleAdd = async (category: string) => {
    const uid = auth.currentUser?.uid;
    const label = newLabel.trim();
    if (!uid || !label) return;
    const next = await addWelfareServiceItem(uid, category, label);
    setItems(next);
    setNewLabel('');
    setAddingCategory(null);
  };

  const handleRemove = async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const next = await removeWelfareServiceItem(uid, id);
    setItems(next);
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="서비스 필요학생 조회" breadcrumb={['자원관리', '서비스 필요학생 조회']} />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,0.85fr) minmax(0,1.15fr)', gap: 16, alignItems: 'start' }}>
        {/* 왼쪽: 검색 결과 대상 학생 */}
        <div data-tour="service-result" style={cardS}>
          <CardHeader>검색 결과 : 대상 학생</CardHeader>
          {loading ? (
            <div style={{ fontSize: 14.5, color: 'var(--text-muted)' }}>불러오는 중...</div>
          ) : checked.size === 0 ? (
            <div style={{ fontSize: 14.5, color: 'var(--text-muted)' }}>오른쪽에서 필요서비스 항목을 선택하면 대상 학생이 표시됩니다.</div>
          ) : isBright ? (
            <>
              <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text)', marginBottom: 'var(--sp-10)' }}>총 <b style={{ color: 'var(--primary)' }}>{filteredStudents.length}</b>명</div>
              <Table>
                <thead><tr>{['학년', '반', '이름', '가구자격', '필요 서비스'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
                <tbody>
                  {filteredStudents.length === 0 && <EmptyRow colSpan={5}>해당하는 학생이 없습니다.</EmptyRow>}
                  {filteredStudents.map(s => (
                    <Tr key={s.id}>
                      <Td>{s.grade}</Td>
                      <Td>{s.cls}</Td>
                      <Td style={{ fontWeight: 700 }}>{s.name}</Td>
                      <Td>{computeHouseholdQualLabel(s) || '—'}</Td>
                      <Td style={{ textAlign: 'left' }}>
                        <span style={{ display: 'inline-flex', gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
                          {items.filter(it => checked.has(it.label) && needsService(s, it.label)).map(it => (
                            <Pill key={it.id} tint={{ cat: SERVICE_CATEGORY_CAT[it.category] ?? 'council' }}>{it.label}</Pill>
                          ))}
                        </span>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </>
          ) : (
            <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: 56 }} /><col style={{ width: 56 }} /><col /><col style={{ width: 80 }} />
              </colgroup>
              <thead>
                <tr><th style={thL}>학년</th><th style={thL}>반</th><th style={thL}>이름</th><th style={thL}>가구자격</th></tr>
              </thead>
              <tbody>
                {filteredStudents.length === 0 ? (
                  <tr><td colSpan={4} style={{ ...tdL, padding: '16px 0', color: 'var(--text-muted)' }}>해당하는 학생이 없습니다.</td></tr>
                ) : filteredStudents.map(s => (
                  <tr key={s.id}>
                    <td style={tdL}>{s.grade}</td>
                    <td style={tdL}>{s.cls}</td>
                    <td style={tdL}>{s.name}</td>
                    <td style={tdL}>{computeHouseholdQualLabel(s) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 오른쪽: 필요서비스 검색 + 카테고리 관리 */}
        <div data-tour="service-pick" style={cardS}>
          <CardHeader>필요서비스 검색</CardHeader>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {SERVICE_CATEGORY_OPTIONS.map((cat, i) => {
              const catItems = items.filter(it => it.category === cat);
              const isEditing = editingCategory === cat;
              const isAdding = addingCategory === cat;
              return (
                <div key={cat} style={isBright
                  ? { border: '1px solid var(--border)', borderLeft: `4px solid var(--cat-${CAT_OF[i]}-chart)`, borderRadius: 'var(--r-10)', padding: 'var(--sp-12) var(--sp-14)' }
                  : { border: '1px solid var(--border)', borderRadius: 'var(--r-10)', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 20, height: 20, borderRadius: 'var(--r-10)', background: isBright ? `var(--cat-${CAT_OF[i]}-chart)` : 'var(--primary)', color: 'var(--on-primary)', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 16, fontWeight: 700, color: isBright ? `var(--cat-${CAT_OF[i]}-fg)` : undefined }}>{cat}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => setEditingCategory(isEditing ? null : cat)}
                        style={{ padding: '4px 10px', borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', border: `1px solid ${isEditing ? 'var(--primary)' : 'var(--border)'}`, background: isEditing ? 'var(--primary-tint)' : 'var(--surface)', color: isEditing ? 'var(--primary)' : 'var(--text-muted)' }}>수정</button>
                      <button onClick={() => { setAddingCategory(isAdding ? null : cat); setNewLabel(''); }}
                        style={{ width: 24, height: 24, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 16, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: isBright ? 'var(--sp-6)' : '8px 18px' }}>
                    {isBright ? catItems.map(it => {
                      // 컬러 모드: 체크박스 대신 눌러서 고르는 알약. 고르면 그 구분 색으로 채워진다
                      const on = checked.has(it.label);
                      return (
                        <span key={it.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)' }}>
                          <button type="button" onClick={() => toggleChecked(it.label)} style={{
                            padding: 'var(--sp-4) var(--sp-12)', borderRadius: 'var(--r-20)', fontSize: 'var(--fs-11)', fontWeight: on ? 700 : 500, cursor: 'pointer', fontFamily: 'inherit',
                            border: `1px solid ${on ? `var(--cat-${CAT_OF[i]}-chart)` : 'var(--border)'}`,
                            background: on ? `var(--cat-${CAT_OF[i]}-bg)` : 'var(--surface)', color: on ? `var(--cat-${CAT_OF[i]}-fg)` : 'var(--text)',
                          }}>
                            {it.label} <span style={{ fontWeight: 700, color: on ? 'inherit' : 'var(--text-muted)' }}>{countFor(it.label)}</span>
                          </button>
                          {isEditing && <X size={12} style={{ cursor: 'pointer', color: 'var(--danger)' }} onClick={() => handleRemove(it.id)} />}
                        </span>
                      );
                    }) : catItems.map(it => (
                      <label key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        <input type="checkbox" checked={checked.has(it.label)} onChange={() => toggleChecked(it.label)} style={{ accentColor: 'var(--primary)' }} />
                        {it.label}<span style={{ color: 'var(--text-muted)' }}>({countFor(it.label)})</span>
                        {isEditing && (
                          <X size={12} style={{ cursor: 'pointer', color: 'var(--danger)' }} onClick={() => handleRemove(it.id)} />
                        )}
                      </label>
                    ))}
                    {catItems.length === 0 && !isAdding && <span style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>등록된 항목이 없습니다.</span>}
                  </div>

                  {isAdding && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                      <input value={newLabel} onChange={e => setNewLabel(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(cat); } if (e.key === 'Escape') setAddingCategory(null); }}
                        placeholder="새 항목 이름 입력 후 Enter" autoFocus
                        style={{ flex: 1, padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 14, outline: 'none', fontFamily: 'inherit' }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WelfareServiceStatusPage;
