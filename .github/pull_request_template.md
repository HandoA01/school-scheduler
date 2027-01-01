## 어떤 기능인가요?


## 무엇을 구현했나요?
- 

## TODOS
- 

## 참고할 만한 자료/기타사항


---
### 디자인 규격 체크 (docs/05-design-system.md)
- [ ] 화면은 `src/components/ui` 공용 부품으로 만들었다 (PageTitle, TitleBar, Card, SectionCard, FieldRow, Tabs, Badge, StatTile, ActionButton)
- [ ] 제목 앞 파란 세로바는 `<TitleBar>제목</TitleBar>`로만 그렸다 (직접 그리거나 크기를 바꾸지 않음)
- [ ] 페이지 첫 흰 박스에 marginTop을 주지 않았다 (PageTitle이 16px을 정함)
- [ ] `npm run check:design` 통과 (PR을 올리면 자동으로도 돌아감)
