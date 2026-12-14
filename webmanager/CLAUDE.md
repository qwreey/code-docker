# webmanager

Scoped guidance for anyone (human or agent) working under `webmanager/`. Read
`plan.md` first — it's kept short (current status + a linked TODO table only).
Each feature's full design/history lives in `webmanager/.claude/` — only open
the one you're actually about to touch, not all of them. Files directly under
`webmanager/.claude/` (no subfolder) are actionable work items only; done
features, user-QA-pending features, joint-research-needed features,
feedback logs, and cross-cutting context docs each live in their own
subfolder (`archive/`, `qa-request/`, `research/`, `feedback/`, `base/`) —
`webmanager/.claude/README.md` is the index and explains the split.

## Priority order

**Already implemented** — Supervisor (responsive log dialog/bottom-sheet,
per-program capability metadata that can disable start/stop/restart/logs with
an explanatory note — `vector`'s log button is disabled this way, per-program
PID-tree expand reusing the Processes tab's tree utility), an SSH Keys tab
(`components/SshKeys/`) covering every SSH-level concern shared by any
ssh/scp connection, not just git (`authorized_keys` list, a default SSH
identity key — `SSH_DEFAULT_KEY_PATH`, `~/.ssh/id_ed25519` — with
generate-if-missing + public-key copy, per-host `~/.ssh/config` entries with
auto-generated ed25519 keys, `known_hosts` management, and raw
`~/.ssh/config` editing gated on reads too, not just writes, since it can
carry `ProxyJump`/usernames/internal hostnames — validated via `ssh -F <tmp>
-G <placeholder>` before saving, mirroring `.gitconfig`'s `git config -f
<tmp> -l` validation, see `internal/gitconfig/sshconfigraw.go`; these last
four used to live under the Git Config tab but moved here since none of them
are actually git-specific), a Git Config tab (name/email, SSH+GPG signing,
HTTPS credentials, git-lfs install, raw `.gitconfig` editing) — a Tailscale tab
also lives here (forwards/publish CRUD, status, login trigger), and a DNS tab
(blocklist sources, MagicDNS-style custom hosts, resolver override — see root
`CLAUDE.md`'s "DNS management"), Net 관리(netgate outbound/forwards/bandwidth
shaping - see root `CLAUDE.md`'s "netgate (egress lockdown)"), tinyauth (user
CRUD), and Router 설정 (router-manager's own auth setup/change, plus a
read-only `ROUTER_MANAGER_HOSTS` status display - the same "설정" tab
router's own standalone `/router/` page defaults to) — seven tabs total,
added in that order as router grew new feature areas — the same way, but
none of them are
webmanager's own feature: each always `<iframe>`-embeds router's own
`/router/` page (`components/RouterEmbed/RouterFrame.tsx`), pointed at the
same-origin `/router/` path by default or, when `ROUTER_MANAGER_HOSTS` is
configured, a cross-origin `<iframe>` into that dedicated domain instead (see
router-docker's own `docs/router.md`'s "보안: 공유 origin과 전용 도메인" —
`dev/router-docker/docs/router.md` locally, after `./dev-clone.sh`) — both cases are an
iframe, there is no same-origin direct-render fallback anymore. As of the
2026-08-08 decoupling (router-docker's own `CLAUDE.md`, `.claude/archive/router-frontend-decouple-plan-done.md`)
webmanager's frontend has zero `@code-docker/router-frontend` dependency at
all — the handful of generic UI primitives it still needs (`ErrorBanner`/
`Sheet`/`Skeleton`) are hand-duplicated locally instead of imported from that
package. webmanager's own `internal/tailscale` backend
package (config CRUD, status,
login) was fully deleted when tailscale moved to the router container
(router-docker, was the `router/` submodule until 2026-09-28) —
see router-docker's own `CLAUDE.md` and `docs/router.md#tailscale` for the current
design. Logs (real vector-backed data, time-range filter + cursor
pagination, sticky filters with an internally-scrolling table, live mode that
appends instead of replacing), a "작업 관리자" (Task Manager) tab — renamed
from "Processes" — split into 성능/프로세스 sub-tabs (host-wide per-core CPU
heatmap, host-physical memory breakdown alongside cgroup used/limit,
best-effort clock/temperature; process list+tree dual view, status filter,
fuzzy search with match highlighting, client-side DOM pagination), Claude Code
status tab M1+M2+M3, Docker/dind management M1+M2+M3 (container/image
list + log tail, `internal/dind` CLI shell-out; start/stop/remove with
mandatory confirm dialogs, password-gated; a password-gated `docker inspect`
detail view — the only gated read among list/logs/inspect, since
`Config.Env` can expose plaintext secrets), a per-top-level-
directory container disk breakdown in Task Manager (`internal/diskusage`,
`du`-based, cached + explicit-trigger-only like the Projects scan), code-server extension recommend/install (categorized,
collapsible, installed-list section, an open-vsx "더 보기" link, a
show/hide-recommendations toggle persisted in localStorage), Projects tab
phase 1, mise management (same collapsible/toggle treatment as extensions,
defaults inverted — mise categories start collapsed) plus a tool-search
dialog (`Mise/ToolSearchDialog.tsx` — `GET /api/mise/registry/search`, a
6h-TTL in-memory cache over `mise registry --json`'s ~1000 entries, explicit
search-button/Enter trigger rather than debounce-as-you-type, min 2-char
query; each result offers a quick one-click `latest` install or "버전 보기"
into a scrollable/filterable `mise ls-remote --json` version picker,
deliberately uncached since even a cold call is sub-second) and a shared
top-level `Mise/JobDialog.tsx` wrapper so every mise-tab job action
(recommend install, search install, delete, deactivate, reactivate)
presents through the same pinned-near-top modal instead of `JobPanel`
rendering inline — `.claude/archive/mise-search-plan-done.md`,
ClaudeCode.tsx's own `JobPanel` usage deliberately
untouched since it already has its own full-tab overlay, web terminal M1+M2
(ephemeral PTY session, on-screen mobile controls with sticky modifiers,
customizable keybindings, 10 built-in + custom color themes, named
persistent sessions with a real tab bar/pin-toggle backed by
`internal/termsession`, keyboard-aware mobile layout, edge-to-edge
theme-matched surface; three selectable mobile input paths —
`TerminalInputMode` `native`/`password`/**`diff`**, the last being the
default and the only one that survives a Samsung keyboard. Device-verified
2026-09-14 after eight real-phone round-trips; the full chronological record
(later rounds correct earlier diagnoses) is
`.claude/archive/terminal-mobile-input-touch-plan-done.md`. What `diff` rests
on, each point learned from a device log rather than guessed:
a hidden `<textarea>` accumulates the word and only the common-prefix diff
against what was already sent goes to the PTY, so a keyboard re-emitting text
it already committed produces no bytes (every earlier design truncated the
field per keystroke, which is why re-emissions looked like new text);
composition is forwarded live — ㅇ→아→안 goes out as "ㅇ", "\x7f아", "\x7f안" —
because Samsung composes a whole word and waiting for compositionend showed
nothing until the space bar; the field must copy xterm's own helper-textarea
box at the cursor cell with `pointer-events: none`, because a 0x0 off-screen
field makes the Android IME commit every jamo separately; the caret is pinned
to the end after each commit and on every focus, and `readValue()` repairs
the keyboard inserting before the leading anchor space (which otherwise leaked
out as a phantom trailing space); the field resets on Enter, blur, a word
boundary (and blur→refocuses there, `refocusOnWord`, default on), a length
cap and page resume, never an idle timer, since the accumulated value *is*
the duplication protection. An opt-in debug overlay with a copy button logs
input events, sent bytes, resizes, focus redirects and momentum decisions —
that copied log is what finally ended the guessing.
A `touchMode` selector (`scroll`/`mouse`/`select`) replays a one-finger drag
(or a 350ms press-and-hold) as synthetic mouse events on `.xterm-screen`. Two
non-obvious requirements there: synthetic events carry `detail: 1`, because
xterm's selection service only anchors a selection for a click count of
exactly one and a constructed MouseEvent defaults to 0; and `shiftKey` is set
only when the app has mouse tracking on (then xterm's selection service is
disabled, shift merely passes its force-selection gate, and `detail: 1` still
anchors under the finger) — with tracking off, shift takes xterm's "extend the
old anchor" branch instead. `touchend` cancels compatibility mouse events
after a drag, since their late mousedown would otherwise wipe the selection.
xterm focuses its textarea on mousedown and — because Android's
`navigator.platform` contains "Linux" — on every selection refresh
(`onLinuxMouseSelection`). `textarea.focus` is shadowed on touch devices, in
every input mode, and what a tap does follows `keyboardPolicy`: while the
control bar shows, its left-pinned keyboard toggle decides — on opens the
keyboard on a tap (blur-then-focus, so it also comes back after Back left the
field focused), off never opens it and blurs whatever gets focus. Switching is
what makes it deterministic, since no browser reports whether the keyboard is
up: on always opens, off always closes. With the bar hidden, taps open it as
before, with the redirect suppressed during and just after drags and momentum.
Beside the toggle, a paste button exists only where `navigator.clipboard.readText`
does (secure context); there, xterm's right-click/long-press handling — which
parks its textarea 20px square on top of the pointer until the cursor next
moves, an invisible text field on Android — is stopped in the capture phase.
Focus reports (DEC 1004, which Claude Code enables) follow the page's focus,
not xterm's textarea: the redirect bounces focus textarea → field on every
click, and xterm's own reports turned each click into `ESC[I ESC[O` + press,
so the application got every click right after being told the terminal had
lost focus — with that the only byte difference, Claude Code clicks failed
whenever the control bar was hidden. Focus-in goes out ahead of the press
that brings the user back. Momentum
scrolling applies to the viewport and to apps with mouse tracking on (wheel
reports), never to an alternate-screen app without tracking (wheel becomes
arrow keys). Once a row-count change settles, full-screen apps get a one-row
repaint nudge, same trick as the backend's `nudgeRepaint` — vim was measured
to redraw correctly from a single SIGWINCH in a real PTY, yet its mode line
could stay missing on the device after a keyboard resize. Control-bar buttons
go through `keepFocus`, which refocuses only when the field already has focus
*and* the keyboard looks open, so a closed keyboard is never forced open.
"Looks open" is a visualViewport inset *or* innerHeight dropping below the
tallest seen at that width (`useKeyboardInset`'s `layoutLoss`): with
`interactive-widget=resizes-content`, Chrome on Android shrinks the layout
viewport and the inset stays 0 with the keyboard up. Because focus sits on the
field, xterm would draw its hollow unfocused cursor forever, so while the field
has focus `cursorInactiveStyle` mirrors the focused shape (tracking DECSCUSR
itself), and text still being composed is marked by `compositionMark.ts` —
underlined in place when live composition already echoed it, a box at the
cursor otherwise. Keys that produce no text — arrows, Home/End, Tab, Escape, F-keys, Ctrl/Alt chords — from a physical keyboard on a touch device are replayed onto xterm's own textarea with `keyCode` shadowed (xterm's `evaluateKeyboardEvent` switches on it), since focus sits on the workaround field and those keys otherwise never reached the PTY; an unconsumed arrow was even taken by the browser's spatial navigation and moved focus onto the session tabs. On the Terminal tab the app's own
`.mobile-topbar` is hidden and its hamburger is adopted into
`.terminal-topbar`, reclaiming ~3.6rem of the height a phone keyboard makes
scarce), a Font Manager tab (`internal/fonts` — upload/list/
edit/delete ttf/otf/woff/woff2, `GET /api/fonts/css` generates `@font-face`
rules fresh per request, loaded by webmanager's own `index.html` via a
static `<link>` and by code-server via a new code-patch file,
`config/code/code-patch/fonts.default.css`, whose own content never changes
— it's just `@import url("/manager/api/fonts/css")`, so the existing
hash-tracked code-patch seeding needs no changes at all. code-server itself
gets no forced-application override: it already supports
`editor.fontFamily`/`terminal.integrated.fontFamily` in user settings.json,
and a loaded `@font-face` name just matches once typed there — the Fonts tab
only shows family names with a copy button and a short how-to. webmanager's
own web terminal has no settings.json equivalent, so the selected family
rides in `internal/terminalsettings.Settings.FontFamily` and is applied
directly to the xterm.js instance. Every downloadable default font — not
just Victor Mono/BlexMono Nerd Font Mono, but kuskhan/jetendard too — is one
entry in `recommendations.default.yaml`'s `fonts:` key, browsable/installable
from the Fonts tab's "추천 폰트" section the same click-to-install way
Extensions/mise already work (`POST /api/fonts/install {id}`, synchronous
rather than a background job since a single font/zip download is well
within its 60s timeout; "installed" state is derived by matching a
recommendation's label against already-loaded font families, there's no
separate id-to-font linkage). Jetendard alone is additionally downloaded
once at first boot (`main.defaultFontSeedIDs`, currently just `["jetendard"]`
— a list of recommendation ids, not a duplicated copy of the source URL;
`SEED_DEFAULT_FONTS` opts out, failure warns and skips rather than blocking
boot) via `main.installRecommendedFont`, the exact same download/save
codepath the click-to-install handler uses — after that first boot, a
seeded font is a completely ordinary manifest entry with no special
handling: deleting it or reinstalling it later via the recommendation list
is left entirely up to the user. See
`.claude/archive/font-manager-plan-done.md`, root `.claude/backlog/`'s
original idea doc), a Claude Code install button (reuses the mise install
job plumbing — `POST /api/claude/install` resolves the latest version via
`mise latest claude-code` and installs through the same `mise.JobStore` the
mise tab uses, `Mise/JobPanel.tsx` extracted so both tabs share the same
progress/log UI + code-server-restart prompt), a mise-backed version check for
Claude Code specifically (current vs. `mise latest claude-code`, shown only
when the tool is present in the mise *global* tool list — i.e. actually
managed by mise — with an "지금 업데이트" button reusing the same install
endpoint, and a backend-persisted "버전 확인 끄기" checkbox,
`internal/claudecode/prefs.go`, since this should follow the user across
browsers/devices unlike the mise tab's `localStorage`-only toggles; the check
itself lives on its own `GET /api/claude/mise-version` endpoint, not bundled
into `/api/claude/status` — `mise latest` can be a real registry round-trip,
so folding it into the main status fetch made every tab open wait on it even
with the check turned off; the frontend renders a small version tag next to
the page title and only shows a banner when an update is actually available,
skipping the fetch entirely when the pref is on), and an
in-browser Claude Code login flow (`internal/claudecode/login.go`'s
`LoginManager` runs `claude auth login` as a managed background subprocess —
plain `os/exec` pipes are sufficient, empirically confirmed no PTY is needed
— extracts the sign-in URL from its output via regex, and relays a
user-pasted code back to its stdin; entirely password-gated like Terminal,
not read-open like most of this app, since it's a live auth flow rather than
a passive read). This reverses `claude-plan.md`'s earlier explicit decision
to leave login to the user's own terminal — that assumed SSH/code-server
access was always available, which stopped being true once webmanager needed
to support org/company deployments where webmanager itself is the only
surface ever opened. That headless flow alone turned out to be incomplete,
though (2026-08-11 incident): `claude auth login` populates valid
credentials `claude auth status` recognizes immediately, but never touches
`~/.claude.json`'s separate `hasCompletedOnboarding` flag, which is what
actually gates whether a later bare `claude` (e.g. in code-server's
integrated terminal) shows its own first-run wizard from scratch again —
the two are independent CLI-internal states, not one. The fix is a second
login path, `InteractiveLoginDialog.tsx` + `internal/claudecode/
interactivelogin.go`'s `InteractiveLoginManager`: it runs the real `claude`
binary as a PTY's leader process directly (`termsession.NewStandalone` —
same package as the Terminal tab's sessions, but never Registry-tracked, so
it never shows up in the Terminal tab's own session list) and the frontend
embeds it live via xterm.js over its own WebSocket
(`GET /api/claude/login/interactive/{id}`, `handlers_terminal.go`'s
`relayTerminalSession` — extracted from `handleNamedTerminal` so both
share the same relay code), so the user drives the CLI's actual onboarding
wizard instead of a scripted `claude auth login` transcript. Which path is
primary is decided by `GET /api/claude/onboarding-status`
(`claudecode.HasCompletedOnboarding`, a plain read of that same
`hasCompletedOnboarding` field — cheap enough to poll every couple seconds):
once it's true, the plain headless flow above is offered as primary with the
terminal as a "고급" fallback; before that, it's the other way around. The
flag is **not** one-time, though (2026-09-11 incident): the CLI's own
`/logout` slash command resets it (`clearOnboarding:true`, measured in
2.1.252–2.1.267 — `claude auth logout`, which the panel's logout button
runs, does not), and a login that saves credentials but dies before the
wizard's last screen leaves `loggedIn` true with the flag still false. The
logged-in card therefore reads `onboarding-status` too and shows a repair
notice whose repair action opens the interactive dialog. Not the headless
flow: grepping the 2.1.267 binary suggested `claude auth login` sets the
flag itself, but a headless re-login left it false on the real server
(2026-09-13), so the "only the real wizard sets it" premise still holds.
The dialog itself also polls
`onboarding-status` (not `auth.loggedIn`) to decide when it's actually safe
to auto-close — confirmed live that `loggedIn` flips true well before the
wizard's remaining screens (a continue prompt, then a security notice) are
done, and closing on that alone re-creates the exact bug this was built to
fix. Closing sends two Ctrl+C bytes (Ink-style CLIs need a second press to
actually exit) then falls back to an explicit server-side `Session.Close()`
a couple seconds later — confirmed live the double-byte alone doesn't
always land in time, so the fallback is load-bearing, not just defensive.
The dialog also survives its WebSocket dying — mobile Chrome kills a
backgrounded tab's socket while the user copies the OAuth code, which is
how the 2026-09-11 login ended one screen short. The PTY never depended on
the socket, so it reattaches to the same session id with backoff, asking
`GET /api/claude/login/interactive/{id}/status` first because a failed
handshake looks identical (close 1006) for a network drop, a finished
session's 404 and an expired gate's 401. It auto-closes only on the flag
flipping false→true while open, not on it already being true when the
dialog is opened as a fallback on an onboarded instance.
A Claude Code conversation-log viewer inside the same
tab (`.claude/archive/claude-session-log-plan-done.md`, `internal/claudecode/sessions.go`) lists
and renders every session transcript found under
`CLAUDE_CONFIG_DIR/projects/*/*.jsonl` as a condensed chat view — the
backend stays schema-agnostic (cheap listing + raw cursor-paginated line
reads only, same pattern as `internal/logstore`) while all parsing happens
frontend-side against a vendored copy of `d-kimuson/claude-code-viewer`'s
Zod schema module (`frontend/src/vendor/claude-conversation-schema/`, MIT,
not an installable package so it's a manual periodic re-sync rather than a
real dependency) — this deliberately reverses `claude-plan.md`'s original
"stats-cache.json only, raw transcripts too version-fragile" decision, but
only on the frontend side, so the backend's format-agnostic contract still
holds if the JSONL shape drifts. Gated entirely like Terminal/Files/Logs
(session content, not a passive read) despite living inside the otherwise
open Claude tab — `RequiresUnlock` wraps just that sub-section, not the
whole tab, which the component doc comment notes is a supported pattern
(not only from `App.tsx`). Sub-agent/sidechain transcripts and
externally-spilled tool-result files are out of scope for v1. A shared
password gate (`internal/authgate` — see `.claude/archive/authgate-plan-done.md` for
the full list of what it gates; principle is reads-stay-open/writes-gated,
with Terminal/File Manager/Logs/Sessions/Supervisor-log-view/Claude-session-log
and provider pages gated entirely), a file
manager, a File share tab (`internal/webdavshare` — the same tree over
WebDAV so a phone/desktop file browser can mount it; off by default and
fail-closed, with its own Basic auth password deliberately separate from
`internal/authgate`'s because WebDAV clients can't follow an SSO redirect
and the route therefore has to sit outside the outer forward-auth. Note it
is dispatched by `server.go`'s `webdavRouter` *ahead* of the mux, not
registered in it — `net/http.ServeMux` rejects a method-less `/webdav/`
next to the `GET /` static handler at registration time, and WebDAV can't
be pinned to a method set. See `.claude/archive/webdav-file-share-plan-done.md`
in the repo root), a password policy (`authgate.CheckNewPassword`, minimum `MinPasswordLength` = 12 code points, no composition
rules — same as router-docker; applied by `--hash-password` and the File share tab's `SetPassword`; a stored hash
can't be measured, so `Gate.WeakPassword` is set when a plaintext that matched is short and is only ever exposed to an
already-authorized caller: the unlock response, `/api/auth/status` only for an unlocked session, and the File share
tab's status, which sits behind the gate), a shared lazy-loaded CodeMirror 6 editor component (with a live-reconfigured
`EditorView.lineWrapping` compartment behind a per-device wrap toggle), a
`FileManagerDialog` that renders the file browser as a full-screen overlay
over whatever tab you are on — the same "don't cost the user the terminal
they were watching" reasoning as `ProjectInfoDialog`, and the reason
`Sheet` grew a `size="full"` variant that the file editor uses too — plus
deep-link query state for the one piece of within-tab state each of three
tabs has (`?session=`/`?path=`/`?project=`, `replaceState` so Back doesn't
become "up one directory"; tab switches themselves keep history at
[home tab, current tab], so Back goes home and then leaves — see `HOME` in
`App.tsx`; a URL-supplied session name is verified against
the live list before selection, because sessions are created lazily by the
WS handshake and selecting an unknown one would silently spawn a shell —
see `.claude/qa-request/url-state-and-file-overlay-plan-done.md`), a responsive
layout with a mobile hamburger/drawer sidebar (now also independently
scrollable so short viewports can reach every item), a centralized
`index.css` color-token system (light + dark values for every base UI token
and the data-viz `--viz-cat-*`/`--viz-seq-*` palette, previously duplicated
per-component with no real dark mode for base UI at all) with a 3-way
manual theme toggle (system/light/dark cycled via one `lucide-react` icon
button pinned to the sidebar footer's right edge, `data-theme` attribute +
per-device `localStorage`, `src/theme.ts`/`src/useTheme.ts`) and a sidebar
footer lock-status indicator on the left (shows a live "N분 남음" countdown
from `GET /api/auth/status`'s `unlockedUntil`, click to pre-unlock via the
shared `UnlockModalHost` queue). `lucide-react` is also used for the
terminal's tab pin/close/add icons. Sidebar tab switches and the theme
toggle both animate via the View Transition API (`src/utils/
viewTransition.ts`'s `withViewTransition`, a thin `document.
startViewTransition` wrapper with a synchronous browsers-without-support
fallback), and every tab's first-load state now shows a shared generic
shimmer placeholder (`components/common/Skeleton.tsx`) that cross-fades
into the real content via the same utility instead of snapping — see
"First-load skeleton" under Ground rules below for the pattern to follow
when adding a new tab. A `.env.webmanager` migration tool
(`webmanager --env-migrate`, `backend/envmigratecmd.go` calling
`github.com/qwreey/envmigrate` — an ordinary tagged Go module dependency, not an
`internal/` package (was a repo-root `envmigrate/` submodule until 2026-09-28;
local development against an unreleased change goes through an uncommitted
`go.work`, see root `CLAUDE.md`'s "Development checkout layout")) — see
`.claude/archive/env-migration-plan-done.md`): reconciles a user's file
against the image's current `example-env.webmanager`, archiving removed keys
into a `#~` section and preserving both the user's actively-set values and
their own plain-`#` comments; `#!important`/`#!` template-only markers let an
org force a value or flag a changed recommended default without clobbering
the user's choice (`WEBMANAGER_ENV_VERSION` is just the first real use of
`#!important`); the template itself is read from a path
(`WEBMANAGER_ENV_TEMPLATE_PATH`, not `go:embed`) so orgs running multiple
instances can bind-mount their own; plus a startup log warning and a web UI
banner (dismiss state persisted backend-side via `internal/envversionprefs`)
when the running file is stale. A single-origin merge of code-server (`/`)
and webmanager (`/manager`) via an in-container nginx supervisord program
(`config/nginx/nginx.default.conf`, `[program:nginx]` — see
`.claude/archive/expose-plan-done.md`): code-server's `bind-addr` and
webmanager's `WEBMANAGER_ADDR` both moved to internal-only ports,
`code-config.default.yaml` is now regenerated on every start (no more
once-only guard) same as every other override-pattern file, and the 4
frontend call-sites that hardcoded `/api/...` outside `src/api/client.ts` now
go through `apiUrl()`/`import.meta.env.BASE_URL`. Code/build-verified only —
real-container QA by the repo owner is still pending. A follow-on milestone
(opening `/manager` as a widget/iframe from inside the code-server PWA, or a
PWA `shortcuts` entry) had 4 open questions in `.claude/question.md`; trigger
and display-form are now implemented (`.window-appicon` click opens `/manager`
in an iframe overlay modal, `config/code/code-patch/webmanager-launcher.default.js`
— see `.claude/archive/expose-plan-done.md`'s "나중 마일스톤" section);
the PWA `shortcuts` entry is now implemented too
(`.claude/archive/manifest-shortcuts-plan-done.md`) — rather than a
second installable PWA (rejected: it would double the installed-app icon
count per code-docker instance for a "check occasionally" use case),
`config/nginx/nginx.default.conf` intercepts just `/manifest.json` with an
exact-match `location` that proxies to a new webmanager package
(`internal/manifestpatch`) which fetches code-server's real manifest
straight from its internal port, merges in a `shortcuts` array (an "Open
manager" jump-list entry pointing at `/manager/`) leaving every other field
exactly as fetched, and responds 502 on any failure so nginx's
`error_page 502 503 504 = @manifest_fallback` — the same idiom
`/_code_not_ready.html` already uses — falls back to code-server's own
manifest directly. That `shortcuts` array is data-driven as of 2026-08-29:
alongside its own "Open manager" entry it carries one per
`WEBMANAGER_MANIFEST_SHORTCUT_<ID>="<name>|<url>[|<description>]"` env var
(`internal/manifestpatch/shortcuts.go`). One env var per entry rather than
one delimited list, because these are normally declared by an attached side
project's own compose overlay (`environment:` merged onto the `code-docker`
service) — two projects attached at once must not have to merge into a
single shared value; the same coupling inversion as router's own
`ROUTER_VHOST_*` and netinit's move to per-network Docker labels. The ID
comes from the env var's own name (lowercased, `_`→`-`), so it is unique by
construction and needs no separate field. **A shortcut whose `url` is
off-origin is dropped by the browser silently** — W3C appmanifest's
"process the shortcuts member" fails that one item when it falls outside
`scope`, with no console error and nothing in DevTools' manifest view
beyond the entry not being there — which is fatal for the actual use case
here, a side project deliberately given its own hostname. So an absolute
URL is published as the same-origin path `/goto/<id>` (`handleGoto`,
`main.go`, nginx `location /goto/` with **no** URI part on `proxy_pass` so
the prefix survives the hop) which 302s to the real target; the scope check
reads the url as written and never follows it. Not an open redirect —
destinations come only from this container's own environment and there is
no query parameter to name one, with a `http`/`https`-only scheme check so
a `javascript:` value can't become a redirect into script, and
protocol-relative `//host/...` is classified off-origin rather than being
let through as if it were a local path. Malformed entries are skipped with
a log line rather than silently, and the array is deliberately **not**
capped at the four entries browsers actually draw: that cap is the
reader's presentation detail, and enforcing it here would be webmanager
deciding a configured shortcut doesn't exist. code-server-autoinstall's
vendored manifest route itself is never touched by `manifestpatch` — but code-server-autoinstall's own `start.sh`'s
own `apply_pwa_metadata_patch()` does patch it directly (a `sed` against the
*installed* code-server, gitignored inside that dependency's own checkout, not anything
checked in here), the same way it already handles `PWA_NAME`/`PWA_SHORT_NAME`/
`PWA_ICON_PREFIX`: a `PWA_DISPLAY_MODE` env var (root `example-env`, same
unprefixed tier as those three — it configures code-server's own manifest,
not anything webmanager-specific) overrides code-server's hardcoded
`display: "fullscreen"`, and code-docker's own default (when the env var is
unset) is patched to `"standalone"` rather than passing `"fullscreen"`
through unmodified — most general-purpose dev-tool PWAs (Termux, Termix,
...) aren't fullscreen by default either, and some Android PWA shells hide
code-server's own top bar/menus in real `fullscreen` mode until the system
status bar is swiped back into view; `standalone` keeps the status bar
visible without that problem. Set `PWA_DISPLAY_MODE=fullscreen` to opt back
into the upstream default. `manifestpatch.Fetch` picks whichever value is
live up automatically as part of the real upstream manifest, with no
webmanager-side override logic at all. A short-lived 2026-08-18→20 detour first
added a second, genuinely-separate `/manager/`-only installable manifest
(re-introducing the exact "double the installed-app icon count per
instance" outcome this section's first sentence explains was rejected),
then a `WEBMANAGER_PWA_DISPLAY_MODE`-driven override inside `manifestpatch`
itself — both were reverted in favor of the code-server-autoinstall-side fix
above, which is simpler and means even a direct hit on code-server's own
port (bypassing webmanager/nginx entirely) gets the right `display` value.
There is deliberately only ever one installable PWA (code-server's). An
"열린 세션" (open sessions)
tab (`.claude/archive/session-heartbeat-plan-done.md`, `internal/
sessionheartbeat`) lists which code-server browser tabs are currently
connected and what folder each has open, fed by a client-generated UUID that
a new code-patch script (`config/code/code-patch/session-heartbeat.default.js`)
POSTs to `/api/sessions/heartbeat` every 30s — chosen over querying
code-server's own connection API specifically to sidestep that approach's
unresolved feasibility question (`.claude/archive/session-viewer-plan.md`,
kept only as a record of the unresearched option); `GET /api/sessions` is
password-gated and the whole tab is wrapped in `RequiresUnlock` in `App.tsx`
like Terminal/Files/Logs, but the heartbeat POST itself is deliberately left
ungated, a documented exception to the
reads-open/writes-gated convention since code-server runs with `auth: none`
and has no credential to attach to that request in the first place. A Dev
Proxy tab (`.claude/qa-request/caddy-plan-done.md` — historical only, see
below) `<iframe>`-embeds router's `/router/` page (`RouterFrame`, see the
Tailscale tab entry above) for expose CRUD (structured route editor + raw
`.caddy` fragment fallback) against router-manager's `/api/dev-proxy/*`. App
Routes works the same way. webmanager's own `internal/
devproxy` package, the `caddy-adapter` supervisord program, and
`internal/authgate`'s `forward_auth`/`/manager/dev-auth` wiring described in
that archive doc were all deleted — Caddy now lives on the router
container (router-docker, was the `router/` submodule until 2026-09-28)
and per-expose auth goes through tinyauth instead (see
router-docker's own `CLAUDE.md` and `docs/dev-proxy.md`, `dev/router-docker/` locally). `internal/authgate` here is
back to gating only webmanager's own write-gate (10 min TTL), with no
second forward-auth TTL to carry. A
per-project git status panel (`.claude/qa-request/project-git-status-plan-done.md`,
`internal/projectgit`) reports status/log/diff/remotes/branches/tags for one
already-known project path — read-only only (no stage/commit/push/pull yet),
ungated since it's read-only (so every git call there runs under
`internal/projectgit/safety.go`'s overrides — a repo's own fsmonitor/diff/
filter/gpg/hook commands never run; that file lists them), and deliberately placed in
`components/common/Git/` so it isn't tied to the Projects tab specifically.
The Projects tab's per-project detail sheet (opened from `ProjectTable.tsx`)
now also carries a git worktree list/remove panel
(`components/common/Git/WorktreesPanel.tsx`, `internal/projectgit/
worktree.go` — listing is ungated like the status panel above, but `git
worktree remove` is a real mutation so it's password-gated + confirm-dialog
gated, same convention as delete-reclaimable), a project-scoped Claude Code
session history section (`components/Projects/ProjectSessionHistory.tsx`)
that reuses the Claude tab's own `ClaudeCode/SessionLog/SessionLog.tsx`
wholesale via a `projectFilter` prop threading into `GET /api/claude/
sessions?project=<path>` (`internal/claudecode.FilterSessionsByProject`) —
gated exactly like the main session-log sub-tab, since it's the same
conversation content, not a new trust tier — and a Claude Code auto-memory
viewer (`components/Projects/ProjectMemoryPanel.tsx`, `internal/
claudememory`, reading `CLAUDE_CONFIG_DIR/projects/<slug>/memory/`) that's
gated like the session history (agents write these notes from the same
conversations, and code in the container can plant files there; reads go through
an `os.Root` so a symlink can't lead outside) and
collapsed-by-default/lazy-fetched since most projects have never had Claude
Code run against them. Git Config also gained a global-gitignore editor
(`components/GitConfig/GlobalGitignore.tsx`, `internal/gitconfig/
excludesfile.go` — whatever `core.excludesFile` points at, gated on reads too
because code in the container can point that key at any file; regular files
up to 1 MiB only; same raw-editor shape as `.gitconfig`'s own raw editing). An
**embed mode** (`?embed=vscode`, `src/embed.ts`) for the built-in code-server
extension in `vscode-extension/` (root `CLAUDE.md`, `code-extensions`
paragraph): no sidebar/banners, a single-session Terminal that recreates its
session (same name, last cwd) instead of falling back to Home and shows an
"ended" card only on a real `1000 "session ended"` close, links/`window.open`
handed to the extension (the webview sandbox has no popups), a non-persisted
theme override that follows VS Code, and a `BroadcastChannel` so an unlock in
one view (or browser tab) unlocks the rest — see
`.claude/qa-request/code-server-embed-plan-done.md`. Fingerprint (WebAuthn)
unlock of the password gate (`internal/webauthnunlock`,
`components/common/WebAuthn.tsx`): a server-side relying party that mints
the same unlock cookie, never a stored/wrapped password; enrollment needs the
password itself, credentials are per exact hostname, and a WebAuthn unlock
is refused 48h after the last *typed* password
(`authgate.IssueFrom`, `passwordReauthInterval` — separate from the 12h
session cap, which restarts on each user-verified unlock) — see `.claude/qa-request/webauthn-unlock-done.md`. Keep extending as
needed; see `plan.md`'s "구현 완료" table before assuming something isn't
done yet. **Open questions the repo owner still needs to weigh in on are
consolidated in `.claude/question.md`** — none of them block further work,
they're just recorded defaults or genuinely-undecided design questions.

**Can be started anytime, independent of the queue below** (no blocking
dependencies on each other or on anything still queued):

1. `.claude/claude-rework-v2.md` — Claude Code status/management tab, **M4
   onward** (M1/M2/M3 done; install/mise-version-check/login automation are
   done too, as a separate track outside the M-numbering — see "Already
   implemented" above; the full M1-M3 design/implementation history moved to
   `.claude/archive/claude-plan-done.md`). M4 (extension-install banner, reuse the
   now-implemented extensions API) → M5 (MCP server list, deliberately last
   within this feature — `claude mcp list` has no `--json` output and needs a
   real multi-server example to design the parser against).
2. `.claude/extension-search-plan.md` — extension search (design done, not
   started). Its other half, marketplace-URL paste-to-install (open-vsx
   cross-lookup + consented vsix-direct-download fallback), is implemented:
   `internal/extensions/lookup.go`/`vsix.go`, `Extensions/InstallFromUrl.tsx`.

Projects tab phase 2 (`.claude/archive/projects-plan-done.md`, delete UI for
reclaimable folders) is now done too — same exact-match path-validation
convention as phase 1's rescan endpoint, extended to a project+reclaimable-path
pair (`internal/projects.Scanner.DeleteReclaimable`), plus a mandatory confirm
dialog. The "code-server에서 열기" link also now falls back to
`window.location.origin` when `WEBMANAGER_CODE_SERVER_URL` is unset (same-origin
nginx routing made that a safe default) and renders as a real `<a href>` instead
of a `window.open` button.

**Lower-priority / no dedicated plan doc yet** — tracked only in `plan.md`'s
TODO table: code-server settings.json editor (the CodeMirror editor built for
git raw-config editing/the file manager already covers the "no editor
component" blocker, but the conclusion is still to skip this — code-server's
own integrated editor is already a better experience than webmanager
reimplementing settings-schema validation/autocomplete, see `ideas.md`),
bind-address strategy (last priority), vector JSONL log retention policy,
i18n (LinguiJS, deliberately deferred until strings stabilize), embedding a
code-docker help/guide inside webmanager (`.claude/research/guide-plan.md` —
idea stage only, explicitly not to be implemented until the repo owner
answers the open questions in that doc), a code-server/mise version-check
panel (`.claude/research/version-panel-plan.md` — same idea-stage tier as
guide-plan, explicitly lowest priority, several genuinely unresolved
questions like what signal even means "container rebuild needed"), a file
manager rework (`.claude/research/filemanager-rework-plan.md` — drag-drop
move, grid/list/table views, multi-tab, benchmarked loosely against Termix;
lowest-priority tier, scope needs to be discussed with the repo owner
before starting — several open questions in the doc, e.g. whether grid-view
thumbnails conflict with the existing file manager's deliberate no-thumbnails
decision).

## Provider pages (contract for sibling projects)

A project attached through `EXTRA_INCLUDE` can show its own small management
page as a webmanager tab (`internal/providers`, `components/ProviderEmbed/`).
The browser can reach only code-docker's nginx, never a container on
`code-docker-internal`, so webmanager reverse-proxies the page.

- **Declare** it from the project's compose overlay, on the `code-docker`
  service: `WEBMANAGER_PROVIDER_<ID>="<Title>|<URL>"`. `<ID>` must match
  `[A-Z0-9_]+`; the tab id is `<ID>` lowercased with `_` → `-`. One env var
  per provider, because two overlays merging into one shared key would
  overwrite each other. Parsed once at startup: a change needs the
  container recreated (`up -d`), not a webmanager restart.
- **URL**: `http`/`https` only, host a single-label name (the container's
  name on `code-docker-internal`, not `localhost`) or a private IP, no
  credentials, not port 2375/2376 (dind's Docker API). Every address the
  proxy connects to is checked again at dial time, so a name can't resolve
  its way out either. Anything else is skipped with a log line - this is
  what keeps webmanager from becoming a proxy to internet or LAN hosts. An
  empty value switches the entry off (also logged).
- **Routes**: `GET /api/providers` → `[{"id","title"}]` (open read, `[]`
  when none). `/providers/<id>/...` (browser: `/manager/providers/<id>/...`)
  proxies to `<URL>` with the `/providers/<id>` prefix stripped, query kept,
  WebSocket upgrades passed through, GET/POST/PUT/PATCH/DELETE only. The bare
  `/providers/<id>` redirects to the trailing-slash form. Unknown id → 404,
  unreachable provider → 502, body over the shared 1 MiB cap → 413.
- **Gate**: the whole proxy is behind `authgate` (reads included, like
  Terminal/Files), and the tab is wrapped in `<RequiresUnlock>`. A request
  made while locked gets 401 JSON from webmanager, not from the provider.
- **Write the page with relative URLs only** (`api/forwards`, never
  `/api/forwards`): the page is served under a prefix the provider can't
  see. The prefix is passed as `X-Forwarded-Prefix: /manager/providers/<id>/`
  for anything that must be absolute; `X-Forwarded-Host` and
  `X-Forwarded-For` are set too. The latter is the client as webmanager
  sees it (`authgate.ClientAddr`), which behind router is router's address,
  not the browser's, unless `ROUTER_CLIENT_IP_TOKEN` is set - don't key
  anything per-user on it.
- **No cookies or credentials, either direction**: `Cookie`,
  `Authorization`, `Proxy-Authorization` and `X-Real-IP` are dropped on the
  way in, `Set-Cookie` on the way out. The page shares webmanager's origin,
  so a cookie it set would land on every `/manager/` path.
- **Trust**: same-origin also means the page's scripts can call
  webmanager's own API with the user's unlock. A provider is trusted exactly
  as much as the compose overlay that declared it - which already has host
  access - so this is not a sandbox, and must not be offered as one.
- **Layout**: the iframe is full-bleed with no padding (same box as the
  router tabs, `RouterFrame.css`); the page brings its own padding and
  background. Theme changes are posted to it as
  `{source: 'code-docker-webmanager', type: 'theme', theme}` (`theme` is
  `light`/`dark`/`system`) on load and on each change; listening is optional.
- **Navigation**: provider tabs form their own "Providers" group under the
  built-in tabs, outside the drag-reorder list - they come from attached
  projects, exist only while that overlay is included, and carry the
  project's own title. SPA path `/manager/provider-<id>`.

## Ground rules

- Before running `docker compose build`/`up`/`restart` against the live
  container, confirm it's actually safe — someone else may be iterating on
  it. If you don't know, ask rather than assume; local `go build`/`go vet`
  (backend) and `npm run build`/lint (frontend) are always safe fallback
  verification.
- Follow the root `CLAUDE.md`'s override pattern and code style (minimal
  comments, no premature abstraction) for anything touching outside
  `webmanager/` (Dockerfile, docker-compose.yml, supervisord.conf, etc).
- Security patterns to repeat (from `.claude/archive/webmanager-review.md` (레포 루트), a full bug-fix
  pass across the whole codebase): validate any user input that flows into a
  file path (`filepath.Join`) or another config file's own syntax (SSH
  config, YAML) before use — reject unsafe charsets rather than escaping;
  validate fixed-format identifiers (fingerprints, IDs) with a strict regex
  before passing to `exec.Command` (a value starting with `-` can be
  misparsed as a flag); make partial-failure log/file reads degrade
  gracefully per-line/per-file rather than failing the whole request; every
  destructive frontend action (delete/kill/start-stop-restart) needs a
  confirm dialog, no exceptions — this was a critical bug once already
  (Supervisor tab had none).
- **Password gate**: `internal/authgate`'s `Gate.RequirePassword` wraps
  individual route registrations in `main.go` (see any of the many examples
  there) — reads stay open, writes get wrapped, per feature this is already
  applied to. It's a shared `*Gate` instance (`s.gate`), reuse it rather than
  building a second gate for a new feature. Frontend features don't need any
  special handling for this — `src/api/client.ts`'s `request()` has a global
  401→unlock-modal→retry interceptor, so a plain `api.post`/`put`/`del` call
  just works once gated; only whole-tab-gated features (Terminal/Files/Logs)
  need the explicit `<RequiresUnlock>` wrapper in `App.tsx`.
- **Client-side-only UI preferences** (collapse state, show/hide toggles) use
  `localStorage` directly (see `Extensions.tsx`/`Mise.tsx` for the
  established `try/catch`-wrapped load/save helper pattern) — no backend
  persistence for these, they're per-browser by design. Contrast with
  settings that should follow the user across devices or that another
  feature reads (e.g. terminal keybindings/themes), which go through a
  backend-persisted JSON file under `/code/.local/share/code-docker/webmanager/` instead (see
  `internal/terminalsettings` for the pattern: whole-document GET/PUT,
  atomic write via temp-file+rename).
- **First-load skeleton**: any tab/panel's "no data yet" state should render
  `components/common/Skeleton.tsx`'s `<Skeleton />` instead of a bare
  `<p className="empty-state">불러오는 중...</p>`. It's deliberately generic
  (a handful of shimmering bars, not shaped to that component's real
  layout — tabs vary too much for a per-component skeleton to be worth
  maintaining, and matching the final layout isn't necessary for it to read
  as "loading"). Pair it with `utils/viewTransition.ts`'s
  `withViewTransition` around the loading-flag setter's `finally`-block call
  (`withViewTransition(() => setLoading(false))` instead of a bare
  `setLoading(false)`) so the swap to real content cross-fades instead of
  snapping instantly — same utility the sidebar tab switch and theme toggle
  already use for the same reason. Only convert a component's own top-level
  "nothing loaded yet" placeholder this way; leave button-label loading text
  (`{loading ? '불러오는 중...' : '새로고침'}`) and small nested per-item
  loading states (e.g. Supervisor's per-program process-tree expand) as
  plain text — those aren't full-section states and a big skeleton block
  would look oversized there.
- **Process tree**: `src/utils/processTree.ts`'s `buildProcessTree(processes,
  rootPid?)` is a reusable, backend-free utility (built from the existing
  `ppid` field already returned by `GET /api/processes`) — reuse it rather
  than re-deriving a tree anywhere a PID hierarchy is useful (already used by
  both the 작업관리자 탭 and Supervisor's per-program expand).
- **`example-env.webmanager`**: whenever a change adds/removes/renames a key
  or meaningfully changes a default, bump `WEBMANAGER_ENV_VERSION` in that
  file itself (it's the single source of truth — no separate Go constant to
  keep in sync, see `.claude/archive/env-migration-plan-done.md`). Keep every descriptive/
  section-header comment prefixed `#.` (never a bare `#`, including blank
  spacer lines within a multi-line explanation) — bare `#` is reserved for
  content a *user* adds to their own `.env.webmanager`, and `--env-migrate`
  relies on that distinction to know what to preserve across a migration.
