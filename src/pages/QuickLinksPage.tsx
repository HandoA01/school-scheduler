import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { type LucideIcon, Pencil, X, FileText, Folder, File, List, LayoutGrid, Copy, Plus, Globe, FileSpreadsheet, Presentation, ClipboardList, HardDrive, Link2, ShieldAlert } from 'lucide-react';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import ActionButton from '../components/ui/ActionButton';
import { fieldInput } from '../components/ui/FieldRow';
import { Table, Th, Td, Tr, EmptyRow } from '../components/ui/Table';
import { useAsk } from './bright/ProgramPanels';
import { auth } from '../firebase';
import { readData, writeData, openExternal, openPath, selectFolder, filePathOf } from '../lib/storage';
import {
  subscribeRegionLinks, addRegionLink, updateRegionLink, deleteRegionLink, isWebUrl, isLocalPath, nameFromTarget, parsePastedLinks,
  QUICK_LINKS_FILE, type RegionLink, type QuickLink,
} from '../lib/quickLinks';
import type { UserProfile, TodoColor } from '../types';
import { HIGHLIGHT } from '../components/home/TodoModal';

// 자원관리 > 자료 바로가기: 왼쪽 지역 공유 링크(같은 지역 복지사와 함께), 오른쪽 내 바로가기(이 PC에만)
type Row = { id: string; name: string; target: string; owner?: string; mine: boolean };
type Ask = ReturnType<typeof useAsk>[0];
type View = 'table' | 'card';
const VIEW_KEY = 'quicklinks-view';
// 카드 보기에서 한 줄에 몇 개 (3·4·5개). 많을수록 미리보기 칸과 아이콘을 작게
type CardSize = 3 | 4 | 5;
const SIZE_KEY = 'quicklinks-card-cols';
const SIZE: Record<CardSize, { h: number; icon: number }> = { 3: { h: 64, icon: 28 }, 4: { h: 52, icon: 24 }, 5: { h: 44, icon: 20 } };
// 구분 색: 달력 할 일 형광펜과 같은 6가지. 사람마다 이 PC에만 저장(공유 링크도 내 색은 나만 보임)
const COLORS_FILE = 'quickLinkColors.json';
type LinkColor = { id: string; userId: string; linkId: string; color: TodoColor };
const COLOR_KEYS: TodoColor[] = ['none', 'yellow', 'green', 'pink', 'blue', 'purple'];
const COLOR_NAME: Record<TodoColor, string> = { none: '없음', yellow: '노랑', green: '초록', pink: '분홍', blue: '파랑', purple: '보라' };
const tintOf = (c?: TodoColor) => (c && c !== 'none' ? HIGHLIGHT[c] : undefined);

// 이름 앞 동그라미: 누르면 색 6개가 뜨고 고르면 바로 저장
const ColorDot: React.FC<{ color?: TodoColor; onPick: (c: TodoColor) => void }> = ({ color, onPick }) => {
  // 색 창은 표·카드 밖으로 나가도 안 잘리게 body에 띄우고, 동그라미 바로 아래 오른쪽 끝에 맞춘다
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const open = !!pos;
  const setOpen = (v: boolean) => {
    const r = ref.current?.getBoundingClientRect();
    setPos(v && r ? { top: r.bottom + 4, right: window.innerWidth - r.right } : null);
  };
  const ref = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { const t = e.target as Node; if (!ref.current?.contains(t) && !menu.current?.contains(t)) setPos(null); };
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    return () => { document.removeEventListener('mousedown', close); window.removeEventListener('scroll', close, true); };
  }, [open]);
  const dot = (c: TodoColor | undefined, size: number): React.CSSProperties => ({
    width: size, height: size, borderRadius: 'var(--r-10)', flexShrink: 0, cursor: 'pointer', padding: 0,
    background: tintOf(c) ?? 'var(--surface)', border: tintOf(c) ? '1px solid var(--text-light)' : '1px dashed var(--text-light)',
  });
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
      {/* 누르는 곳은 동그라미보다 넓게(둘레 여백까지) */}
      <button type="button" title="색 고르기" aria-label="색 고르기" onClick={() => setOpen(!open)}
        style={{ border: 'none', background: 'transparent', padding: 'var(--sp-6)', margin: 'calc(-1 * var(--sp-6))', cursor: 'pointer', display: 'inline-flex', borderRadius: 'var(--r-8)' }}>
        <span style={dot(color, 14)} />
      </button>
      {pos && createPortal(
        <span ref={menu} data-color-menu onClick={e => e.stopPropagation()} style={{ position: 'fixed', top: pos.top, right: pos.right, zIndex: 3000, display: 'flex', gap: 'var(--sp-6)', padding: 'var(--sp-8)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)', boxShadow: 'var(--shadow)' }}>
          {COLOR_KEYS.map(c => (
            <button key={c} type="button" title={COLOR_NAME[c]} aria-label={COLOR_NAME[c]} onClick={() => { onPick(c); setOpen(false); }}
              style={{ ...dot(c, 18), outline: (color ?? 'none') === c ? '2px solid var(--primary)' : undefined, outlineOffset: 1 }} />
          ))}
        </span>, document.body,
      )}
    </span>
  );
};

