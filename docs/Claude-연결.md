# Claude 연결

노벨메이커(캐릭터 스토리라인)에 쓴 인물 · 설정 · 카드 · 타임라인 · 위키를 **Claude 가 직접 읽고 정리하고, 아이디어를 앱에 제안**하게 해요.
API 키는 필요 없어요. 쓰고 있는 Claude 구독(Claude 데스크톱 · Claude Code · claude.ai)으로 연결해요.

- **잠긴 작품도 읽어요.** 작품 암호는 앱 화면을 잠그는 기능이라, Claude 연결로는 그대로 읽혀요.
- **내 글은 고치지 않아요.** Claude 의 제안은 `✦ Claude 제안` 포스트잇과 위키 `✦ Claude 정리` 묶음에만 들어가요.
  들어올 때 ⌘Z 한 번이면 그 묶음이 통째로 빠지고, 고르지 않은 제안 카드는 카드 무덤 규칙대로 사라져요.

---

## 1. 내 컴퓨터에서 (Claude 데스크톱) · 가장 쉬움

1. Claude 데스크톱 앱을 설치해요 (claude.ai/download).
2. 노벨메이커 → 설정 → **Claude** 탭 → **연결하기**.
3. Claude 데스크톱을 **완전히 껐다 켜요**. 입력창의 도구(🔨) 목록에 `novelmaker` 가 보이면 끝이에요.

이제 Claude 에게 이렇게 말하면 돼요.

> 노벨메이커의 ‘반지하 로맨스’에서 서하린 설정이랑 장면이 어긋나는 곳 찾아 줘

Claude 는 필요한 부분만 골라 읽어요 (작품이 커져도 괜찮아요).

| 도구 | 하는 일 |
|---|---|
| `list_works` | 작품 목록 (잠긴 · 보관한 작품 포함) |
| `get_overview` | 작품 개요: 인물 · 설정 요약, 화 목록, 위키 묶음, ★꼭 쓸 카드 |
| `get_entity` | 인물 · 설정 하나의 전부: 시트, 목표, 관계(양쪽), 위키 문서, 나오는 카드 |
| `get_timeline` | 화별 카드 · 화 메모 (화 범위로 좁히기) |
| `get_wiki` | 위키 목차 · 문서 본문 |
| `get_cards` | 아직 안 쓴 카드 · ★ · 무덤 · 분류별 · 인물별 |
| `search` | 시트 · 카드(갈래 포함) · 위키 · 화 메모에서 찾기 |
| `get_full_text` | 작품 전체 정리본 |
| `propose_cards` | 아이디어를 `Claude 제안` 포스트잇으로 넣기 |
| `propose_wiki` | 정리 문서를 위키 `✦ Claude 정리` 아래에 넣기 |

Claude 의 **프롬프트 메뉴**(＋ → novelmaker)에는 `설정 모순 찾기 · 다음 화 아이디어 · 무덤 살리기 · 인물 정리 · 위키 정리` 가 있어요.

**제안이 들어오는 때**: 앱이 켜져 있으면 몇 초 안에, 꺼져 있으면 다음에 그 작품을 열 때 들어와요.
글을 쓰는 중 · 대화상자가 열려 있을 때 · 작품이 잠겨 있을 때는 화면이 갑자기 바뀌지 않게 기다렸다가, 손을 멈추면(15초쯤) 들어와요.

**잘 안 될 때**
- 도구 목록에 `novelmaker` 가 없으면: Claude 데스크톱을 메뉴의 **끝내기**로 완전히 끄고 다시 켜요 (창만 닫으면 안 돼요).
- 맥에서 Claude 가 ‘문서’ · ‘iCloud Drive’ 접근을 물으면 **허용**해요. 거부해도 이 컴퓨터의 로컬 사본으로 읽지만, 다른 기기에서 막 고친 내용은 늦게 보일 수 있어요.
- Windows 에서 Microsoft Store 판 Claude 를 쓰면 설정 파일 위치가 달라 자동 연결이 안 될 수 있어요. 이때는 claude.ai 원격 커넥터(4번)를 써요.
- 앱을 다른 폴더로 옮겼으면: 앱을 한 번 켜면 저절로 다시 맞추고, Claude 데스크톱만 다시 켜면 돼요.

## 2. Claude Code 에서

설정 → Claude → **Claude Code · 명령 복사** → 터미널에 붙여넣어요. (`claude mcp add novelmaker …`)

## 3. 앱에서 Claude 부르기

어디서든 한 번에 불러요. 정해 둔 요청은 **누르면 바로** Claude 로 가요.

| 어디서 | 어떻게 |
|---|---|
| 위쪽 바 | **✦ 버튼** (검색 돋보기 옆) |
| 키보드 | **⌘J** (Windows: Ctrl+J). 고른 포스트잇이 있으면 그 카드로 |
| 인물 · 설정 목록 | **우클릭 → ✦ Claude 에게** → 이 인물 정리 · 장면 아이디어 · 설정 모순 찾기 … |
| 포스트잇 | **우클릭 → ✦ Claude 에게** → 이 카드 점검 · 이어질 장면 · 다른 갈래로 (여러 장 고르면 함께) |
| 메뉴(⋯) | Claude에게 물어보기… |

