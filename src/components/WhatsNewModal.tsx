import React, { useState } from 'react';
import Modal from './ui/Modal';
import ActionButton from './ui/ActionButton';
import { WHATS_NEW } from '../constants/whatsNew';

// 업데이트 후 처음 들어온 사람에게 새 소식을 한 번 보여준다. 확인하면 이 기기에 기록해 다음 소식 전까지 다시 안 뜬다.
const SEEN_KEY = 'whats-new-seen';
const hasSeen = () => { try { return localStorage.getItem(SEEN_KEY) === WHATS_NEW.id; } catch { return true; } };
export const markWhatsNewSeen = () => { try { localStorage.setItem(SEEN_KEY, WHATS_NEW.id); } catch { /* 저장 못 해도 다음에 한 번 더 보일 뿐 */ } };

const Section: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div>
    <div style={{ fontSize: 'var(--fs-13)', fontWeight: 700, color: 'var(--text)', marginBottom: 'var(--sp-6)' }}>{title}</div>
    <ul style={{ margin: 0, paddingLeft: 'var(--sp-18)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      {items.map(t => <li key={t} style={{ fontSize: 'var(--fs-12)', lineHeight: 1.6, color: 'var(--text)' }}>{t}</li>)}
    </ul>
  </div>
);

const WhatsNewModal: React.FC = () => {
  const [open, setOpen] = useState(() => !hasSeen());
  if (!open) return null;
  const close = () => { markWhatsNewSeen(); setOpen(false); };
  return (
    <Modal onClose={close} title="새로워진 점" maxWidth={760} sizing="max" closeOnOverlayClick={false}>
      <div style={{ padding: '0 var(--sp-28) var(--sp-22)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-16)' }}>
        {WHATS_NEW.added.length > 0 && <Section title="새로 생겼어요" items={WHATS_NEW.added} />}
        {WHATS_NEW.changed.length > 0 && <Section title="바뀌었어요" items={WHATS_NEW.changed} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <ActionButton variant="primary" onClick={close}>확인</ActionButton>
        </div>
      </div>
    </Modal>
  );
};

export default WhatsNewModal;
