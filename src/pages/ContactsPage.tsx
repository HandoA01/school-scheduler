import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Building2, Search, Star, Users, History } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import type { UserProfile } from '../types';
import type { ResourceRecord } from '../constants/resource';
import childCentersRaw from '../data/childCenters.json';
import youthCentersRaw from '../data/youthCounselingCenters.json';
import Select from '../components/ui/Select';
import { useTheme } from '../store/themeStore';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../components/ui/Table';
import {
  StatTable, StatFilterRow, FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, Section, Rows,
  EmptyDetail, Muted, Pill, filterSelect, fmtDate, type Tint, useListKeys,
} from './bright/common';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Institution {
  id: string;
  name: string;
  type: string;
  sido: string;
  sigungu: string;
  address: string;
  phone: string;
  homepage?: string;
  representative?: string;
  note?: string;
  source: 'public' | 'personal';
}

interface PersonalInstitution {
  id: string; userId: string;
  name: string; type: string; sido: string; sigungu: string;
  address: string; phone: string;
  homepage?: string; representative?: string; note?: string;
  createdAt: string;
}

interface InstitutionContact {
  id: string; userId: string; institutionId: string;
  name: string; role: string; phone: string;
  email?: string; note?: string; createdAt: string;
}

interface FavoriteRecord {
  id: string; userId: string; institutionId: string;
}

// ─── Static public data ───────────────────────────────────────────────────────

const PUBLIC_INSTITUTIONS: Institution[] = [
  ...(childCentersRaw as any).records.map((r: any, idx: number) => ({
    id: `child:${idx}`,
    name: r['센터명'] ?? '', type: '지역아동센터',
    sido: r['시도명'] ?? '', sigungu: r['시군구명'] ?? '',
    address: r['소재지도로명주소'] ?? '', phone: r['전화번호'] ?? '',
    representative: r['대표자명'] || undefined, source: 'public' as const,
  })),
  ...(youthCentersRaw as any).records.map((r: any, idx: number) => ({
    id: `youth:${idx}`,
    name: r['센터명'] ?? '', type: '청소년상담복지센터',
    sido: r['시도'] ?? '', sigungu: r['시군구'] ?? '',
    address: `${r['주소1'] ?? ''} ${r['주소2'] ?? ''}`.trim(),
    phone: r['대표전화번호'] ?? '',
    homepage: r['홈페이지'] || undefined, source: 'public' as const,
  })),
];

const ALL_TYPES = ['지역아동센터', '청소년상담복지센터', '개인추가'];
const PAGE_SIZE = 15;

// ─── Helpers ─────────────────────────────────────────────────────────────────

const EMPTY_INST    = () => ({ name: '', type: '사회복지관', sido: '', sigungu: '', address: '', phone: '', homepage: '', representative: '', note: '' });
const EMPTY_CONTACT = () => ({ name: '', role: '', phone: '', email: '', note: '' });

const inp: React.CSSProperties = {
  padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 6,
  fontSize: 13, background: 'var(--surface)', color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box' as const, width: '100%',
};
const th: React.CSSProperties = {
  padding: '8px 12px', background: 'var(--surface-th)', border: '1px solid var(--border)',
  fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap',
};
const td: React.CSSProperties = {
  padding: '8px 12px', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text)',
};

const TYPE_STYLE: Record<string, { color: string; bg: string }> = {
  '지역아동센터':      { color: '#1565c0', bg: '#e3f2fd' },
  '청소년상담복지센터': { color: '#2e7d32', bg: '#e8f5e9' },
  '개인추가':          { color: '#795548', bg: '#efebe9' },
};
const typeStyle = (t: string) => TYPE_STYLE[t] ?? { color: '#546e7a', bg: '#eceff1' };

const TypeBadge: React.FC<{ type: string }> = ({ type }) => {
  const s = typeStyle(type);
  return (
    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, whiteSpace: 'nowrap', color: s.color, background: s.bg }}>
      {type}
    </span>
  );
};

const SectionHeader: React.FC<{ icon: React.ReactNode; title: React.ReactNode; action?: React.ReactNode }> = ({ icon, title, action }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ color: 'var(--primary)' }}>{icon}</span>
      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{title}</span>
    </div>
    {action}
  </div>
);

