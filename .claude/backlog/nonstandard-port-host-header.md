# 80/443 이외 포트로 접속하면 code-server 웹소켓이 403

작성 2026-12-07. 착수 전.

## 증상

`http://<host>:8080/`처럼 기본 포트가 아닌 주소로 열면 code-server 화면이 "An unexpected
error occurred ... websocket close with status code 1006"으로 끝난다. https(443)나 http(80)로
쓰는 평소 배포에서는 포트가 Host에 안 붙어서 드러나지 않는다. 태블릿을 `adb reverse
tcp:8080 tcp:80`으로 붙였을 때 발견.

## 원인 (실측)

- code-server는 웹소켓 업그레이드에서 Origin의 host:port와 요청 Host를 비교한다.
- 중간 nginx 두 곳이 `proxy_set_header Host $host`라서 포트가 떨어진다:
  - router-docker의 front door → caddy-default 경로 (`/run/nginx.generated.conf`에서 확인)
  - code-docker `config/nginx/nginx.default.conf`의 code-server `location /`
- 재현(호스트에서, router front door 127.0.0.1:80):
  Host·Origin `localhost:8080` → 403, `localhost` → 101. X-Forwarded-Host를 붙여도 403
  (어느 층도 넘기지 않음).

## 할 일

1. router-docker: front door에서 code-docker로 가는 경로의 Host를 `$http_host`로. 다른
   경로(router-manager, App Routes, exports)도 같은 문제가 있는지 같이 본다. 태그 → 핀 올림.
2. code-docker nginx `location /`(code-server)와 `/manager/`도 `$http_host`로. WebDAV
   location이 이미 같은 이유로 `$http_host`를 쓴다(주석 참고).
3. `$http_host`는 클라이언트가 보낸 값 그대로라 ALLOWED_HOSTS 검사가 포트를 떼고 비교하는지
   확인할 것 — 지금 검사는 `$host` 기준이므로 포트가 붙어도 통과/거부가 같아야 한다.
4. 테스트: 위 curl 재현이 101, 그리고 router front door를 다른 호스트 포트로 publish해서
   브라우저로 code-server·webmanager 터미널 웹소켓이 붙는지.