const xBtn: React.CSSProperties = { border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)', padding: 'var(--sp-4)', display: 'inline-flex', borderRadius: 'var(--r-6)' };
const ellipsis: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

// 주소 모양으로 종류를 정한다(밖으로 보내지 않음): 구글 시트·문서·슬라이드·설문·드라이브, 그 밖의 웹, 파일(확장자 있음), 폴더
function kindOf(t: string): { Icon: LucideIcon; sub: string } {
  if (isWebUrl(t)) {
    let host = t, path = '';
    try { const u = new URL(t); host = u.hostname.replace(/^www\./, ''); path = u.pathname; } catch { /* 그대로 */ }
    const g = (label: string, Icon: LucideIcon) => ({ Icon, sub: `${label} · ${host}` });
    if (host === 'docs.google.com') {
      if (path.startsWith('/spreadsheets')) return g('구글 시트', FileSpreadsheet);
      if (path.startsWith('/document')) return g('구글 문서', FileText);
      if (path.startsWith('/presentation')) return g('구글 슬라이드', Presentation);
      if (path.startsWith('/forms')) return g('구글 설문', ClipboardList);
    }
    if (host === 'forms.gle') return g('구글 설문', ClipboardList);
    if (host === 'drive.google.com') return g('구글 드라이브', HardDrive);
    return { Icon: Globe, sub: host };
  }
  const parts = t.replace(/[\\/]+$/, '').split(/[\\/]/);
  const isFile = /\.[A-Za-z0-9]{1,5}$/.test(parts[parts.length - 1] ?? '');
  const parent = parts.length > 1 ? parts[parts.length - 2] : '';
  return { Icon: isFile ? File : Folder, sub: `${isFile ? '파일' : '폴더'}${parent ? ` · ${parent}` : ''}` };
}

