import React, { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { readAttachmentBytes, openAttachment } from '../lib/storage';
import type { ProgramFile } from '../constants/program';

interface Props {
  file: ProgramFile;
  onClose: () => void;
}

type Status = 'loading' | 'pdf' | 'html' | 'unsupported' | 'error';

const getExt = (name: string) => {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
};

const SUPPORTED = ['pdf', 'docx'];

const FilePreviewModal: React.FC<Props> = ({ file, onClose }) => {
  const [status, setStatus] = useState<Status>('loading');
  const [content, setContent] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    (async () => {
      const ext = getExt(file.name);
      if (!SUPPORTED.includes(ext)) { setStatus('unsupported'); return; }

      const bytes = await readAttachmentBytes(file.storedPath);
      if (cancelled) return;
      if (!bytes) { setStatus('error'); return; }

      try {
        const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        if (ext === 'pdf') {
          const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
          objectUrl = URL.createObjectURL(blob);
          setContent(objectUrl);
          setStatus('pdf');
        } else {
          const mammoth = await import('mammoth');
          const result = await mammoth.convertToHtml({ arrayBuffer });
          if (cancelled) return;
          setContent(result.value);
          setStatus('html');
        }
      } catch (err) {
        console.error('파일 미리보기 실패:', err);
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 960, height: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderBottom: '1px solid #E7E7ED', flexShrink: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
          <button onClick={() => openAttachment(file.storedPath)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', border: '1px solid #E7E7ED', borderRadius: 7, background: '#fff', color: 'var(--text)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
            <ExternalLink size={13} />외부 프로그램에서 열기
          </button>
          <button onClick={onClose}
            style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: '1px solid #E7E7ED', borderRadius: 8, cursor: 'pointer' }}>
            <X size={15} />
          </button>
        </div>

        <div style={{ flex: 1, overflow: 'hidden', background: '#F4F6FA' }}>
          {status === 'loading' && (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 14 }}>불러오는 중...</div>
          )}
          {status === 'pdf' && (
            <iframe src={content} title={file.name} style={{ width: '100%', height: '100%', border: 'none' }} />
          )}
          {status === 'html' && (
            <div style={{ height: '100%', overflowY: 'auto', display: 'flex', justifyContent: 'center', padding: '24px 0' }}>
              <div
                style={{ background: '#fff', width: 760, maxWidth: '100%', padding: '48px 56px', fontSize: 14, lineHeight: 1.7, color: '#222', boxShadow: '0 2px 12px rgba(0,0,0,0.06)' }}
                dangerouslySetInnerHTML={{ __html: content }}
              />
            </div>
          )}
          {(status === 'unsupported' || status === 'error') && (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text-muted)', fontSize: 14, padding: 24, textAlign: 'center' }}>
              <span>
                {status === 'unsupported'
                  ? '이 파일 형식은 앱 안에서 미리보기를 지원하지 않습니다 (pdf, docx만 가능해요).'
                  : '파일을 불러오지 못했습니다.'}
              </span>
              <button onClick={() => openAttachment(file.storedPath)}
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', border: 'none', borderRadius: 8, background: '#2A6EF0', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                <ExternalLink size={13} />외부 프로그램에서 열기
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FilePreviewModal;
