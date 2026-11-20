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

export const PdfSaveButton: React.FC = () => {
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const handleSavePDF = async () => {
    if (!(window as any).electron?.savePDF) {
      setAlertMsg('PDF 저장은 앱에서만 지원됩니다.');
      return;
    }
    const result = await (window as any).electron.savePDF();
    if (result?.success) setAlertMsg(`PDF 저장 완료!\n${result.filePath}`);
    else if (!result?.canceled) setAlertMsg('PDF 저장 실패: ' + result?.error);
  };

  const handlePreview = async () => {
    if (!(window as any).electron?.previewPDF) {
      setAlertMsg('PDF 미리보기는 앱에서만 지원됩니다.');
      return;
    }
    const result = await (window as any).electron.previewPDF();
    if (!result?.success) setAlertMsg('PDF 미리보기 실패: ' + result?.error);
  };

  return (
    <div className="no-print" style={{ position: 'absolute', top: 0, right: 0, display: 'flex', gap: 6 }}>
      <ActionButton onClick={handlePreview}>🔍 PDF 미리보기</ActionButton>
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