import React from 'react';
import Modal from '../ui/Modal';
import type { ImportKind } from '../../hooks/useStudentImport';

// [학생 불러오기]를 누르면 먼저 어떤 명단인지 고른다 (#740)
const KINDS: { kind: ImportKind; title: string; desc: string }[] = [
  { kind: 'roster', title: '반편성 명단', desc: '전교생(또는 한 학년)의 새 학년·반·번호. 엑셀·한글·PDF' },
  { kind: 'roster', title: '학급 명부', desc: '한 반에 누가 있는지 적힌 명부. 엑셀·한글·PDF' },
  { kind: 'application', title: '대상 학생 명단', desc: '교육복지 신청서 양식 엑셀 (가구자격·지원 항목)' },
];

const ImportKindPicker: React.FC<{ onPick: (k: ImportKind) => void; onClose: () => void }> = ({ onPick, onClose }) => (
  <Modal onClose={onClose} title="어떤 명단을 불러올까요?" maxWidth={480} sizing="max">
    <div style={{ padding: '0 var(--sp-28) var(--sp-28)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-8)' }}>
      {KINDS.map(k => (
        <button key={k.title} type="button" onClick={() => onPick(k.kind)} style={{
          textAlign: 'left', padding: 'var(--sp-12) var(--sp-16)', border: '1px solid var(--border)', borderRadius: 'var(--r-10)',
          background: 'var(--surface)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', color: 'var(--text)',
        }}>
          <b style={{ fontSize: 'var(--fs-13)' }}>{k.title}</b>
          <span style={{ fontSize: 'var(--fs-11)', color: 'var(--text-muted)' }}>{k.desc}</span>
        </button>
      ))}
    </div>
  </Modal>
);

export default ImportKindPicker;
