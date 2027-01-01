import React, { useState } from 'react';
import { Cake, Check, ChevronDown } from 'lucide-react';
import ToggleSwitch from '../ui/ToggleSwitch';
import { usePopover } from './GradePicker';
import { BIRTHDAY_COLORS, loadBirthdaySetting, saveBirthdaySetting, type BirthdaySetting } from '../../lib/birthdaySetting';

// 설정 화면: 지원 대상 학생 생일을 달력에 보일지와 형광펜 색
// bare: 설정 카드의 한 줄에 넣을 때 왼쪽 제목·설명 없이 스위치와 색만
export const BirthdaySettingRow: React.FC<{ bare?: boolean }> = ({ bare }) => {
  const [setting, setSetting] = useState(loadBirthdaySetting);
  const { pos, btn, pop, toggle, close } = usePopover(170);
  const update = (patch: Partial<BirthdaySetting>) => setSetting(s => {
    const next = { ...s, ...patch };
    saveBirthdaySetting(next);
    return next;
  });

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      {!bare && <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
          <Cake size={14} color={setting.color} /> 생일을 캘린더에 표시
        </div>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>가구자격이 일반이 아니거나 사례관리 중인 학생의 생일을 달력과 할 일 창에 보여 줍니다.</div>
      </div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <ToggleSwitch checked={setting.show} onChange={show => update({ show })} />
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>색상</span>
        <button ref={btn} type="button" className="bday-color-btn" onClick={toggle} disabled={!setting.show} title="생일 표시 색">
          <span className="bday-dot" style={{ background: setting.color }} /> <ChevronDown size={12} />
        </button>
      </div>
      {pos && (
        <div ref={pop} className="grade-picker-pop bday-color-pop" style={{ left: Math.max(8, pos.left - 150), top: pos.top }}>
          {BIRTHDAY_COLORS.map(c => (
            <button key={c} type="button" className={`bday-swatch ${c === setting.color ? 'on' : ''}`} style={{ background: c }}
              aria-label={c} onClick={() => { update({ color: c }); close(); }}>
              {c === setting.color && <Check size={13} color="white" strokeWidth={3} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
