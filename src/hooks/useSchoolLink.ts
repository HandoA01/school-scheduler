import { useCallback, useEffect, useState } from 'react';
import { getSchoolLink, narrowSchools, saveSchoolLink, searchSchools, type SchoolCandidate } from '../lib/schoolFeed';
import { normalizeSchool } from '../lib/normalize';
import type { SchoolLink } from '../types';

// 설정의 학교명·지역(시도, 시군구)으로 나이스 학교를 찾아 자동 연결한다.
// 설정이 바뀌면 다시 찾는다. 그래도 여러 곳이 남는 드문 경우에만 사용자가 고른다.
export function useSchoolLink(uid: string, school: string, province = '', city = '') {
  const [link, setLink] = useState<SchoolLink | null>(null);
  const [candidates, setCandidates] = useState<SchoolCandidate[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'choose' | 'notfound' | 'error'>('loading');
  const name = normalizeSchool(school);
  const query = `${name}|${province}|${city}`;

  const save = useCallback(async (next: SchoolLink | null) => {
    await saveSchoolLink(next, uid);
    setLink(next);
  }, [uid]);

  const search = useCallback(async () => {
    setStatus('loading');
    try {
      const found = narrowSchools(await searchSchools(name), name, province, city);
      if (found.length === 1) { await save({ ...found[0], userId: uid, query }); setStatus('ready'); return; }
      setCandidates(found);
      setStatus(found.length ? 'choose' : 'notfound');
    } catch { setStatus('error'); }
  }, [uid, name, province, city, query, save]);

  useEffect(() => {
    if (!name) { setStatus('notfound'); return; }
    getSchoolLink(uid).then(saved => {
      if (saved && saved.query === query) { setLink(saved); setStatus('ready'); }
      else { setLink(null); search(); }
    }).catch(() => setStatus('error'));
  }, [uid, query, search]);

  const choose = (c: SchoolCandidate) => save({ ...c, userId: uid, query }).then(() => setStatus('ready'));

  return { link, candidates, status, save, choose, retry: search };
}
