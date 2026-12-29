// 교육청 실적 집계 점검: npx esbuild src/lib/officeReport.check.ts --bundle --platform=node | node
import assert from 'node:assert';
import { summarize, resolvePeriod, nameKey, suggestSchools, officialName, monthSummary, supportCount, type OfficeActivity } from './officeReport';
import { isOfficeName } from './normalize';

const a = (date: string, type: OfficeActivity['type'], name: string, schools: string[], orgs: string[], count: number): OfficeActivity =>
  ({ id: date + name, userId: 'u', date, type, name, schools, orgs, count });

const r = summarize([
  a('2026.03.02', 'case', '사례회의', ['가나초', '가나 초등학교'], ['다라센터'], 2),
  a('2026.04.01', 'case', '사례회의2', ['마바중학교'], ['다라 센터', '사아복지관'], 1),
  a('2026.04.02', 'joint', '여름캠프', ['가나초'], [], 1),
  a('2026.05.02', 'joint', '여름 캠프', ['마바중'], [], 3),
  a('2025.12.31', 'case', '작년', ['자차초'], [], 5),
], '2026.01.01', '2026.12.31');

assert.equal(r.byType.case.schools.length, 2);  // 가나초=가나 초등학교, 마바중학교
assert.equal(r.byType.case.orgs.length, 2);     // 다라센터=다라 센터
assert.equal(r.byType.case.count, 3);           // 횟수 합산, 기간 밖 제외
assert.equal(r.byType.joint.count, 1);          // 공동사업은 활동명 기준 건수
assert.equal(r.excluded, 1);
// 기간 경계: 시작일·종료일 당일은 포함, 하루 밖은 제외
const edge = summarize([a('2026.01.01', 'meeting', 'm1', ['가'], ['나'], 1), a('2026.12.01', 'meeting', 'm2', [], [], 2), a('2026.12.02', 'meeting', 'm3', [], [], 4)], '2026.01.01', '2026.12.01');
assert.equal(edge.byType.meeting.count, 3);
assert.equal(edge.excluded, 1);
// 학교 줄임말은 모두 같은 학교로
assert.deepEqual(['가나초', '가나초등학교', '가나초교', '가나초등', '가나 초'].map(n => nameKey(n, true)), Array(5).fill('가나초'));
assert.equal(nameKey('다라고교', true), nameKey('다라고등학교', true));
assert.equal(nameKey('마바중', true), nameKey('마바중학교', true));
// 해가 바뀐 뒤 지난해 12월을 고르면 지난해 기간
assert.deepEqual(resolvePeriod('01.01', '12.01', new Date(2026, 11, 31)), { start: '2026.01.01', end: '2026.12.01' });
assert.deepEqual(resolvePeriod('03.01', '02.29', new Date(2027, 0, 31)), { start: '2026.03.01', end: '2027.02.28' });
// 보고 기간: 월·일만 저장, 해마다 그 해 날짜로. 2월 말일은 윤년 알아서
const d = (s: string) => new Date(s);
assert.deepEqual(resolvePeriod('01.01', '12.31', d('2026-12-24')), { start: '2026.01.01', end: '2026.12.31' });
assert.deepEqual(resolvePeriod('01.01', '12.01', d('2026-12-24')), { start: '2026.01.01', end: '2026.12.01' }); // 지난 기간이면 올해 것
assert.deepEqual(resolvePeriod('03.01', '02.29', d('2026-12-24')), { start: '2026.03.01', end: '2027.02.28' }); // 평년
assert.deepEqual(resolvePeriod('03.01', '02.29', d('2027-04-01')), { start: '2027.03.01', end: '2028.02.29' }); // 윤년
assert.deepEqual(resolvePeriod('03.01', '02.29', d('2028-02-29')), { start: '2027.03.01', end: '2028.02.29' }); // 해 넘긴 기간 안
assert.deepEqual(resolvePeriod('03.01', '02.29', d('2028-03-01')), { start: '2028.03.01', end: '2029.02.28' });
assert.deepEqual(resolvePeriod('03.01', '02.28', d('2027-04-01')), { start: '2027.03.01', end: '2028.02.29' }); // 예전 2.28 저장도 말일로
assert.deepEqual(resolvePeriod('01.01', '12.31', d('2028-02-29')), { start: '2028.01.01', end: '2028.12.31' });
// 관할 학교: 성남교육지원청 관할 + 성남시 고등학교(도교육청 직할) 먼저, 줄인 이름은 정식 이름으로
const pool = [
  { name: '가나초등학교', office: '경기도성남교육지원청', address: '경기도 성남시 분당구 1' },
  { name: '가나초등학교', office: '경기도수원교육지원청', address: '경기도 수원시 2' },
  { name: '가나고등학교', office: '경기도교육청', address: '경기도 성남시 중원구 3' },
  { name: '다라중학교', office: '경기도수원교육지원청', address: '경기도 수원시 4' },
];
assert.deepEqual(suggestSchools(pool, '가나', '성남교육지원청', '성남시').map(s => [s.address.slice(4, 7), s.mine]), [['성남시', true], ['성남시', true], ['수원시', false]]);
assert.equal(officialName('가나초', pool, '성남교육지원청', '성남시'), '가나초등학교');
assert.equal(officialName('가나 고', pool, '성남교육지원청', '성남시'), '가나고등학교');
assert.equal(officialName('다라중', pool, '성남교육지원청', '성남시'), '다라중학교'); // 관할 밖이지만 도에 하나뿐
assert.equal(officialName('없는초', pool, '성남교육지원청', '성남시'), '없는초');
assert.ok(isOfficeName('성남교육지원청') && isOfficeName('경기도 교육청') && !isOfficeName('가나초'));
console.log('officeReport 점검 통과');