직접 적을 때는 물어보기 창에 쓰고 **⌘Enter** 로 보내요. 적던 글은 창을 닫아도 남아 있어요.
Claude 데스크톱에 연결돼 있으면 데스크톱 앱을 열고(요청은 복사돼 있으니 ⌘V), 아니면 claude.ai 를 요청이 채워진 채로 열어요.

## 4. claude.ai · 폰에서 (원격 커넥터)

웹 버전(Vercel)이 원격 MCP 서버도 같이 해요. 로그인은 **클라우드 동기화 계정**이에요.
처음 한 번만 아래를 해 두면 돼요.

1. **서버 제안함 표 만들기**: Supabase 대시보드 → SQL Editor → `storyline-app/supabase/schema.sql` 전체를 다시 붙여넣고 Run (여러 번 해도 괜찮아요).
2. **서버 비밀 넣기**: Vercel → 프로젝트 → Settings → Environment Variables → `MCP_SECRET` = 아무 긴 글자 (32자 이상 추천) → 다시 Deploy.
   로그인 코드를 암호화하는 데만 써요. 바꾸면 진행 중이던 로그인만 다시 하면 돼요.
3. **claude.ai 에 커넥터 추가**: 설정 창이 아니라 **사용자 지정(Customize) → 커넥터** 화면에서 해요 → 바로 가기: <https://claude.ai/customize/connectors>
   → **＋ 추가** → **사용자 지정 커넥터 추가** → 주소에 `https://<웹 주소>/api/mcp` → 계속 → 로그인 방식 OAuth → 추가
   - Team · Enterprise 요금제는 조직 관리자(Owner)만 추가할 수 있어요: 조직 설정 → 커넥터(<https://claude.ai/admin-settings/connectors>) → 추가 → Custom → Web. 그다음 각자 커넥터 화면에서 **연결**.
   - 무료 요금제는 사용자 지정 커넥터를 하나까지 쓸 수 있어요.
   - 대화에서 쓰기: 입력창 왼쪽 아래 **＋ → 커넥터** 에서 novelmaker 를 켜요.
   (앱의 설정 → Claude → claude.ai · 폰 칸에 웹 주소를 넣으면 이 주소를 복사할 수 있어요).
4. **연결** 을 누르면 노벨메이커 로그인 창이 떠요 → 클라우드 동기화 이메일 · 비밀번호.

- claude.ai 에서 넣은 제안은 서버 제안함에 들어갔다가, 앱이나 웹에서 **그 작품을 열어 두면** 1분쯤(앱을 뒤에 두면 5분쯤) 안에 `Claude 제안` 으로 들어와요 (클라우드 동기화 로그인 필요). 먼저 받은 기기 한 곳에만 들어가고, 동기화로 다른 기기에도 보여요.
- 원격 커넥터는 **서버에 올라간(동기화된) 작품**을 읽어요. 막 쓴 글은 동기화된 뒤에 보여요.
- 우리 서버는 로그인 정보를 저장하지 않아요. Claude 가 받은 로그인 표로는 그 계정의 작품만 읽고 쓸 수 있어요 (Supabase 줄 단위 보안).

## 5. 연결 없이 (정리본)

설정 → Claude → **정리본 .md** 로 작품 전체를 마크다운 한 편으로 뽑아 claude.ai **프로젝트 지식**에 올려도 돼요.
대신 최신 내용을 보려면 다시 뽑아야 하고, Claude 가 앱에 제안을 넣을 수는 없어요.

---

## 만든 구조 (개발용)

| 파일 | 역할 |
|---|---|
| `mcp/digest.js` | 작품 객체 → Claude 가 읽기 좋은 글 (앱 화면 · 내 컴퓨터 서버 · 원격 서버가 같이 씀) |
| `mcp/server.js` | MCP 도구 · 프롬프트 정의, JSON-RPC 처리 |
| `mcp/local.js` | 내 컴퓨터 서버 (stdio). 작품 파일은 읽기만, 제안은 `<앱 데이터>/claude-inbox/<작품 id>.jsonl` 에 |
| `claudeLink.js` | 앱(메인): Claude 데스크톱 설정에 등록 · 서버 파일 복사 · 제안함을 지금 작품에 넘김 |
| `src/features/claudeBridge.js` | 앱 화면: 제안 넣기 · 설정 Claude 탭 · 물어보기 |
| `mcp/remote.js` · `api/mcp.js` · `api/oauth.js` | 원격 서버(Vercel) · OAuth 2.1(PKCE) 로그인. 상태 없이 Supabase 로그인 표를 그대로 씀 |
| `supabase/schema.sql` 의 `sl_inbox` | 원격 제안함 |
| `test/claude.test.js` · `e2e/claude.e2e.js` | 테스트 |

Claude 데스크톱 등록 모양 (`claude_desktop_config.json`):

```json
{"mcpServers":{"novelmaker":{"command":"<앱 실행 파일>","args":["<앱 데이터>/claude-mcp/local.js","--data","<저장 폴더>","--mirror","<로컬 사본>","--inbox","<앱 데이터>/claude-inbox"],"env":{"ELECTRON_RUN_AS_NODE":"1"}}}}
```

앱 실행 파일을 Node 처럼 켜서(`ELECTRON_RUN_AS_NODE=1`) Node 를 따로 깔지 않아도 돼요. 앱을 옮기거나 업데이트하면 켤 때 저절로 다시 맞춰요.
