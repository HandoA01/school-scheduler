import React, { useEffect, useMemo, useState } from 'react';
import { Search, User, X, FileText, Upload, Plus } from 'lucide-react';
import { readData, writeData, saveAttachment, openAttachment } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import PageTitle from '../components/PageTitle';
import LabelBox from '../components/LabelBox';
import CalendarPicker from '../components/CalendarPicker';
import ActionButton from '../components/ActionButton';
import {
  COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_LABELS, COUNCIL_MAJOR_COLORS,
  COUNCIL_MIDDLE_OPTIONS, COUNCIL_MIDDLE_SHORT,
  SUBCATEGORY_COLORS, SUBCATEGORY_DEFAULT_COLOR,
  COUNCIL_METHOD_OPTIONS, COUNCIL_MEETING_TYPE_OPTIONS, COUNCIL_RESULT_OPTIONS,
  EMPTY_COUNCIL, isWelfare,
} from '../constants/program';
import type { CouncilRecord, CouncilSubCategory, ProgramFile, AdultParticipant, ProgramRecord } from '../constants/program';

const cardS: React.CSSProperties = { background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '12px 14px' };
const statTh: React.CSSProperties = { padding: '8px 10px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 13, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
const statTd: React.CSSProperties = { padding: '8px 10px', border: '1px solid #E7E7ED', fontSize: 14, textAlign: 'center', color: 'var(--text)', background: '#fff' };
const listTh: React.CSSProperties = { padding: '8px 8px', background: '#F4F6FA', border: '1px solid #E7E7ED', fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'center' };
const listTd: React.CSSProperties = { padding: '8px 8px', border: '1px solid #E7E7ED', fontSize: 12.5, textAlign: 'center', color: 'var(--text)', background: '#fff' };
const inputS: React.CSSProperties = { width: '100%', padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 14, color: 'var(--text)', background: '#fff', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' };
const gridRowS: React.CSSProperties = { display: 'flex', borderBottom: '1px solid #E7E7ED' };
const gridLabelS: React.CSSProperties = {
  width: 90, flexShrink: 0, padding: '12px 10px', fontSize: 13, fontWeight: 600, color: '#374151',
  background: '#F8F9FB', borderRight: '1px solid #E7E7ED', display: 'flex', alignItems: 'center',
  justifyContent: 'center', textAlign: 'center',
};
const gridCellS: React.CSSProperties = { flex: 1, padding: '8px 12px', display: 'flex', alignItems: 'center', minWidth: 0 };
const bareInputS: React.CSSProperties = {
  width: '100%', border: 'none', outline: 'none', fontSize: 13, color: '#374151',
  background: 'transparent', fontFamily: 'inherit', padding: '4px 0',
};

const BlueBar: React.FC<{ title: string }> = ({ title }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
    <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
    <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
  </div>
);

const shortDate = (d: string) => d.replace(/^20/, '').replace(/\./g, '-');

const blankCouncil = (): CouncilRecord => ({ id: `council-${Date.now()}`, ...EMPTY_COUNCIL() });

const CouncilPage: React.FC = () => {
  const [records, setRecords] = useState<CouncilRecord[]>([]);
  const [subCategories, setSubCategories] = useState<CouncilSubCategory[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [selected, setSelected] = useState<CouncilRecord>(blankCouncil);

  const [periodRange, setPeriodRange] = useState('');
  const [typeFilter, setTypeFilter] = useState<Record<string, boolean>>({ '교내': false, '교외': false, '공동': false });
  const [appliedPeriod, setAppliedPeriod] = useState('');
  const [appliedMajors, setAppliedMajors] = useState<string[]>([]);

  const [participantView, setParticipantView] = useState<'student' | 'adult'>('student');
  const [stuSearch, setStuSearch] = useState('');
  const [showStuDrop, setShowStuDrop] = useState(false);
  const [adultNameInput, setAdultNameInput] = useState('');
  const [editParticipants, setEditParticipants] = useState(false);

  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const [addSubTarget, setAddSubTarget] = useState<{ major: string; mid: string } | null>(null);
  const [newSubLabel, setNewSubLabel] = useState('');
  const [newSubColor, setNewSubColor] = useState('');

  const load = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const [allCouncils, allSubs, allStudents, allPrograms] = await Promise.all([
      readData<CouncilRecord & { userId: string }>('councils.json'),
      readData<CouncilSubCategory>('councilSubCategories.json'),
      readData<Student & { userId: string }>('students.json'),
      readData<ProgramRecord & { userId: string }>('programs.json'),
    ]);
    setRecords(allCouncils.filter(c => c.userId === uid || c.userId === ''));
    setSubCategories(allSubs.filter(s => s.userId === uid));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setPrograms(allPrograms.filter(p => p.userId === uid || p.userId === ''));
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const [fromRaw, toRaw] = appliedPeriod.split('~').map(s => s.trim());
    const from = fromRaw || '';
    const to = toRaw || '';
    return records.filter(r => {
      if (appliedMajors.length > 0 && !appliedMajors.includes(r.majorCategory)) return false;
      if (from && r.date < from) return false;
      if (to && r.date > to) return false;
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [records, appliedMajors, appliedPeriod]);

  const runSearch = () => {
    setAppliedPeriod(periodRange);
    setAppliedMajors(COUNCIL_MAJOR_OPTIONS.filter(m => typeFilter[m]));
  };
  const cancelSearch = () => {
    setPeriodRange('');
    setTypeFilter({ '교내': false, '교외': false, '공동': false });
    setAppliedPeriod('');
    setAppliedMajors([]);
  };

  const curYM = `${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const curMonthLabel = `${new Date().getMonth() + 1}월`;
  const countFor = (major: string, mid: string) =>
    records.filter(r => r.majorCategory === major && r.minorCategory === mid && r.date.startsWith(curYM)).length;

  const openEdit = (r: CouncilRecord) => { setSelected(r); setEditParticipants(false); };

  const openAddSub = (major: string, mid: string) => {
    setAddSubTarget({ major, mid });
    setNewSubLabel('');
    setNewSubColor('');
  };
  const saveNewSub = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !addSubTarget || !newSubLabel.trim()) return;
    const entry: CouncilSubCategory = {
      id: `sub-${Date.now()}`, userId: uid,
      majorCategory: addSubTarget.major, middleCategory: addSubTarget.mid,
      label: newSubLabel.trim(), color: newSubColor || SUBCATEGORY_DEFAULT_COLOR,
    };
    const all = await readData<CouncilSubCategory>('councilSubCategories.json');
    await writeData('councilSubCategories.json', [...all, entry]);
    setSubCategories(prev => [...prev, entry]);
    setAddSubTarget(null);
  };

  const set = <K extends keyof CouncilRecord>(key: K, value: CouncilRecord[K]) =>
    setSelected(prev => ({ ...prev, [key]: value }));

  const changeMajor = (major: string) => {
    const mid = COUNCIL_MIDDLE_OPTIONS[major]?.[0] ?? '';
    setSelected(prev => ({ ...prev, majorCategory: major, minorCategory: mid, subCategory: '' }));
  };
  const changeMiddle = (mid: string) => setSelected(prev => ({ ...prev, minorCategory: mid, subCategory: '' }));

  const toggleResult = (opt: string) =>
    setSelected(prev => ({ ...prev, results: prev.results.includes(opt) ? prev.results.filter(r => r !== opt) : [...prev.results, opt] }));

  const handleSave = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    const rest = all.filter(r => r.id !== selected.id);
    await writeData('councils.json', [...rest, { ...selected, userId: uid }]);
    await load();
    setSelected(blankCouncil());
  };

  const handleDelete = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', all.filter(r => r.id !== selected.id));
    await load();
    setSelected(blankCouncil());
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const added: ProgramFile[] = [];
    for (const f of Array.from(fileList)) {
      const p = (f as any).path;
      if (!p) continue;
      const saved = await saveAttachment(p);
      if (saved) added.push({ id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath });
    }
    if (added.length) set('files', [...selected.files, ...added]);
  };
  const removeFile = (id: string) => set('files', selected.files.filter(f => f.id !== id));

  // 프로그램에서 만든 협의회(programId 있음)는 그 프로그램의 참여자 목록을 그대로 보여줌
  const linkedProgram = useMemo(() => programs.find(p => p.id === selected.programId) || null, [programs, selected.programId]);
  const activeStudentIds = linkedProgram ? linkedProgram.participantStudentIds : selected.participantStudentIds;
  const activeAdults = linkedProgram ? linkedProgram.adultParticipants : selected.adultParticipants;

  const updateProgramParticipants = async (patch: Partial<Pick<ProgramRecord, 'participantStudentIds' | 'adultParticipants'>>) => {
    if (!linkedProgram) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<ProgramRecord & { userId: string }>('programs.json');
    const updated = all.map(p => p.id === linkedProgram.id ? { ...p, ...patch } : p);
    await writeData('programs.json', updated);
    setPrograms(prev => prev.map(p => p.id === linkedProgram.id ? { ...p, ...patch } : p));
  };

  const participants = useMemo(() => students.filter(s => activeStudentIds.includes(s.id)), [students, activeStudentIds]);
  const welfareCnt = participants.filter(s => isWelfare(s)).length;
  const regularCnt = participants.length - welfareCnt;
  const searchResults = useMemo(() => {
    if (!stuSearch.trim()) return [];
    return students.filter(s => s.name.includes(stuSearch) && !activeStudentIds.includes(s.id)).slice(0, 8);
  }, [stuSearch, students, activeStudentIds]);
  const addParticipant = (id: string) => {
    if (linkedProgram) updateProgramParticipants({ participantStudentIds: [...activeStudentIds, id] });
    else set('participantStudentIds', [...activeStudentIds, id]);
    setStuSearch(''); setShowStuDrop(false);
  };
  const removeParticipant = (id: string) => {
    if (linkedProgram) updateProgramParticipants({ participantStudentIds: activeStudentIds.filter(x => x !== id) });
    else set('participantStudentIds', activeStudentIds.filter(x => x !== id));
  };
  const handleAddAdult = () => {
    const name = adultNameInput.trim();
    if (!name) return;
    const newAdult: AdultParticipant = { id: `adult-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name };
    if (linkedProgram) updateProgramParticipants({ adultParticipants: [...activeAdults, newAdult] });
    else set('adultParticipants', [...activeAdults, newAdult]);
    setAdultNameInput('');
  };
  const handleRemoveAdult = (id: string) => {
    if (linkedProgram) updateProgramParticipants({ adultParticipants: activeAdults.filter(a => a.id !== id) });
    else set('adultParticipants', activeAdults.filter(a => a.id !== id));
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="협의회" breadcrumb={['협의회', '협의회']} />

      {/* 네트워크 실적 현황 / 소분류 관리 */}
      <div style={{ ...cardS, marginTop: 16, marginBottom: 16 }}>
        <div onClick={() => setShowTaxonomy(v => !v)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 4, height: 18, background: '#2A6EF0', borderRadius: 2 }} />
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{showTaxonomy ? '소분류 관리' : '네트워크 실적 현황'}</span>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{showTaxonomy ? '◂ 실적 현황 보기' : '소분류 관리 ▸'}</span>
        </div>

        {showTaxonomy ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 90 }} /><col style={{ width: 160 }} /><col />
            </colgroup>
            <tbody>
              {COUNCIL_MAJOR_OPTIONS.flatMap(major => {
                const mids = COUNCIL_MIDDLE_OPTIONS[major];
                return mids.map((mid, mi) => {
                  const tags = subCategories.filter(s => s.majorCategory === major && s.middleCategory === mid);
                  return (
                    <tr key={`${major}-${mid}`}>
                      {mi === 0 && (
                        <td rowSpan={mids.length} style={{ width: 90, padding: '10px 8px', border: '1px solid #E7E7ED', background: '#F8F9FB', fontSize: 13, fontWeight: 600, color: '#374151', textAlign: 'center', verticalAlign: 'middle' }}>
                          {COUNCIL_MAJOR_LABELS[major]}
                        </td>
                      )}
                      <td style={{ padding: '8px 10px', border: '1px solid #E7E7ED', background: '#F8F9FB', width: 160, position: 'relative' }}>
                        <div style={{ textAlign: 'center' }}>{mid}</div>
                        <button onClick={() => openAddSub(major, mid)} title="소분류 추가"
                          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #E7E7ED', borderRadius: 4, background: '#fff', cursor: 'pointer', color: 'var(--text-muted)' }}>
                          <Plus size={11} />
                        </button>
                      </td>
                      <td style={{ padding: '8px 10px', border: '1px solid #E7E7ED' }}>
                        {tags.length === 0 ? (
                          <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>—</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {tags.map(t => (
                              <span key={t.id} style={{ padding: '3px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: t.color, color: '#fff' }}>
                                {t.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...statTh, width: 70 }} rowSpan={2}>구분</th>
                {COUNCIL_MAJOR_OPTIONS.map(major => (
                  <th key={major} style={statTh} colSpan={COUNCIL_MIDDLE_OPTIONS[major].length}>{COUNCIL_MAJOR_LABELS[major]}</th>
                ))}
              </tr>
              <tr>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <th key={`${major}-${mid}`} style={statTh}>{mid}</th>
                )))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...statTd, fontWeight: 600 }}>{curMonthLabel}</td>
                {COUNCIL_MAJOR_OPTIONS.flatMap(major => COUNCIL_MIDDLE_OPTIONS[major].map(mid => (
                  <td key={`${major}-${mid}`} style={statTd}>{countFor(major, mid)}</td>
                )))}
              </tr>
            </tbody>
          </table>
        )}
      </div>

      {addSubTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setAddSubTarget(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 14, padding: 32, width: '100%', maxWidth: 920, boxShadow: '0 12px 40px rgba(0,0,0,.18)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 5, height: 22, background: '#2A6EF0', borderRadius: 2 }} />
                <span style={{ fontWeight: 700, fontSize: 20 }}>소분류 추가</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 15, color: 'var(--text-muted)' }}>색상선택</span>
                {SUBCATEGORY_COLORS.map(c => (
                  <button key={c} onClick={() => setNewSubColor(c)}
                    style={{ width: 28, height: 28, borderRadius: '50%', background: c, border: newSubColor === c ? '2.5px solid #1a1a2e' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                ))}
                <button key="default" onClick={() => setNewSubColor('')}
                  style={{ width: 28, height: 28, borderRadius: '50%', background: SUBCATEGORY_DEFAULT_COLOR, border: newSubColor === '' ? '2.5px solid #1a1a2e' : '2.5px solid transparent', cursor: 'pointer', padding: 0 }} />
                <ActionButton variant="primary" onClick={saveNewSub} disabled={!newSubLabel.trim()}>저장</ActionButton>
                <ActionButton variant="secondary" onClick={() => setAddSubTarget(null)}>취소</ActionButton>
              </div>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
              <tbody>
                <tr>
                  <td style={{ padding: '16px 14px', border: '1px solid #E7E7ED', background: '#F4F6FA', fontWeight: 600, color: '#374151', textAlign: 'center', width: 90 }}>대분류</td>
                  <td style={{ padding: '16px 14px', border: '1px solid #E7E7ED', background: '#fff', textAlign: 'center', width: 120 }}>{COUNCIL_MAJOR_LABELS[addSubTarget.major]}</td>
                  <td style={{ padding: '16px 14px', border: '1px solid #E7E7ED', background: '#F4F6FA', fontWeight: 600, color: '#374151', textAlign: 'center', width: 90 }}>중분류</td>
                  <td style={{ padding: '16px 14px', border: '1px solid #E7E7ED', background: '#fff', textAlign: 'center', width: 170 }}>{addSubTarget.mid}</td>
                  <td style={{ padding: '16px 14px', border: '1px solid #E7E7ED', background: '#F4F6FA', fontWeight: 600, color: '#374151', textAlign: 'center', width: 180, whiteSpace: 'nowrap' }}>소분류 (협의회명)</td>
                  <td style={{ padding: '6px 14px', border: '1px solid #E7E7ED', background: '#fff' }}>
                    <input value={newSubLabel} onChange={e => setNewSubLabel(e.target.value)} placeholder="입력"
                      style={{ width: '100%', padding: '8px 0', border: 'none', outline: 'none', fontSize: 16, fontFamily: 'inherit', background: 'transparent', textAlign: 'center' }} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 네트워크 검색 */}
      <div style={{ ...cardS, marginBottom: 16 }}>
        <BlueBar title="네트워크 검색" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <LabelBox>기간</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 320px' }}>
            <CalendarPicker split value={periodRange} onChange={setPeriodRange} style={{ ...inputS, fontSize: 13 }} />
          </div>
          <div style={{ width: 284, flexShrink: 0 }} />
          <LabelBox width={90}>네트워크 유형</LabelBox>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {COUNCIL_MAJOR_OPTIONS.map(major => (
              <label key={major} style={{ ...inputS, width: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text)', cursor: 'pointer', padding: '7px 12px' }}>
                <input type="checkbox" checked={typeFilter[major]} onChange={() => setTypeFilter(prev => ({ ...prev, [major]: !prev[major] }))} style={{ accentColor: '#2A6EF0' }} />
                {COUNCIL_MAJOR_LABELS[major]}
              </label>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <ActionButton variant="primary" onClick={runSearch}>조회</ActionButton>
          <ActionButton variant="secondary" onClick={cancelSearch}>취소</ActionButton>
        </div>
      </div>

      {/* 하단: 검색조회목록 / 네트워크목록 / 참여자목록 */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ ...cardS, flex: 1, minWidth: 0 }}>
          <BlueBar title="검색 조회 목록" />
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: 93 }} /><col style={{ width: 81 }} /><col style={{ width: 81 }} /><col style={{ width: 105 }} /><col />
              </colgroup>
              <thead>
                <tr>
                  <th style={listTh}>날짜</th><th style={listTh}>대분류</th><th style={listTh}>중분류</th><th style={listTh}>소분류</th><th style={listTh}>회의 주제</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} style={{ ...listTd, padding: '20px 0', color: 'var(--text-muted)' }}>등록된 협의회가 없습니다.</td></tr>
                ) : (
                  filtered.map(r => {
                    const majorColor = COUNCIL_MAJOR_COLORS[r.majorCategory] ?? { bg: '#F0F2F5', color: 'var(--text-muted)' };
                    return (
                      <tr key={r.id} onClick={() => openEdit(r)} style={{ cursor: 'pointer', background: selected.id === r.id ? '#F5F8FF' : undefined }}>
                        <td style={listTd}>{shortDate(r.date)}</td>
                        <td style={listTd}>
                          <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 11.5, fontWeight: 600, background: majorColor.color, color: '#fff' }}>{r.majorCategory}</span>
                        </td>
                        <td style={listTd}>
                          {r.minorCategory && (
                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, fontSize: 11.5, fontWeight: 600, background: '#fff', border: `1px solid ${majorColor.color}`, color: majorColor.color }}>
                              {COUNCIL_MIDDLE_SHORT[r.minorCategory] ?? r.minorCategory}
                            </span>
                          )}
                        </td>
                        <td style={listTd}>{r.subCategory}</td>
                        <td style={{ ...listTd, textAlign: 'left' }}>{r.topic}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ ...cardS, flex: 1.6, minWidth: 0 }}>
              <BlueBar title="네트워크 목록" />
              <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, overflow: 'hidden' }}>
                <div style={gridRowS}>
                  <div style={gridLabelS}>일자</div>
                  <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid #E7E7ED' }}>
                    <CalendarPicker singleDate value={selected.date} onChange={v => set('date', v)} style={bareInputS} />
                  </div>
                  <div style={gridLabelS}>대분류</div>
                  <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid #E7E7ED' }}>
                    <select value={selected.majorCategory} onChange={e => changeMajor(e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                      <option value=""></option>
                      {COUNCIL_MAJOR_OPTIONS.map(o => <option key={o} value={o}>{COUNCIL_MAJOR_LABELS[o]}</option>)}
                    </select>
                  </div>
                  <div style={gridLabelS}>중분류</div>
                  <div style={{ ...gridCellS, flex: 1, borderRight: '1px solid #E7E7ED' }}>
                    <select value={selected.minorCategory} onChange={e => changeMiddle(e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                      {(COUNCIL_MIDDLE_OPTIONS[selected.majorCategory] ?? []).map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div style={gridLabelS}>소분류</div>
                  <div style={{ ...gridCellS, flex: 1 }}>
                    <select value={selected.subCategory} onChange={e => set('subCategory', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                      <option value=""></option>
                      {subCategories.filter(s => s.majorCategory === selected.majorCategory && s.middleCategory === selected.minorCategory).map(s => (
                        <option key={s.id} value={s.label}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={gridRowS}>
                  <div style={gridLabelS}>주제</div>
                  <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid #E7E7ED' }}>
                    <input value={selected.topic} onChange={e => set('topic', e.target.value)} placeholder="입력" style={bareInputS} />
                  </div>
                  <div style={{ ...gridLabelS, width: 135 }}>회의구분(선택)</div>
                  <div style={{ ...gridCellS, flex: 1.3 }}>
                    <select value={selected.meetingType} onChange={e => set('meetingType', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                      <option value="">회의구분</option>
                      {COUNCIL_MEETING_TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>

                <div style={gridRowS}>
                  <div style={gridLabelS}>장소</div>
                  <div style={{ ...gridCellS, flex: 3, borderRight: '1px solid #E7E7ED' }}>
                    <input value={selected.location} onChange={e => set('location', e.target.value)} placeholder="입력" style={bareInputS} />
                  </div>
                  <div style={{ ...gridLabelS, width: 135 }}>회의방식</div>
                  <div style={{ ...gridCellS, flex: 1.3 }}>
                    <select value={selected.method} onChange={e => set('method', e.target.value)} style={{ ...bareInputS, cursor: 'pointer' }}>
                      {COUNCIL_METHOD_OPTIONS.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                </div>

                <div style={gridRowS}>
                  <div style={gridLabelS}>주요 내용</div>
                  <div style={{ ...gridCellS, alignItems: 'flex-start', padding: '10px 12px' }}>
                    <textarea value={selected.content} onChange={e => set('content', e.target.value)} rows={4}
                      style={{ ...bareInputS, resize: 'vertical', lineHeight: 1.6 }} placeholder="입력" />
                  </div>
                </div>

                <div style={gridRowS}>
                  <div style={gridLabelS}>회의 결과</div>
                  <div style={{ ...gridCellS, flexDirection: 'column', alignItems: 'flex-start', gap: 10, padding: '10px 12px' }}>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                      {COUNCIL_RESULT_OPTIONS.map(opt => (
                        <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
                          <input type="checkbox" checked={selected.results.includes(opt)} onChange={() => toggleResult(opt)} />
                          {opt}
                        </label>
                      ))}
                    </div>
                    <input value={selected.followUp} onChange={e => set('followUp', e.target.value)} placeholder="입력"
                      style={{ width: '100%', padding: '6px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
                  </div>
                </div>

                <div style={{ display: 'flex' }}>
                  <div style={{ ...gridLabelS, width: 90, borderBottom: 'none', lineHeight: 1.4 }}>추가 입력<br />(선택)</div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', borderBottom: '1px solid #E7E7ED' }}>
                      <div style={{ ...gridLabelS, width: 90, fontWeight: 500 }}>관련 학생</div>
                      <div style={{ ...gridCellS, borderRight: '1px solid #E7E7ED' }}>
                        <input value={selected.relatedStudent} onChange={e => set('relatedStudent', e.target.value)} placeholder="입력" style={bareInputS} />
                      </div>
                      <div style={{ ...gridLabelS, width: 90, fontWeight: 500 }}>기관정보</div>
                      <div style={gridCellS}>
                        <input value={selected.orgInfo} onChange={e => set('orgInfo', e.target.value)} placeholder="입력" style={bareInputS} />
                      </div>
                    </div>
                    <div style={{ display: 'flex' }}>
                      <div style={{ ...gridLabelS, width: 90, fontWeight: 500, borderBottom: 'none' }}>관련 공문</div>
                      <div style={{ ...gridCellS, borderRight: '1px solid #E7E7ED' }}>
                        <input value={selected.relatedDoc} onChange={e => set('relatedDoc', e.target.value)} placeholder="입력" style={bareInputS} />
                      </div>
                      <div style={{ ...gridLabelS, width: 90, fontWeight: 500, borderBottom: 'none' }}>비고</div>
                      <div style={gridCellS}>
                        <input value={selected.note} onChange={e => set('note', e.target.value)} placeholder="입력" style={bareInputS} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
                style={{ marginTop: 14, background: '#F5F7FF', border: '1px solid #E7E7ED', borderRadius: 12, padding: '20px 16px', textAlign: 'center' }}>
                <label style={{ cursor: 'pointer', display: 'block' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#E3E9FD', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px' }}>
                    <Upload size={16} color="#2A6EF0" />
                  </div>
                  <span style={{ color: '#6B7280', fontSize: 13 }}>클릭하여 파일을 업로드하거나 드래그 앤 드롭하세요</span>
                  <input type="file" multiple style={{ display: 'none' }} onChange={e => { handleFiles(e.target.files); e.target.value = ''; }} />
                </label>
              </div>
              {selected.files.length > 0 && (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selected.files.map(f => (
                    <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 12 }}>
                      <span onClick={() => openAttachment(f.storedPath)} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
                        <FileText size={13} />{f.name}
                      </span>
                      <button onClick={() => removeFile(f.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', display: 'flex' }}>
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(() => {
                const isExisting = records.some(r => r.id === selected.id);
                const hasContent = !!(selected.date || selected.topic || selected.majorCategory || selected.location || selected.content);
                if (!isExisting && !hasContent) return null;
                return (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <ActionButton variant="primary" onClick={handleSave} style={{ flex: 1 }}>저장</ActionButton>
                    {isExisting && (
                      <ActionButton variant="danger" onClick={handleDelete} style={{ flex: 1 }}>삭제</ActionButton>
                    )}
                  </div>
                );
              })()}

              <div style={{ border: '1px solid #E7E7ED', borderRadius: 12, background: '#fff', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>참여자 목록</span>
                  <button onClick={() => setEditParticipants(p => !p)}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', border: '1px solid #E7E7ED', borderRadius: 7, fontSize: 14, background: editParticipants ? '#EBF2FF' : '#fff', color: editParticipants ? '#2A6EF0' : 'var(--text)', cursor: 'pointer', fontFamily: 'inherit' }}>
                    <User size={12} />수정
                  </button>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>대상 {welfareCnt}명 · 일반 {regularCnt}명</div>

                <div onClick={() => setParticipantView(v => v === 'adult' ? 'student' : 'adult')}
                  style={{ display: 'flex', background: '#F4F6FA', borderRadius: 8, padding: 2, marginBottom: 10, cursor: 'pointer' }}>
                  {([['adult', '성인'], ['student', '학생']] as const).map(([v, lbl]) => (
                    <div key={v}
                      style={{ flex: 1, padding: '5px 0', fontSize: 14, fontWeight: participantView === v ? 700 : 400, borderRadius: 6, textAlign: 'center', fontFamily: 'inherit', background: participantView === v ? '#fff' : 'transparent', color: participantView === v ? '#2A6EF0' : '#4B5563' }}>
                      {lbl}
                    </div>
                  ))}
                </div>

                {participantView === 'student' ? (
                  <>
                    <div style={{ position: 'relative', marginBottom: 10 }}>
                      <Search size={12} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                      <input value={stuSearch} onChange={e => { setStuSearch(e.target.value); setShowStuDrop(true); }} onFocus={() => setShowStuDrop(true)}
                        placeholder="이름 검색..." style={{ ...inputS, background: '#F4F6FA', border: '1px solid #F4F6FA', paddingLeft: 30, fontSize: 14 }} />
                      {showStuDrop && searchResults.length > 0 && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 2, background: '#fff', border: '1px solid #E7E7ED', borderRadius: 8, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,.1)', overflow: 'hidden' }}>
                          {searchResults.map(s => (
                            <div key={s.id} onClick={() => addParticipant(s.id)}
                              style={{ padding: '7px 12px', fontSize: 14, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text)' }}
                              onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = '#EBF2FF'}
                              onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = '#fff'}>
                              <span style={{ fontWeight: 500 }}>{s.name}</span>
                              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{s.grade}-{s.cls}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                      {participants.length === 0 ? (
                        <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 학생 없음</div>
                      ) : (
                        participants.map(s => (
                          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: isWelfare(s) ? '#6AAFC2' : '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <User size={18} color="#fff" />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{s.name}</div>
                              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.grade}-{s.cls}</div>
                            </div>
                            <span style={{ flexShrink: 0, padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 600, background: isWelfare(s) ? '#EBF2FF' : '#F0F2F5', color: isWelfare(s) ? '#2A6EF0' : 'var(--text-muted)' }}>
                              {isWelfare(s) ? '대상' : '일반'}
                            </span>
                            {editParticipants && (
                              <button onClick={() => removeParticipant(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                      <input value={adultNameInput} onChange={e => setAdultNameInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddAdult(); }}
                        placeholder="이름 입력 후 추가" style={{ ...inputS, background: '#F4F6FA', border: '1px solid #F4F6FA', fontSize: 14, flex: 1 }} />
                      <ActionButton variant="primary" onClick={handleAddAdult}>추가</ActionButton>
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                      {activeAdults.length === 0 ? (
                        <div style={{ fontSize: 14, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>참여 성인 없음</div>
                      ) : (
                        activeAdults.map(a => (
                          <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 2px', borderBottom: '1px solid #F5F5F5' }}>
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#9EB3C8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <User size={18} color="#fff" />
                            </div>
                            <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{a.name}</div>
                            {editParticipants && (
                              <button onClick={() => handleRemoveAdult(a.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#bbb', padding: '2px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                <X size={13} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
      </div>
    </div>
  );
};

export default CouncilPage;
