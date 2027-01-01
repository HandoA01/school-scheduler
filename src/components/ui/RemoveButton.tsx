import React from 'react';
import { X } from 'lucide-react';

// 목록/태그/첨부파일 등에서 "X 눌러서 제거"하는 소형 아이콘 버튼의 공용 형태.
// 저장·수정 같은 주요 액션이 아니라 행 단위 삭제라 ActionButton은 쓰지 않는다.

interface Props {
  onClick: (e: React.MouseEvent) => void;
  size?: number;
  style?: React.CSSProperties;
  title?: string;
}

const RemoveButton: React.FC<Props> = ({ onClick, size = 13, style, title }) => (
  <button onClick={onClick} title={title}
    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-ghost)', padding: 0, display: 'flex', alignItems: 'center', flexShrink: 0, ...style }}>
    <X size={size} />
  </button>
);

export default RemoveButton;
