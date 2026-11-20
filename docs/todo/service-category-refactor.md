# 서비스 구분 항목 개편 (#388)

## 배경
기존 5종 대분류(경제,생활지원 / 교육,학습지원 / 문화,체험지원 / 의료,건강지원 / 심리정서,가족지원)를
새 5종(금전지원 / 물품지원 / 인적지원 / 프로그램 지원 / 기타 지원)으로 개편한다.

## 새 카테고리 구조
| 대분류 | 중분류 항목 | 설명 |
|---|---|---|
| 금전지원 | 장학금, 생활비, 의료비, 교육비, 교통비 | 생활비·교육비·의료비 등 비용을 지원하거나 대신 납부하는 경우 |
| 물품지원 | 생활물품, 교육물품, 의류·신발, 교복·체육복, 도시락지원, 안경 | 생활용품·학습용품·안경·도시락지원 등 실물 물품을 제공하는 경우 |
| 인적지원 | 학습멘토링, 상담, 동행, 통역 | 교사·멘토·상담사·의료인 등 인력이 직접 서비스를 제공하는 경우 |
| 프로그램 지원 | 방과후 돌봄, 체험학습, 캠프, 한국어교실, 부모교육 | 돌봄·교육·문화·체험 등 일정한 운영계획에 따라 서비스를 제공하는 경우 |
| 기타 지원 | 자유입력 | 금전, 물품, 인적, 프로그램 외 경우 입력 |

## TODO
- [x] `constants/resource.ts` — SERVICE_CATEGORY_OPTIONS 교체 + 카테고리 설명 상수 추가
- [x] `lib/welfareServiceItems.ts` — DEFAULT_ITEMS 교체, 구→신 카테고리 마이그레이션
- [x] `pages/studentDetail/common.tsx` — WelfareServiceCategoryGroup에 description 추가, 모달 설명 행 렌더링, title prop 추가, '기타 지원' 자유입력
- [x] `pages/RegionResourcePage.tsx` — 카테고리 필터 새 체계 반영, 구 카테고리명 Firestore 레코드는 필터 무관하게 항상 표시
- [x] `pages/WelfareServiceStatusPage.tsx` — 카테고리 목록 새 체계 반영 (SERVICE_CATEGORY_OPTIONS 동적 사용)
- [x] `pages/ResourceLinkagePage.tsx` — 교내·교외 서비스 지원 횟수 집계 새 카테고리 반영 (SERVICE_CATEGORY_OPTIONS 동적 사용)
- [x] `components/regionResource/RegionResourceCategoryModal.tsx` — description 행 렌더링, '기타 지원' 텍스트 입력, 카테고리 번호 제거
- [x] `components/regionResource/RegionResourceTable.tsx` — subCategoryOptions 타입에 description? 추가

## 미결 (추후 논의)
- 금전지원 열에 기존 `금액(환산금액)` 필드를 합칠지 여부 — 일단 보류
