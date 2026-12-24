import { fetchText, readData, writeData } from './storage';
import type { SchoolBoard, SchoolLink, TeacherRosterEntry } from '../types';
import { addTeacherRosterClasses } from './teacherRoster';

// 나이스 교육정보 개방 포털(open.neis.go.kr). CORS가 열려 있어 렌더러에서 바로 부른다.
// 인증키가 없어도 동작하지만 결과 수가 제한될 수 있어 .env의 VITE_NEIS_API_KEY를 쓴다.
const NEIS = 'https://open.neis.go.kr/hub';
const KEY = import.meta.env.VITE_NEIS_API_KEY as string | undefined;

async function neis(service: string, params: Record<string, string>): Promise<any[]> {
  const q = new URLSearchParams({ Type: 'json', pSize: '100', ...(KEY ? { KEY } : {}), ...params });
  const res = await fetch(`${NEIS}/${service}?${q}`);
  const json = await res.json();
  return json[service]?.[1]?.row ?? []; // 결과가 없으면 { RESULT: INFO-200 }만 온다
}

export type SchoolCandidate = Omit<SchoolLink, 'userId' | 'query'>;

export const searchSchools = async (name: string): Promise<SchoolCandidate[]> =>
  (await neis('schoolInfo', { SCHUL_NM: name })).map(r => ({
    atptCode: r.ATPT_OFCDC_SC_CODE, schoolCode: r.SD_SCHUL_CODE, schoolName: r.SCHUL_NM,
    region: r.ATPT_OFCDC_SC_NM, province: r.LCTN_SC_NM ?? '', address: r.ORG_RDNMA ?? '',
    homepage: r.HMPG_ADRES ? (r.HMPG_ADRES.startsWith('http') ? r.HMPG_ADRES : `https://${r.HMPG_ADRES}`) : '',
  }));

// 설정의 학교명·시도·시군구로 후보를 좁힌다. 조건마다 남는 게 없으면 그 조건은 건너뛴다
// (예: '태평중학교' 검색 → 대전태평중학교도 나오지만 이름이 정확히 같고 경기도 성남시인 학교만 남김)
export function narrowSchools(list: SchoolCandidate[], name: string, province: string, city: string) {
  const narrow = (l: SchoolCandidate[], ok: (c: SchoolCandidate) => boolean) => {
    const f = l.filter(ok);
    return f.length ? f : l;
  };
  let out = narrow(list, c => c.schoolName === name);
  if (province) out = narrow(out, c => c.province === province || c.address.startsWith(province));
  if (city) out = narrow(out, c => c.address.includes(` ${city}`));
  return out;
}

// 나이스 학급정보로 그 학년도의 학년·반 목록을 가져온다. 이름이 숫자가 아닌 반(특수학급 등)은 뺀다
export async function loadSchoolClasses(link: SchoolLink, year: number): Promise<{ grade: number; cls: number }[]> {
  const rows = await neis('classInfo', { ATPT_OFCDC_SC_CODE: link.atptCode, SD_SCHUL_CODE: link.schoolCode, AY: String(year), pSize: '1000' });
  const seen = new Set<string>();
  return rows
    .map(r => ({ grade: Number(r.GRADE), cls: parseInt(r.CLASS_NM, 10) }))
    .filter(c => c.grade > 0 && c.cls > 0 && !seen.has(`${c.grade}-${c.cls}`) && !!seen.add(`${c.grade}-${c.cls}`));
}

// 나이스 학급정보의 학년·반 중 명단에 없는 반만 빈 칸으로 추가 (교사 이름은 나이스에 없음). 설정·온보딩 공용
export async function importRosterClasses(
  uid: string, school: { link: SchoolLink | null; status: string }, year: number,
): Promise<{ roster?: TeacherRosterEntry[]; msg: string }> {
  if (!school.link) return { msg: school.status === 'loading' ? '학교를 찾는 중이에요. 잠시 뒤 다시 눌러 주세요.' : '나이스에서 학교를 찾지 못했어요. 설정의 학교명·지역을 확인해 주세요.' };
  const classes = await loadSchoolClasses(school.link, year);
  if (!classes.length) return { msg: `나이스에 ${year}학년도 반 정보가 아직 없어요.` };
  const { roster, added } = await addTeacherRosterClasses(uid, year, classes);
  return { roster, msg: added ? `${classes.length}개 반 중 ${added}개 반을 추가했어요. 이름만 입력해 주세요.` : `${classes.length}개 반이 이미 모두 있어요.` };
}

export interface SchoolEvent { date: string; title: string; holiday: boolean }

// 같은 학교·같은 달은 앱을 켜 둔 동안 한 번만 부른다 (달력과 할 일 창이 같이 씀). 실패하면 다음에 다시 부름
const eventCache = new Map<string, Promise<SchoolEvent[]>>();
export function loadSchoolEvents(link: SchoolLink, year: number, month: number): Promise<SchoolEvent[]> {
  const key = `${link.atptCode}-${link.schoolCode}-${year}-${month}`;
  if (!eventCache.has(key)) {
    eventCache.set(key, fetchSchoolEvents(link, year, month).catch(e => { eventCache.delete(key); throw e; }));
  }
  return eventCache.get(key)!;
}

