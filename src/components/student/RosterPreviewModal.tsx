import React, { useMemo, useState } from 'react';
import ActionButton from '../ui/ActionButton';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import { Select } from '../ui/Select';
import { Table, Th, Td } from '../ui/Table';
import type { RosterRow, RosterMatch, ExistingStudent } from '../../lib/importRoster';

// 반편성 명단·학급 명부 미리보기 (#740).
// 줄마다 학생 목록의 누구와 같은 학생인지 보여 주고, 모르면(생년월일이 없거나 같은 사람이 여럿) 직접 고르게 한다.
// 아래에는 이번 명단에 없는 재학생을 모아 그대로 둘지 졸업·전학으로 보낼지 고른다.

export interface RosterPreviewRow { r: RosterRow; match: RosterMatch; choice: string } // choice: 학생 id, 'new', 또는 ''(아직 안 고름)
export interface RosterPreviewData {
  kind: 'roster'; rows: RosterPreviewRow[]; year: number; warnings: string[];
  existing: ExistingStudent[]; missing: string[]; // missing: 명단에 없으면 졸업·전학 후보가 되는 재학생 id
}
export interface RosterPlan { choices: string[]; leave: Record<string, '졸업' | '전학'> }

type Leave = 'keep' | '졸업' | '전학';
const who = (s?: ExistingStudent) => (s ? `${s.grade}학년 ${s.cls}반 ${Number(s.num) || ''}번 ${s.name}${s.birthDate ? ` (${s.birthDate})` : ''}` : '');
const muted: React.CSSProperties = { color: 'var(--text-muted)' };

interface Props { data: RosterPreviewData; onConfirm: (plan: RosterPlan) => void; onCancel: () => void; confirming: boolean }

