import React, { useEffect, useMemo, useState } from 'react';
import TitleMark from '../components/ui/TitleMark';
import { readData, writeData, saveAttachment, openAttachment } from '../lib/storage';
import { auth } from '../firebase';
import type { Student, DateRange } from '../types';
import RangePicker from '../components/ui/RangePicker';
import { schoolYearRange } from '../lib/schoolYear';
import PageTitle from '../components/ui/PageTitle';
import { COUNCIL_MAJOR_OPTIONS, COUNCIL_MAJOR_COLORS, COUNCIL_MAJOR_LABELS, COUNCIL_MIDDLE_OPTIONS, COUNCIL_MIDDLE_SHORT, EMPTY_COUNCIL, isWelfare, subDefaultAdults } from '../constants/program';
import type { CouncilRecord, CouncilSubCategory, ProgramFile, AdultParticipant, ProgramRecord, ParticipantView } from '../constants/program';
import { cardS, listTh, listTd, MAJOR_TONE } from './councilPage/common';
import { thStyle, tdStyle, Pager } from '../components/ui/Table';
import { useListKeys, KeyHint } from './bright/common';
import Select from '../components/ui/Select';
import NetworkStatusCard from './councilPage/NetworkStatusCard';
import CouncilFormCard from './councilPage/CouncilFormCard';
import CouncilParticipantsPanel from './councilPage/CouncilParticipantsPanel';
import CouncilCategoryModal from './councilPage/CouncilCategoryModal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { Search, Save, Trash2, Plus } from 'lucide-react';
import ActionButton from '../components/ui/ActionButton';
import CouncilModal from '../components/program/CouncilModal';
import { useTheme } from '../store/themeStore';