// 매주 들어가는 토요휴업일은 달력만 어지럽혀서 뺀다
async function fetchSchoolEvents(link: SchoolLink, year: number, month: number): Promise<SchoolEvent[]> {
  const ym = `${year}${String(month).padStart(2, '0')}`;
  const rows = await neis('SchoolSchedule', {
    ATPT_OFCDC_SC_CODE: link.atptCode, SD_SCHUL_CODE: link.schoolCode,
    AA_FROM_YMD: `${ym}01`, AA_TO_YMD: `${ym}${new Date(year, month, 0).getDate()}`,
  });
  return rows
    .filter(r => r.EVENT_NM && r.EVENT_NM !== '토요휴업일')
    .map(r => ({
      date: `${r.AA_YMD.slice(0, 4)}-${r.AA_YMD.slice(4, 6)}-${r.AA_YMD.slice(6, 8)}`,
      title: r.EVENT_NM,
      holiday: r.SBTR_DD_SC_NM === '휴업일' || r.SBTR_DD_SC_NM === '공휴일', // 학교 쉬는 날 (재량휴업, 방학, 공휴일)
    }));
}

// ─── 학교 연결 저장 (schoolLink.json) ─────────────────────
export async function getSchoolLink(uid: string): Promise<SchoolLink | null> {
  return (await readData<SchoolLink>('schoolLink.json')).find(l => l.userId === uid) ?? null;
}

export async function saveSchoolLink(link: SchoolLink | null, uid: string): Promise<void> {
  const others = (await readData<SchoolLink>('schoolLink.json')).filter(l => l.userId !== uid);
  await writeData('schoolLink.json', link ? [...others, link] : others);
}

// ─── 가정통신문, 공지사항 ─────────────────────────────────
const BOARD_NAMES = ['가정통신문', '공지사항']; // 오른쪽 카드에서 < > 로 넘기는 순서

// 학교 홈페이지 메뉴에서 게시판 링크를 이름으로 찾는다 (메뉴의 첫 번째 링크).
// ponytail: 교육청 공용 홈페이지(/na/ntt/selectNttList.do, 경기 등)만 인식. 다른 형식은 패턴을 추가할 것
export function findBoardsInHtml(html: string, pageUrl: string): SchoolBoard[] {
  return BOARD_NAMES.flatMap(name => {
    const m = html.match(new RegExp(String.raw`href="([^"]*selectNttList\.do\?[^"]*)"[^>]*>\s*(?:<[^>]+>\s*)*${name}`));
    if (!m) return [];
    const boardUrl = new URL(m[1].replace(/&amp;/g, '&'), pageUrl).href;
    return [{ name, boardUrl, feedUrl: boardUrl.replace('selectNttList.do', 'selectRssFeed.do') }];
  });
}

// 첫 화면이 location.href로 학교 메인(/학교/main.do)으로 넘기는 경우가 있어 한 번 따라간다
export async function findBoards(homepage: string): Promise<SchoolBoard[]> {
  const url = homepage.startsWith('http') ? homepage : `https://${homepage}`;
  const first = await fetchText(url);
  const found = findBoardsInHtml(first.text, first.url);
  const next = first.text.match(/location\.href\s*=\s*["']([^"']+)["']/)?.[1];
  if (found.length || !next) return found;
  const second = await fetchText(new URL(next, first.url).href);
  return findBoardsInHtml(second.text, second.url);
}

export interface FeedItem { title: string; link: string; author: string; time: number }

export function parseRss(xml: string): FeedItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const get = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
  return Array.from(doc.getElementsByTagName('item')).map(el => ({
    title: get(el, 'title'), link: get(el, 'link'), author: get(el, 'author'),
    time: Date.parse(get(el, 'pubDate')) || 0,
  }));
}

export async function loadFeed(feedUrl: string): Promise<FeedItem[]> {
  return parseRss((await fetchText(feedUrl)).text);
}

// ─── 급식 (mealServiceDietInfo) ───────────────────────────
export interface Meal { name: string; dishes: string[]; kcal: string }

// 메뉴는 "참치비빔밥 (1.5.6)<br/>나박김치 (9)" 형식. 괄호 속 알레르기 번호는 뺀다
export async function loadMeals(link: SchoolLink, date: string): Promise<Meal[]> {
  const rows = await neis('mealServiceDietInfo', {
    ATPT_OFCDC_SC_CODE: link.atptCode, SD_SCHUL_CODE: link.schoolCode, MLSV_YMD: date.replace(/-/g, ''),
  });
  return rows.map(r => ({
    name: r.MMEAL_SC_NM,
    dishes: String(r.DDISH_NM ?? '').split(/<br\s*\/?>/i).map(d => d.replace(/\s*\([\d.\s]*\)\s*$/, '').trim()).filter(Boolean),
    kcal: r.CAL_INFO ?? '',
  }));
}

// 교육청 계정: 시·도 학교 전체(관할 교육지원청 포함). 경기도 2,600여 개라 1000개씩 나눠 받고, 앱을 켜 둔 동안은 다시 받지 않는다
export interface NeisSchool { name: string; office: string; address: string }
const provinceCache = new Map<string, Promise<NeisSchool[]>>();
export function loadProvinceSchools(province: string): Promise<NeisSchool[]> {
  if (!provinceCache.has(province)) {
    const p = (async () => {
      const out: NeisSchool[] = [];
      for (let i = 1; i <= 10; i++) {
        const rows = await neis('schoolInfo', { LCTN_SC_NM: province, pIndex: String(i), pSize: '1000' });
        out.push(...rows.map(r => ({ name: r.SCHUL_NM as string, office: (r.JU_ORG_NM ?? '') as string, address: (r.ORG_RDNMA ?? '') as string })));
        if (rows.length < 1000) break;
      }
      if (!out.length) throw new Error('empty');
      return out;
    })();
    p.catch(() => provinceCache.delete(province)); // 실패하면 다음에 다시 받는다
    provinceCache.set(province, p);
  }
  return provinceCache.get(province)!;
}
