import React, { useState } from 'react';
import Modal from '../ui/Modal';
import { ActionButton } from '../ui/ActionButton';
import { HIGHLIGHT, PEN } from './TodoModal';
import type { DayEvent } from '../Calendar';
import type { SchoolEventStyle, TodoColor } from '../../types';

// 학사일정 하나의 형광펜·펜 색 고르기 (할 일 팝업과 같은 색들). 나이스 일정도 바꿀 수 있게 날짜+이름으로 따로 저장한다
interface Props {
  event: DayEvent;
  current?: SchoolEventStyle;
  onSave: (style: { highlight?: TodoColor; pen?: string } | null) => void; // null = 기본으로
  onClose: () => void;
}

const COLOR_LABEL: Record<TodoColor, string> = { none: '없음', yellow: '노랑', green: '초록', pink: '분홍', blue: '파랑', purple: '보라' };

export const SchoolEventStyleModal: React.FC<Props> = ({ event, current, onSave, onClose }) => {
  const [highlight, setHighlight] = useState<TodoColor | undefined>(current?.highlight);
  const [pen, setPen] = useState<string | undefined>(current?.pen);
  const label: React.CSSProperties = { fontSize: 'var(--fs-11)', fontWeight: 600, color: 'var(--text-muted)' };
  // 아직 고르지 않았으면 지금 달력에 보이는 모양(쉬는 날 빨간 형광펜)으로 미리 보기
  const previewBg = highlight ? HIGHLIGHT[highlight] : event.holiday ? '#ffdcdc' : 'transparent';
  const previewColor = pen ? PEN[pen]?.color : event.holiday ? 'var(--danger)' : 'var(--text)';

  return (
    <Modal title="학사일정 색" onClose={onClose} maxWidth={420} sizing="max" withinContent>
      <div style={{ padding: '0 var(--sp-28) var(--sp-24)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-14)' }}>
        <div style={{ fontSize: 'var(--fs-13)', fontWeight: 600 }}>
          <span style={{ background: previewBg, color: previewColor, padding: '2px 6px', borderRadius: 4 }}>{event.title}</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>형광펜 색</span>
          <div style={{ display: 'flex', gap: 'var(--sp-8)' }}>
            {(Object.keys(HIGHLIGHT) as TodoColor[]).map(c => (
              <button key={c} type="button" title={COLOR_LABEL[c]} aria-label={COLOR_LABEL[c]} onClick={() => setHighlight(c)}
                className={`color-swatch ${highlight === c ? 'active' : ''} ${c === 'none' ? 'none' : ''}`}
                style={{ background: HIGHLIGHT[c] }} />
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
          <span style={label}>펜 색</span>
          <div style={{ display: 'flex', gap: 'var(--sp-8)' }}>
            {[['', { label: '기본', color: 'var(--text)' }] as const, ...Object.entries(PEN)].map(([key, c]) => (
              <button key={key || 'none'} type="button" title={c.label} aria-label={`펜 ${c.label}`} onClick={() => setPen(key || undefined)}
                className={`color-swatch pen ${(pen ?? '') === key ? 'active' : ''}`} style={{ color: c.color }}>가</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--sp-8)', justifyContent: 'flex-end', marginTop: 'var(--sp-6)' }}>
          {current && <ActionButton style={{ marginRight: 'auto' }} onClick={() => { onSave(null); onClose(); }}>기본으로</ActionButton>}
          <ActionButton onClick={onClose}>취소</ActionButton>
          <ActionButton variant="primary" onClick={() => { onSave({ highlight, pen }); onClose(); }}>저장</ActionButton>
        </div>
      </div>
    </Modal>
  );
};