// 종류 아이콘 칸: 고른 색이 있으면 그 색으로 칠한다
const KindTile: React.FC<{ target: string; color?: TodoColor; size: number }> = ({ target, color, size }) => {
  const { Icon } = kindOf(target);
  return (
    <span style={{ width: size, height: size, flexShrink: 0, borderRadius: 'var(--r-8)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      background: tintOf(color) ?? 'var(--surface-2)', color: tintOf(color) ? 'var(--text)' : 'var(--text-muted)', border: tintOf(color) ? 'none' : '1px solid var(--border)' }}>
      <Icon size={Math.round(size * 0.5)} />
    </span>
  );
};

const LinkCard: React.FC<{
  title: string; note?: string; empty: string; rows: Row[]; allowPath: boolean; ask: Ask; showOwner?: boolean; view: View; size: CardSize;
  colors: Record<string, TodoColor>; onColor: (id: string, c: TodoColor) => void;
  onAdd: (items: { name: string; target: string }[]) => Promise<void>;
  onSave: (id: string, v: { name: string; target: string }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  removeMessage: string;
}> = ({ title, note, empty, rows, allowPath, ask, showOwner, view, size, colors, onColor, onAdd, onSave, onRemove, removeMessage }) => {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const reset = () => { setName(''); setTarget(''); setEditId(null); };
  const closeForm = () => { reset(); setFormOpen(false); };
  const valid = (t: string) => isWebUrl(t) || (allowPath && isLocalPath(t));
  const bad = allowPath ? '주소는 https://로 시작하거나 C:\\ 같은 파일·폴더 위치여야 해요.' : '공유 링크는 https://로 시작하는 웹 주소만 넣어요. 파일 위치는 오른쪽 내 바로가기에 넣어요.';
  const submit = async () => {
    const t = target.trim();
    if (!valid(t)) { ask({ message: bad, alert: true }); return; }
    const v = { name: name.trim() || nameFromTarget(t), target: t };
    if (editId) await onSave(editId, v); else await onAdd([v]);
    setMsg(''); closeForm();
  };
  // 엑셀에서 여러 줄을 복사해 붙여넣으면 한 번에 추가 (이미 있는 주소는 건너뜀)
  const onPaste = async (e: React.ClipboardEvent) => {
    if (editId) return;
    const text = e.clipboardData.getData('text');
    if (!/[\n\t]/.test(text.trim())) return;
    e.preventDefault();
    const have = new Set(rows.map(r => r.target));
    const items = parsePastedLinks(text, allowPath).filter(i => !have.has(i.target) && (have.add(i.target), true));
    if (!items.length) { ask({ message: '붙여넣은 내용에서 추가할 주소를 찾지 못했어요. 줄마다 이름과 주소(또는 주소만)가 있어야 해요.', alert: true }); return; }
    await onAdd(items);
    setMsg(`${items.length}개를 한 번에 추가했어요.`);
    closeForm();
  };
  const open = async (t: string) => {
    if (isWebUrl(t)) { await openExternal(t); return; }
    const err = await openPath(t);
    if (err) ask({ message: err, alert: true });
  };
  // 연필을 한 번 더 누르면 고치기 취소
  const edit = (r: Row) => { if (editId === r.id) { closeForm(); return; } setEditId(r.id); setName(r.name); setTarget(r.target); setMsg(''); setFormOpen(true); };
  const remove = (r: Row) => ask({ message: `'${r.name}'${removeMessage}`, confirmLabel: '삭제', run: () => { if (editId === r.id) closeForm(); onRemove(r.id); } });
  const copy = async (r: Row) => { try { await navigator.clipboard.writeText(r.target); setMsg(`'${r.name}' 주소를 복사했어요.`); } catch { /* 복사 못 하면 조용히 */ } };
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  const tools = (r: Row) => <>
    <button type="button" title="주소 복사" style={xBtn} onClick={stop(() => copy(r))}><Copy size={13} /></button>
    {r.mine && <button type="button" title={editId === r.id ? '고치기 취소' : '고치기'} style={{ ...xBtn, color: editId === r.id ? 'var(--primary)' : xBtn.color }} onClick={stop(() => edit(r))}><Pencil size={13} /></button>}
    {r.mine && <button type="button" title="지우기" style={xBtn} onClick={stop(() => remove(r))}><X size={13} /></button>}
  </>;
  const stripe = (r: Row) => tintOf(colors[r.id]) ?? 'transparent';
  const cols = showOwner ? 4 : 3;

  return (
    <SectionCard title={title} action={
      <ActionButton variant={formOpen ? 'secondary' : 'primary'} onClick={() => (formOpen ? closeForm() : setFormOpen(true))}>
        {formOpen ? '닫기' : <><Plus size={13} /> 추가</>}
      </ActionButton>}>
      {note && <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginBottom: 'var(--sp-10)' }}><ShieldAlert size={13} />{note}</div>}
      {formOpen && (
        <div data-link-form style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 'var(--r-12)', padding: 'var(--sp-12)', marginBottom: 'var(--sp-12)' }}>
          <div style={{ display: 'flex', gap: 'var(--sp-6)' }}>
            <input autoFocus value={name} onChange={e => setName(e.target.value)} onPaste={onPaste} placeholder="이름 (비우면 주소로)" aria-label="이름" style={{ ...fieldInput, width: '34%' }} />
            <input value={target} onChange={e => setTarget(e.target.value)} onPaste={onPaste} onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') closeForm(); }}
              placeholder={allowPath ? 'https://… 또는 파일·폴더 위치' : 'https://…'} aria-label="주소" style={{ ...fieldInput, flex: 1 }} />
            {allowPath && <>
              <input ref={fileRef} type="file" hidden onChange={e => { const f = e.target.files?.[0]; if (f) { const p = filePathOf(f); setTarget(p); if (!name) setName(nameFromTarget(p)); } e.target.value = ''; }} />
              <ActionButton variant="secondary" title="파일 고르기" onClick={() => fileRef.current?.click()}><File size={13} /></ActionButton>
              <ActionButton variant="secondary" title="폴더 고르기" onClick={async () => { const p = await selectFolder('바로가기로 둘 폴더'); if (p) { setTarget(p); if (!name) setName(nameFromTarget(p)); } }}><Folder size={13} /></ActionButton>
            </>}
            <ActionButton variant="primary" onClick={submit} disabled={!target.trim()}>{editId ? '저장' : '추가'}</ActionButton>
          </div>
          {!editId && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', marginTop: 'var(--sp-8)' }}>엑셀에서 이름·주소 칸을 여러 줄 복사해 붙여넣으면 한 번에 추가돼요.</div>}
        </div>
      )}
      {msg && <div style={{ fontSize: 'var(--fs-10)', color: 'var(--primary)', marginBottom: 'var(--sp-8)' }}>{msg}</div>}
      {rows.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--sp-8)', padding: 'var(--sp-24) 0', color: 'var(--text-muted)', fontSize: 'var(--fs-11)' }}>
          <span style={{ width: 44, height: 44, borderRadius: 'var(--r-12)', background: 'var(--accent-light)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Link2 size={20} /></span>
          {empty}
        </div>
      ) : view === 'card' ? (
        // 노션 갤러리처럼: 위 미리보기 칸(고른 색, 가운데 종류 아이콘) + 아래 이름·종류·올린 사람. 크기는 카드 폭과 미리보기 높이
        <div data-view="card" data-size={size} style={{ display: 'grid', gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, gap: 'var(--sp-12)' }}>
          {rows.map(r => {
            const on = hover === r.id || editId === r.id;
            const { Icon, sub } = kindOf(r.target);
            const tint = tintOf(colors[r.id]);
            return (
              <div key={r.id} data-link-card role="button" tabIndex={0} title={r.target} onClick={() => open(r.target)} onKeyDown={e => { if (e.key === 'Enter') open(r.target); }}
                onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(h => (h === r.id ? null : h))}
                className="press-pop"
                // 색 고르기 창이 카드 밖으로 나와야 해서 overflow는 그대로 두고, 마우스가 올라간 카드를 위로
                style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative', zIndex: on ? 2 : undefined,
                  background: 'var(--surface)', borderRadius: 'var(--r-12)', border: `1px solid ${editId === r.id ? 'var(--primary)' : 'var(--border)'}`,
                  boxShadow: on ? 'var(--shadow-sm)' : 'none', transition: 'box-shadow .15s' }}>
                <div style={{ position: 'relative', height: SIZE[size].h, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--r-12) var(--r-12) 0 0',
                  background: tint ?? 'var(--surface-2)', color: tint ? 'var(--text)' : 'var(--text-light)', borderBottom: '1px solid var(--border)' }}>
                  <Icon size={SIZE[size].icon} />
                  <span style={{ position: 'absolute', top: 'var(--sp-6)', right: 'var(--sp-6)', display: 'flex', background: 'var(--surface)', borderRadius: 'var(--r-8)', border: '1px solid var(--border)',
                    opacity: on ? 1 : 0, transition: 'opacity .15s' }}>{tools(r)}</span>
                </div>
                <div style={{ padding: 'var(--sp-10) var(--sp-12)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-6)', minWidth: 0 }}>
                    <b style={{ fontSize: size === 5 ? 'var(--fs-11)' : 'var(--fs-12)', color: 'var(--text)', ...ellipsis, flex: 1 }}>{r.name}</b>
                    <ColorDot color={colors[r.id]} onPick={c => onColor(r.id, c)} />
                  </div>
                  <span style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', ...ellipsis }}>{sub}</span>
                  {showOwner && <span style={{ fontSize: 'var(--fs-9)', color: 'var(--text-light)', ...ellipsis }}>{r.owner}</span>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Table fixed>
          <thead><tr><Th style={{ width: '42%' }}>이름</Th><Th>종류 · 위치</Th>{showOwner && <Th style={{ width: '22%' }}>올린 사람</Th>}<Th style={{ width: 104 }} /></tr></thead>
          <tbody>
            {rows.map(r => (
              <Tr key={r.id} selected={r.id === editId} onClick={() => open(r.target)} style={{ cursor: 'pointer' }} title={r.target}>
                <Td style={{ boxShadow: `inset 4px 0 0 ${stripe(r)}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)', minWidth: 0 }}>
                    <KindTile target={r.target} color={colors[r.id]} size={26} />
                    <span style={{ ...ellipsis, fontWeight: 600 }}>{r.name}</span>
                  </div>
                </Td>
                <Td style={{ ...ellipsis, color: 'var(--text-muted)' }}>{kindOf(r.target).sub}</Td>
                {showOwner && <Td style={{ ...ellipsis, color: 'var(--text-muted)' }}>{r.owner}</Td>}
                <Td><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 'var(--sp-2)' }}>{tools(r)}<ColorDot color={colors[r.id]} onPick={c => onColor(r.id, c)} /></div></Td>
              </Tr>
            ))}
            {rows.length === 0 && <EmptyRow colSpan={cols}>{empty}</EmptyRow>}
          </tbody>
        </Table>
      )}
    </SectionCard>
  );
};

const QuickLinksPage: React.FC<{ profile: UserProfile }> = ({ profile }) => {
  const uid = auth.currentUser?.uid ?? '';
  const { province = '', region = '' } = profile;
  const [ask, dialog] = useAsk();
  const [shared, setShared] = useState<RegionLink[]>([]);
  const [mine, setMine] = useState<QuickLink[]>([]);
  const [colors, setColors] = useState<Record<string, TodoColor>>({});
  useEffect(() => { readData<LinkColor>(COLORS_FILE).then(all => setColors(Object.fromEntries(all.filter(c => c.userId === uid).map(c => [c.linkId, c.color])))); }, [uid]);
  const setColor = async (linkId: string, color: TodoColor) => {
    setColors(prev => ({ ...prev, [linkId]: color }));
    const all = (await readData<LinkColor>(COLORS_FILE)).filter(c => !(c.userId === uid && c.linkId === linkId));
    await writeData(COLORS_FILE, color === 'none' ? all : [...all, { id: `${uid}:${linkId}`, userId: uid, linkId, color }]);
  };
  // 표 / 카드 보기 (이 PC에 기억)
  const [view, setViewState] = useState<View>(() => { try { return localStorage.getItem(VIEW_KEY) === 'card' ? 'card' : 'table'; } catch { return 'table'; } });
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* 이번 실행에만 */ } };
  const [size, setSizeState] = useState<CardSize>(() => { try { const v = Number(localStorage.getItem(SIZE_KEY)); return v === 3 || v === 5 ? v : 4; } catch { return 4; } });
  const setSize = (v: CardSize) => { setSizeState(v); try { localStorage.setItem(SIZE_KEY, String(v)); } catch { /* 이번 실행에만 */ } };

  useEffect(() => (province && region ? subscribeRegionLinks(province, region, setShared) : undefined), [province, region]);
  const loadMine = async () => setMine((await readData<QuickLink>(QUICK_LINKS_FILE)).filter(l => l.userId === uid));
  useEffect(() => { loadMine(); }, [uid]);
  // 다른 계정 것은 그대로 두고 내 것만 바꿔 쓴다
  const writeMine = async (fn: (list: QuickLink[]) => QuickLink[]) => {
    const all = await readData<QuickLink>(QUICK_LINKS_FILE);
    await writeData(QUICK_LINKS_FILE, [...all.filter(l => l.userId !== uid), ...fn(all.filter(l => l.userId === uid))]);
    await loadMine();
  };
  const newId = () => `ql-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const failed = () => ask({ message: '저장하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.', alert: true });

  const sharedRows: Row[] = [...shared].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(l => ({ id: l.id, name: l.name, target: l.url, owner: [l.ownerSchool, l.ownerName].filter(Boolean).join(' '), mine: l.ownerUid === uid }));

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="자료 바로가기" breadcrumb={['자원관리', '자료 바로가기']} actions={
        <div style={{ display: 'flex', gap: 'var(--sp-6)', alignItems: 'center' }}>
          {view === 'card' && <div data-size-pick style={{ display: 'flex', gap: 'var(--sp-2)', padding: 'var(--sp-2)', marginRight: 'var(--sp-6)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-8)' }}>
            <span style={{ fontSize: 'var(--fs-10)', color: 'var(--text-muted)', padding: '0 var(--sp-6)', alignSelf: 'center' }}>한 줄에</span>
            {([3, 4, 5] as const).map(k => (
              <button key={k} type="button" onClick={() => setSize(k)} style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'var(--fs-10)', padding: 'var(--sp-4) var(--sp-10)', borderRadius: 'var(--r-6)',
                background: size === k ? 'var(--accent-light)' : 'transparent', color: size === k ? 'var(--primary)' : 'var(--text-muted)', fontWeight: size === k ? 700 : 500 }}>{k}개</button>
            ))}
          </div>}
          <ActionButton variant={view === 'table' ? 'primary' : 'secondary'} onClick={() => setView('table')}><List size={13} /> 표</ActionButton>
          <ActionButton variant={view === 'card' ? 'primary' : 'secondary'} onClick={() => setView('card')}><LayoutGrid size={13} /> 카드</ActionButton>
        </div>} />
      {dialog}
      <div style={{ display: 'flex', gap: 'var(--sp-16)', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>
          {province && region ? (
            <LinkCard title={`[공유] 지역 링크 · ${province} ${region}`} ask={ask} view={view} size={size} colors={colors} onColor={setColor} showOwner allowPath={false} rows={sharedRows}
              note="같은 지역 선생님 모두가 봐요. 학생 정보가 담긴 문서는 넣지 마세요." empty="같은 지역 선생님들과 함께 쓸 링크를 올려 보세요."
              removeMessage="을 지울까요? 같은 지역 모두에게서 사라져요."
              onAdd={async items => {
                try {
                  const createdAt = new Date().toISOString();
                  await Promise.all(items.map(i => addRegionLink({ province, region, name: i.name, url: i.target, ownerUid: uid, ownerName: profile.name ?? '', ownerSchool: profile.school ?? '', createdAt })));
                } catch { failed(); }
              }}
              onSave={async (id, v) => { try { await updateRegionLink(id, { name: v.name, url: v.target }); } catch { failed(); } }}
              onRemove={async id => { try { await deleteRegionLink(id); } catch { failed(); } }} />
          ) : (
            <SectionCard title="[공유] 지역 링크">
              <div style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-24) 0' }}>내 프로필에 지역(도/시)이 없어 공유 링크를 불러올 수 없어요. 설정에서 지역을 넣어 주세요.</div>
            </SectionCard>
          )}
        </div>
        <div style={{ flex: '1 1 520px', minWidth: 0 }}>
          <LinkCard title="내 바로가기 · 이 PC에만" ask={ask} view={view} size={size} colors={colors} onColor={setColor} allowPath rows={mine.map(l => ({ ...l, mine: true }))}
            empty="자주 여는 폴더나 공동 시트를 넣어 두면 여기서 바로 열려요."
            removeMessage="을 지울까요?"
            onAdd={items => writeMine(list => [...list, ...items.map(i => ({ id: newId(), userId: uid, ...i }))])}
            onSave={(id, v) => writeMine(list => list.map(l => l.id === id ? { ...l, ...v } : l))}
            onRemove={id => writeMine(list => list.filter(l => l.id !== id))} />
        </div>
      </div>
    </div>
  );
};

export default QuickLinksPage;
