import React, { useEffect, useMemo, useState } from 'react';
import { readData, writeData, saveAttachment, openAttachment } from '../lib/storage';
import { auth } from '../firebase';
import type { Student } from '../types';
import PageTitle from '../components/PageTitle';
import { COUNCIL_MAJOR_OPTIONS, COUNCIL_MIDDLE_OPTIONS, COUNCIL_MAJOR_COLORS, COUNCIL_MIDDLE_SHORT, EMPTY_COUNCIL, isWelfare } from '../constants/program';
import type { CouncilRecord, CouncilSubCategory, ProgramFile, AdultParticipant, ProgramRecord } from '../constants/program';
import { cardS, listTh, listTd, BlueBar, shortDate } from './councilPage/common';
import NetworkStatusCard from './councilPage/NetworkStatusCard';
import CouncilFormCard from './councilPage/CouncilFormCard';
import CouncilParticipantsPanel from './councilPage/CouncilParticipantsPanel';
import ConfirmDialog from '../components/ConfirmDialog';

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

  const openEdit = (r: CouncilRecord) => { setSelected(r); setEditParticipants(false); };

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

  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);

  const handleDelete = () => setConfirmAction({
    message: '정말 삭제하시겠습니까?',
    run: async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const all = await readData<CouncilRecord & { userId: string }>('councils.json');
      await writeData('councils.json', all.filter(r => r.id !== selected.id));
      await load();
      setSelected(blankCouncil());
    },
  });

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
    // 프로그램에 연결된 협의회는 바로 저장되므로, 되돌릴 수 없는 삭제 전에 한 번 확인한다
    if (linkedProgram) {
      setConfirmAction({ message: '정말 삭제하시겠습니까?', run: () => updateProgramParticipants({ participantStudentIds: activeStudentIds.filter(x => x !== id) }) });
    } else set('participantStudentIds', activeStudentIds.filter(x => x !== id));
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
    if (linkedProgram) {
      setConfirmAction({ message: '정말 삭제하시겠습니까?', run: () => updateProgramParticipants({ adultParticipants: activeAdults.filter(a => a.id !== id) }) });
    } else set('adultParticipants', activeAdults.filter(a => a.id !== id));
  };

  const isExisting = records.some(r => r.id === selected.id);
  const hasContent = !!(selected.date || selected.topic || selected.majorCategory || selected.location || selected.content);
  const showSaveDelete = isExisting || hasContent;

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="협의회" breadcrumb={['네트워크', '협의회']} />

      <NetworkStatusCard
        records={records} subCategories={subCategories}
        onSubCategoryAdded={entry => setSubCategories(prev => [...prev, entry])}
        periodRange={periodRange} setPeriodRange={setPeriodRange}
        typeFilter={typeFilter} setTypeFilter={setTypeFilter}
        onSearch={runSearch}
      />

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

        <CouncilFormCard
          selected={selected} subCategories={subCategories} set={set}
          changeMajor={changeMajor} changeMiddle={changeMiddle} toggleResult={toggleResult}
          onFilesAdded={handleFiles} removeFile={removeFile} onOpenFile={openAttachment}
        />

        <CouncilParticipantsPanel
          showSaveDelete={showSaveDelete} isExisting={isExisting} onSave={handleSave} onDelete={handleDelete}
          welfareCnt={welfareCnt} regularCnt={regularCnt} participants={participants}
          editParticipants={editParticipants} onToggleEditParticipants={() => setEditParticipants(p => !p)}
          participantView={participantView} onToggleParticipantView={() => setParticipantView(v => v === 'adult' ? 'student' : 'adult')}
          stuSearch={stuSearch} onStuSearchChange={setStuSearch} showStuDrop={showStuDrop} onShowStuDrop={() => setShowStuDrop(true)}
          searchResults={searchResults} addParticipant={addParticipant} removeParticipant={removeParticipant}
          activeAdults={activeAdults} adultNameInput={adultNameInput} onAdultNameInputChange={setAdultNameInput}
          handleAddAdult={handleAddAdult} handleRemoveAdult={handleRemoveAdult}
        />
      </div>
      <ConfirmDialog open={!!confirmAction} title="협의회" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </div>
  );
};

export default CouncilPage;
