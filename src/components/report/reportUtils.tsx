import React, { useState } from 'react';
import type { DateRange } from '../../types';
import ActionButton from '../ui/ActionButton';
import ConfirmDialog from '../ui/ConfirmDialog';

// ─── 공통 색상 상수 ───────────────────────────────────────────────────────────

export const C_HEADER = '#dce6f1';
export const C_BORDER = '#b0b8c8';
export const C_ALT    = '#f0f4ff';

// ─── 공통 스타일 함수 ─────────────────────────────────────────────────────────

export const thS = (extra?: React.CSSProperties): React.CSSProperties => ({
  border: `1px solid ${C_BORDER}`, padding: '5px 7px', background: C_HEADER,
  fontSize: 10, fontWeight: 600, textAlign: 'center', whiteSpace: 'pre-line',
  verticalAlign: 'middle', lineHeight: 1.4, ...extra,
});

export const tdS = (extra?: React.CSSProperties): React.CSSProperties => ({
  border: `1px solid ${C_BORDER}`, padding: '4px 6px', fontSize: 10,
  textAlign: 'center', verticalAlign: 'middle', height: 38, ...extra,
});

// ─── 공통 컴포넌트 ────────────────────────────────────────────────────────────

export const EmptyTd: React.FC<{ h?: number }> = ({ h = 38 }) => (
  <td style={{ border: `1px solid ${C_BORDER}`, height: h }} />
);

export const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 7, margin: '22px 0 8px' }}>
    <span style={{ width: 4, height: 18, background: 'var(--primary)', display: 'inline-block', borderRadius: 2 }} />
    <span style={{ fontSize: 13, fontWeight: 700 }}>{children}</span>
  </div>
);

// A4 인쇄 가능 영역(여백 0.5in)을 CSS px로: 가로 10.69in × 세로 7.27in
const PAGE_LONG = 1026, PAGE_SHORT = 698;

/** fitOnePage: `.print-fit` 요소를 A4 한 장에 맞춘다. 가로/세로 중 더 크게 들어가는 방향을 고르고 PDF 배율(scale)로 축소한다 */
export const PdfSaveButton: React.FC<{ fitOnePage?: boolean }> = ({ fitOnePage }) => {
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const handleSavePDF = async () => {
    if (!(window as any).electron?.savePDF) {
      setAlertMsg('PDF 저장은 앱에서만 지원됩니다.');
      return;
    }
    const el = fitOnePage ? document.querySelector<HTMLElement>('.print-fit') : null;
    let landscape = true, scale = 1;
    if (el) {
      const { width: w, height: h } = el.getBoundingClientRect();
      const land = Math.min(PAGE_LONG / w, PAGE_SHORT / h), port = Math.min(PAGE_SHORT / w, PAGE_LONG / h);
      landscape = land >= port;
      // 0.97: 인쇄 때 줄높이 차이로 조금 길어져 마지막 줄이 둘째 쪽으로 넘어가는 것 방지
      scale = Math.min(1, Math.max(land, port)) * 0.97;
      // 폭을 화면 그대로 고정해야 축소해도 배치가 다시 계산되지 않아 높이가 그대로다
      el.style.setProperty('--print-w', `${w}px`);
    }
    const result = await (window as any).electron.savePDF({ landscape, scale });
    el?.style.removeProperty('--print-w');
    if (result?.success) setAlertMsg(`PDF 저장 완료!\n${result.filePath}`);
    else if (!result?.canceled) setAlertMsg('PDF 저장 실패: ' + result?.error);
  };

  return (
    <div className="no-print" style={{ position: 'absolute', top: 0, right: 0 }}>
      <ActionButton variant="primary" onClick={handleSavePDF}>📄 PDF로 저장</ActionButton>
      <ConfirmDialog open={alertMsg !== null} title="PDF 저장" hideCancel confirmVariant="primary"
        message={alertMsg ?? ''} onConfirm={() => setAlertMsg(null)} />
    </div>
  );
};

// ─── 공통 타입 ────────────────────────────────────────────────────────────────

export type { DateRange };

export interface ReportProps {
  schoolName: string;
  teacherName: string;
  dateRange: DateRange;
}