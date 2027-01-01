# 도구 · 스킬 · 받은 자료

인스타그램 저장 목록에서 앱 제작 자료만 추린 것. 2027-01-01 정리.
받은 글이 "2. 클로드 도구 10종 → 우선순위 3)"에서 끊겨 있어, 그 뒤는 비어 있음.

## 규칙
- 도구를 한꺼번에 설치하지 않음. 겹치는 것은 하나만 고름.
- 설치 전에 원본 저장소인지 확인하고, 후보와 이유를 먼저 보고해 허락을 받음.
- 디자인 레퍼런스는 레이아웃과 분위기만 참고함. 브랜드 · 문구 · 데이터는 복사하지 않음.

## UX 책 7권 (https://www.instagram.com/p/DhowzAzAHHj/)
스킬 이름은 `wondelai/skills` 저장소의 폴더 이름.

| 책 | 볼 것 | 스킬 |
|---|---|---|
| Don't Make Me Think | 생각하지 않아도 되는 명확한 화면 | `ux-heuristics` (닐슨 10원칙과 합본) |
| The Design of Everyday Things | 어포던스와 피드백이 분명한 조작 | `design-everyday-things` |
| On Web Typography | 읽기 쉬운 글자 위계 | `web-typography` |
| Microinteractions | 작은 상태 변화와 피드백 | `microinteractions` |
| Hooked | 습관 형성과 재방문 | `hooked-ux` |
| Lean UX | 가설을 세우고 빠르게 검증 | `lean-ux` |
| Sprint | 짧은 기간에 핵심 흐름 검증 | `design-sprint` |

## 클로드 도구 10종 (https://www.instagram.com/p/Dhc9pW-o-EW/)

| 순위 | 도구 | 쓰임 | 저장소 | 상태 |
|---|---|---|---|---|
| 1 | skills (/grill-me) | 만들기 전에 질문으로 요구사항 확정 | `mattpocock/skills` | 설치함 (`grill-me` · `grilling`) |
| 2 | karpathy-skills | 부탁한 부분만 정확히 수정 | `forrestchang/andrej-karpathy-skills` | 설치함 (`karpathy-guidelines`) |
| 2 | ponytail | 짧고 단순한 코드 | `DietrichGebert/ponytail` | 위와 겹쳐 뺌 |
| 3 | awesome-design-md | 디자인 시스템 문서 | `VoltAgent/awesome-design-md` | 설치 없이 읽기만 |
| 3 | taste-skill | 감각 있는 홈페이지 | `Leonxlnx/taste-skill` | 웹사이트용이라 뺌 |
| - | rea · ECC · orca · graphify · gstack | 구조 파악 · 스킬 묶음 · 여러 AI · 관계 지도 · 출시 전 점검 | 확인 안 함 | 보류 |

## 설치한 판
`.claude/skills/` 에 필요한 폴더만 복사함. 모두 글 문서이고 실행되는 코드는 없음. 저절로 새 판이 되지 않음.

- `wondelai/skills` b42b7c3 (MIT): UX 책 7권
- `mattpocock/skills` 558baad (MIT)
- `forrestchang/andrej-karpathy-skills` 2c60614 (스킬 머리말에 MIT로 적힘)

# 추가로 받은 자료 (같은 날)
"6. 글래스 효과와 작은 디테일"의 부동산 앱 항목 중간에서 끊겨 있음.

## 화면 만들 때 지킬 것
- 역할마다 스킬은 하나만. 많이 깔수록 서로 부딪힘.
- 보라색 그라데이션, 베이지색 아치처럼 AI가 만든 티가 나는 무늬는 쓰지 않음.
- **색은 60-30-10**: 배경 60, 주조색 30, 강조색 10. 강조색은 꼭 눌러야 할 것과 중요한 숫자에만. 어디에도 속하지 않는 색부터 뺌. (https://www.instagram.com/reel/Dg85wgpNxq9/)
- **유리 효과**: 굴절 · 깊이 · 색 분산 · 흐림 · 안쪽 그림자를 조합하되 아이콘과 핵심 패널에만. (https://www.instagram.com/p/DhTGA4pk2zv/)
- **부품은 이름으로 부름**: App Bar, Search Bar, Chip, Card, Badge, Divider, List Item, Avatar, FAB, Tab Bar, Progress, Skeleton. (https://www.instagram.com/p/DhfeX-Yn_tJ/)
- **AI도 사용자(AXO)**: AI가 혼자 할 일과 사람이 허락할 일을 나누고, 막히면 사람에게 넘김. 상태와 오류는 그림이 아니라 글자로. (https://www.instagram.com/reel/DhCtYOxpKii/)

## 디자인 작업 순서
1. 테마와 방향 정하기: frontend-design
2. 디자인 시스템과 색 · 글꼴: ui-ux-pro-max (앱 우선. 소개 페이지면 taste-skill 이나 hallmark 중 하나)
3. 만든 뒤 실제 브라우저 캡처로 확인: Playwright
4. 검수: web-design-guidelines · unslop
5. 움직임 다듬기: emil-design-eng

## 스킬 후보 (저장소 확인 전 · 설치 안 함)
- 디자인: hallmark, image-to-code, impeccable, Astryx(React 프로젝트 안에서만), 21st MCP(API 키가 필요하면 알림), Hairline
- 개발 · 기획: find-skills, skill-creator, superpowers 또는 ECC 중 하나, graphify / REA / understand-anything, gstack, claude-mem, GSD, mcp-builder, agent-browser
- 앱 홍보 영상을 만들 때만: youtube-agent-skill, explainer-video, claude-animation-skills, lemo-opuscar, hyperframes, ffmpeg-skill
- 사업 검증: 가상 손님 심사 (실제 고객 검증을 대신하지 않음)

출처: instagram.com 의 /p/DeOypKjgQ2B · /reel/DhfSqYchCYx · /reel/DcivgiNoW5V · /p/Ddk27iOnede · /p/Dg6cJ3vI2wv · /reel/DhfFB3fK11F · /reel/Dgjih7DRaZ- · /reel/DejRoExMkiC · /reel/Dg4S9nPv2DJ · /reel/Dghuk3Utdv2 · /reel/DhML0v6hZX6 · /reel/DhWqBASx81b
