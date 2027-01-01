import React, { useState } from 'react';
import { TitleBar } from '../ui/TitleMark';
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
  <div className="sec-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '22px 0 8px' }}>
    <TitleBar plain>{children}</TitleBar>
  </div>
);

// 표 형식 실적표(월·연말) PDF: A4 세로 용지, 표 글자 7pt. 줄 높이·제목 간격을 줄여 한 장에 더 들어가게.
// 보고서 맨 바깥 div에 className="report-a4"를 주고 이 부품을 넣는다
export const PrintA4Style: React.FC = () => (
  <style>{`
    @page { size: A4 portrait; margin: 10mm; }
    @media print {
      .report-a4 { padding: 0 !important; }
      .report-a4 th, .report-a4 td, .report-a4 td *, .report-a4 .note-box *, .report-a4 .author { font-size: 7pt !important; }
      .report-a4 th, .report-a4 td { padding: 3px 3px !important; height: 24px !important; line-height: 1.3 !important; }
      .report-a4 h1, .report-a4 h2 { font-size: 14pt !important; margin-bottom: 8px !important; }
      .report-a4 .note-box { width: 22% !important; }
      .report-a4 .note-box > div:last-child { padding: 4px !important; }
      .report-a4 .sec-title { margin: 10px 0 5px !important; }
      .report-a4 .author { margin-top: 6px !important; }
    }
  `}</style>
);

export const PdfSaveButton: React.FC<{ fileName?: string; before?: React.ReactNode }> = ({ fileName, before }) => {
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  const handleSavePDF = async () => {
    if (!(window as any).electron?.savePDF) {
      setAlertMsg('PDF 저장은 앱에서만 지원됩니다.');
      return;
    }
    const result = await (window as any).electron.savePDF(fileName);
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
      {before}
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