import { useCallback, useEffect, useState } from 'react';
import { getSchoolLink, saveSchoolLink, searchSchools, type SchoolCandidate } from '../lib/schoolFeed';
import type { SchoolLink } from '../types';

// 가입할 때 입력한 학교 이름으로 나이스 학교를 찾아 연결한다.
// 한 곳만 나오면 자동 연결, 같은 이름이 여러 곳이면 사용자가 고른다.
export function useSchoolLink(uid: string, schoolName: string) {
  const [link, setLink] = useState<SchoolLink | null>(null);
  const [candidates, setCandidates] = useState<SchoolCandidate[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'choose' | 'notfound' | 'error'>('loading');

  const save = useCallback(async (next: SchoolLink | null) => {
    await saveSchoolLink(next, uid);
    setLink(next);
  }, [uid]);

  const search = useCallback(async () => {
    setStatus('loading');
    try {
      const found = await searchSchools(schoolName.trim());
      if (found.length === 1) { await save({ ...found[0], userId: uid }); setStatus('ready'); return; }
      setCandidates(found);
      setStatus(found.length ? 'choose' : 'notfound');
    } catch { setStatus('error'); }
  }, [uid, schoolName, save]);

  useEffect(() => {
    getSchoolLink(uid).then(saved => {
      if (saved) { setLink(saved); setStatus('ready'); }
      else if (schoolName.trim()) search();
      else setStatus('notfound');
    }).catch(() => setStatus('error'));
  }, [uid, schoolName, search]);

  const choose = (c: SchoolCandidate) => save({ ...c, userId: uid }).then(() => setStatus('ready'));
  const reset = () => save(null).then(search);

  return { link, candidates, status, save, choose, reset, retry: search };
}