const RosterPreviewModal: React.FC<Props> = ({ data, onConfirm, onCancel, confirming }) => {
  const [choices, setChoices] = useState(() => data.rows.map(x => x.choice));
  const [leave, setLeave] = useState<Record<string, Leave>>({});
  const byId = useMemo(() => new Map(data.existing.map(s => [s.id, s])), [data.existing]);

  // 확인 필요한 줄을 위로 (choices는 원래 순서 그대로)
  const order = useMemo(() => data.rows.map((_, i) => i).sort((a, b) =>
    Number(data.rows[b].match.kind === 'ask') - Number(data.rows[a].match.kind === 'ask')), [data.rows]);

  const chosen = choices.filter(c => c && c !== 'new');
  const dup = new Set(chosen.filter((c, i) => chosen.indexOf(c) !== i));
  const undecided = choices.filter(c => !c).length;
  const missing = data.missing.filter(id => !chosen.includes(id)).map(id => byId.get(id)!).filter(Boolean);
  const count = { new: choices.filter(c => c === 'new').length, same: chosen.length };
  const setAll = (v: Leave) => setLeave(Object.fromEntries(missing.map(s => [s.id, v])));

  const confirm = () => onConfirm({
    choices,
    leave: Object.fromEntries(missing.filter(s => leave[s.id] && leave[s.id] !== 'keep').map(s => [s.id, leave[s.id] as '졸업' | '전학'])),
  });
  const blocked = undecided > 0 || dup.size > 0;

  return (
    <Modal onClose={onCancel} title="반편성·학급 명부 미리보기" maxWidth={1100} headerActions={<>
      <ActionButton variant="primary" onClick={confirm} disabled={confirming || blocked}>{confirming ? '가져오는 중...' : '가져오기'}</ActionButton>
      <ActionButton variant="secondary" onClick={onCancel}>취소</ActionButton>
    </>}>
      <div style={{ padding: '0 var(--sp-28) var(--sp-12)', fontSize: 'var(--fs-11)', ...muted, display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <div>{data.year}학년도 명단 · {data.rows.length}명 읽음 · 새 학생 {count.new}명 / 학생 목록에 있던 학생 {count.same}명{undecided ? ` / 골라야 할 학생 ${undecided}명` : ''}</div>
        {data.warnings.map(w => <div key={w} style={{ color: 'var(--tone-warning-fg)' }}>{w}</div>)}
        {undecided > 0 && <div style={{ color: 'var(--tone-warning-fg)' }}>'확인 필요' 줄에서 같은 학생인지, 새 학생인지 골라 주세요.</div>}
        {dup.size > 0 && <div style={{ color: 'var(--tone-danger-fg)' }}>같은 학생을 두 줄에 골랐어요. 한 줄은 다른 학생이나 '새 학생'으로 바꿔 주세요.</div>}
      </div>

      <div style={{ padding: '0 var(--sp-28) var(--sp-20)' }}>
        <Table>
          <thead><tr>
            <Th>상태</Th><Th>학년</Th><Th>반</Th><Th>번호</Th><Th>이름</Th><Th>생년월일</Th><Th>성별</Th><Th>이전학적</Th>
            <Th style={{ textAlign: 'left' }}>학생 목록의 학생</Th>
          </tr></thead>
          <tbody>
            {order.map(i => {
              const { r, match } = data.rows[i];
              const c = choices[i];
              return (
                <tr key={i}>
                  <Td>{match.kind === 'ask' ? <Badge tone="warning">확인 필요</Badge> : c === 'new' ? <Badge tone="info">새 학생</Badge> : <Badge tone="success">같은 학생</Badge>}</Td>
                  <Td>{r.grade || '?'}</Td><Td>{r.cls || '?'}</Td><Td>{Number(r.num) || ''}</Td><Td>{r.name}</Td>
                  <Td>{r.birthDate || '—'}</Td><Td>{r.gender || '—'}</Td>
                  <Td>{r.prev ? `${r.prev.grade}-${r.prev.cls}-${Number(r.prev.num) || ''}` : '—'}</Td>
                  <Td style={{ textAlign: 'left' }}>
                    {match.kind === 'ask' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                        <Select variant="sm" value={c} onChange={v => setChoices(cs => cs.map((x, k) => (k === i ? v : x)))} style={{ minWidth: 260 }}
                          options={[{ value: '', label: '골라 주세요' }, ...match.options.map(id => ({ value: id, label: `같은 학생: ${who(byId.get(id))}` })), { value: 'new', label: '다른 학생이에요 (새로 추가)' }]} />
                        <span style={{ fontSize: 'var(--fs-9)', ...muted }}>{match.reason}</span>
                      </div>
                    ) : match.kind === 'auto' ? <span>{who(byId.get(match.id))}{match.by === 'prev' ? ' · 이전학적으로 찾음' : ''}</span> : <span style={muted}>—</span>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </div>

      {missing.length > 0 && (
        <div style={{ padding: '0 var(--sp-28) var(--sp-28)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-8)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-8)' }}>
            <b style={{ fontSize: 'var(--fs-12)' }}>이번 명단에 없는 학생 {missing.length}명</b>
            <span style={{ fontSize: 'var(--fs-10)', ...muted }}>졸업이나 전학을 고르면 재학생 목록에서 빠져요. 졸업은 {data.year - 1}학년도 졸업으로 남아요.</span>
            <span style={{ marginLeft: 'auto', display: 'flex', gap: 'var(--sp-6)' }}>
              <ActionButton variant="secondary" onClick={() => setAll('졸업')}>모두 졸업</ActionButton>
              <ActionButton variant="secondary" onClick={() => setAll('전학')}>모두 전학</ActionButton>
              <ActionButton variant="secondary" onClick={() => setAll('keep')}>모두 그대로</ActionButton>
            </span>
          </div>
          <Table>
            <thead><tr><Th>학년</Th><Th>반</Th><Th>번호</Th><Th>이름</Th><Th>생년월일</Th><Th>처리</Th></tr></thead>
            <tbody>
              {missing.map(s => (
                <tr key={s.id}>
                  <Td>{s.grade}</Td><Td>{s.cls}</Td><Td>{Number(s.num) || ''}</Td><Td>{s.name}</Td><Td>{s.birthDate || '—'}</Td>
                  <Td>
                    <Select variant="sm" value={leave[s.id] ?? 'keep'} onChange={v => setLeave(l => ({ ...l, [s.id]: v }))}
                      options={[{ value: 'keep' as Leave, label: '그대로 두기' }, { value: '졸업' as Leave, label: '졸업' }, { value: '전학' as Leave, label: '전학' }]} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </Modal>
  );
};

export default RosterPreviewModal;