// 월 실적보고서: 그 달 실적과 보고 기간 시작부터의 누계
{
  const list = [
    a('2026.03.10', 'consult', '컨설팅', ['가나초'], [], 2),
    a('2026.04.05', 'consult', '컨설팅', ['다라중'], [], 1),
    a('2026.04.30', 'meeting', '간담회', ['가나초'], ['복지관'], 1),
    a('2026.05.01', 'consult', '다음 달', ['마바초'], [], 9),
    a('2026.02.20', 'consult', '기간 전', ['자차초'], [], 4),
  ];
  const m = monthSummary(list, '2026.04.01', '2026.04.30');
  assert.deepEqual([m.first, m.last, m.accStart], ['2026.04.01', '2026.04.30', '2026.01.01']);
  assert.equal(m.now.consult.count, 1);
  assert.equal(m.acc.consult.count, 7);                  // 1월 1일부터: 2월+3월+4월, 5월 제외
  assert.equal(m.acc.consult.schools.length, 3);
  assert.deepEqual(m.acts.map(x => x.name), ['컨설팅', '간담회']);
  assert.equal(monthSummary(list, '2026.02.01', '2026.02.28').accStart, '2026.01.01'); // 해마다 1월 1일부터
}

// 지원체계 운영횟수 자동 집계: SUPPORT_ROWS 순서(협의회, 사업전담팀, 실무지원팀, 연구지원팀)로 해당 유형 활동 횟수 합
{
  const list = [
    a('2026.03.01', 'council',      '2월 협의회',        [], [], 1),
    a('2026.06.01', 'council',      '5월 협의회',        [], [], 2),
    a('2026.07.01', 'bizTeam',      '사업전담팀 회의',   [], [], 3),
    a('2026.08.01', 'opsTeam',      '실무지원팀 회의',   [], [], 4),
    a('2026.09.01', 'researchTeam', '연구지원팀 회의',   [], [], 5),
    a('2026.10.01', 'meeting',      '관련없는 회의',     [], [], 9),
    a('2025.12.31', 'council',      '작년',              [], [], 7),
  ];
  assert.deepEqual(supportCount(list, '2026.01.01', '2026.12.31'), [3, 3, 4, 5]); // 작년·meeting 제외
  console.log('supportCount 점검 통과');
}