const PAGE_SIZE = 10;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const listDateFmt = (d: string) => {
  const date = new Date(d.replace(/\./g, '-'));
  if (isNaN(date.getTime())) return d;
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}.${m}.${day} (${DOW[date.getDay()]})`;
};

const blankCouncil = (): CouncilRecord => ({ id: `council-${Date.now()}`, ...EMPTY_COUNCIL() });

// programId: 프로그램 상세(네트워크) 안에 넣을 때. 그 프로그램에 연결된 협의회만 보이고, 새 회의록도 그 프로그램에 연결된다.
// 연결된 협의회의 참여자는 곧 프로그램 참여자라, 바꾸면 onProgramParticipantsChange로 프로그램 상세에도 알린다
type ParticipantPatch = Partial<Pick<ProgramRecord, 'participantStudentIds' | 'adultParticipants'>>;
const CouncilPage: React.FC<{ programId?: string; onProgramParticipantsChange?: (patch: ParticipantPatch) => void }> = ({ programId, onProgramParticipantsChange }) => {
  const blank = (): CouncilRecord => ({ ...blankCouncil(), programId: programId ?? '' });
  // 기본 모드는 상담 페이지처럼 목록 → 누르면 팝업, 컬러 모드는 목록 옆에서 바로 보고 고친다
  const isBright = useTheme(s => s.theme) === 'bright';
  const [records, setRecords] = useState<CouncilRecord[]>([]);
  const [subCategories, setSubCategories] = useState<CouncilSubCategory[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [selected, setSelected] = useState<CouncilRecord>(blank);

  const [tabFilter, setTabFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [listPage, setListPage] = useState(1);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  // 컬러 모드: 통계 기간·소분류 관리는 제목 줄 버튼으로 (기본 모드는 통계 카드 안에서 따로 관리)
  const [statRange, setStatRange] = useState<DateRange>(() => schoolYearRange());
  const [statPickerOpen, setStatPickerOpen] = useState(false);
  const [showTaxonomy, setShowTaxonomy] = useState(false);
  const [participantView, setParticipantView] = useState<ParticipantView>('student');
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
    const mine = allCouncils.filter(c => (c.userId === uid || c.userId === '') && (!programId || c.programId === programId));
    setRecords(mine);
    setSubCategories(allSubs.filter(s => s.userId === uid));
    setStudents(allStudents.filter(s => s.userId === uid || s.userId === ''));
    setPrograms(allPrograms.filter(p => p.userId === uid || p.userId === ''));
    return mine;
  };
  // 컬러 모드: 처음 들어오면 빈 입력창 대신 목록 맨 위(가장 최근) 협의회를 보여준다
  useEffect(() => {
    load().then(mine => {
      const latest = [...(mine ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0];
      if (latest) setSelected(latest);
    });
  }, []);

  const yearOptions = useMemo(() => {
    const years = new Set(records.map(r => r.date.slice(0, 4)).filter(Boolean));
    return Array.from(years).sort().reverse();
  }, [records]);

  const filtered = useMemo(() => {
    return records.filter(r => {
      if (tabFilter && r.majorCategory !== tabFilter) return false;
      if (yearFilter && !r.date.startsWith(yearFilter)) return false;
      if (searchText) {
        const q = searchText.toLowerCase();
        if (!r.topic.toLowerCase().includes(q) && !r.subCategory.toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [records, tabFilter, yearFilter, searchText]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(listPage, totalPages);
  const thS = isBright ? thStyle : listTh;
  const tdS = isBright ? tdStyle : listTd;
  const small = isBright ? {} : { fontSize: 9 }; // 기본 모드만 작은 글씨
  const pagedItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const changeFilter = (setter: (v: any) => void, v: any) => {
    setter(v);
    setListPage(1);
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
    await load(); // 저장한 회의록을 그대로 보여준다
  };

  // 회의록 팝업(CouncilModal): 추가는 두 모드 공통, 기본 모드는 목록에서 누른 회의록도 이 팝업으로 연다
  const [modalCouncil, setModalCouncil] = useState<{ record: CouncilRecord; isNew: boolean } | null>(null);
  // 기본 모드는 팝업 옆에 참여자 목록을 띄우는데, 그 목록은 selected를 고치므로 팝업 열 때 같이 맞춰 둔다
  const openModal = (record: CouncilRecord, isNew: boolean) => {
    setModalCouncil({ record, isNew });
    if (!isBright) { setSelected(record); setEditParticipants(false); }
  };
  const saveModalCouncil = async (form: CouncilRecord) => {
    const record = isBright ? form : { ...form, participantStudentIds: selected.participantStudentIds, adultParticipants: selected.adultParticipants };
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', [...all.filter(r => r.id !== record.id), { ...record, userId: uid }]);
    await load();
    setSelected(record);
    setModalCouncil(null);
  };
  const deleteModalCouncil = async () => {
    const id = modalCouncil?.record.id;
    setModalCouncil(null);
    if (!modalCouncil || modalCouncil.isNew) return;
    const all = await readData<CouncilRecord & { userId: string }>('councils.json');
    await writeData('councils.json', all.filter(r => r.id !== id));
    await load();
  };

  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);

  const handleDelete = () => setConfirmAction({
    message: '정말 삭제하시겠습니까?',
    run: async () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const all = await readData<CouncilRecord & { userId: string }>('councils.json');
      await writeData('councils.json', all.filter(r => r.id !== selected.id));
      const mine = await load();
      setSelected([...(mine ?? [])].sort((a, b) => b.date.localeCompare(a.date))[0] ?? blank());
    },
  });

  // ↑↓로 줄을 옮기고 Enter로 연다: 컬러 모드는 오른쪽에 띄우고, 기본 모드는 회의록 창을 연다
  const cursorId = useListKeys(filtered.map(r => r.id), isBright ? selected.id : undefined, id => { const r = filtered.find(x => x.id === id); if (r) { if (isBright) openEdit(r); else openModal(r, false); } },
    { enabled: !modalCouncil && !showCategoryModal && !confirmAction, pageSize: PAGE_SIZE, onPage: setListPage });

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
    if (linkedProgram.id === programId) onProgramParticipantsChange?.(patch);
    setPrograms(prev => prev.map(p => p.id === linkedProgram.id ? { ...p, ...patch } : p));
  };

  const participants = useMemo(() => students.filter(s => activeStudentIds.includes(s.id)), [students, activeStudentIds]);
  const welfareCnt = participants.filter(s => isWelfare(s)).length;
  const regularCnt = participants.length - welfareCnt;

  const addParticipant = (id: string) => {
    if (linkedProgram) updateProgramParticipants({ participantStudentIds: [...activeStudentIds, id] });
    else set('participantStudentIds', [...activeStudentIds, id]);
  };
  const removeParticipant = (id: string) => {
    if (linkedProgram) {
      setConfirmAction({ message: '정말 삭제하시겠습니까?', run: () => updateProgramParticipants({ participantStudentIds: activeStudentIds.filter(x => x !== id) }) });
    } else set('participantStudentIds', activeStudentIds.filter(x => x !== id));
  };
  const handleAddAdult = (picked?: string) => {
    const name = (picked ?? adultNameInput).trim();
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

  const handleCategorySelect = (sub: CouncilSubCategory) => {
    setSelected(prev => ({
      ...prev,
      majorCategory: sub.majorCategory,
      minorCategory: sub.middleCategory,
      subCategory: sub.label,
      adultParticipants: sub.defaultParticipants?.length ? subDefaultAdults(sub) : prev.adultParticipants,
    }));
  };

  const isExisting = records.some(r => r.id === selected.id);
  const hasContent = !!(selected.date || selected.topic || selected.majorCategory || selected.location || selected.content);
  const showSaveDelete = isExisting || hasContent;

  const participantsPanel = (
    <CouncilParticipantsPanel
      welfareCnt={welfareCnt} regularCnt={regularCnt} participants={participants}
      editParticipants={editParticipants} onToggleEditParticipants={() => setEditParticipants(p => !p)}
      participantView={participantView} onChangeParticipantView={setParticipantView}
      allStudents={students} activeStudentIds={activeStudentIds}
      addParticipant={addParticipant} removeParticipant={removeParticipant}
      onStudentCreated={s => setStudents(p => [...p, s])}
      activeAdults={activeAdults} adultNameInput={adultNameInput} onAdultNameInputChange={setAdultNameInput}
      handleAddAdult={handleAddAdult} handleRemoveAdult={handleRemoveAdult}
    />
  );
  const sameParticipants = (a: CouncilRecord, b: CouncilRecord) =>
    JSON.stringify([a.participantStudentIds, a.adultParticipants]) === JSON.stringify([b.participantStudentIds, b.adultParticipants]);

  // 제목 줄 버튼
  const titleActions = (
    <>
      {isBright && !showTaxonomy && <RangePicker light ymFirst dateRange={statRange} onChange={setStatRange} open={statPickerOpen} onToggle={() => setStatPickerOpen(o => !o)} />}
      {isBright && <ActionButton variant="secondary" onClick={() => setShowTaxonomy(v => !v)}>{showTaxonomy ? '통계 보기' : '소분류 관리'}</ActionButton>}
      <ActionButton variant="primary" onClick={() => openModal(blank(), true)}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />회의록 추가</ActionButton>
    </>
  );
  return (
    <div style={programId ? undefined : { padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      {/* 네트워크 안에서는 통계 카드·기간·소분류 관리 없이 회의록 추가만 */}
      {programId ? <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 12 }}>
        <ActionButton variant="primary" onClick={() => openModal(blank(), true)}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />회의록 추가</ActionButton>
      </div>
        : <PageTitle title="교내·외 협의회 등" breadcrumb={['통계·조회', '교내·외 협의회 등']} actions={titleActions} />}

      {!programId && <NetworkStatusCard
        records={records} subCategories={subCategories}
        onSubCategoryAdded={entry => setSubCategories(prev => [...prev, entry])}
        onSubCategoryRemoved={id => setSubCategories(prev => prev.filter(s => s.id !== id))}
        onSubCategoryUpdated={entry => setSubCategories(prev => prev.map(s => s.id === entry.id ? entry : s))}
        bright={isBright ? { range: statRange, showTaxonomy } : undefined}
      />}

      {/* 화면 배율을 키우면(120%↑) 가로가 좁아진다: 목록·상세가 최소 폭 아래로 줄면 상세를 아래 줄로 내린다 */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* 회의 목록 카드 */}
        <div style={{ ...cardS, flex: '1 1 0', minWidth: 520 }}>
          {/* 헤더 + 탭 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TitleMark icon={null} />
              <span style={{ fontSize: 'var(--fs-12)', fontWeight: 700, color: 'var(--text)' }}>회의 목록</span>
              <KeyHint />
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              {(['', ...COUNCIL_MAJOR_OPTIONS] as const).map(m => {
                const label = m === '' ? '전체' : COUNCIL_MAJOR_LABELS[m];
                const active = tabFilter === m;
                const t = isBright ? MAJOR_TONE[m] : undefined; // 컬러 모드: 탭도 대분류 색 (고르면 진하게)
                return (
                  <button key={m} onClick={() => changeFilter(setTabFilter, m)}
                    style={{ padding: '4px 10px', borderRadius: 'var(--r-20)', fontSize: 10.5, fontWeight: 600, cursor: 'pointer', border: 'none',
                      background: active ? (t?.fg ?? 'var(--primary)') : (t?.bg ?? 'var(--surface-th)'),
                      color: active ? 'white' : (t?.fg ?? 'var(--text-muted)') }}>
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 필터 행 */}
          <div style={{ display: 'flex', gap: 7, marginBottom: 12, alignItems: 'center' }}>
            <Select value={yearFilter} onChange={v => changeFilter(setYearFilter, v)}
              options={[{ value: '', label: '전체 연도' }, ...yearOptions.map(y => ({ value: String(y), label: `${y}년` }))]}
              variant="sm" style={{ width: 'auto', minWidth: 110 }} />
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={11} color="var(--text-muted)" style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)' }} />
              <input value={searchText} onChange={e => changeFilter(setSearchText, e.target.value)}
                placeholder="회의명을 검색하세요..."
                style={{ width: '100%', padding: '6px 10px 6px 28px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 10.5, outline: 'none', boxSizing: 'border-box', background: 'var(--surface)' }} />
            </div>
          </div>

          {/* 테이블: 컬러 모드는 학생현황 표와 같은 규격(ui/Table) */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: 44 }} />
                <col style={{ width: 108 }} />
                <col style={{ width: 54 }} />
                <col style={{ width: 54 }} />
                <col style={{ width: 72 }} />
                {isBright ? <col /> : <><col style={{ width: '28%' }} /><col /></>}
              </colgroup>
              <thead>
                <tr>
                  <th style={thS}>번호</th>
                  <th style={thS}>날짜</th>
                  <th style={thS}>대분류</th>
                  <th style={thS}>중분류</th>
                  <th style={thS}>소분류</th>
                  <th style={{ ...thS, textAlign: 'left' }}>주제</th>
                  {!isBright && <th style={{ ...thS, textAlign: 'left' }}>내용</th>}
                </tr>
              </thead>
              <tbody>
                {pagedItems.length === 0 ? (
                  <tr><td colSpan={isBright ? 6 : 7} style={{ ...tdS, padding: '20px 0', color: 'var(--text-muted)' }}>등록된 협의회가 없습니다.</td></tr>
                ) : (
                  pagedItems.map((r, idx) => {
                    const globalNum = filtered.length - ((safePage - 1) * PAGE_SIZE + idx);
                    const majorColor = COUNCIL_MAJOR_COLORS[r.majorCategory];
                    return (
                      <tr key={r.id} data-active={cursorId === r.id && (!isBright || selected.id !== r.id) || undefined} onClick={() => isBright ? openEdit(r) : openModal(r, false)} style={{ cursor: 'pointer', background: isBright && selected.id === r.id ? 'var(--row-selected, var(--primary-tint))' : undefined,
                        outline: cursorId === r.id && (!isBright || selected.id !== r.id) ? '2px solid var(--primary)' : undefined, outlineOffset: -2 }}>
                        <td style={{ ...tdS, color: 'var(--text-muted)', ...small }}>{globalNum}</td>
                        <td style={{ ...tdS, ...small }}>{listDateFmt(r.date)}</td>
                        <td style={tdS}>
                          {r.majorCategory && majorColor && (
                            <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 10, fontSize: 9, fontWeight: 700, background: majorColor.color, color: 'white' }}>
                              {r.majorCategory}
                            </span>
                          )}
                        </td>
                        <td style={{ ...tdS, ...small }}>{COUNCIL_MIDDLE_SHORT[r.minorCategory] ?? (r.minorCategory || '—')}</td>
                        <td style={tdS}>
                          {r.subCategory && majorColor && (
                            <span style={{ display: 'inline-block', padding: '1px 6px', borderRadius: 10, fontSize: 9, border: `1px solid ${majorColor.color}`, color: majorColor.color }}>
                              {r.subCategory}
                            </span>
                          )}
                        </td>
                        <td style={{ ...tdS, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: isBright ? 600 : undefined }}>{r.topic}</td>
                        {!isBright && <td style={{ ...tdS, textAlign: 'left', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.content.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ')}</td>}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 페이지네이션 */}
          {isBright && <Pager page={safePage} pageCount={totalPages} onChange={setListPage} />}
          {!isBright && totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4, marginTop: 12 }}>
              <button onClick={() => setListPage(p => Math.max(1, p - 1))} disabled={safePage === 1}
                style={{ padding: '4px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, cursor: safePage === 1 ? 'default' : 'pointer', background: 'var(--surface)', color: safePage === 1 ? 'var(--text-muted)' : 'var(--text)' }}>
                &lt;
              </button>
              {(() => {
                const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
                return Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i).map(p => (
                  <button key={p} onClick={() => setListPage(p)}
                    style={{ padding: '4px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, cursor: 'pointer', fontWeight: safePage === p ? 700 : 400, background: safePage === p ? 'var(--primary)' : 'var(--surface)', color: safePage === p ? 'white' : 'var(--text)' }}>
                    {p}
                  </button>
                ));
              })()}
              <button onClick={() => setListPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}
                style={{ padding: '4px 10px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 11, cursor: safePage === totalPages ? 'default' : 'pointer', background: 'var(--surface)', color: safePage === totalPages ? 'var(--text-muted)' : 'var(--text)' }}>
                &gt;
              </button>
            </div>
          )}
        </div>

        {/* 폼 + 참여자 영역 (컬러 모드만) */}
        {isBright && <div data-tour="council-form" style={{ flex: '1 1 0', minWidth: 760, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* 외부 컨테이너: 폼 + 참여자 */}
          <div style={{ display: 'flex', border: '1.5px solid var(--border)', borderRadius: 12, background: 'var(--surface)', overflow: 'hidden', flex: 1 }}>
            <CouncilFormCard
              selected={selected} subCategories={subCategories} set={set}
              onFilesAdded={handleFiles} removeFile={removeFile} onOpenFile={openAttachment}
              onOpenCategoryModal={() => setShowCategoryModal(true)}
              actions={showSaveDelete && <>
                <ActionButton variant="primary" onClick={handleSave}><Save size={12} style={{ marginRight: 4, verticalAlign: -2 }} />저장</ActionButton>
                {isExisting && <ActionButton variant="danger" onClick={handleDelete}><Trash2 size={12} style={{ marginRight: 4, verticalAlign: -2 }} />삭제</ActionButton>}
              </>}
            />
            {participantsPanel}
          </div>
        </div>}
      </div>
      {showCategoryModal && (
        <CouncilCategoryModal
          subCategories={subCategories}
          onSelect={sub => { handleCategorySelect(sub); setShowCategoryModal(false); }}
          onClose={() => setShowCategoryModal(false)}
          onSubCategoryAdded={entry => setSubCategories(prev => [...prev, entry])}
        />
      )}
      {modalCouncil && (
        <CouncilModal record={modalCouncil.record} isNew={modalCouncil.isNew} onSave={saveModalCouncil} onDelete={deleteModalCouncil} onClose={() => setModalCouncil(null)}
          onSubPicked={sub => { if (!isBright && sub.defaultParticipants?.length) setSelected(prev => ({ ...prev, adultParticipants: subDefaultAdults(sub) })); }}
          aside={!isBright && participantsPanel} asideDirty={!isBright && !sameParticipants(selected, modalCouncil.record)} />
      )}
      <ConfirmDialog open={!!confirmAction} title="협의회" message={confirmAction?.message ?? ''}
        onConfirm={() => { confirmAction?.run(); setConfirmAction(null); }}
        onCancel={() => setConfirmAction(null)} />
    </div>
  );
};

export default CouncilPage;