// ─── Page ────────────────────────────────────────────────────────────────────

// 컬러 모드 기관 유형 색 (개인이 적은 유형은 회색)
const TYPE_TINT: Record<string, Tint> = { 지역아동센터: { cat: 'program' }, 청소년상담복지센터: { cat: 'counsel' } };
const STATUS_TINT: Record<string, Tint> = { 선정: { tone: 'success' }, 심사중: { tone: 'warning' }, 탈락: { tone: 'danger' } };

const ContactsPage: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const uid = auth.currentUser?.uid ?? '';
  const isBright = useTheme(t => t.theme) === 'bright';

  const [personalInsts, setPersonalInsts]   = useState<PersonalInstitution[]>([]);
  const [contacts, setContacts]             = useState<InstitutionContact[]>([]);
  const [resources, setResources]           = useState<ResourceRecord[]>([]);
  const [favorites, setFavorites]           = useState<Set<string>>(new Set());
  const [favoritesForSort, setFavoritesForSort] = useState<Set<string>>(new Set());
  const [allFavRecords, setAllFavRecords]   = useState<FavoriteRecord[]>([]);
  const [selectedId, setSelectedId]         = useState<string | null>(null);
  const [page, setPage]                     = useState(1);

  // filters
  const [nameQuery, setNameQuery]   = useState('');
  const [appliedQ, setAppliedQ]     = useState('');   // 실제 필터 적용값 (검색 버튼 누를 때)
  const [typeFilter, setTypeFilter] = useState('');
  const [sidoFilter, setSidoFilter] = useState('');
  const [sigunguFilter, setSigunguFilter] = useState('');

  // modals
  const [addInstOpen, setAddInstOpen]           = useState(false);
  const [newInst, setNewInst]                   = useState(EMPTY_INST());
  const [addContactOpen, setAddContactOpen]     = useState(false);
  const [newContact, setNewContact]             = useState(EMPTY_CONTACT());
  const [deleteContactId, setDeleteContactId]   = useState<string | null>(null);
  const [deleteInstConfirm, setDeleteInstConfirm] = useState(false);

  useEffect(() => {
    if (!uid) return;
    Promise.all([
      readData<PersonalInstitution>('personalInstitutions.json'),
      readData<InstitutionContact>('institutionContacts.json'),
      readData<ResourceRecord & { userId: string }>('resources.json'),
      readData<FavoriteRecord>('institutionFavorites.json'),
    ]).then(([insts, ctcts, res, favs]) => {
      setPersonalInsts(insts.filter(i => i.userId === uid));
      setContacts(ctcts.filter(c => c.userId === uid));
      setResources(res.filter(r => r.userId === uid || r.userId === ''));
      const favSet = new Set(favs.filter(f => f.userId === uid).map(f => f.institutionId));
      setFavorites(favSet);
      setFavoritesForSort(favSet);
      setAllFavRecords(favs);
    });
  }, [uid]);

  const allInstitutions = useMemo<Institution[]>(() => [
    ...PUBLIC_INSTITUTIONS,
    ...personalInsts.map(p => ({
      id: `personal:${p.id}`, name: p.name, type: p.type,
      sido: p.sido, sigungu: p.sigungu, address: p.address, phone: p.phone,
      homepage: p.homepage, representative: p.representative, note: p.note,
      source: 'personal' as const,
    })),
  ], [personalInsts]);

  const sidos = useMemo(
    () => Array.from(new Set(allInstitutions.map(i => i.sido).filter(Boolean))).sort(),
    [allInstitutions],
  );
  // 시도를 고르면 그 시도의 시군구만 고를 수 있다
  const sigungus = useMemo(
    () => sidoFilter ? Array.from(new Set(allInstitutions.filter(i => i.sido === sidoFilter).map(i => i.sigungu).filter(Boolean))).sort() : [],
    [allInstitutions, sidoFilter],
  );
  const sigunguSelect = (style: React.CSSProperties) => (
    <Select style={style} value={sigunguFilter} disabled={!sidoFilter} onChange={v => changeFilter(() => setSigunguFilter(v))}
      options={[{ value: '', label: sidoFilter ? '시군구 전체' : '시군구' }, ...sigungus.map(x => ({ value: x, label: x }))]} />
  );

  const filtered = useMemo(() => {
    const result = allInstitutions.filter(i => {
      if (typeFilter && i.type !== typeFilter) return false;
      if (sidoFilter && i.sido !== sidoFilter) return false;
      if (sigunguFilter && i.sigungu !== sigunguFilter) return false;
      if (appliedQ.trim() && !i.name.includes(appliedQ.trim()) && !i.type.includes(appliedQ.trim())) return false;
      return true;
    });
    result.sort((a, b) => {
      const score = (i: Institution) => (favoritesForSort.has(i.id) ? 2 : 0) + (profile.region && i.sigungu === profile.region ? 1 : 0);
      return score(b) - score(a);
    });
    return result;
  }, [allInstitutions, typeFilter, sidoFilter, sigunguFilter, appliedQ, profile.region, favoritesForSort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected   = allInstitutions.find(i => i.id === selectedId) ?? (isBright ? filtered[0] : undefined);
  const cursorId   = useListKeys(filtered.map(i => i.id), selected?.id, setSelectedId,
    { enabled: isBright && !addInstOpen && !addContactOpen, pageSize: PAGE_SIZE, onPage: setPage });

  const selectedContacts = useMemo(
    () => contacts.filter(c => c.institutionId === selected?.id),
    [contacts, selected?.id],
  );

  const linkageHistory = useMemo(() => {
    if (!selected?.name) return [];
    return resources
      .filter(r => r.orgName?.includes(selected.name))
      .sort((a, b) => (b.appliedDate ?? '').localeCompare(a.appliedDate ?? ''))
      .slice(0, 5);
  }, [selected, resources]);

  const handleToggleFavorite = async (instId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(favorites);
    next.has(instId) ? next.delete(instId) : next.add(instId);
    setFavorites(next);
    const nextAll = [
      ...allFavRecords.filter(f => f.userId !== uid),
      ...[...next].map(id => ({ id: `${uid}:${id}`, userId: uid, institutionId: id })),
    ];
    setAllFavRecords(nextAll);
    await writeData('institutionFavorites.json', nextAll);
  };

  const applySearch = () => { setAppliedQ(nameQuery); setPage(1); setSelectedId(null); };
  const changeFilter = (fn: () => void) => { fn(); setPage(1); setSelectedId(null); };

  // ── CRUD ──

  const handleAddInst = async () => {
    if (!newInst.name.trim()) return;
    const rec: PersonalInstitution = {
      id: String(Date.now()), userId: uid,
      name: newInst.name.trim(), type: newInst.type,
      sido: newInst.sido, sigungu: newInst.sigungu,
      address: newInst.address, phone: newInst.phone,
      homepage: newInst.homepage || undefined, representative: newInst.representative || undefined,
      note: newInst.note || undefined, createdAt: new Date().toISOString(),
    };
    const next = [...personalInsts, rec];
    setPersonalInsts(next);
    const others = (await readData<PersonalInstitution>('personalInstitutions.json')).filter(i => i.userId !== uid);
    await writeData('personalInstitutions.json', [...others, ...next]);
    setAddInstOpen(false); setNewInst(EMPTY_INST());
    setSelectedId(`personal:${rec.id}`);
  };

  const handleDeleteInst = async () => {
    if (!selected || selected.source !== 'personal') return;
    const rawId = selected.id.replace('personal:', '');
    const nextInsts    = personalInsts.filter(i => i.id !== rawId);
    const nextContacts = contacts.filter(c => c.institutionId !== selected.id);
    setPersonalInsts(nextInsts); setContacts(nextContacts);
    setSelectedId(null); setDeleteInstConfirm(false);
    const otherInsts    = (await readData<PersonalInstitution>('personalInstitutions.json')).filter(i => i.userId !== uid);
    const otherContacts = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await Promise.all([
      writeData('personalInstitutions.json', [...otherInsts, ...nextInsts]),
      writeData('institutionContacts.json', [...otherContacts, ...nextContacts]),
    ]);
  };

  const handleAddContact = async () => {
    if (!selected || !newContact.name.trim()) return;
    const rec: InstitutionContact = {
      id: String(Date.now()), userId: uid, institutionId: selected.id,
      name: newContact.name.trim(), role: newContact.role, phone: newContact.phone,
      email: newContact.email || undefined, note: newContact.note || undefined,
      createdAt: new Date().toISOString(),
    };
    const next = [...contacts, rec];
    setContacts(next);
    const others = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await writeData('institutionContacts.json', [...others, ...next]);
    setAddContactOpen(false); setNewContact(EMPTY_CONTACT());
  };

  const handleDeleteContact = async (id: string) => {
    const next = contacts.filter(c => c.id !== id);
    setContacts(next);
    const others = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await writeData('institutionContacts.json', [...others, ...next]);
    setDeleteContactId(null);
  };

  // 담당자 입력칸·모달은 두 모드가 같이 쓴다
  const contactForm = (
                <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: '12px 14px', marginBottom: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                    {([
                      { label: '이름 *', key: 'name',  placeholder: '홍길동' },
                      { label: '직책/업무', key: 'role', placeholder: '센터장' },
                      { label: '연락처',  key: 'phone', placeholder: '010-0000-0000' },
                      { label: '이메일',  key: 'email', placeholder: 'example@email.com' },
                      { label: '비고',    key: 'note',  placeholder: '주요 업무 등' },
                    ] as const).map(({ label, key, placeholder }) => (
                      <div key={key}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                        <input style={inp} value={newContact[key]} placeholder={placeholder}
                          onChange={e => setNewContact(p => ({ ...p, [key]: e.target.value }))} />
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <ActionButton onClick={() => { setAddContactOpen(false); setNewContact(EMPTY_CONTACT()); }}>취소</ActionButton>
                    <ActionButton variant="primary" onClick={handleAddContact} disabled={!newContact.name.trim()}>저장</ActionButton>
                  </div>
                </div>
  );
  const dialogs = (<>
      {/* ─── Add institution modal ─── */}
      {addInstOpen && (
        <Modal title="기관 등록" onClose={() => { setAddInstOpen(false); setNewInst(EMPTY_INST()); }} maxWidth={520} sizing="max">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 var(--sp-28) var(--sp-24)' }}>{/* Modal은 몸통 여백이 없어 여기서 준다 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {([
                { label: '기관명 *',  key: 'name',           placeholder: '○○복지관',    col: '1 / 3' },
                { label: '기관유형',  key: 'type',           placeholder: '사회복지관'                },
                { label: '연락처',    key: 'phone',          placeholder: '02-0000-0000'              },
                { label: '시도',      key: 'sido',           placeholder: '경기도'                    },
                { label: '시군구',    key: 'sigungu',        placeholder: '성남시'                    },
                { label: '주소',      key: 'address',        placeholder: '도로명 주소',  col: '1 / 3' },
                { label: '대표자',    key: 'representative', placeholder: '홍길동'                    },
                { label: '홈페이지',  key: 'homepage',       placeholder: 'https://...'               },
                { label: '비고',      key: 'note',           placeholder: '메모',         col: '1 / 3' },
              ] as { label: string; key: keyof ReturnType<typeof EMPTY_INST>; placeholder: string; col?: string }[]).map(({ label, key, placeholder, col }) => (
                <div key={key} style={col ? { gridColumn: col } : {}}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                  <input style={inp} value={newInst[key]} placeholder={placeholder}
                    onChange={e => setNewInst(p => ({ ...p, [key]: e.target.value }))} />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <ActionButton onClick={() => { setAddInstOpen(false); setNewInst(EMPTY_INST()); }}>취소</ActionButton>
              <ActionButton variant="primary" onClick={handleAddInst} disabled={!newInst.name.trim()}>저장</ActionButton>
            </div>
          </div>
        </Modal>
      )}

      <ConfirmDialog open={deleteContactId !== null} title="담당자 삭제"
        message="이 담당자를 삭제하시겠습니까?"
        onConfirm={() => deleteContactId && handleDeleteContact(deleteContactId)}
        onCancel={() => setDeleteContactId(null)} />
      <ConfirmDialog open={deleteInstConfirm} title="기관 삭제" confirmVariant="danger"
        message={`${selected?.name ?? ''}을(를) 삭제하시겠습니까?\n등록된 담당자도 함께 삭제됩니다.`}
        onConfirm={handleDeleteInst}
        onCancel={() => setDeleteInstConfirm(false)} />
  </>);

  // 컬러 모드: 다른 컬러 페이지처럼 요약 타일 + 조건 검색, 왼쪽 기관 목록 · 오른쪽 기관 내용
  if (isBright) {
    const typeTint = (t: string): Tint => TYPE_TINT[t] ?? { tone: 'neutral' };
    const star = (id: string) => (
      <button onClick={e => handleToggleFavorite(id, e)} title="즐겨찾기"
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1, color: favorites.has(id) ? 'var(--tone-warning-fg)' : 'var(--text-light)' }}>
        <Star size={14} fill={favorites.has(id) ? 'currentColor' : 'none'} />
      </button>
    );
    return (
      <div style={{ padding: '24px 28px' }}>
        <PageTitle title="기관·담당자 연락처" breadcrumb={['자원관리', '기관·담당자 연락처']}
          actions={<ActionButton variant="primary" onClick={() => setAddInstOpen(true)}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />기관 등록</ActionButton>} />

        <StatFilterRow stats={<StatTable items={[
            { label: '기관', value: `${filtered.length.toLocaleString()}곳`, tint: { cat: 'resource' } },
            { label: '즐겨찾기', value: `${favorites.size}곳`, tint: { tone: 'warning' } },
            { label: '직접 등록', value: `${personalInsts.length}곳`, tint: { cat: 'homevisit' } },
            { label: '담당자', value: `${contacts.length}명`, tint: { cat: 'counsel' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={nameQuery} onChange={v => { setNameQuery(v); setAppliedQ(v); setPage(1); setSelectedId(null); }} placeholder="기관명, 기관유형 검색" />
            <Labeled label="기관유형"><Select value={typeFilter} onChange={v => changeFilter(() => setTypeFilter(v))} style={filterSelect}
              options={[{ value: '', label: '전체' }, ...ALL_TYPES.map(t => ({ value: t as string, label: t }))]} /></Labeled>
            <Labeled label="지역"><Select value={sidoFilter} onChange={v => changeFilter(() => { setSidoFilter(v); setSigunguFilter(''); })} style={filterSelect}
              options={[{ value: '', label: '전체' }, ...sidos.map(x => ({ value: x, label: x }))]} />{sigunguSelect(filterSelect)}</Labeled>
          </FilterBar>
        </StatFilterRow>

        <ListDetail
          list={<>
            <ListCount n={filtered.length} unit="곳" />
            <Table>
              <thead><tr>{['', '기관명', '유형', '지역', '연락처'].map((h, k) => <Th key={k} style={k === 0 ? { width: 28 } : undefined}>{h}</Th>)}</tr></thead>
              <tbody>
                {pageItems.map(inst => (
                  <Tr key={inst.id} selected={selected?.id === inst.id} active={cursorId === inst.id} onClick={() => { setSelectedId(inst.id); setAddContactOpen(false); }}>
                    <Td>{star(inst.id)}</Td>
                    <Td style={{ textAlign: 'left', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{inst.name}</b></Td>
                    <Td><Pill tint={typeTint(inst.type)}>{inst.type}</Pill></Td>
                    <Td>{[inst.sido, inst.sigungu].filter(Boolean).join(' ') || '-'}</Td>
                    <Td>{inst.phone || '-'}</Td>
                  </Tr>
                ))}
                {pageItems.length === 0 && <EmptyRow colSpan={5}>조건에 맞는 기관이 없습니다.</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={totalPages} onChange={setPage} />
          </>}
          detail={selected ? <>
            <DetailHero icon={<Building2 {...heroIcon} />} title={selected.name}
              badges={<>
                <Pill big tint={typeTint(selected.type)}>{selected.type}</Pill>
                {selected.source === 'personal' && <Pill big tint={{ cat: 'homevisit' }}>직접 등록</Pill>}
                {favorites.has(selected.id) && <Pill big tint={{ tone: 'warning' }}>즐겨찾기</Pill>}
              </>}
              action={<div style={{ display: 'flex', gap: 'var(--sp-4)', alignItems: 'center' }}>
                {star(selected.id)}
                {selected.source === 'personal' && <ActionButton variant="secondary" onClick={() => setDeleteInstConfirm(true)}><Trash2 size={12} style={{ marginRight: 4, verticalAlign: -2 }} />삭제</ActionButton>}
              </div>} />
            <Section title="기관 정보" icon={<Building2 size={14} />}>
              <Rows>
                <DetailRow label="지역">{[selected.sido, selected.sigungu].filter(Boolean).join(' ')}</DetailRow>
                <DetailRow label="주소">{selected.address}</DetailRow>
                <DetailRow label="연락처">{selected.phone}</DetailRow>
                {selected.representative && <DetailRow label="대표자">{selected.representative}</DetailRow>}
                {selected.homepage && <DetailRow label="홈페이지">{selected.homepage}</DetailRow>}
                {selected.note && <DetailRow label="비고">{selected.note}</DetailRow>}
              </Rows>
            </Section>
            <Section title={`담당자 ${selectedContacts.length}명`} icon={<Users size={14} />}
              extra={<ActionButton onClick={() => setAddContactOpen(o => !o)}><Plus size={12} style={{ marginRight: 4, verticalAlign: -2 }} />담당자 추가</ActionButton>}>
              {addContactOpen && contactForm}
              {selectedContacts.length === 0 ? <Muted>등록된 담당자가 없습니다.</Muted> : (
                <Table>
                  <thead><tr>{['이름', '직책/업무', '연락처', '이메일', '비고', ''].map((h, k) => <Th key={k}>{h}</Th>)}</tr></thead>
                  <tbody>{selectedContacts.map(c => (
                    <Tr key={c.id}>
                      <Td><b>{c.name}</b></Td><Td>{c.role || '-'}</Td><Td>{c.phone || '-'}</Td><Td>{c.email || '-'}</Td>
                      <Td style={{ textAlign: 'left' }}>{c.note || '-'}</Td>
                      <Td style={{ width: 28 }}><button title="삭제" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }} onClick={() => setDeleteContactId(c.id)}><Trash2 size={13} /></button></Td>
                    </Tr>
                  ))}</tbody>
                </Table>
              )}
            </Section>
            <Section title="연계 이력 (최근 5건)" icon={<History size={14} />}>
              {linkageHistory.length === 0 ? <Muted>이 기관과 연계한 기록이 없습니다.</Muted> : (
                <Table>
                  <thead><tr>{['신청일', '학생', '서비스', '내용', '연계'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
                  <tbody>{linkageHistory.map(r => (
                    <Tr key={r.id}>
                      <Td>{fmtDate(r.appliedDate) || '-'}</Td><Td><b>{r.name || '-'}</b></Td><Td>{r.serviceCategory || '-'}</Td>
                      <Td style={{ textAlign: 'left', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.content || '-'}</Td>
                      <Td>{r.linked ? <Pill tint={STATUS_TINT[r.linked] ?? { tone: 'neutral' }}>{r.linked}</Pill> : '-'}</Td>
                    </Tr>
                  ))}</tbody>
                </Table>
              )}
            </Section>
          </> : <EmptyDetail text="기관을 고르면 내용이 여기에 보여요." />}
        />
        {dialogs}
      </div>
    );
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <PageTitle
        title="기관·담당자 연락처"
        breadcrumb={['자원관리', '기관·담당자 연락처']}
        actions={
          <ActionButton variant="primary" onClick={() => setAddInstOpen(true)}>
            <Plus size={14} /> 기관 등록
          </ActionButton>
        }
      />

      {/* ── Two-panel layout ── */}
      <div style={{ display: 'flex', gap: 16, flex: 1, alignItems: 'flex-start' }}>

        {/* ── Left column: search + table ── */}
        <div style={{ width: 420, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Search bar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                <input
                  style={{ ...inp, paddingLeft: 32 }}
                  placeholder="기관명, 기관유형으로 검색하세요."
                  value={nameQuery}
                  onChange={e => setNameQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && applySearch()}
                />
              </div>
              <button
                onClick={applySearch}
                style={{ padding: '7px 18px', background: 'var(--primary)', color: 'var(--on-primary)', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                <Search size={14} /> 검색
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 13, color: 'var(--text-muted)', flexShrink: 0 }}>기관유형</span>
                <Select style={{ flex: 1 }} value={typeFilter} onChange={v => changeFilter(() => setTypeFilter(v))}
                  options={[{ value: '', label: '전체' }, ...ALL_TYPES.map(t => ({ value: t as string, label: t }))]} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span style={{ fontSize: 13, color: 'var(--text-muted)', flexShrink: 0 }}>지역</span>
                <Select style={{ flex: 1 }} value={sidoFilter} onChange={v => changeFilter(() => { setSidoFilter(v); setSigunguFilter(''); })}
                  options={[{ value: '', label: '전체' }, ...sidos.map(s => ({ value: s, label: s }))]} />
                {sigunguSelect({ flex: 1 })}
              </div>
            </div>
          </div>

          {/* ── Institution table card ── */}
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-card, none)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Building2 size={15} style={{ color: 'var(--primary)' }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>기관 목록</span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 2 }}>(총 {filtered.length}건)</span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: 28, textAlign: 'center' }}></th>
                  <th style={{ ...th, width: 36, textAlign: 'center' }}>번호</th>
                  <th style={th}>기관명</th>
                  <th style={{ ...th, width: 110 }}>기관유형</th>
                  <th style={{ ...th, width: 110 }}>연락처</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr><td colSpan={5} style={{ ...td, textAlign: 'center', color: 'var(--text-muted)', padding: '24px 0' }}>검색 결과가 없습니다</td></tr>
                ) : pageItems.map((inst, i) => {
                  const isSelected = selectedId === inst.id;
                  const s = typeStyle(inst.type);
                  return (
                    <tr key={inst.id} onClick={() => { setSelectedId(inst.id); setAddContactOpen(false); }}
                      style={{ cursor: 'pointer', background: isSelected ? 'color-mix(in srgb, var(--primary) 10%, transparent)' : 'transparent' }}>
                      <td style={{ ...td, width: 28, textAlign: 'center', padding: '8px 4px' }}>
                        <button onClick={e => handleToggleFavorite(inst.id, e)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, lineHeight: 1, color: favorites.has(inst.id) ? '#f59e0b' : 'var(--text-muted)' }}>
                          <Star size={13} fill={favorites.has(inst.id) ? '#f59e0b' : 'none'} />
                        </button>
                      </td>
                      <td style={{ ...td, textAlign: 'center', color: 'var(--text-muted)', fontWeight: isSelected ? 700 : 400 }}>
                        {(page - 1) * PAGE_SIZE + i + 1}
                      </td>
                      <td style={{ ...td, fontWeight: isSelected ? 700 : 400, color: isSelected ? 'var(--primary)' : 'var(--text)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {inst.name}
                      </td>
                      <td style={td}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: s.color }}>{inst.type.replace('상담복지센터', '').replace('지역', '').trim() || inst.type}</span>
                      </td>
                      <td style={{ ...td, color: isSelected ? 'var(--primary)' : 'var(--text-muted)', fontSize: 11 }}>{inst.phone || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <button style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', color: 'var(--text-muted)', padding: '3px 6px', lineHeight: 1 }}
              disabled={page === 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const p = i + 1;
              return (
                <button key={p} onClick={() => setPage(p)}
                  style={{ background: page === p ? 'var(--primary)' : 'none', color: page === p ? 'var(--on-primary)' : 'var(--text-muted)', border: `1px solid ${page === p ? 'var(--primary)' : 'var(--border)'}`, borderRadius: 4, cursor: 'pointer', padding: '3px 9px', fontSize: 12, fontWeight: page === p ? 700 : 400 }}>
                  {p}
                </button>
              );
            })}
            <button style={{ background: 'none', border: '1px solid var(--border)', borderRadius: 4, cursor: 'pointer', color: 'var(--text-muted)', padding: '3px 6px', lineHeight: 1 }}
              disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        </div>{/* end left column */}

        {/* ── Right: Detail panel ── */}
        {selected ? (
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Info card */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-card, none)', padding: '16px 20px' }}>
              <SectionHeader
                icon={<Building2 size={15} />}
                title="기관 상세정보"
                action={
                  selected.source === 'personal' ? (
                    <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
                      onClick={() => setDeleteInstConfirm(true)}>
                      <Trash2 size={13} /> 삭제
                    </button>
                  ) : null
                }
              />

              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                {/* Building icon */}
                <div style={{ width: 72, height: 72, borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Building2 size={32} style={{ color: 'var(--text-muted)' }} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{selected.name}</span>
                    <TypeBadge type={selected.type} />
                    {selected.source === 'personal' && (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, color: '#e65100', background: '#fff3e0' }}>개인</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>{selected.sido} {selected.sigungu}</div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto 1fr', gap: '8px 20px', fontSize: 13 }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>기관유형</span>
                    <span style={{ color: 'var(--text)' }}>{selected.type}</span>
                    {selected.representative ? <>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>대표자</span>
                      <span style={{ color: 'var(--text)' }}>{selected.representative}</span>
                    </> : <><span /><span /></>}

                    <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>주소</span>
                    <span style={{ color: 'var(--text)', gridColumn: '2 / 5' }}>{selected.address || '—'}</span>

                    <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>연락처</span>
                    <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{selected.phone || '—'}</span>
                    {selected.homepage ? <>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>홈페이지</span>
                      <span style={{ color: 'var(--primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selected.homepage}</span>
                    </> : <><span /><span /></>}

                    {selected.note && <>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>비고</span>
                      <span style={{ color: 'var(--text)', gridColumn: '2 / 5' }}>{selected.note}</span>
                    </>}
                  </div>
                </div>
              </div>
            </div>

            {/* Contacts card */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-card, none)', padding: '14px 20px' }}>
              <SectionHeader
                icon={<span style={{ fontSize: 14 }}>📋</span>}
                title={`담당자 정보 (총 ${selectedContacts.length}명)`}
                action={
                  <ActionButton onClick={() => setAddContactOpen(o => !o)}>
                    <Plus size={13} /> 담당자 추가
                  </ActionButton>
                }
              />

              {addContactOpen && contactForm}

              {selectedContacts.length === 0 ? (
                <div style={{ padding: '16px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                  등록된 담당자가 없습니다
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      {['번호', '이름', '직책/업무', '연락처', '이메일', '비고', ''].map(h => (
                        <th key={h} style={{ ...th, ...(h === '번호' ? { width: 40, textAlign: 'center' } : {}) }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {selectedContacts.map((c, i) => (
                      <tr key={c.id}>
                        <td style={{ ...td, textAlign: 'center', color: 'var(--text-muted)' }}>{i + 1}</td>
                        <td style={{ ...td, fontWeight: 500 }}>{c.name}</td>
                        <td style={td}>{c.role || '—'}</td>
                        <td style={{ ...td, color: 'var(--primary)' }}>{c.phone || '—'}</td>
                        <td style={td}>{c.email || '—'}</td>
                        <td style={td}>{c.note || '—'}</td>
                        <td style={{ ...td, width: 32, textAlign: 'center' }}>
                          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2 }}
                            onClick={() => setDeleteContactId(c.id)}><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Linkage history card */}
            <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, boxShadow: 'var(--shadow-card, none)', padding: '14px 20px' }}>
              <SectionHeader
                icon={<span style={{ fontSize: 14 }}>📄</span>}
                title="연계 이력 (최근 5건)"
              />
              {linkageHistory.length === 0 ? (
                <div style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>연계 이력이 없습니다</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>{['일자', '학생명', '연계서비스', '내용', '상태'].map(h => <th key={h} style={th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {linkageHistory.map(r => (
                      <tr key={r.id}>
                        <td style={td}>{r.appliedDate || '—'}</td>
                        <td style={td}>{r.name || '—'}</td>
                        <td style={td}>{r.serviceCategory || '—'}</td>
                        <td style={{ ...td, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.content || '—'}</td>
                        <td style={td}>
                          {r.linked ? (
                            <span style={{
                              fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                              color: r.linked === '선정' ? '#1d6f42' : r.linked === '탈락' ? '#c62828' : '#e65100',
                              background: r.linked === '선정' ? '#e6f4ea' : r.linked === '탈락' ? '#ffebee' : '#fff3e0',
                            }}>{r.linked}</span>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

        ) : (
          <div style={{ flex: 1, alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
              <Building2 size={40} style={{ opacity: 0.3, marginBottom: 12 }} />
              <div style={{ fontSize: 14 }}>기관을 선택하면 상세정보가 표시됩니다</div>
            </div>
          </div>
        )}
      </div>

      {dialogs}
    </div>
  );
};

export default ContactsPage;
