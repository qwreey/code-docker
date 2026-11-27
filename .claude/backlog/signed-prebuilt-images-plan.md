# 서명된 사전 빌드 이미지 (GHCR) — 계획, 착수 전

작성 2026-11-23. 아래 "확인 필요"는 기억/추론이고 이 레포에서 실험하지 않았다. 착수하면
그것부터 작은 실험으로 확인할 것.

## 왜

- 배포마다 이미지를 처음부터 빌드한다. 가장 아픈 건 roblox-studio-docker(4.7GB, Arch
  패키지 다섯 벌, Wine/labwc/Xwayland 소스 빌드)로, 받는 양과 시간이 모두 가장 크다.
- `migrate.sh`가 `build --pull`이 된 뒤(2026-11-23)로는 Arch 베이스가 갱신될 때마다(대략
  주 1회) 모든 단계가 다시 돈다. 보안 갱신을 받으려면 필요한 대가지만 비싸다.
- 1단계(같은 날 적용, roblox-studio-docker): pacman 캐시 마운트, winex11.so를 릴리스
  자산으로 미리 빌드(`release-winex11.sh`). 이 문서는 그 다음 단계다.

## 현재 상황 (2026-11-27, 보류 중)

급하지 않아 잠시 멈춤. 다시 볼 때 여기서부터.

해결된 것(1단계, roblox-studio-docker `5937ed3`, **로컬 커밋만, push 안 됨**):
- pacman 단계 여섯 곳에 BuildKit 캐시 마운트. 실측: 캐시 없을 때 약 1.05GB/264초, 캐시
  있을 때 0B/213초. 예전 Dockerfile은 약 1.8GB를 받았다(시간은 미러 오류로 못 잼).
- winex11.so를 `winex11-prebuilt` 단계가 GitHub 릴리스에서 받아 sha256으로 확인.
  `WINEX11_SOURCE=build`로 예전처럼 소스 빌드. `release-winex11.sh`가 자산을 만든다.
- 측정 시 주의: `--no-cache`는 캐시 마운트도 버린다. `ARG BUST`로 재실행을 강제할 것.

남은 일(순서대로):
1. 소유자가 릴리스 게시 — 이 머신의 `gh`는 로그인 안 됨. 자산은
   `builds/roblox-studio-docker/winex11.so`(gitignore, sha256 `494142e6…4949f08`):
   `gh release create winex11-wine-11.19-cdf42b8f1f3a-123cbe43c822 ./winex11.so --repo qwreey/roblox-studio-docker --target main`
2. 자산 URL이 받아지고 sha256이 `ARG WINEX11_SHA256`과 같은지 확인
   (`.../releases/download/winex11-wine-11.19-cdf42b8f1f3a-123cbe43c822/winex11.so`).
3. 그 뒤에만 roblox-studio-docker push. **먼저 push하면 모든 배포의 다음 빌드가 실패한다.**
4. (선택) 일반 빌드 한 번으로 확인. 운영은 `./migrate.sh`(이제 `--pull`)로 반영.
5. Kombucha 핀이나 `winex11-grab-crossing.patch`를 바꾸면 태그가 바뀌므로
   `release-winex11.sh`를 다시 돌려 새 릴리스를 올린다(roblox CLAUDE.md "Moving the pin").

2단계(아래 전부)는 착수 전. 1단계를 운영에 반영한 뒤 빌드 시간을 다시 재고 필요하면 시작.

## 목표

1. 무거운 이미지는 노트북에서 한 번 빌드해 GHCR에 올리고, 배포는 받기만 한다.
2. 배포는 **소유자가 물리 키로 서명한 것만** 받는다. GHCR 계정/토큰이 털려도 서명 없는
   이미지는 운영에 들어가지 못해야 한다.
3. 배포별 override(`config/*.override.*`, `build.override.sh`)는 계속 동작한다.

## 범위

- **1차: roblox-studio-docker.** 효과가 가장 크고, 배포별 override가 거의 없다.
- 나중에 볼 것: code-docker는 **webmanager 레이어(Go/npm 빌드 결과)만** 미리 빌드하는
  안(소유자 지정 2026-11-23). Arch 베이스+패키지 쪽은 지금처럼 배포에서 `--pull` 빌드.
  router-docker의 router-manager/프론트엔드도 같은 모양이 될 수 있다.
- builds/의 나머지(chrome, firecrawl, trilium, blender)는 1차 결과를 보고 판단.

## 서명

현재 하드웨어 제약(메모리 `project_hardware-key-constraints`): Bio 키는 FIDO 전용(PIV/
OpenPGP 없음). 그래서:

