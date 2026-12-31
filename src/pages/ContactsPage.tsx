import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Building2, Search, Star, Users, History, Pencil } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import ActionButton from '../components/ui/ActionButton';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { readData, writeData } from '../lib/storage';
import { auth } from '../firebase';
import { formatPhone } from './studentDetail/common';
import type { UserProfile } from '../types';
import type { ResourceRecord } from '../constants/resource';
import childCentersRaw from '../data/childCenters.json';
import youthCentersRaw from '../data/youthCounselingCenters.json';
import Select from '../components/ui/Select';
import SectionCard from '../components/ui/SectionCard';
import LabelBox from '../components/ui/LabelBox';
import Badge, { type BadgeTone } from '../components/ui/Badge';
import { fieldInput } from '../components/ui/FieldRow';
import { useTheme } from '../store/themeStore';
import { Table, Th, Td, Tr, EmptyRow, Pager } from '../components/ui/Table';
import {
  StatTable, StatFilterRow, FilterBar, SearchBox, Labeled, ListDetail, ListCount, DetailHero, heroIcon, DetailRow, Section, Rows,
  EmptyDetail, Muted, Pill, filterSelect, fmtDate, type Tint, useListKeys, KeyHint,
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
  name: string; role: string; phone: string; directPhone?: string;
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

const EMPTY_INST    = () => ({ name: '', type: '', sido: '', sigungu: '', address: '', phone: '', homepage: '', representative: '', note: '' });
const EMPTY_CONTACT = () => ({ name: '', role: '', phone: '', directPhone: '', email: '', note: '' });


// 입력칸은 공용 모양 그대로
const inp = fieldInput;

// 기본 모드 기관 유형 배지 톤
const TYPE_TONE: Record<string, BadgeTone> = { 지역아동센터: 'info', 청소년상담복지센터: 'success' };
const LINK_TONE: Record<string, BadgeTone> = { 선정: 'success', 심사중: 'warning', 탈락: 'danger' };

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
  const [favOnly, setFavOnly]                   = useState(true);
  const [addInstOpen, setAddInstOpen]           = useState(false);
  const [newInst, setNewInst]                   = useState(EMPTY_INST());
  const [addContactOpen, setAddContactOpen]     = useState(false);
  const [editInstId, setEditInstId]             = useState<string | null>(null); // 고치는 내 기관 id (personal: 뗀 것)
  const [editContactId, setEditContactId]       = useState<string | null>(null);
  const [newContact, setNewContact]             = useState(EMPTY_CONTACT());
  const [deleteContactId, setDeleteContactId]   = useState<string | null>(null);
  const [deleteInstConfirm, setDeleteInstConfirm] = useState(false);
  // 맨 위 [담당자 추가]: 소속기관을 찾아 고르거나 적고, 이름·직책·연락처
  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ instText: '', instId: '', name: '', role: '', phone: '', directPhone: '' });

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
      if (favOnly && !favorites.has(i.id)) return false;
      if (typeFilter && i.type !== typeFilter) return false;
      if (sidoFilter && i.sido !== sidoFilter) return false;
      if (sigunguFilter && i.sigungu !== sigunguFilter) return false;
      const q = appliedQ.trim();
      if (q && !i.name.includes(q) && !i.type.includes(q) && !contacts.some(c => c.institutionId === i.id && c.name.includes(q))) return false;
      return true;
    });
    const favIdx = new Map([...favoritesForSort].map((id, k) => [id, k]));
    result.sort((a, b) => {
      // 즐겨찾기가 먼저(끌어 정한 순서대로), 그다음 우리 지역 기관
      const score = (i: Institution) => (favoritesForSort.has(i.id) ? 2 : profile.region && i.sigungu === profile.region ? 1 : 0);
      return score(b) - score(a) || (favIdx.get(a.id) ?? 0) - (favIdx.get(b.id) ?? 0);
    });
    return result;
  }, [allInstitutions, typeFilter, sidoFilter, sigunguFilter, appliedQ, profile.region, favoritesForSort, favOnly, favorites, contacts]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selected   = allInstitutions.find(i => i.id === selectedId) ?? (isBright ? filtered[0] : undefined);
  const cursorId   = useListKeys(filtered.map(i => i.id), selected?.id, setSelectedId,
    { enabled: !addInstOpen && !addContactOpen && !quickOpen && !deleteInstConfirm && !deleteContactId, pageSize: PAGE_SIZE, onPage: setPage });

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

  // 즐겨찾기 저장. 파일에 적힌 순서가 즐겨찾기 안에서 보이는 순서다(꾹 눌러 끌어 바꾼다)
  const saveFavorites = async (ids: string[], resort = true) => {
    const next = new Set(ids);
    setFavorites(next);
    if (resort) setFavoritesForSort(next);
    const nextAll = [
      ...allFavRecords.filter(f => f.userId !== uid),
      ...[...next].map(id => ({ id: `${uid}:${id}`, userId: uid, institutionId: id })),
    ];
    setAllFavRecords(nextAll);
    await writeData('institutionFavorites.json', nextAll);
  };
  const handleToggleFavorite = async (instId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    // 별을 눌러도 목록 자리는 그대로(다시 들어오면 정렬). 새로 넣은 기관은 즐겨찾기 맨 뒤
    const ids = [...favorites];
    await saveFavorites(favorites.has(instId) ? ids.filter(id => id !== instId) : [...ids, instId], false);
  };
  // 즐겨찾기 기관끼리 꾹 눌러 끌어서 자리 바꾸기
  const [dragInstId, setDragInstId] = useState<string | null>(null);
  const dropInst = async (toId: string) => {
    const fromId = dragInstId;
    setDragInstId(null);
    if (!fromId || fromId === toId || !favorites.has(fromId) || !favorites.has(toId)) return;
    const ids = [...favoritesForSort, ...favorites].filter((id, i, a) => favorites.has(id) && a.indexOf(id) === i);
    ids.splice(ids.indexOf(toId), 0, ids.splice(ids.indexOf(fromId), 1)[0]);
    await saveFavorites(ids);
  };
  const instDrag = (id: string) => favorites.has(id) ? {
    draggable: true,
    title: '꾹 눌러 끌면 즐겨찾기 안에서 자리를 바꿔요',
    onDragStart: (e: React.DragEvent) => { setDragInstId(id); e.dataTransfer.effectAllowed = 'move'; },
    onDragEnd: () => setDragInstId(null),
    onDragOver: (e: React.DragEvent) => { if (dragInstId && favorites.has(id)) e.preventDefault(); },
    onDrop: () => dropInst(id),
    style: { opacity: dragInstId === id ? 0.4 : 1 },
  } : {};

  const applySearch = () => { setAppliedQ(nameQuery); setPage(1); setSelectedId(null); };
  const changeFilter = (fn: () => void) => { fn(); setPage(1); setSelectedId(null); };

  // ── CRUD ──

  const closeInst = () => { setAddInstOpen(false); setNewInst(EMPTY_INST()); setEditInstId(null); };
  const openEditInst = () => {
    const p = personalInsts.find(i => `personal:${i.id}` === selected?.id);
    if (!p) return;
    setNewInst({ name: p.name, type: p.type, sido: p.sido, sigungu: p.sigungu, address: p.address, phone: p.phone, homepage: p.homepage ?? '', representative: p.representative ?? '', note: p.note ?? '' });
    setEditInstId(p.id); setAddInstOpen(true);
  };
  const handleAddInst = async () => {
    if (!newInst.name.trim()) return;
    const old = editInstId ? personalInsts.find(i => i.id === editInstId) : undefined;
    const rec: PersonalInstitution = {
      id: old?.id ?? String(Date.now()), userId: uid,
      name: newInst.name.trim(), type: newInst.type.trim() || '기타',
      sido: newInst.sido, sigungu: newInst.sigungu,
      address: newInst.address, phone: newInst.phone,
      homepage: newInst.homepage || undefined, representative: newInst.representative || undefined,
      note: newInst.note || undefined, createdAt: old?.createdAt ?? new Date().toISOString(),
    };
    const next = old ? personalInsts.map(i => (i.id === old.id ? rec : i)) : [...personalInsts, rec];
    setPersonalInsts(next);
    const others = (await readData<PersonalInstitution>('personalInstitutions.json')).filter(i => i.userId !== uid);
    await writeData('personalInstitutions.json', [...others, ...next]);
    if (!old) await saveFavorites([...favoritesForSort, `personal:${rec.id}`]); // 직접 등록한 기관은 바로 즐겨찾기
    closeInst();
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

  const closeContact = () => { setAddContactOpen(false); setNewContact(EMPTY_CONTACT()); setEditContactId(null); };
  const toggleAddContact = () => { if (addContactOpen && !editContactId) { closeContact(); return; } setEditContactId(null); setNewContact(EMPTY_CONTACT()); setAddContactOpen(true); };
  const openEditContact = (c: InstitutionContact) => {
    if (editContactId === c.id) { closeContact(); return; } // 연필을 한 번 더 누르면 취소
    setNewContact({ name: c.name, role: c.role, phone: c.phone, directPhone: c.directPhone ?? '', email: c.email ?? '', note: c.note ?? '' });
    setEditContactId(c.id); setAddContactOpen(true);
  };
  const handleAddContact = async () => {
    if (!selected || !newContact.name.trim()) return;
    const old = editContactId ? contacts.find(c => c.id === editContactId) : undefined;
    const rec: InstitutionContact = {
      id: old?.id ?? String(Date.now()), userId: uid, institutionId: old?.institutionId ?? selected.id,
      name: newContact.name.trim(), role: newContact.role, phone: newContact.phone,
      directPhone: newContact.directPhone || undefined,
      email: newContact.email || undefined, note: newContact.note || undefined,
      createdAt: old?.createdAt ?? new Date().toISOString(),
    };
    const next = old ? contacts.map(c => (c.id === old.id ? rec : c)) : [...contacts, rec];
    setContacts(next);
    const others = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await writeData('institutionContacts.json', [...others, ...next]);
    closeContact();
  };

  // 맨 위 [담당자 추가] 저장: 고른 기관(또는 이름이 같은 기관)에 넣고, 없으면 적은 이름으로 내 기관을 함께 만든다.
  // 즐겨찾기 탭에서 바로 보이게 그 기관을 즐겨찾기에 넣는다
  const quickInstOptions = useMemo(() => {
    const t = quick.instText.trim();
    if (!t || quick.instId) return [];
    // 즐겨찾기·직접 등록한 기관을 먼저
    const rank = (i: Institution) => (favorites.has(i.id) ? 0 : 2) + (i.source === 'personal' ? 0 : 1);
    return allInstitutions.filter(i => i.name.includes(t)).sort((a, b) => rank(a) - rank(b)).slice(0, 8);
  }, [quick.instText, quick.instId, allInstitutions, favorites]);
  const handleQuickAdd = async () => {
    const instName = quick.instText.trim();
    if (!instName || !quick.name.trim()) return;
    let instId = quick.instId || allInstitutions.find(i => i.name === instName)?.id || '';
    let nextInsts = personalInsts;
    if (!instId) {
      const rec: PersonalInstitution = { id: String(Date.now()), userId: uid, name: instName, type: '기타', sido: profile.province ?? '', sigungu: profile.region ?? '', address: '', phone: '', createdAt: new Date().toISOString() };
      nextInsts = [...personalInsts, rec];
      instId = `personal:${rec.id}`;
    }
    const c: InstitutionContact = { id: `${Date.now()}c`, userId: uid, institutionId: instId, name: quick.name.trim(), role: quick.role.trim(), phone: quick.phone.trim(), directPhone: quick.directPhone.trim() || undefined, createdAt: new Date().toISOString() };
    const nextContacts = [...contacts, c];
    const nextFav = new Set(favorites).add(instId);
    const nextFavAll = [...allFavRecords.filter(f => f.userId !== uid), ...[...nextFav].map(id => ({ id: `${uid}:${id}`, userId: uid, institutionId: id }))];
    setPersonalInsts(nextInsts); setContacts(nextContacts); setFavorites(nextFav); setFavoritesForSort(nextFav); setAllFavRecords(nextFavAll);
    const [oi, oc] = await Promise.all([readData<PersonalInstitution>('personalInstitutions.json'), readData<InstitutionContact>('institutionContacts.json')]);
    await Promise.all([
      nextInsts !== personalInsts ? writeData('personalInstitutions.json', [...oi.filter(i => i.userId !== uid), ...nextInsts]) : Promise.resolve(),
      writeData('institutionContacts.json', [...oc.filter(x => x.userId !== uid), ...nextContacts]),
      writeData('institutionFavorites.json', nextFavAll),
    ]);
    setQuickOpen(false); setQuick({ instText: '', instId: '', name: '', role: '', phone: '', directPhone: '' });
    setSelectedId(instId);
  };

  const handleDeleteContact = async (id: string) => {
    const next = contacts.filter(c => c.id !== id);
    setContacts(next);
    const others = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await writeData('institutionContacts.json', [...others, ...next]);
    setDeleteContactId(null);
  };

  const [dragContactId, setDragContactId]       = useState<string | null>(null);
  const [focusedContactId, setFocusedContactId] = useState<string | null>(null);

  const reorderContacts = async (fromId: string, toId: string) => {
    if (!selected || fromId === toId) return;
    const sel = contacts.filter(c => c.institutionId === selected.id);
    const from = sel.findIndex(c => c.id === fromId);
    const to   = sel.findIndex(c => c.id === toId);
    if (from < 0 || to < 0) return;
    sel.splice(to, 0, sel.splice(from, 1)[0]);
    const next = [...contacts.filter(c => c.institutionId !== selected.id), ...sel];
    setContacts(next);
    const others = (await readData<InstitutionContact>('institutionContacts.json')).filter(c => c.userId !== uid);
    await writeData('institutionContacts.json', [...others, ...next]);
  };

  const handleContactDrop = (targetId: string) => {
    if (!dragContactId) return;
    reorderContacts(dragContactId, targetId);
    setDragContactId(null);
  };

  const handleContactKeyDown = (e: React.KeyboardEvent, c: InstitutionContact) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const sel = contacts.filter(x => x.institutionId === selected?.id);
    const idx = sel.findIndex(x => x.id === c.id);
    if (e.key === 'ArrowUp'   && idx > 0)              reorderContacts(c.id, sel[idx - 1].id);
    if (e.key === 'ArrowDown' && idx < sel.length - 1) reorderContacts(c.id, sel[idx + 1].id);
  };

  // 목록에서 기관 줄 밑에 그 기관 담당자를 들여쓰기로 (누르면 그 기관을 고름)
  const contactRows = (inst: Institution, colSpan: number, lead: number) => contacts.filter(c => c.institutionId === inst.id).map(c => (
    <Tr key={`c-${c.id}`} data-contact-row selected={selected?.id === inst.id} onClick={() => { setSelectedId(inst.id); setAddContactOpen(false); }}>
      {Array.from({ length: lead }, (_, k) => <Td key={k} style={{ borderTop: 'none' }} />)}
      <Td colSpan={colSpan - lead} style={{ textAlign: 'left', borderTop: 'none', paddingTop: 0, fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>
        <span style={{ marginRight: 'var(--sp-6)' }}>└</span>
        <b style={{ color: 'var(--text)', marginRight: 'var(--sp-8)' }}>{c.name}</b>
        {c.role && <span style={{ marginRight: 'var(--sp-8)' }}>{c.role}</span>}
        {(c.phone || c.directPhone) && <span>{c.phone || c.directPhone}</span>}
      </Td>
    </Tr>
  ));
  const quickBtn = (size: number) => <ActionButton variant="secondary" onClick={() => setQuickOpen(true)}><Users size={size} style={{ marginRight: 4, verticalAlign: -2 }} />담당자 추가</ActionButton>;

  // 담당자 입력칸·모달은 두 모드가 같이 쓴다
  const contactForm = (
                <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', padding: '12px 14px', marginBottom: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                    {([
                      { label: '이름 *',   key: 'name',        placeholder: '홍길동' },
                      { label: '직책/업무', key: 'role',        placeholder: '센터장' },
                      { label: '휴대폰',   key: 'phone',        placeholder: '010-0000-0000' },
                      { label: '사무실 번호', key: 'directPhone',  placeholder: '031-000-0000' },
                      { label: '이메일',   key: 'email',        placeholder: 'example@email.com' },
                      { label: '비고',     key: 'note',         placeholder: '주요 업무 등' },
                    ] as const).map(({ label, key, placeholder }) => (
                      <div key={key}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                        <input style={inp} value={newContact[key]} placeholder={placeholder} aria-label={label.replace(' *', '')}
                          onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAddContact(); }}
                          onChange={e => { const v = key === 'phone' || key === 'directPhone' ? formatPhone(e.target.value) : e.target.value; setNewContact(p => ({ ...p, [key]: v })); }} />
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <ActionButton onClick={closeContact}>취소</ActionButton>
                    <ActionButton variant="primary" onClick={handleAddContact} disabled={!newContact.name.trim()}>저장</ActionButton>
                  </div>
                </div>
  );
  const dialogs = (<>
      {/* ─── Add institution modal ─── */}
      {addInstOpen && (
        <Modal title={editInstId ? '기관 수정' : '기관 등록'} onClose={closeInst} maxWidth={520} sizing="max">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 var(--sp-28) var(--sp-24)' }}>{/* Modal은 몸통 여백이 없어 여기서 준다 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {([
                { label: '기관명 *',  key: 'name',           placeholder: '○○복지관',    col: '1 / 3' },
                { label: '기관유형',  key: 'type',           placeholder: '사회복지관 (비우면 기타)'  },
                { label: '대표번호',  key: 'phone',          placeholder: '031-000-0000'              },
                { label: '시도',      key: 'sido',           placeholder: '경기도'                    },
                { label: '시군구',    key: 'sigungu',        placeholder: '성남시'                    },
                { label: '주소',      key: 'address',        placeholder: '도로명 주소',  col: '1 / 3' },
                { label: '대표자',    key: 'representative', placeholder: '홍길동'                    },
                { label: '홈페이지',  key: 'homepage',       placeholder: 'https://...'               },
                { label: '비고',      key: 'note',           placeholder: '메모',         col: '1 / 3' },
              ] as { label: string; key: keyof ReturnType<typeof EMPTY_INST>; placeholder: string; col?: string }[]).map(({ label, key, placeholder, col }) => (
                <div key={key} style={col ? { gridColumn: col } : {}}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                  <input style={inp} value={newInst[key]} placeholder={placeholder} aria-label={label.replace(' *', '')}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleAddInst(); }}
                    onChange={e => { const v = key === 'phone' ? formatPhone(e.target.value) : e.target.value; setNewInst(p => ({ ...p, [key]: v })); }} />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <ActionButton onClick={closeInst}>취소</ActionButton>
              <ActionButton variant="primary" onClick={handleAddInst} disabled={!newInst.name.trim()}>저장</ActionButton>
            </div>
          </div>
        </Modal>
      )}

      {quickOpen && (
        <Modal title="담당자 추가" onClose={() => setQuickOpen(false)} maxWidth={480} sizing="max">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 var(--sp-28) var(--sp-24)' }}>
            <div style={{ position: 'relative' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>소속기관 *</div>
              <input style={inp} value={quick.instText} placeholder="기관 이름으로 찾기 (없으면 적은 이름으로 새로 만들어요)" aria-label="소속기관"
                onChange={e => setQuick(q => ({ ...q, instText: e.target.value, instId: '' }))} />
              {quickInstOptions.length > 0 && (
                <div data-inst-options style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 30, marginTop: 2, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
                  {quickInstOptions.map(i => (
                    <div key={i.id} onMouseDown={e => { e.preventDefault(); setQuick(q => ({ ...q, instText: i.name, instId: i.id })); }}
                      style={{ padding: '7px 12px', fontSize: 11, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, color: 'var(--text)' }}>
                      <span style={{ fontWeight: 600 }}>{i.name}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{[i.type, i.sigungu].filter(Boolean).join(' · ')}</span>
                    </div>
                  ))}
                </div>
              )}
              {quick.instText.trim() && !quick.instId && !allInstitutions.some(i => i.name === quick.instText.trim()) && (
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>목록에 없는 기관이에요. 저장하면 '{quick.instText.trim()}' 기관을 새로 만들어요.</div>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {([['name', '이름 *', '홍길동'], ['role', '직책', '팀장'], ['phone', '휴대폰', '010-0000-0000'], ['directPhone', '사무실 번호', '031-000-0000']] as const).map(([k, label, ph]) => (
                <div key={k}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>{label}</div>
                  <input style={inp} value={quick[k]} placeholder={ph} aria-label={label.replace(' *', '')}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleQuickAdd(); }}
                    onChange={e => { const v = k === 'phone' || k === 'directPhone' ? formatPhone(e.target.value) : e.target.value; setQuick(q => ({ ...q, [k]: v })); }} />
                </div>
              ))}
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>저장하면 그 기관이 즐겨찾기에 들어가서 목록에서 기관 밑에 담당자가 보여요.</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <ActionButton onClick={() => setQuickOpen(false)}>취소</ActionButton>
              <ActionButton variant="primary" onClick={handleQuickAdd} disabled={!quick.instText.trim() || !quick.name.trim()}>저장</ActionButton>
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
          actions={<div style={{ display: 'flex', gap: 'var(--sp-6)' }}>{quickBtn(13)}<ActionButton variant="primary" onClick={() => setAddInstOpen(true)}><Plus size={13} style={{ marginRight: 4, verticalAlign: -2 }} />기관 등록</ActionButton></div>} />

        <StatFilterRow stats={<StatTable items={[
            { label: '기관', value: `${filtered.length.toLocaleString()}곳`, tint: { cat: 'resource' } },
            { label: '즐겨찾기', value: `${favorites.size}곳`, tint: { tone: 'warning' } },
            { label: '직접 등록', value: `${personalInsts.length}곳`, tint: { cat: 'homevisit' } },
            { label: '담당자', value: `${contacts.length}명`, tint: { cat: 'counsel' } },
          ]} />}>
          <FilterBar>
            <SearchBox value={nameQuery} onChange={v => { setNameQuery(v); setAppliedQ(v); setPage(1); setSelectedId(null); }} placeholder="기관명, 기관유형, 담당자 이름 검색" />
            <Labeled label="기관유형"><Select value={typeFilter} onChange={v => changeFilter(() => setTypeFilter(v))} style={filterSelect}
              options={[{ value: '', label: '전체' }, ...ALL_TYPES.map(t => ({ value: t as string, label: t }))]} /></Labeled>
            <Labeled label="지역"><Select value={sidoFilter} onChange={v => changeFilter(() => { setSidoFilter(v); setSigunguFilter(''); })} style={filterSelect}
              options={[{ value: '', label: '전체' }, ...sidos.map(x => ({ value: x, label: x }))]} />{sigunguSelect(filterSelect)}</Labeled>
          </FilterBar>
        </StatFilterRow>

        <ListDetail
          list={<>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <ListCount n={filtered.length} unit="곳" />
              <div style={{ display: 'flex', gap: 4 }}>
                {([{ label: '즐겨찾기', fav: true }, { label: '전체', fav: false }] as const).map(tab => (
                  <button key={tab.label} onClick={() => { setFavOnly(tab.fav); setPage(1); setSelectedId(null); }}
                    style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 12, cursor: 'pointer',
                      border: `1px solid ${favOnly === tab.fav ? 'var(--primary)' : 'var(--border)'}`,
                      background: favOnly === tab.fav ? 'var(--primary)' : 'transparent',
                      color: favOnly === tab.fav ? 'var(--on-primary)' : 'var(--text-muted)',
                      display: 'flex', alignItems: 'center', gap: 3 }}>
                    {tab.fav && <Star size={10} fill={favOnly ? 'currentColor' : 'none'} />}{tab.label}
                  </button>
                ))}
              </div>
            </div>
            <Table>
              <thead><tr>{['', '기관명', '유형', '지역', '대표번호'].map((h, k) => <Th key={k} style={k === 0 ? { width: 28 } : undefined}>{h}</Th>)}</tr></thead>
              <tbody>
                {pageItems.map(inst => (<React.Fragment key={inst.id}>
                  <Tr selected={selected?.id === inst.id} active={cursorId === inst.id} onClick={() => { setSelectedId(inst.id); setAddContactOpen(false); }} data-inst-row={inst.id} {...instDrag(inst.id)}>
                    <Td>{star(inst.id)}</Td>
                    <Td style={{ textAlign: 'left', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{inst.name}</b></Td>
                    <Td><Pill tint={typeTint(inst.type)}>{inst.type}</Pill></Td>
                    <Td>{[inst.sido, inst.sigungu].filter(Boolean).join(' ') || '-'}</Td>
                    <Td>{inst.phone || '-'}</Td>
                  </Tr>
                  {contactRows(inst, 5, 1)}
                </React.Fragment>))}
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
                {selected.source === 'personal' && <ActionButton variant="secondary" onClick={openEditInst}><Pencil size={12} style={{ marginRight: 4, verticalAlign: -2 }} />수정</ActionButton>}
                {selected.source === 'personal' && <ActionButton variant="secondary" onClick={() => setDeleteInstConfirm(true)}><Trash2 size={12} style={{ marginRight: 4, verticalAlign: -2 }} />삭제</ActionButton>}
              </div>} />
            <Section title="기관 정보" icon={<Building2 size={14} />}>
              <Rows>
                <DetailRow label="지역">{[selected.sido, selected.sigungu].filter(Boolean).join(' ')}</DetailRow>
                <DetailRow label="주소">{selected.address}</DetailRow>
                <DetailRow label="대표번호">{selected.phone}</DetailRow>
                {selected.representative && <DetailRow label="대표자">{selected.representative}</DetailRow>}
                {selected.homepage && <DetailRow label="홈페이지">{selected.homepage}</DetailRow>}
                {selected.note && <DetailRow label="비고">{selected.note}</DetailRow>}
              </Rows>
            </Section>
            <Section title={`담당자 ${selectedContacts.length}명`} icon={<Users size={14} />}
              extra={<ActionButton onClick={() => toggleAddContact()}><Plus size={12} style={{ marginRight: 4, verticalAlign: -2 }} />담당자 추가</ActionButton>}>
              {addContactOpen && contactForm}
              {selectedContacts.length === 0 ? <Muted>등록된 담당자가 없습니다.</Muted> : (
                <Table>
                  <thead><tr>{['이름', '직책/업무', '휴대폰 / 사무실', '이메일', '비고', ''].map((h, k) => <Th key={k}>{h}</Th>)}</tr></thead>
                  <tbody>{selectedContacts.map(c => (
                    <Tr key={c.id} draggable tabIndex={0}
                      onClick={() => setFocusedContactId(c.id)}
                      onKeyDown={e => handleContactKeyDown(e, c)}
                      onDragStart={e => { setDragContactId(c.id); e.dataTransfer.effectAllowed = 'move'; }}
                      onDragEnd={() => setDragContactId(null)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => handleContactDrop(c.id)}
                      style={{ opacity: dragContactId === c.id ? 0.4 : 1, cursor: 'grab', outline: focusedContactId === c.id ? '2px solid var(--primary)' : 'none' }}>
                      <Td><b>{c.name}</b></Td><Td>{c.role || '-'}</Td>
                      <Td>
                        <div>{c.phone || '-'}</div>
                        {c.directPhone && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>사무실 {c.directPhone}</div>}
                      </Td>
                      <Td>{c.email || '-'}</Td>
                      <Td style={{ textAlign: 'left' }}>{c.note || '-'}</Td>
                      <Td style={{ width: 52, whiteSpace: 'nowrap' }}><button title={editContactId === c.id ? '고치기 취소' : '고치기'} style={{ background: 'none', border: 'none', cursor: 'pointer', color: editContactId === c.id ? 'var(--primary)' : 'var(--text-muted)', padding: 0, marginRight: 'var(--sp-8)' }} onClick={e => { e.stopPropagation(); openEditContact(c); }}><Pencil size={13} /></button><button title="삭제" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }} onClick={() => setDeleteContactId(c.id)}><Trash2 size={13} /></button></Td>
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

  // ─── Render (기본 모드): 조건검색 → 왼쪽 기관 목록 · 오른쪽 상세정보·담당자·연계 이력 ───
  const favStar = (id: string) => (
    <button onClick={e => handleToggleFavorite(id, e)} title="즐겨찾기"
      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1, color: favorites.has(id) ? 'var(--accent-yellow)' : 'var(--text-light)' }}>
      <Star size={14} fill={favorites.has(id) ? 'currentColor' : 'none'} />
    </button>
  );
  const emptyText = (t: string) => <div style={{ padding: 'var(--sp-12) 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 'var(--fs-10)' }}>{t}</div>;
  const infoRow = (label: string, value?: React.ReactNode) => (
    <div style={{ display: 'flex', gap: 'var(--sp-12)', fontSize: 'var(--fs-10)' }}>
      <span style={{ width: 64, flexShrink: 0, color: 'var(--text-muted)', fontWeight: 600 }}>{label}</span>
      <span style={{ color: 'var(--text)', minWidth: 0, wordBreak: 'break-all' }}>{value || '—'}</span>
    </div>
  );

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="기관·담당자 연락처" breadcrumb={['자원관리', '기관·담당자 연락처']}
        actions={<div style={{ display: 'flex', gap: 'var(--sp-6)' }}>{quickBtn(14)}<ActionButton variant="primary" onClick={() => setAddInstOpen(true)}><Plus size={14} /> 기관 등록</ActionButton></div>} />
      {/* 제목 아래 간격은 PageTitle이 정한다. 아래 박스들끼리만 16px */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>

      <SectionCard title="조건검색">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)', flexWrap: 'wrap' }}>
          <LabelBox>기관명</LabelBox>
          <div style={{ position: 'relative', width: 260 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input style={{ ...inp, paddingLeft: 30 }} placeholder="기관명, 기관유형, 담당자 이름으로 검색" value={nameQuery}
              onChange={e => { setNameQuery(e.target.value); setAppliedQ(e.target.value); setPage(1); setSelectedId(null); }} />
          </div>
          <LabelBox>기관유형</LabelBox>
          <Select style={{ width: 170 }} value={typeFilter} onChange={v => changeFilter(() => setTypeFilter(v))}
            options={[{ value: '', label: '전체' }, ...ALL_TYPES.map(t => ({ value: t as string, label: t }))]} />
          <LabelBox>지역</LabelBox>
          <Select style={{ width: 130 }} value={sidoFilter} onChange={v => changeFilter(() => { setSidoFilter(v); setSigunguFilter(''); })}
            options={[{ value: '', label: '전체' }, ...sidos.map(x => ({ value: x, label: x }))]} />
          {sigunguSelect({ width: 140 })}
        </div>
      </SectionCard>

      <div style={{ display: 'flex', gap: 'var(--sp-16)', alignItems: 'flex-start' }}>
        <div style={{ flex: '1.2 1 0', minWidth: 0 }}>
          <SectionCard title="기관 목록" action={<div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-10)' }}>
              <KeyHint /><span style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)' }}>총 {filtered.length.toLocaleString()}곳</span>
              {([{ label: '즐겨찾기', fav: true }, { label: '전체', fav: false }] as const).map(tab => (
                <button key={tab.label} onClick={() => { setFavOnly(tab.fav); setPage(1); setSelectedId(null); }}
                  style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 12, cursor: 'pointer',
                    border: `1px solid ${favOnly === tab.fav ? 'var(--primary)' : 'var(--border)'}`,
                    background: favOnly === tab.fav ? 'var(--primary)' : 'transparent',
                    color: favOnly === tab.fav ? 'var(--on-primary)' : 'var(--text-muted)',
                    display: 'flex', alignItems: 'center', gap: 3 }}>
                  {tab.fav && <Star size={10} fill={favOnly ? 'currentColor' : 'none'} />}{tab.label}
                </button>
              ))}
            </div>}>
            <Table>
              <thead><tr>{['', '번호', '기관명', '기관유형', '지역', '대표번호'].map((h, k) => <Th key={k} style={k === 0 ? { width: 28 } : undefined}>{h}</Th>)}</tr></thead>
              <tbody>
                {pageItems.map((inst, i) => (<React.Fragment key={inst.id}>
                  <Tr selected={selected?.id === inst.id} active={cursorId === inst.id} onClick={() => { setSelectedId(inst.id); setAddContactOpen(false); }} data-inst-row={inst.id} {...instDrag(inst.id)}>
                    <Td>{favStar(inst.id)}</Td>
                    <Td style={{ color: 'var(--text-muted)' }}>{(page - 1) * PAGE_SIZE + i + 1}</Td>
                    <Td style={{ textAlign: 'left', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{inst.name}</b></Td>
                    <Td><Badge tone={TYPE_TONE[inst.type] ?? 'neutral'}>{inst.type}</Badge></Td>
                    <Td>{[inst.sido, inst.sigungu].filter(Boolean).join(' ') || '—'}</Td>
                    <Td>{inst.phone || '—'}</Td>
                  </Tr>
                  {contactRows(inst, 6, 2)}
                </React.Fragment>))}
                {pageItems.length === 0 && <EmptyRow colSpan={6}>검색 결과가 없습니다</EmptyRow>}
              </tbody>
            </Table>
            <Pager page={page} pageCount={totalPages} onChange={setPage} />
          </SectionCard>
        </div>

        <div style={{ flex: '1 1 0', minWidth: 360, display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>
          {selected ? <>
            <SectionCard title="기관 상세정보" action={
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
                {favStar(selected.id)}
                {selected.source === 'personal' && <ActionButton onClick={openEditInst}><Pencil size={13} /> 수정</ActionButton>}
                {selected.source === 'personal' && <ActionButton onClick={() => setDeleteInstConfirm(true)}><Trash2 size={13} /> 삭제</ActionButton>}
              </div>}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', flexWrap: 'wrap', marginBottom: 'var(--sp-12)' }}>
                <span style={{ fontSize: 'var(--fs-13)', fontWeight: 700, color: 'var(--text)' }}>{selected.name}</span>
                <Badge tone={TYPE_TONE[selected.type] ?? 'neutral'}>{selected.type}</Badge>
                {selected.source === 'personal' && <Badge tone="warning">직접 등록</Badge>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-8)' }}>
                {infoRow('지역', [selected.sido, selected.sigungu].filter(Boolean).join(' '))}
                {infoRow('주소', selected.address)}
                {infoRow('대표번호', selected.phone)}
                {selected.representative && infoRow('대표자', selected.representative)}
                {selected.homepage && infoRow('홈페이지', selected.homepage)}
                {selected.note && infoRow('비고', selected.note)}
              </div>
            </SectionCard>

            <SectionCard title={`담당자 정보 (${selectedContacts.length}명)`}
              action={<ActionButton onClick={() => toggleAddContact()}><Plus size={13} /> 담당자 추가</ActionButton>}>
              {addContactOpen && contactForm}
              {selectedContacts.length === 0 ? emptyText('등록된 담당자가 없습니다') : (
                <Table>
                  <thead><tr>{['이름', '직책/업무', '휴대폰 / 사무실', '이메일', '비고', ''].map((h, k) => <Th key={k}>{h}</Th>)}</tr></thead>
                  <tbody>{selectedContacts.map(c => (
                    <Tr key={c.id} draggable tabIndex={0}
                      onClick={() => setFocusedContactId(c.id)}
                      onKeyDown={e => handleContactKeyDown(e, c)}
                      onDragStart={e => { setDragContactId(c.id); e.dataTransfer.effectAllowed = 'move'; }}
                      onDragEnd={() => setDragContactId(null)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => handleContactDrop(c.id)}
                      style={{ opacity: dragContactId === c.id ? 0.4 : 1, cursor: 'grab', outline: focusedContactId === c.id ? '2px solid var(--primary)' : 'none' }}>
                      <Td><b>{c.name}</b></Td><Td>{c.role || '—'}</Td>
                      <Td>
                        <div>{c.phone || '—'}</div>
                        {c.directPhone && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>사무실 {c.directPhone}</div>}
                      </Td>
                      <Td>{c.email || '—'}</Td>
                      <Td style={{ textAlign: 'left' }}>{c.note || '—'}</Td>
                      <Td style={{ width: 52, whiteSpace: 'nowrap' }}><button title={editContactId === c.id ? '고치기 취소' : '고치기'} style={{ background: 'none', border: 'none', cursor: 'pointer', color: editContactId === c.id ? 'var(--primary)' : 'var(--text-muted)', padding: 0, marginRight: 'var(--sp-8)' }} onClick={e => { e.stopPropagation(); openEditContact(c); }}><Pencil size={13} /></button><button title="삭제" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }} onClick={() => setDeleteContactId(c.id)}><Trash2 size={13} /></button></Td>
                    </Tr>
                  ))}</tbody>
                </Table>
              )}
            </SectionCard>

            <SectionCard title="연계 이력 (최근 5건)">
              {linkageHistory.length === 0 ? emptyText('연계 이력이 없습니다') : (
                <Table>
                  <thead><tr>{['일자', '학생명', '연계서비스', '내용', '상태'].map(h => <Th key={h}>{h}</Th>)}</tr></thead>
                  <tbody>{linkageHistory.map(r => (
                    <Tr key={r.id}>
                      <Td>{r.appliedDate || '—'}</Td><Td>{r.name || '—'}</Td><Td>{r.serviceCategory || '—'}</Td>
                      <Td style={{ textAlign: 'left', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.content || '—'}</Td>
                      <Td>{r.linked ? <Badge tone={LINK_TONE[r.linked] ?? 'neutral'}>{r.linked}</Badge> : '—'}</Td>
                    </Tr>
                  ))}</tbody>
                </Table>
              )}
            </SectionCard>
          </> : (
            <SectionCard title="기관 상세정보">
              <div style={{ padding: 'var(--sp-24) 0', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Building2 size={36} style={{ opacity: 0.3, marginBottom: 'var(--sp-8)' }} />
                <div style={{ fontSize: 'var(--fs-10)' }}>기관을 선택하면 상세정보가 표시됩니다</div>
              </div>
            </SectionCard>
          )}
        </div>
      </div>
      </div>

      {dialogs}
    </div>
  );
};

export default ContactsPage;
