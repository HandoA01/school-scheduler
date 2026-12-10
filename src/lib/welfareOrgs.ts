// 한국사회보장정보원 사회복지시설정보서비스
// 선택한 기능: 시설 목록정보 조회, 시설별 기본정보 조회
const BASE = 'https://apis.data.go.kr/B554287/sclWlfrFcltInfoInqirService2';
const KEY = import.meta.env.VITE_WELFARE_API_KEY as string | undefined;

export interface WelfareOrg {
  sigunguNm: string;   // 시군구명
  fcltNm: string;      // 시설명
  fcltKindNm: string;  // 시설종류명
  addr: string;        // 주소
  telno: string;       // 전화번호
  hmpgAddr?: string;   // 홈페이지
}

async function welfareApi(endpoint: string, params: Record<string, string>): Promise<any[]> {
  if (!KEY) return [];
  const q = new URLSearchParams({ serviceKey: KEY, numOfRows: '1000', pageNo: '1', ...params });
  const res = await fetch(`${BASE}/${endpoint}?${q}`);
  const text = await res.text();
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  return Array.from(doc.querySelectorAll('item'));
}

function getText(el: Element, tag: string) {
  return el.querySelector(tag)?.textContent?.trim() ?? '';
}

// 시/도 코드로 시설 목록 조회 (시도명 → API 코드 변환 필요)
export async function fetchWelfareOrgs(sidoCode: string): Promise<WelfareOrg[]> {
  const items = await welfareApi('getInstList', { sidoCd: sidoCode });
  return items.map(el => ({
    sigunguNm: getText(el, 'sigunguNm'),
    fcltNm:    getText(el, 'fcltNm'),
    fcltKindNm: getText(el, 'fcltKindNm'),
    addr:      getText(el, 'addr'),
    telno:     getText(el, 'telno'),
    hmpgAddr:  getText(el, 'hmpgAddr') || undefined,
  }));
}

// 시도명 → API 코드
export const SIDO_CODES: Record<string, string> = {
  '서울특별시': '11', '부산광역시': '21', '대구광역시': '22',
  '인천광역시': '23', '광주광역시': '24', '대전광역시': '25',
  '울산광역시': '26', '세종특별자치시': '29', '경기도': '31',
  '강원특별자치도': '32', '충청북도': '33', '충청남도': '34',
  '전라북도': '35', '전라남도': '36', '경상북도': '37',
  '경상남도': '38', '제주특별자치도': '39',
};