| 안 | 매 서명 물리 확인 | 비고 |
|---|---|---|
| **A. `ssh-keygen -Y sign` + `ed25519-sk`(verify-required)** — 권장 | 예(지문) | 검증은 `ssh-keygen -Y verify` + allowed_signers. Sigstore 아님, 투명성 로그 없음 |
| B. cosign keyless(Fulcio/Rekor, GitHub OIDC) | 아니오(로그인 세션) | 인증서의 이메일이 공개 Rekor에 영구히 남음 |
| C. cosign + PIV 키 | 키 정책 따라 | PIV 지원 키가 생긴 뒤. 서명만 교체하면 되게 설계 |

- **서명 대상은 릴리스 매니페스트 하나**: 이 릴리스에 속한 이미지들의 `name@sha256:digest`
  목록 + 버전/날짜. 지문 성공률(약 30%)을 생각해 릴리스당 서명 1회.
- 서명 namespace(`-n`)는 용도 전용 문자열(예: `code-docker-release`)로, git 커밋 서명과
  섞이지 않게.
- 확인 필요: sk 키 서명이 `-Y verify`에서 하드웨어 없이 검증되는지(되는 것으로 기억),
  verify-required 플래그가 서명에 남아 검증 측에서 요구할 수 있는지.

## 배포 쪽 강제

Docker 자체엔 "서명된 것만 pull" 정책이 없다(Content Trust/Notary v1은 사실상 폐기, GHCR
미지원 — 확인 필요). 강제는 우리 경로에서:

1. `migrate.sh`(와 `ootb-extra.sh`)가 매니페스트와 서명을 받는다.
2. **신뢰 공개키는 호스트에 있다** — ootb가 한 번 심고 migrate는 덮어쓰지 않는다. 레포에
   두면 레포에 push할 수 있는 사람이 키도 바꾼다.
3. 검증 통과 시 compose가 쓰는 이미지 참조를 **digest로 고정**(`.env`의 예:
   `STUDIO_IMAGE=ghcr.io/qwreey/roblox-studio-docker@sha256:...`). digest는 내용 해시라
   받은 바이트가 곧 서명한 바이트다.
4. 검증 실패 시 기존 digest 유지 + 크게 경고(배포는 계속 돈다). 사람이 명시적으로
   `--build-locally` 같은 탈출구를 고르면 지금처럼 로컬 빌드.

## override 처리

- 서명된 이미지를 그대로 쓰지 않고 **얇은 로컬 레이어**: `FROM ${STUDIO_IMAGE}` + override
  COPY/`build.override.sh`. 로컬 파일로만 만들어지니 신뢰 경계는 지금과 같다.
- override가 없으면 이 레이어는 사실상 빈 레이어라 빌드가 즉시 끝난다.
- 확인 필요: roblox-studio-docker에 지금 배포별로 빌드 시점에 들어가는 게 무엇인지(빌드
  인자, `.env` 값) — 있으면 런타임으로 옮겨야 범용 이미지가 된다.

## 빌드/게시 (노트북)

- 스크립트 하나(`release-images.sh` 가칭): `build --pull` → GHCR push → digest 수집 →
  매니페스트 작성 → `ssh-keygen -Y sign`(지문) → 매니페스트+서명을 GitHub 릴리스 자산 또는
  OCI referrer(`oras attach`)로 게시.
- GHCR push 토큰은 노트북에만. 탈취돼도 서명이 없으면 배포에 못 들어간다는 게 이 설계의
  요점이므로, 토큰 보관 방식은 부차적.
- 공개 패키지로 둘지: 이미지에 비밀값이 구워지지 않는지 먼저 확인(지금 보기엔 비밀은 전부
  런타임 env). 공개면 배포가 토큰 없이 받는다.
- 확인 필요: GHCR 패키지가 레포 공개 여부를 따라가는지, 첫 push 후 수동 공개 전환이 필요한지.

## 트레이드오프

- 패키지 신선도: 지금은 배포가 빌드할 때 최신 Arch 패키지. 사전 빌드는 소유자가 마지막으로
  빌드·서명한 시점에 고정된다. 보안 갱신은 소유자가 재빌드해야 들어간다 — 주기(예: 주 1회,
  또는 nginx 같은 공지 때)를 정해야 한다.
- 대신 모든 배포가 같은 바이트를 돌린다(배포마다 다른 패키지 버전이 없어진다).
- 베이스가 바뀌면 레이어가 전부 바뀌어 압축 이미지 전체를 받는다. 그래도 패키지 다섯 벌
  다운로드 + 소스 빌드보다 빠를 것 — 1단계 뒤 실측해 비교.

## 착수 순서(제안)

1. 실험: sk 키 서명/검증, GHCR 공개 패키지 pull, `oras attach` 또는 릴리스 자산 중 게시 방식.
2. roblox-studio-docker: 빌드 시점 배포별 입력 조사 → 런타임으로 이동.
3. `release-images.sh` + 매니페스트 형식.
4. migrate/ootb 검증 경로 + 호스트 신뢰키 + digest 고정 + 실패 시 동작.
5. 테스트 스택에서 서명 없는/위조/다른 키 매니페스트가 거부되는지(부정 경로) 확인.
