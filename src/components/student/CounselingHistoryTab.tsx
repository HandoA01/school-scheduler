import { useState, useEffect } from 'react';
import { auth } from '../../firebase';
import { readData } from '../../lib/storage';
import type { CounselingRecord } from '../../types';

export default function CounselingHistoryTab({ studentName }: { studentName: string }) {
  const [records, setRecords] = useState<CounselingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || !studentName) { setLoading(false); return; }
    readData<CounselingRecord>('counseling.json').then(all => {
      setRecords(
        all.filter(r => r.userId === uid && r.studentName === studentName)
           .sort((a, b) => b.date.localeCompare(a.date))
      );
      setLoading(false);
    });
  }, [studentName]);

  if (loading) return <div className="ch-empty">불러오는 중...</div>;
  if (records.length === 0) return <div className="ch-empty">등록된 상담 기록이 없습니다.</div>;

  return (
    <div className="ch-wrap">
      <table className="ch-table">
        <thead>
          <tr>
            <th>날짜</th><th>학년</th><th>반</th><th>번호</th>
            <th>상담유형</th><th>대상상세</th><th>시간</th>
            <th>관계</th><th>상담방법</th><th>상담내용</th><th>비고</th>
          </tr>
        </thead>
        <tbody>
          {records.map(r => (
            <tr key={r.id}>
              <td style={{ whiteSpace: 'nowrap' }}>{r.date}</td>
              <td>{r.grade || '—'}</td>
              <td>{r.classNum || '—'}</td>
              <td>{r.number || '—'}</td>
              <td>{r.counselingType ? <span className="ch-badge">{r.counselingType}</span> : '—'}</td>
              <td>{r.targetDetail || '—'}</td>
              <td style={{ whiteSpace: 'nowrap' }}>
                {r.timeFrom ? `${r.timeFrom}${r.timeTo ? `~${r.timeTo}` : ''}` : '—'}
              </td>
              <td>{r.relations.length > 0 ? r.relations.join(', ') : '—'}</td>
              <td>{r.method || '—'}</td>
              <td className="ch-content">{r.content || '—'}</td>
              <td className="ch-content">{r.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
