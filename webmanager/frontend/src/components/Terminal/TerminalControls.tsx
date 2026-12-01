import type { MouseEvent } from 'react'
import { ClipboardPaste, Keyboard, ZoomIn, ZoomOut } from 'lucide-react'
import type { KeyBinding } from '../../api/types'
import { isModifierBinding, type ModifierId } from './keybindings'

// Stops the browser's default "shift focus to the element that was just
// pressed" behavior. A plain touch-drag (scrolling the row) never
// synthesizes a mousedown at all, so this only ever fires for an actual tap
// — it doesn't interfere with scrolling the bar.
function preventFocusSteal(event: MouseEvent) {
  event.preventDefault()
}

/**
 * Always-visible mobile control bar. Renders from the same KeyBinding list
 * the settings panel edits (see Terminal.tsx), so editing one changes the
 * other. Ctrl/Alt/Shift are recognized by id and rendered as sticky
 * modifiers (armModifier) instead of literal byte-senders (sendBytes) --
 * their `bytes` field is unused.
 *
 * Zoom in/out is a fixed pair appended after the customizable keybinding
 * row, not part of it -- unlike a key, it never sends a byte and its state
 * (font size) is per-device localStorage, not the backend-persisted
 * TerminalSettings blob (see Terminal.tsx's FONT_SIZE_STORAGE_KEY), so it
 * doesn't belong in a user-reorderable/removable list the same way. Icons
 * instead of a text label, and terminal-key-action's own slightly different
 * color, mark it as this different category of control at a glance.
 *
 * Mobile focus/keyboard fix: tapping this bar used to steal focus away from
 * xterm's hidden input textarea, which both dropped xterm's own focus state
 * and dismissed the on-screen keyboard. `onMouseDown={preventFocusSteal}` on
 * every button stops a tap from moving DOM focus to the button in the first
 * place; each button's own action (sendBytes/armModifier/zoom) then calls
 * Terminal.tsx's own `focusTerminal()` when it needs to re-focus, which
 * knows to target the mobile-input-workaround's own hidden input directly
 * rather than xterm's real textarea (see that function's doc comment) —
 * this bar itself no longer forces a refocus on every touch release the way
 * an earlier version did, since that fought any attempt to deliberately
 * dismiss the on-screen keyboard.
 *
 * `onToggleKeyboard` (touch devices only) adds the on-screen keyboard
 * toggle, pinned to the bar's left edge so it stays reachable however far
 * the row is scrolled; see Terminal.tsx's toggleKeyboard for what on and off
 * mean. `onPaste` adds a paste button beside it (only where the Clipboard
 * API can read, see Terminal.tsx's pasteAvailable).
 */
export function TerminalControls({
  keybindings,
  armedModifier,
  onArmModifier,
  onSendBytes,
  onZoom,
  keyboardOn,
  onToggleKeyboard,
  onPaste,
  pasteFailed,
}: {
  keybindings: KeyBinding[]
  armedModifier: ModifierId | null
  onArmModifier: (id: ModifierId) => void
  onSendBytes: (bytes: string) => void
  onZoom: (direction: 'in' | 'out') => void
  keyboardOn?: boolean
  onToggleKeyboard?: () => void
  onPaste?: () => void
  pasteFailed?: boolean
}) {
  const keyboardLabel = keyboardOn ? '키보드 끄기 (지금 켜짐: 터미널을 누르면 열림)' : '키보드 켜기 (지금 꺼짐: 열리지 않음)'
  const pasteLabel = pasteFailed ? '붙여넣기 실패: 클립보드 권한을 확인하세요' : '클립보드에서 붙여넣기'
  return (
    <div className="terminal-controls" role="toolbar" aria-label="터미널 특수키">
      {(onToggleKeyboard || onPaste) && (
        <div className="terminal-controls-pinned">
          {onToggleKeyboard && (
            <button
              type="button"
              className={`terminal-key-btn terminal-key-action${keyboardOn ? ' active' : ''}`}
              aria-pressed={!!keyboardOn}
              aria-label={keyboardLabel}
              title={keyboardLabel}
              onMouseDown={preventFocusSteal}
              onClick={onToggleKeyboard}
            >
              <Keyboard size={16} />
            </button>
          )}
          {onPaste && (
            <button
              type="button"
              className={`terminal-key-btn terminal-key-action${pasteFailed ? ' failed' : ''}`}
              aria-label={pasteLabel}
              title={pasteLabel}
              onMouseDown={preventFocusSteal}
              onClick={onPaste}
            >
              <ClipboardPaste size={16} />
            </button>
          )}
        </div>
      )}
      {keybindings.map((binding) => {
        const modifierId = isModifierBinding(binding.id) ? binding.id : null
        return modifierId ? (
          <button
            key={binding.id}
            type="button"
            className={`terminal-key-btn terminal-key-modifier${armedModifier === modifierId ? ' active' : ''}`}
            aria-pressed={armedModifier === modifierId}
            onMouseDown={preventFocusSteal}
            onClick={() => onArmModifier(modifierId)}
          >
            {binding.label}
          </button>
        ) : (
          <button
            key={binding.id}
            type="button"
            className="terminal-key-btn"
            disabled={!binding.bytes}
            onMouseDown={preventFocusSteal}
            onClick={() => onSendBytes(binding.bytes)}
          >
            {binding.label}
          </button>
        )
      })}
      <button
        type="button"
        className="terminal-key-btn terminal-key-action"
        aria-label="글자 축소"
        title="글자 축소"
        onMouseDown={preventFocusSteal}
        onClick={() => onZoom('out')}
      >
        <ZoomOut size={16} />
      </button>
      <button
        type="button"
        className="terminal-key-btn terminal-key-action"
        aria-label="글자 확대"
        title="글자 확대"
        onMouseDown={preventFocusSteal}
        onClick={() => onZoom('in')}
      >
        <ZoomIn size={16} />
      </button>
    </div>
  )
}
