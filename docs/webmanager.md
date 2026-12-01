# webmanager (관리자 패널)

80번 포트의 code-server 와 같은 origin, `/manager` 경로에 브라우저 관리자 패널이 함께 떠
있습니다 (Go 백엔드 + React 프론트엔드, `webmanager/` 폴더에서 개발됩니다) — 컨테이너 안
nginx가 `/manager`를 webmanager로 라우팅해줍니다(자세한 라우팅 규칙은
[build-customization.md](build-customization.md#nginxconf-단일-origin-라우팅-설정) 참고).
구현된 기능:

뒤로 가기는 휴대폰 앱의 하단 탭처럼 동작합니다. 어느 탭에서든 한 번 누르면 Supervisor 탭으로
돌아가고, Supervisor 탭에서 한 번 더 누르면 webmanager를 떠납니다. 다른 탭 링크로 바로 들어온
경우에도 Supervisor 탭을 한 번 거칩니다.

### Supervisor

supervisord 프로그램 목록 조회 및 start/stop/restart, 표준출력/표준에러 로그 확인.
프로그램별로 특정 컨트롤을 비활성화(설명 노트와 함께)할 수 있는 메타데이터 지원
([`supervisor-metadata.*.yaml`](build-customization.md#supervisor-metadatayaml-supervisor-탭-메타데이터) 참고 — `vector`는 기본적으로 로그
보기가 꺼져 있습니다), 프로그램의 PID를 루트로 한 자식 프로세스 트리 펼쳐보기

### SSH Keys

컨테이너로 들어오는/나가는 SSH 연결 전반을 다룹니다(git 전용이 아님 — 일반
ssh/scp 접속에도 그대로 적용). `/code/.ssh/authorized_keys` 목록 조회/추가/삭제,
기본 SSH 키(`~/.ssh/id_ed25519` — 별도 `Host` 설정이 없는 서버에 접속할 때 SSH가
자동으로 쓰는 키, 없으면 생성 버튼 노출 + 퍼블릭 키 복사), 호스트별 전용 SSH 키
(`~/.ssh/config`, ed25519 자동 생성), `~/.ssh/known_hosts` 관리, `~/.ssh/config`
원본 직접 편집(`ProxyJump`/`Port`/`Host *` 등 구조화 폼이 못 다루는 설정용, 저장 전
`ssh -G`로 문법 검증) — 이 원본 편집은 내용 자체가 민감할 수 있어 **읽기까지**
비밀번호 잠금이 걸립니다(다른 대부분의 읽기 전용 API와 다른 지점).

### Git Config

`/code/.gitconfig` 의 user.name/email, 커밋 사이닝(SSH 키 또는 GPG, GPG 키
자체 생성/조회/삭제 포함), HTTPS credential store (`~/.git-credentials`, 평문
저장), `git lfs install` 실행, 전역 gitignore(`core.excludesFile`이 가리키는
파일 원본 편집 — 저장소별 `.gitignore`가 아니라 모든 저장소에 적용되는 패턴),
`.gitconfig` 원본 직접 편집(저장 전 문법 검증)

"AI 커밋 trailer" 섹션은 에이전트가 붙이는 `Co-Authored-By: Claude ...
<noreply@anthropic.com>` trailer를 지정한 이름/이메일로 바꾸고, `Claude-Session:`
줄(세션 URL)을 지웁니다. 매칭은 표시 이름이 아니라 **이메일 도메인**으로 하므로 모델
이름이 바뀌어도 계속 동작하고, 모델 이름은 옵션에 따라 `qwreey-bot (Opus 5)`처럼 괄호로
남길 수 있습니다. 이름/이메일을 비우면 `user.name`/`user.email`로 폴백합니다. 기본은
꺼져 있으며, 실제 치환은 이미지가 심는 git 훅이 하고 webmanager는 설정만 씁니다
(`git config`의 `codedocker.aitrailer.*`) — 자세한 건
[빌드 커스터마이징](build-customization.md#prepare-commit-msgsh--commit-msgsh-ai-커밋-trailer-치환)
참고. `core.hooksPath`가 이 이미지 훅 폴더를 가리키고 있지 않으면 훅이 돌지 않으므로
섹션 상단에 경고가 뜹니다.

### Dev Proxy

`router` 컨테이너 안 `caddy-adapter`가 관리하는 `.caddy` 항목(expose) 조회/추가/삭제 —
이 탭 자체는 router의 `/router/` 페이지를 iframe으로 그대로 embed한 것입니다
(`ROUTER_MANAGER_HOSTS`가 비어 있으면 기본값인 같은 origin의 `/router/`를, 설정돼
있으면 그 전용 도메인을 cross-origin으로 embed — webmanager는 이제
`@code-docker/router-frontend`를 빌드 의존성으로 갖지 않습니다. 자세한 내용은
[router.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/router.md#보안-공유-origin과-전용-도메인router_manager_hosts) 참고). 이름(내부
식별자, 파일명 + Caddyfile matcher 토큰으로만 쓰임)과 host(실제로 노출할 전체 도메인,
예: `dev.example.com`이나 `*.staging.example.com`)로 먼저 expose를 만들고, 그 아래에
라우트(매치 path, target `host:port`, strip prefix, 리버스프록시 path, `route`/`handle`
매칭 방식, 라우트별 인증 요구)를 원하는 만큼 추가하는 구조화 폼입니다. 공유 base
도메인은 없으므로 expose마다 완전히 다른 도메인을 쓸 수 있습니다. 목록에는 host, 라우트
수, 인증 요구 여부(전체 라우트가 요구하면 "요구", 일부만이면 "부분", 없으면 "없음")가
표시되고, 행을 펼치면 그 expose의 라우트 목록이 같은 화면 아래에 나타납니다(다이얼로그
아님) — 라우트 추가/편집만 별도 다이얼로그로 열립니다. 저장 시 `caddy adapt`로 검증 후
`caddy reload`로 무중단 반영합니다(검증 실패 시 반영 없이 에러만 표시). 폼이 못 다루는
케이스는 같은 화면에서 `.caddy` 파일 자체를 원본 편집할 수 있습니다(간단한 텍스트 영역 —
webmanager의 다른 곳에서 쓰는 CodeMirror 에디터는 아닙니다). 자세한 내용은
[dev 서버 노출 문서](https://github.com/qwreey/router-docker/blob/HEAD/docs/dev-proxy.md)를 확인하세요.

### App Routes

Dev Proxy와 같은 위치(`router` 컨테이너 안 `caddy-adapter`)에서 관리되는, Host
헤더와 무관한 경로 기반(`/app/<이름>/...`) 리버스 프록시 항목 조회/추가/삭제 —
이 탭도 Dev Proxy와 같은 방식(router의 `/router/` 페이지를 iframe으로 embed)으로
보여줍니다. Dev Proxy와 달리 host 필드가 없고 이름과
target(`host:port`) 두 값만으로 앱 하나를 등록합니다 — 경로 모양이
`/app/<이름>/*` 하나로 고정이라 path/strip prefix/매칭 방식 같은 필드 자체가
없습니다. 최초 부팅 시 `code → code-docker:80` 앱이 자동 생성되고, 지우거나
바꾸면 다시 생성되지 않습니다. 자세한 내용은 [app-routes.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/app-routes.md)를
확인하세요.

### VNC

router에 붙어 있는 GUI 컨테이너의 화면을 브라우저에서 바로 보고 조작하는
탭 — 이 탭도 Dev Proxy와 같은 방식(router의 `/router/` 페이지를 iframe으로
embed)으로 보여줍니다. 대상마다 두 가지 뷰어 백엔드 중 하나를 고릅니다.
기본값인 `rfb`는 router-manager 자신이 noVNC 뷰어를 서비스하면서 대상의
**raw RFB 포트**(보통 `5900`)에 직접 브리지하므로 App Route가 전혀 생기지
않고, 대상은 VNC만 말하면 됩니다. `novnc`는 이전 방식 그대로 — 대상이 띄운
웹 VNC 포트(noVNC/websockify, 보통 `6080`)를 위 App Routes 항목으로 등록해
리버스 프록시합니다(router의 Caddy가 HTTP/WebSocket만 중계할 수 있기
때문입니다). 탭은 터미널처럼 화면을 꽉 채우고, 목록에서 "열기"를 누르면
대상이 탭으로 열립니다 — 여러 대상을 동시에 열어 두고 오갈 수 있고, 탭을
닫으면 연결이 끊깁니다. **webmanager의 다른 메뉴로 갔다 와도 연결은 유지**되고
(VNC 탭을 한 번 열면 숨겨 둔 채 살려 둡니다), 보고 있는 대상은 주소의
`?target=<이름>`에 남아서 새로고침·북마크하면 그 대상이 다시 열립니다.
네이티브 VNC 클라이언트로 붙고 싶다면 대신 아래 Net 관리 탭의 Forwards를
쓰세요. 대상마다 지금 붙어 있는 클라이언트 수가 배지로 뜨고, 펼치면 IP/브라우저/접속
시각과 함께 개별 "끊기" 버튼이 있습니다 — 어느 기기에서 켜놨는지 몰라 화면 크기가
서로 밀리는 상황을 정리하기 위한 것입니다. **router를 거친 연결만 보입니다**(대상의
RFB 포트에 직접 붙은 네이티브 클라이언트는 여기 안 잡힙니다). 자세한 내용은 [vnc.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/vnc.md)를 확인하세요.

### Tailscale

Dev Proxy와 같은 방식(router의 `/router/` 페이지를 iframe으로 embed)으로,
tailscale의 전역 설정(SOCKS 주소/재시도 간격)·forwards·publish 추가/삭제와
로그인 시작/취소, 상태(내 정보/피어 목록) 조회를 이 탭에서 전부 할 수 있습니다.
tailscale 데몬 자체는 router 컨테이너에서 돌고, webmanager는 router-manager API를
호출할 뿐입니다. 자세한 내용은 [router.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/router.md#tailscale)를 확인하세요.

### DNS

Dev Proxy/Tailscale과 같은 방식(router의 `/router/` 페이지를 iframe으로 embed)으로,
router 컨테이너의 dnsmasq가 쓰는 DNS 콘텐츠 블록리스트·MagicDNS 스타일 커스텀
호스트(호스트이름→실제 IP)·리졸버(`auto`: 컨테이너 자체 `/etc/resolv.conf` 사용,
`custom`: 고정 업스트림 목록)를 관리합니다. 블록리스트는 소스별(hosts 형식 파일
하나당 하나)로 커스텀 소스 추가/삭제가 가능하고, 기본 내장 소스(builtin)는 이미지가
갱신될 때 해시 비교로 업데이트 여부(추가/삭제된 호스트 diff 샘플 포함)를 보여주고
반영(pull)하거나 무시(ignore)할 수 있습니다. `dig` 스타일 DNS 조회 도구도 이 탭에
포함되어 있습니다. 자세한 내용은 [router.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/router.md)와
[egress-netgate.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/egress-netgate.md)를 확인하세요.

### Net 관리

Dev Proxy/Tailscale과 같은 방식(iframe embed)으로, netgate의 아웃바운드 CIDR
allow/block 규칙(순서 있는 first-match-wins 목록)과 인바운드 포트포워딩 항목을
조회/추가/삭제/순서변경합니다. 같은 탭에 **대역폭 제한** 카드도 있습니다 - 이
라우터가 내보내는 전체 트래픽에 대한 하드 리밋(`total_mbps`)과 code-docker/dind 등
컨테이너별 독립적인 하드 리밋(`services[]`)을 `tc` 기반으로 적용해, 네트워크 소진
공격을 막습니다. 변경 사항은 파일에 저장되는 즉시(별도 재시작 없이) router의
`netgate-firewall`/`netgate-shaping` 프로그램이 30초 주기로 다시 읽어 반영합니다.
자세한 내용은 [egress-netgate.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/egress-netgate.md)를 확인하세요.

### tinyauth

Dev Proxy/Tailscale과 같은 방식(iframe embed)으로, Dev Proxy/App Routes 개별
라우트의 "인증 요구"를 처리하는 tinyauth의 로그인 사용자 목록을 조회/추가/삭제하고
비밀번호를 변경합니다(`TINYAUTH_AUTH_USERS` 환경변수로 인프라 차원에서 고정한
경우 읽기 전용 안내로 대체됩니다). 사용자 추가/삭제/비밀번호 변경 시 router의
`tinyauth` 프로그램이 자동으로 재시작되어 바로 반영됩니다. 자세한 내용은
[router.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/router.md#tinyauth)를 확인하세요.

### Router 설정

Dev Proxy/Tailscale과 같은 방식(iframe embed)으로, router-manager 자신의 관리 API
비밀번호 설정/변경과 `ROUTER_MANAGER_HOSTS` 전용 도메인 설정 현황(읽기 전용 표시)을
보여줍니다 - router의 `/router/` 페이지를 직접 열었을 때의 "설정" 탭과 동일한
화면입니다. 이전에는 webmanager 쪽에는 router 비밀번호 미설정 경고 배너만 있고 실제
설정 화면 자체는 router를 직접 열어야만 접근할 수 있었는데, 다른 탭들과 마찬가지로
이제 webmanager 안에서도 바로 설정할 수 있습니다. 자세한 내용은
[router.md](https://github.com/qwreey/router-docker/blob/HEAD/docs/router.md#router-manager-자체-인증)를 확인하세요.

### Logs

프로그램별 구조화 로그를 앱/레벨/시간 범위(존재하는 로그 기준으로 자동
clamp됨)로 필터링해서 조회, 커서 기반 페이지네이션, 실시간 새로고침(신규 항목 누적)
(아래 [구조화 로그(vector)](#구조화-로그-vector) 참고), 앱별 로그 전체 삭제(확인
다이얼로그 필수) — 로그에 시크릿이 노출될 수 있어 이 탭 전체가 비밀번호
게이트 대상입니다([비밀번호 게이트](webmanager-config.md#비밀번호-게이트) 참고)

### Task Manager

(구 "Processes") "성능"/"프로세스" 두 서브탭. 성능 탭은 호스트 전체
기준 코어별 CPU 사용률 히트맵, 메모리 구성요소별 분해(컨테이너는 프로그램/캐시/커널·공유
메모리/여유, 호스트는 사용/캐시·버퍼/여유를 나란히), 가능하면 클럭/온도, 최근 10분
히스토리 그래프. 컨테이너 메모리의 퍼센트와 그래프는 **실사용**(페이지 캐시 중 비활성 부분을
뺀 값, `docker stats`와 같은 기준)입니다 — cgroup의 `memory.current`는 커널이 상한에 닿을
때까지 비우지 않는 캐시까지 세서, 파일을 많이 읽은 컨테이너는 여유가 있어도 100% 가까이로
보이기 때문입니다. 캐시를 포함한 값은 옆에 따로 표시됩니다.
프로세스 탭은 리스트/트리 뷰 전환, 상태 필터, 이름/커맨드 퍼지 검색(일치 부분
강조), 페이지네이션, 리스닝 포트별 점유 프로세스 조회/종료(SIGTERM/SIGKILL) —
`btop`을 안 열어도 다 됩니다

### Claude Code

설치 여부 감지 및 설치 버튼(mise로 최신 버전 설치), 브라우저 안에서 바로 진행하는
로그인 흐름. 아직 이 컨테이너에서 `claude`를 한 번도 온보딩한 적이 없다면 실제
`claude` CLI를 그대로 터미널로 띄워서(xterm.js) 테마 선택부터 로그인까지 화면
안내를 따라가는 방식이 기본으로 뜹니다 — 헤드리스로 `claude auth login`만 돌리면
로그인 자체는 되지만 code-server 통합 터미널에서 맨 `claude`를 쳤을 때 온보딩이
끝났다는 표시가 안 남아 첫 실행 화면이 계속 다시 뜨는 문제가 있었기 때문입니다.
온보딩을 마친 상태에서는 이 터미널 없이도 링크만 열고 코드만 붙여넣는 간단한
브라우저 로그인이 기본으로 뜨고, 필요하면 "고급" 옵션으로 터미널 로그인도 계속 쓸
수 있습니다. 온보딩은 한 번으로 끝나지 않습니다. `claude` 안에서 `/logout`을
실행하면 온보딩 완료 표시도 함께 지워지고(패널의 로그아웃 버튼인
`claude auth logout`은 지우지 않음), 로그인 도중 창이 끊겨 마지막 화면까지 못 가도
그대로 남습니다. 이렇게 "로그인은 됐는데 온보딩은 안 끝난" 상태면 로그인 상태
카드에 경고와 "온보딩으로 다시 로그인" 버튼이 뜹니다. 브라우저 로그인만 다시
해서는 복구되지 않고, 터미널 온보딩을 마지막 화면까지 끝내야 합니다. 터미널 로그인 중 코드를 복사하러 탭을 옮겨
연결이 끊겨도 서버 쪽 로그인은 계속 살아 있어서, 돌아오면 같은 화면에 다시
붙습니다(시작부터 최대 10분). mise로 관리 중인 버전이 최신인지 확인해서
업데이트하는 버튼과 확인 끄기 옵션(기기 상관없이 서버에 저장), 사용 통계(총 세션/
오늘·이번 주/최장 세션, 월간 히트맵, 주간 그래프, 모델별 토큰 사용량), 설치된
Skills/Plugins 목록, 이 인스턴스에서 진행된 대화 세션 로그 뷰어(`CLAUDE_CONFIG_DIR/projects/*/*.jsonl`의
목록/축약 채팅뷰 — 이 서브탭만 Terminal/Files/Logs와 동급으로 비밀번호 게이트
대상), 관리 서브탭에서 `settings.json` 원본 편집과 로그아웃 버튼(`claude auth
logout`) 제공

### Code Extensions

[`recommendations.*.yaml`](build-customization.md#recommendationsyaml-추천-목록)이 담은 추천 code-server
익스텐션 목록을 카테고리별로 접었다 펼치며 보고 설치, 이미 설치된 익스텐션 전체
목록(기본 접힘, 삭제 가능), 추천 목록 표시 여부 토글(기기별 저장) — 설치/삭제
직후엔 mise 탭과 같은 "지금 재시작" 배너가 뜹니다

맨 위 "URL로 설치" 칸에 VS Code 마켓플레이스 주소(`marketplace.visualstudio.com/items?itemName=...`),
open-vsx 주소(`open-vsx.org/extension/...`) 또는 `publisher.name` id를 붙여넣고 "확인"을 누르면
open-vsx에서 같은 익스텐션을 찾아 설치 버튼을 보여줍니다(code-server는 open-vsx에서만
설치합니다). open-vsx에 없으면 그렇다고 알려주고, 원할 때만 마켓플레이스에서 `.vsix`를
직접 받아 설치하는 방법을 제안합니다 — 출처와 크기 상한(200MB)을 보여주는 확인창에서 동의해야만
받으며, 받은 파일이 요청한 익스텐션의 올바른 패키지인지 확인한 뒤 설치합니다. 마켓플레이스
이용 약관상 회색지대라 기본 동작이 아니고, 이렇게 설치한 익스텐션은 code-server가 업데이트를
찾지 못합니다. 비밀번호 게이트를 켰다면 설치 때 잠금 해제가 필요하고, 외부 접속을 막아 둔
환경이면 `open-vsx.org`(vsix 폴백은 `marketplace.visualstudio.com`)에 닿아야 합니다.

### Projects

`$HOME/Projects`(`user-init`이 매 부팅마다 없으면 자동으로 만듭니다) 아래
프로젝트별 용량, `node_modules`/`target` 등
재생성 가능한 폴더 브레이크다운, 오래된 프로젝트 표시, 최근 편집순 정렬, 프로젝트별
mise 사용 도구 목록, code-server로 바로 열기(같은 origin이면 자동으로 알아내고,
`WEBMANAGER_CODE_SERVER_URL`을 설정하면 그 값을 우선함), 재생성 가능한 폴더
단위 삭제(확인 다이얼로그 필수)와 프로젝트 폴더 자체의 완전 삭제(비밀번호 게이트,
프로젝트 이름을 직접 입력해야 하는 확인 다이얼로그), 프로젝트를 클릭하면 열리는
상세 시트에 git 상태 패널(staged/changed/untracked/behind/ahead/diverged/
stashed/conflicts 요약, 커밋 로그/diff/리모트/브랜치/태그 조회 — 읽기 전용,
게이트 없음), git worktree 목록/삭제(목록 조회는 게이트 없음, 삭제는 비밀번호
게이트 + 확인 다이얼로그), 그 프로젝트를 건드린 Claude Code 대화 세션 기록(Claude
Code 탭의 세션 로그 뷰어를 그대로 재사용 — 마찬가지로 비밀번호 게이트 대상), Claude
Code 자동 메모리 뷰어(`CLAUDE_CONFIG_DIR/projects/<slug>/memory/` — 마찬가지로
비밀번호 게이트 대상, 기본 접힘), 그 프로젝트 아래 현재 열려 있는 Terminal 세션 목록(거기서
바로 해당 세션으로 이동 가능 — 개요 바로 아래, 기본 펼침)이 함께 표시됩니다. 세션
기록의 각 항목에는 "터미널에서 이어하기" 버튼이 있어, 그 대화의 작업 디렉터리에서
`claude --resume <id>`가 이미 실행된 터미널 탭이 바로 열립니다(Claude Code 탭의 대화
로그에서도 동일). "git clone으로 새 프로젝트"
다이얼로그로 URL을 붙여넣어 백그라운드에서 clone하고 완료되면 자동으로 목록에
반영되는 것도 가능합니다(비밀번호 게이트). URL은 `http://`, `https://`,
`git://`, `ssh://`와 scp 형식(`user@host:path`)만 받습니다 — `ext::`/`fd::`
같은 git remote helper는 사실상 "이 명령을 실행하라"는 뜻이고 `file://`나 로컬
경로는 파일 매니저의 울타리 밖을 읽는 통로라, 둘 다 거부합니다(git 쪽에도
`GIT_ALLOW_PROTOCOL`로 같은 목록을 박아둡니다)

git 패널은 비밀번호 없이 열리고 root로 git을 돌리므로, 저장소 설정이 지정한 명령은
실행하지 않습니다(fsmonitor, 외부 diff·textconv, 서명 검사용 gpg, 저장소 자체 훅,
git-lfs 표준 명령이 아닌 clean/smudge 필터). 그 때문에 보이는 차이가 셋 있습니다.

- git-crypt처럼 다른 필터를 쓰는 저장소에서는 내용이 그대로인데 손만 댄 파일이
  changed로 보일 수 있고, diff도 필터를 거치지 않은 내용으로 나옵니다.
- 하위 모듈은 가리키는 커밋이 바뀐 것만 세고, 하위 모듈 안의 커밋하지 않은 변경은
  세지 않습니다.
- diff는 2 MiB에서 잘리고 화면에 그렇게 표시됩니다. 전체는 터미널에서 보세요.

### mise

추천 도구 목록을 카테고리별로 접었다 펼치며(기본 접힘) 보고 설치
(`mise use -g`), 전역으로 설치된 도구 목록/삭제(설정에서만 제거하고 바이너리는
남겨두는 비활성화/재활성화 토글 포함), 환경변수 미리보기(`mise env`), 도구
검색(`mise registry --json`)과 원격 버전 목록(`mise ls-remote --json`) 조회 후
설치 — 전역 도구를 바꾼 뒤 code-server에 반영하려면 재시작이 필요한데, 설치/삭제
직후 이 탭(과 Code Extensions/Claude Code 탭)에 뜨는 "지금 재시작" 배너로 바로
할 수 있고, 탭을 이동했다 돌아와도 재시작 필요 여부가 계속 표시됩니다

### Fonts

ttf/otf/woff/woff2 폰트를 직접 업로드하거나 추천 목록(Victor Mono, BlexMono Nerd
Font Mono, kuskhan/jetendard 등)에서 Extensions/mise 탭과 동일한 클릭 설치 방식으로
설치 — family별 아코디언 목록에서 조회/삭제. jetendard만 컨테이너 첫 부팅 시
기본으로 자동 설치되고(`SEED_DEFAULT_FONTS`로 끌 수 있음), 그 외 추천 폰트는 전부
직접 클릭해서 설치해야 합니다. 설치한 폰트는 webmanager 자신과 code-server 양쪽에
`@font-face`로 로드되지만 code-server 쪽엔 강제 적용이 없어 `editor.fontFamily`/
`terminal.integrated.fontFamily`에 이름을 직접 입력해야 하고(안내문+복사 버튼
제공), webmanager 자신의 Terminal 탭 폰트만 이 탭에서 선택하면 바로 적용됩니다

### Terminal

브라우저에서 바로 여는 쉘(xterm.js + WebSocket) — code-server 자체가
죽었을 때의 최소 복구 수단이자, code-server 세션과 무관하게 dev 서버를 잠깐 띄워두는
용도. 이름 붙은 영속 세션을 여러 개 열어두고 탭으로 전환할 수 있고(이름 변경도
가능), 유휴 상태로 일정 시간 방치되면 자동 정리됩니다(고정한 세션은 예외 — 탭 바에서는 닫을
수 없고, 홈 탭 목록에서 확인을 거쳐 닫습니다). 동시에 띄울 수 있는 세션은 기본
32개이고(`WEBMANAGER_TERMINAL_MAX_SESSIONS`), 넘으면 새 세션만 거부하고 그 이유를
보여 줍니다 — 있는 세션에 다시 붙는 건 그대로 됩니다. 글자는 기본으로 GPU(WebGL)로 칸마다 그려서, Windows처럼 브라우저의
글자 배치가 칸 폭에서 조금씩 어긋나는 환경에서도 Claude Code 패널 같은 테두리 선이 맞습니다
(터미널 설정 > 렌더링에서 기기별로 끌 수 있고, WebGL이 없으면 자동으로 기존 방식). 항상 열려
있는 홈 탭에서 시작 위치/실행 명령을 저장하는 프로파일을 만들어두고 거기서 새
세션을 바로 시작할 수 있습니다(카드형 목록, 드래그앤드롭 순서 변경). 각 세션의
실시간 cwd가 홈 화면/탭 툴팁에 표시되고, 거기서 바로 해당 프로젝트 정보를 다이얼로그로
띄울 수 있습니다 — 터미널을 보던 화면을 벗어나지 않게 탭 이동이 아니라 그 자리에 뜨며,
Projects 탭 상세 시트와 같은 패널들(열린 세션/Git/워크트리/세션 기록/메모리)을 그대로
재사용합니다. 다시 스캔·삭제 같은 관리 동작은 빠져 있고, 필요하면 헤더의
"Projects 탭에서 열기"로 넘어갑니다(Projects 탭 상세 시트에도 반대로 그 프로젝트 아래
열린 세션 목록이 뜹니다).
모바일에서도 쓸 수 있게 Esc/Ctrl/Alt/Shift/Tab/방향키 온스크린 버튼(커스터마이징
가능)과 색상 테마(프리셋 10개 + 사용자 정의), 폰트 선택(Fonts 탭) 지원.
`claude`/`vim`/`htop`처럼 화면 전체를 쓰는 앱(대체 화면 버퍼) 안에서는 터치 스크롤이
터미널 화면을 움직이는 대신 앱에 전달할 스크롤 입력(앱이 마우스를 켜뒀으면 휠 보고,
아니면 위/아래 키)으로 바뀝니다 — 데스크탑에서 휠을 굴렸을 때와 같은 동작이고, 일반
셸 화면에서는 그대로 스크롤됩니다. 설정 패널의 "모바일 입력 · 스크롤 (실험적)"에서 끌
수 있습니다.

한 손가락 드래그가 무엇을 할지는 터미널 상단의 **터치 모드**(스크롤 / 마우스 / 선택)로
고릅니다(터치 기기에서만 보입니다). `마우스`는 드래그를 진짜 마우스 입력으로 앱에
전달하고(tmux 창 선택, vim/htop 마우스 모드, claude의 클릭형 프롬프트), `선택`은
드래그로 텍스트를 선택합니다 — 선택이 생기면 상단에 "복사" 버튼이 뜹니다. 모바일에는
Ctrl+C도 쓸 만한 네이티브 선택도 없어서, 이게 터미널 내용을 복사하는 경로입니다.
두 모드 모두 **터치한 지점부터** 선택·드래그가 시작되고, 움직이지 않고 **꾹 누르고 있으면**
짧은 진동과 함께 그 자리에서 드래그가 시작됩니다. 터치 모드는 손가락에만 적용됩니다 —
태블릿에 연결한 마우스는 어느 모드에서든 데스크톱처럼 드래그·선택·휠이 그대로 동작합니다
(브라우저가 마우스라고 알려 주는 경우. OS가 마우스를 손가락으로 바꿔 보내는 기기는 구분할 수
없고, 입력 디버그 로그의 `pointerdown` 줄로 어느 쪽인지 확인할 수 있습니다).

터치 기기에서 키보드는 하단 컨트롤 바 왼쪽에 고정된 **키보드 토글**이 정합니다. 긴 출력을
읽으려고 스크롤할 때마다 키보드가 올라오던 문제 때문에 기본은 꺼짐이고, 기기마다 기억합니다.

- **켜짐**(버튼 강조): 켜는 순간 키보드가 열리고, 이후 터미널을 탭하면 열립니다(뒤로 가기로
  내린 뒤에도). 닫는 건 뒤로 가기나 키보드의 내리기 키로 자유롭게 합니다. 스크롤·드래그 중에는
  열리지 않습니다.
- **꺼짐**: 끄는 순간 키보드가 닫히고, 무엇을 눌러도 다시 열리지 않습니다. 키보드 커버 같은
  물리 키보드로 칠 때도 켜 두어야 입력이 들어갑니다.

설정에서 컨트롤 바를 숨기면 토글 없이 예전처럼 탭으로 키보드가 열립니다.

https로 열었고 브라우저가 클립보드 읽기를 지원하면 키보드 토글 옆에 **붙여넣기 버튼**이
생깁니다(처음 누를 때 클립보드 권한을 묻습니다). 이때는 길게 누르기·우클릭에 뜨던 시스템
"붙여넣기 / 모두 선택" 메뉴가 뜨지 않습니다. http에서는 버튼이 없고 그 메뉴가 붙여넣기
경로로 남습니다.

`스크롤` 모드에서 빠르게 튕기면 손을 뗀 뒤에도 **관성으로 계속 스크롤**되다가 서서히
멈춥니다(다시 터치하면 그 자리에서 멈춤). vim(`mouse=a`)·tmux처럼 마우스를 켠 전체 화면
앱에서도 관성이 휠 스크롤로 이어지고, 마우스를 켜지 않은 전체 화면 앱에는 일부러 붙지
않습니다 — 그쪽은 스크롤이 방향키 입력이라 손을 뗀 뒤에도 방향키가 계속 들어가기
때문입니다. 설정 패널에서 끌 수 있습니다.

모바일 가상 키보드는 예측 입력 때문에 터미널과 잘 맞지 않고, 기기/키보드 앱마다
증상이 달라서 설정 패널에서 **입력 방식 세 가지** 중에 고를 수 있습니다.
기본값인 **새 입력 필드**는 입력을 숨겨진 필드에 쌓아두고 이미 보낸 내용과의 차이만
전송해서, 키보드가 이미 확정한 문장을 다시 흘려보내도 중복 입력이 생기지 않게 합니다.
한글은 **치는 동안 조합 과정이 그대로 보이고**(`ㅇ`→`아`→`안`), 조합 중 백스페이스는
자모 단위, 완성된 글자는 글자 단위로 지워집니다. 키보드가 아직 조합 중인 부분에는 밑줄과
옅은 배경이 깔리므로, 백스페이스가 자모를 뺄지 글자를 지울지 미리 알 수 있습니다.
키보드가 열려 있는 동안에는 커서도 데스크톱처럼 꽉 찬 모양으로 보입니다. 같은 패널의 "띄어쓰기마다 입력 필드를 다시
포커스"(기본 켬)는 단어가 끝날 때 키보드의 자동완성 연관을 끊습니다 — 기기에 따라 띄어쓰기마다
키보드가 깜빡이면 끄세요. **비밀번호 필드**는 예측 입력을 확실히 끄는 대신 한글이
자모로 쪼개지고, **끔**은 xterm 기본 동작입니다. 그래도 이상하면 같은 패널의
"입력 디버그 표시"를 켜세요. 입력 이벤트와 실제로 보낸 바이트, 화면 크기 변경, 관성
스크롤 판단이 터미널 위에 찍히고, 오버레이의 **복사** 버튼으로 기기·브라우저 정보와 함께
텍스트로 가져갈 수 있습니다(평문 http라 클립보드 복사가 막히면 전체가 선택된 칸이 대신 뜹니다).

태블릿에 물리 키보드(키보드 커버 등)를 붙여 쓸 때도 방향키·Home/End·Tab·Esc·F키·Ctrl/Alt 조합이
터미널로 그대로 들어갑니다(Ctrl+V는 붙여넣기로 남겨둡니다).

터미널 위에서 Ctrl+휠(트랙패드는 핀치)을 굴리면 페이지 대신 터미널 글자만 확대/축소됩니다 —
확대/축소 버튼과 같은 값이라 기기별로 저장됩니다. Ctrl+Backspace는 VS Code 터미널처럼
앞 단어 하나를 지웁니다(`^W`를 보냄).

하단 컨트롤 바의 버튼은 **이미 열려 있는 키보드를 유지만** 하고 닫힌 키보드를 열지는
않습니다 — 확대/축소만 하려는데 키보드가 올라오는 일이 없습니다. 키보드를 열고 닫아 터미널
크기가 바뀌면 vim·claude 같은 전체 화면 앱은 크기가 자리 잡은 뒤 한 번 더 다시 그려집니다.

모바일에서는 터미널 탭에 한해 앱 상단 바가 사라지고 그 햄버거 메뉴가 "Terminal" 왼쪽에
붙습니다. 키보드가 올라온 상태에서 세로 공간을 한 줄만큼 더 벌기 위한 것입니다.

지금 보고 있는 세션은 주소(`?session=...`)에 담기므로, 새로고침해도 같은 세션으로
돌아오고 북마크도 됩니다. 그 세션이 이미 사라졌으면 새로 만들지 않고 홈 탭으로
돌아갑니다.
세션에 다시 붙을 때는 스크롤백을 되감기 전에, 그 세션이 지금 걸어둔 터미널 상태를 먼저
복원합니다 — 대체 화면 버퍼, 괄호 붙여넣기, 마우스 보고, 커서 표시/모양, 커서키·키패드
모드, 스크롤 영역(DECSTBM), 문자셋 지정(박스 그리기), 키 수정자 리소스 등. 스크롤백
버퍼는 고정 크기라(`WEBMANAGER_TERMINAL_SESSION_SCROLLBACK_BYTES`) 앱이 뜰 때 딱
한 번 내보내는 이 설정들은 금방 밀려나 버리고, 앱은 화면을 다시 그릴 뿐 설정을 다시
내보내지 않기 때문에 그것만 보고 있으면 앱은 멀쩡히 그려지는데 브라우저 쪽 상태만 다른
곳에 있게 됩니다. 색(팔레트/전경·배경)과 창 제목은 일부러 복원하지 않습니다 — 고장이
아니라 보기의 문제이고, `attach`가 쓰는 사용자의 진짜 터미널에서는 detach할 때 원래
값으로 되돌릴 방법이 없기 때문입니다.
반대로 클립보드 복사(OSC 52)는 스크롤백에 **남기지 않습니다**. 이것만은 화면을 그리는
시퀀스가 아니라 동작이라, 그대로 두면 다시 붙을 때마다 그 복사가 한 번 더 실행되면서
지금 클립보드에 있는 내용을 예전 것으로 덮어씁니다 — 탭 A에서 복사하고, 탭 B에서 복사한
뒤, 다시 A로 돌아오면 A에서 복사했던 게 되돌아오는 식입니다. 실시간 출력은 그대로이므로
복사 자체는 평소대로 동작하고, 화면에 보이는 것도 달라지지 않습니다.
여기서 돌고 있는 세션에는 브라우저 밖(ssh, code-server 통합 터미널)에서도
`attach <이름>`으로 붙을 수 있습니다 —
[터미널 세션에 밖에서 붙기](index.md#터미널-세션에-밖에서-붙기-attach) 참고

#### code-server 안에서 쓰기 (내장 확장)

code-server에는 webmanager 확장이 기본으로 깔려 있어서, webmanager 터미널(과 다른
모든 탭)을 code-server 창 안에 바로 띄울 수 있습니다. code-server 자체 통합 터미널에서
`attach`하는 것과 달리 복사·스크롤·테마가 webmanager 터미널 그대로입니다.

- **에디터 탭**:
  - 커맨드 팔레트 `webmanager: Open Terminal Session…` / `…to the Side…`로 엽니다.
  - 에디터를 분할해 터미널 두 개를 나란히 놓을 수 있습니다.
  - 새 세션은 마지막으로 본 에디터 파일이 속한 워크스페이스 폴더에서 시작합니다. 폴더가 여럿인 워크스페이스에서는 폴더를 고르게 하고, 그 폴더를 맨 위에 "현재 에디터의 폴더"로 표시합니다. 바닥 패널의 터미널 홈에서 "새 세션"을 눌러도 똑같이 동작합니다.
  - 탐색기에서 폴더를 우클릭하면 `Open in webmanager Terminal`(에디터 탭) / `…(Panel)`(바닥 패널)로 그 폴더에서 새 세션을 엽니다. 통합 터미널의 "Open in Integrated Terminal"처럼 어느 폴더든(파일이면 그 파일의 폴더) 되고, 여러 개를 골라 두면 하나씩 엽니다.
  - `webmanager: Open webmanager Tab…`으로는 Files, VNC, Logs 같은 다른 탭도 에디터 탭으로 열립니다.
  - VNC는 터미널처럼 **대상마다 에디터 탭 하나**입니다. `webmanager: Open VNC…`(바닥 패널은 `…in Panel…`)에서 대상을 고르면 그 대상의 화면만 담은 탭이 뜨고, 탭 제목은 대상에 설정된 이름입니다. 이미 열린 대상을 다시 고르면 그 탭으로 이동할 뿐 연결을 하나 더 만들지 않습니다. 같은 목록의 **대상 목록**은 추가·편집·접속자 관리용 뷰이고, 거기서 "열기"를 눌러도 대상이 각자의 탭으로 열립니다. "새 창"은 그 대상의 에디터 탭을 닫아 연결을 넘긴 뒤 브라우저 새 창으로 엽니다(웹뷰 안에서는 팝업이 막혀 있어서 확장이 대신 엽니다). 확장은 router의 API에 직접 닿지 못해서 대상 목록을 뷰가 알려 준 것으로 기억합니다 — 처음 한 번은 목록이 비어 있을 수 있고, 그때는 **대상 목록**을 열면 채워집니다.
- **바닥 패널**:
  - `…in Panel…` 명령을 쓰면 바닥 패널의 **WEBMANAGER** 탭에 뜹니다. 터미널은 네 개까지, 다른 탭은 두 개까지입니다.
  - 터미널 뷰 제목 줄의 `+`(`webmanager: New Terminal Session in Panel`)는 세션을 고르지 않고 바로 새 세션을 다음 빈 칸에 엽니다. 빈 칸이 없으면 바꿀 칸을 묻습니다.
  - 패널이 바닥에 있으면 나란히 놓이고(예: `antigravity`와 `claude`를 한 프로젝트에서 동시에), 각 뷰는 사이드바로 끌어다 옮길 수 있습니다.
  - 패널에 연결된 칸이 하나도 없으면 첫 칸에 터미널 홈이 떠서, 저장해 둔 프로파일을 바로 띄울 수 있습니다. 다른 칸이 있을 때 첫 칸을 닫으면 홈으로 남지 않고 사라집니다.
- **고정**: code-server 안에서 새로 만든 세션은 고정된 채로 시작해서, 브라우저를 닫고 한참 뒤에 돌아와도 30분 유휴 정리에 지워지지 않습니다. 탭이나 패널 칸을 닫아도 세션은 남습니다 — 더 쓰지 않을 세션은 터미널 홈 목록에서 닫으세요(고정된 세션은 확인을 한 번 더 묻습니다). 고정을 푼 세션은 다시 만들어질 때도 풀린 채로 둡니다.
- **복원**:
  - 브라우저를 새로고침해도 같은 세션으로 다시 붙습니다.
  - 그사이 세션이 사라졌으면(30분 유휴 정리, webmanager 재시작) 같은 이름으로 마지막 위치에서 새로 엽니다.
  - `exit`로 셸을 끝낸 경우에만 "세션이 종료되었습니다" 카드가 뜨고, 거기서 다시 시작하거나 닫을 수 있습니다.
- **같은 세션은 창 하나에 한 번만 열립니다.** 이미 열린 세션을 다시 고르면 그 뷰로 이동합니다.
- **URL·커밋 열기**(브라우저와 code-server 뷰 모두): 터미널 출력의 URL을 Ctrl(맥은 Cmd)+클릭하면 새 탭으로 열리고, 커밋 해시(`git log --oneline`의 `2ab4c9b` 등)를 Ctrl+클릭하면 세션이 있는 프로젝트의 정보 창이 그 커밋의 변경 내용이 펼쳐진 채로 열립니다. 해시 링크는 세션이 알려진 프로젝트 폴더 안에 있을 때만 생깁니다.
- **파일 열기**: 터미널 출력의 파일 경로를 Ctrl(맥은 Cmd)+클릭하면 code-server 에디터에서 열립니다. `src/foo.ts:12:5`, `foo.py(12,5)`처럼 줄·칸이 붙어 있으면 그 위치로 가고, 상대 경로는 세션의 현재 디렉터리 기준입니다. 해당 파일이 없으면 그 글자를 넣은 Quick Open(Ctrl+P)이 열리고, 디렉터리는 탐색기에서 보여 줍니다.
- **테마·지문·잠그기**: 뷰는 기본으로 VS Code 테마(라이트/다크)를 따라갑니다. 고정하려면 명령 팔레트의 `webmanager: Theme…`(설정 `webmanager.theme`)를 씁니다. 사이드바에 있던 지문 기기 관리와 잠그기는 뷰의 `…` 메뉴와 명령 팔레트(`webmanager: Fingerprint Unlock Devices…`, `webmanager: Lock Now`)에 있습니다.
- **다른 탭으로 전환**: 에디터 탭과 바닥 패널의 탭 뷰(터미널 외)는 제목 줄의 목록 아이콘(`Switch webmanager Tab…`)으로 같은 자리에서 다른 webmanager 탭으로 바꿉니다. 에디터 탭은 터미널 세션으로도 바꿀 수 있고, 터미널 뷰는 `Change Session…`으로 세션을 바꿉니다.
- **이름 변경·고정·브라우저에서 열기·다시 불러오기**: 패널 뷰는 제목 줄 `…` 메뉴, 에디터 탭은 제목 줄 메뉴와 커맨드 팔레트에서 합니다. 고정과 글자 확대/축소(하단 컨트롤 바가 꺼져 있을 때)는 터미널 상단 바에도 버튼이 있습니다. 터미널을 브라우저에서 열면 뷰는 닫힙니다(한 세션을 두 곳에서 보면 크기가 서로 싸우기 때문).
- **단축키**:
  - 터미널에 포커스가 있을 때도 `Ctrl+Shift+P`/`F1`(팔레트), ``Ctrl+` ``(패널 토글), `Ctrl+PgUp/PgDn`(에디터 전환), `Ctrl+1~3`(에디터 그룹), `Ctrl+Shift+E`(탐색기)는 VS Code로 넘어갑니다.
  - `Ctrl+P`/`Ctrl+J`/`Ctrl+B` 등은 셸이 씁니다.
  - 목록은 설정 `webmanager.passthroughKeys`에서 바꿉니다(물리 키 기준, 예: `ctrl+shift+p` — 수식키 순서는 상관없음).
- 새 창이 필요한 링크(Claude 로그인, open-vsx 등)와 "code로 열기"는 확장이 대신 엽니다. 임베드된 화면 안에서는 새 창을 직접 열 수 없기 때문입니다.
- 한 뷰에서 [비밀번호 게이트](#비밀번호-게이트)를 풀면 다른 뷰와 브라우저 탭도 같이 풀립니다.

주의:
- code-server를 **HTTPS(또는 localhost)**로 열어야 합니다. 평문 http의 LAN 주소에서는 VS Code 웹뷰 자체가 뜨지 않습니다(확장이 경고 알림을 띄웁니다).
- 숨겨진 터미널·VNC 뷰도 연결을 유지합니다. 뷰마다 webmanager 한 벌이 떠 있는 셈이라 많이 열수록 브라우저 메모리를 씁니다. 설정 `webmanager.retainContextWhenHidden`으로 바꿀 수 있습니다.

확장은 이미지 빌드 때 함께 만들어지고, code-server가 시작될 때마다 이미지에 든 빌드로
맞춰집니다(설치·업데이트·다운그레이드, Extensions 화면에서 지워도 다음 시작 때 다시
깔림). 끄려면 `.env`에 `CODE_WEBMANAGER_EXTENSION=false`를 두세요 — 지워지고 다시
깔리지 않습니다.

### Files

컨테이너 전체 파일시스템을 code-server가 지금 열어둔 프로젝트 폴더에 국한되지 않고
브라우징 — 처음엔 홈(`/code`, `WEBMANAGER_FILES_HOME`)에서 열리고 맨 앞의 "루트"로
올라갈 수 있습니다(범위는 `WEBMANAGER_FILES_ROOT`, 기본 `/`) — 업로드/다운로드/삭제/이동/복사/이름변경/폴더
생성/멀티선택, 텍스트 파일은 바로 편집(CodeMirror), 권한/생성·수정 시각 정보 패널

편집기는 전체 화면으로 열리고, 상단에 **줄바꿈 토글**이 있습니다(기기별로 저장됨) —
md처럼 긴 줄을 가로 스크롤 없이 읽기 위한 것입니다.

지금 보고 있는 폴더는 주소(`?path=...`)에 담기므로 새로고침/북마크가 됩니다.
Projects 탭의 프로젝트 상세도 마찬가지입니다(`?project=...`).

터미널 탭의 "파일 브라우저에서 열기"는 탭을 옮기지 않고 **현재 화면 위에 전체 화면
오버레이**로 뜹니다 — 에이전트가 써둔 파일을 확인하러 갔다가 터미널로 돌아오는 왕복이
없어집니다. 계속 볼 거면 오버레이 안의 "탭으로 열기"로 넘어가면 됩니다.

### File share (WebDAV)

홈(`/code`)을 WebDAV로 내보내, 다른 기기의 파일 탐색기에서 네트워크
드라이브처럼 마운트할 수 있게 합니다. 켜기/사용자명/비밀번호 생성이 전부 이 탭에
있고, 기본은 꺼짐이며 비밀번호가 없으면 켜도 아무것도 서빙하지 않습니다.

비밀번호는 webmanager 게이트와 **분리**돼 있습니다 — WebDAV 클라이언트는 SSO
리다이렉트를 못 타서 이 경로를 바깥 forward-auth에서 빼야만 하고, 그러면 이
비밀번호가 유일한 방어선이 되기 때문입니다. 이 탭은 조회까지 통째로 게이트
대상입니다(사용자명이 그 비밀번호의 나머지 절반이므로).

GET으로 내려받는 파일은 항상 `Content-Disposition: attachment`로 응답해, 업로드된
`.html`/`.svg` 파일이 code-server/webmanager와 같은 origin에서 브라우저에 그대로
렌더링되는 걸 막습니다(WebDAV 클라이언트는 이 헤더를 보지 않으므로 실사용엔
영향 없음).

노출 방법(전용 호스트네임 권장 — 경로 기반 변형은 origin을 공유합니다)과
기기별 마운트 방법은 [tips/webdav.md](tips/webdav.md) 참고.

### Docker/dind 관리

[Docker in Docker](tips/dind.md) 안의 컨테이너/이미지 목록과 로그 조회(비게이트),
시작/정지/삭제(전부 확인 다이얼로그 필수 + 비밀번호 게이트 대상), `docker inspect`
상세 조회(마찬가지로 게이트 — `Config.Env`에 평문 시크릿이 노출될 수 있어 목록/로그
조회와 달리 잠급니다)

### Sessions (열린 세션)

어느 code-server 브라우저 탭이 현재 연결되어 있고 어느 폴더를 열어뒀는지 보여줍니다.
브라우저가 자체 발급한 UUID로 30초마다 heartbeat를 보내는 방식으로 동작하며
(code-server가 `auth: none`이라 별도 인증 토큰을 붙일 수 없어 heartbeat 전송
자체는 게이트하지 않습니다), 목록 조회는 Terminal/Files/Logs와 동급으로 탭
전체가 비밀번호 게이트 대상입니다.

### Providers (붙인 프로젝트의 페이지)

`EXTRA_INCLUDE`로 붙인 사이드 프로젝트가 자기 관리 페이지를 내주면(예:
code-docker-chrome의 포트 포워딩 관리), 사이드바 맨 아래 **Providers** 묶음에 그
프로젝트가 정한 이름으로 탭이 생깁니다. 붙인 프로젝트가 없으면 이 묶음 자체가
보이지 않습니다. 기본 탭들과 따로 두는 이유는, 이 탭들은 webmanager 기능이 아니라
붙인 프로젝트의 것이고 그 프로젝트를 떼면 같이 사라지기 때문입니다(그래서 드래그
순서 저장에도 들어가지 않습니다). 탭 전체가 비밀번호 게이트 대상이고, 설정 방법은
[webmanager-config.md#프로바이더-페이지](webmanager-config.md#프로바이더-페이지-webmanager_provider_)
참고.

---

git-lfs 는 `config/build/build.default.sh`에 포함되어 기본으로 설치됩니다(패키지 설치만 —
저장소별 `git lfs install`은 위 Git Config 탭에서 직접 실행).

## 비밀번호 게이트

webmanager는 자체 비밀번호 게이트를 지원합니다(선택 사항, 기본은 꺼짐) — 원칙은
**조회(읽기)는 그대로 열어두고, 변경(쓰기)만 게이트**이며, Terminal/파일 탭/Logs/
Sessions/File share/Providers 탭/Supervisor의 프로그램별 로그 조회, Claude Code 탭 안의 대화 세션
로그 서브탭(Projects 탭 상세 시트에서 프로젝트로 필터링해 재사용하는 곳 포함)은 조회까지
통째로 게이트됩니다. 켜는 방법
(해시 생성, `WEBMANAGER_AUTH_PASSWORD_HASH` 설정)과 전체 동작 방식은
[webmanager-config.md#비밀번호-게이트](webmanager-config.md#비밀번호-게이트)를
확인하세요.

한 번 비밀번호로 푼 기기는 **지문(또는 Face ID·기기 PIN)으로 잠금 해제**하도록 등록할 수
있습니다(HTTPS에서만) — [지문으로 잠금 해제](webmanager-config.md#지문으로-잠금-해제-webauthn).

## 구조화 로그 (vector)

각 supervisord program의 표준출력은 이제 `/var/log/<프로그램명>/stdout.log` 로 실제 파일에
회전(rotate)되어 남으며, [vector](https://vector.dev)가 이 파일들을 tail 하여
`[프로그램명] ...` 형태로 라벨링해서 컨테이너 stdout으로 다시 흘려보냅니다 — 따라서
`docker compose logs` 로도 이제 어느 program의 로그인지 구분됩니다([`vector.*.toml`](build-customization.md#vectortoml-vector-로그-파이프라인-설정)
참고). webmanager의 로그 뷰어(Logs 페이지)도 vector가 함께 쓰는 구조화 로그
(`/code/.local/share/code-docker/vector/logs/*.jsonl`)를 읽어 실제 데이터를 보여줍니다(이전엔 목업 데이터였습니다).

## 보안: 자체 로그인 없음

> **주의: webmanager 는 자체 로그인 화면이 없습니다.** code-server 와 같은 80번 포트,
> `/manager` 경로를 공유하므로 앞단 리버스 프록시의 forward-auth 하나가 둘 다 보호합니다
> — 프록시 설정 없이 80번 포트를 그대로 인터넷에 노출하면 안 됩니다 (README의
> [보안 (로그인)](index.md#보안-로그인) 절과 동일한 방식으로 프록시를
> 구성하세요). SSH 키/git credential 파일을 직접 다루는 기능이라 code-server 의
> `auth: none` 보다 더 신중한 접근 통제가 필요합니다. **특히 Terminal(브라우저에서
> 곧바로 root 쉘)과 파일(임의 파일시스템 read/write/delete) 탭은 webmanager 안에서
> 가장 강한 권한을 가진 기능**이라 [webmanager-config.md의 비밀번호
> 게이트](webmanager-config.md#비밀번호-게이트)(`WEBMANAGER_AUTH_PASSWORD_HASH`,
> 기본은 꺼짐)를 함께 설정하는 걸 강력히 권장합니다.

nginx는 `/manager/`에 `X-Frame-Options: SAMEORIGIN`을 붙여, 다른 origin이 이
로그인 없는 관리 화면을 `<iframe>`으로 감싸 클릭재킹하는 걸 막습니다 —
code-server 자신이 같은 origin에서 `/manager/`를 iframe으로 여는 launcher
(webmanager-launcher 코드패치)는 그대로 동작합니다. `X-Content-Type-Options:
nosniff`는 이 nginx가 서빙/프록시하는 모든 응답에 전역으로 붙습니다.
webmanager 화면 자체에는 스크립트를 자기 파일에서만 받도록 하는 CSP가 붙습니다
(`script-src 'self'`; 이유는 `webmanager/backend/static.go`의 `spaCSP` 주석).
provider 페이지는 그 프로젝트 자신의 정책을 따릅니다.
