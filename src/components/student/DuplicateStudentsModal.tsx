import React, { useEffect, useState } from 'react';
import type { Student } from '../../types';
import { readData, writeData } from '../../lib/storage';
import { auth } from '../../firebase';
import Modal from '../ui/Modal';
import ConfirmDialog from '../ui/ConfirmDialog';
import ActionButton from '../ui/ActionButton';
import { Table, Th, Td, Tr, EmptyRow } from '../ui/Table';
import { findDuplicateStudents } from '../../lib/studentLink';

type Stored = Student & { userId?: string; birthDate?: string };

// 학생 목록 두 화면(기본·컬러)이 함께 쓰는 중복 학생 찾기 창. 지우면 onChanged로 목록을 다시 읽는다.
const DuplicateStudentsModal: React.FC<{ onClose: () => void; onChanged: () => void }> = ({ onClose, onChanged }) => {
  const [groups, setGroups] = useState<Stored[][] | null>(null);
  const [records, setRecords] = useState<Record<string, number>>({});
  const [target, setTarget] = useState<Stored | null>(null);

  const load = async () => {
    const uid = auth.currentUser?.uid;
    const [all, couns, visits] = await Promise.all([
      readData<Stored>('students.json'),
      readData<{ studentId?: string }>('counseling.json'),
      readData<{ studentId?: string }>('homeVisit.json'),
    ]);
    const count: Record<string, number> = {};
    for (const r of [...couns, ...visits]) if (r.studentId) count[r.studentId] = (count[r.studentId] ?? 0) + 1;
    setRecords(count);
    setGroups(findDuplicateStudents(all.filter(s => s.userId === uid || s.userId === '')));
  };
  useEffect(() => { load(); }, []);

  const remove = async () => {
    if (!target) return;
    const all = await readData<Stored>('students.json');
    await writeData('students.json', all.filter(s => s.id !== target.id));
    setTarget(null);
    await load();
    onChanged();
  };

  return (
    <Modal title="중복 학생 찾기" onClose={onClose} maxWidth={720} sizing="max" withinContent
      headerActions={<ActionButton variant="secondary" onClick={onClose}>닫기</ActionButton>}>
      <div style={{ padding: '0 var(--sp-28) var(--sp-24)' }}>
      <div style={{ fontSize: 'var(--fs-12)', color: 'var(--text-muted)', marginBottom: 'var(--sp-12)', lineHeight: 1.6 }}>
        학년·반·번호·이름이 같은 학생이에요. 남길 학생을 두고 나머지를 지워 주세요. 상담·가정방문 기록이 있는 학생을 남기는 게 좋아요.
      </div>
      <Table>
        <thead><tr>{['학년', '반', '번호', '이름', '성별', '생년월일', '기록', ''].map((h, k) => <Th key={k} style={k === 7 ? { width: 72 } : undefined}>{h}</Th>)}</tr></thead>
        <tbody>
          {groups === null ? <EmptyRow colSpan={8}>불러오는 중…</EmptyRow>
            : groups.length === 0 ? <EmptyRow colSpan={8}>겹치는 학생이 없어요.</EmptyRow>
            : groups.map(g => g.map((s, k) => (
              <Tr key={s.id} data-dup-row style={k === 0 ? { borderTop: '2px solid var(--border)' } : undefined}>
                <Td>{s.grade}</Td><Td>{s.cls}</Td><Td>{s.num}</Td><Td>{s.name}</Td>
                <Td>{s.gender}</Td><Td>{s.birthDate || '-'}</Td><Td>{records[s.id] ? `${records[s.id]}건` : '-'}</Td>
                <Td><ActionButton variant="warning" onClick={() => setTarget(s)}>삭제</ActionButton></Td>
              </Tr>
            )))}
        </tbody>
      </Table>
      </div>
      <ConfirmDialog open={!!target} title="중복 학생 찾기"
        message={target ? `${target.grade}학년 ${target.cls}반 ${target.num}번 ${target.name}${target.birthDate ? ` (${target.birthDate})` : ''} 학생을 삭제할까요?` : ''}
        onConfirm={remove} onCancel={() => setTarget(null)} />
    </Modal>
  );
};

export default DuplicateStudentsModal;
