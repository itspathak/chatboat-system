/**
 * All widget CSS lives in this string and is injected into the shadow root only.
 * It must never contain data from the server or from the host page.
 */
export const WIDGET_STYLES = `
:host {
  --cbs-primary: #4f46e5;
  --cbs-font: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --cbs-radius: 16px;
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  pointer-events: none;
}

:host *, :host *::before, :host *::after {
  box-sizing: border-box;
  font-family: var(--cbs-font);
}

.cbs-launcher {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 56px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: var(--cbs-primary);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.24);
  transition: transform 0.15s ease, opacity 0.15s ease;
}

.cbs-launcher:hover {
  transform: translateY(-2px);
}

.cbs-launcher:focus-visible,
.cbs-close:focus-visible,
.cbs-reset:focus-visible,
.cbs-send:focus-visible,
.cbs-suggestion:focus-visible,
.cbs-retry:focus-visible,
.cbs-handoff:focus-visible,
.cbs-handoff-input:focus-visible,
.cbs-handoff-submit:focus-visible,
.cbs-input:focus-visible {
  outline: 3px solid rgba(79, 70, 229, 0.5);
  outline-offset: 2px;
}

.cbs-launcher svg {
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.cbs-launcher-label {
  white-space: nowrap;
}

:host([data-position="left"]) .cbs-launcher {
  left: 24px;
  right: auto;
}

:host([data-open="true"]) .cbs-icon-chat,
:host([data-open="false"]) .cbs-icon-close {
  display: none;
}

.cbs-panel {
  position: fixed;
  right: 24px;
  bottom: 92px;
  display: flex;
  flex-direction: column;
  width: min(380px, calc(100vw - 32px));
  height: min(600px, calc(100vh - 120px));
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: var(--cbs-radius);
  background: #ffffff;
  color: #0f172a;
  pointer-events: auto;
  box-shadow: 0 18px 60px rgba(15, 23, 42, 0.2);
}

:host([data-open="false"]) .cbs-panel {
  display: none;
}

:host([data-position="left"]) .cbs-panel {
  left: 24px;
  right: auto;
}

.cbs-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  background: var(--cbs-primary);
  color: #ffffff;
}

.cbs-avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #ffffff;
  object-fit: cover;
}

.cbs-avatar[hidden] {
  display: none;
}

.cbs-header-copy {
  flex: 1 1 auto;
  min-width: 0;
}

.cbs-header-title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cbs-header-subtitle {
  margin-top: 2px;
  font-size: 12px;
  opacity: 0.85;
}

.cbs-close,
.cbs-reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  color: inherit;
  cursor: pointer;
}

.cbs-close svg,
.cbs-reset svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}

.cbs-messages {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 16px;
  overflow-y: auto;
  background: #f8fafc;
  overscroll-behavior: contain;
}

.cbs-message {
  display: flex;
  width: 100%;
}

.cbs-message.cbs-user {
  justify-content: flex-end;
}

.cbs-bubble {
  max-width: 84%;
  padding: 10px 12px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.cbs-assistant .cbs-bubble {
  border: 1px solid #e2e8f0;
  border-bottom-left-radius: 4px;
  background: #ffffff;
}

.cbs-user .cbs-bubble {
  border-bottom-right-radius: 4px;
  background: var(--cbs-primary);
  color: #ffffff;
}

.cbs-error .cbs-bubble {
  border: 1px solid #fecaca;
  border-radius: 12px;
  background: #fef2f2;
  color: #991b1b;
  font-size: 13px;
}

.cbs-message.cbs-assistant {
  flex-direction: column;
  align-items: flex-start;
}

.cbs-expert .cbs-bubble {
  border-color: #c7d2fe;
  background: #eef2ff;
}

.cbs-expert-label {
  margin-bottom: 4px;
  color: var(--cbs-primary);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.cbs-system {
  justify-content: center;
}

.cbs-system .cbs-bubble {
  max-width: 92%;
  border: 1px solid #fde68a;
  border-radius: 12px;
  background: #fffbeb;
  color: #92400e;
  font-size: 12px;
  text-align: center;
}

.cbs-handoff {
  margin-top: 6px;
  padding: 6px 10px;
  border: 1px solid var(--cbs-primary);
  border-radius: 999px;
  background: #ffffff;
  color: var(--cbs-primary);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.cbs-handoff:hover {
  background: #eef2ff;
}

.cbs-handoff-form {
  display: flex;
  width: 100%;
  max-width: 320px;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.cbs-handoff-input {
  min-width: 0;
  flex: 1 1 120px;
  padding: 7px 9px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font: inherit;
  font-size: 12px;
}

.cbs-handoff-submit {
  padding: 7px 10px;
  border: 0;
  border-radius: 8px;
  background: var(--cbs-primary);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.cbs-handoff-submit:disabled {
  opacity: 0.6;
  cursor: default;
}

.cbs-typing {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 48px;
  min-height: 28px;
}

.cbs-typing span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #94a3b8;
  animation: cbs-bounce 1s infinite ease-in-out;
}

.cbs-typing span:nth-child(2) {
  animation-delay: 0.15s;
}

.cbs-typing span:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes cbs-bounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
  30% { transform: translateY(-4px); opacity: 1; }
}

.cbs-retry {
  display: block;
  margin: 8px 0 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #991b1b;
  font-size: 12px;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.cbs-suggestions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 16px 8px;
  background: #f8fafc;
}

.cbs-suggestions:empty {
  display: none;
}

.cbs-suggestion {
  padding: 6px 10px;
  border: 1px solid var(--cbs-primary);
  border-radius: 999px;
  background: #ffffff;
  color: var(--cbs-primary);
  font-size: 12px;
  cursor: pointer;
}

.cbs-suggestion:hover {
  background: #eef2ff;
}

.cbs-composer {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid #e2e8f0;
  background: #ffffff;
}

.cbs-input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 14px;
}

.cbs-input:disabled,
.cbs-send:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.cbs-send {
  flex: 0 0 auto;
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: var(--cbs-primary);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 480px) {
  .cbs-launcher {
    right: 16px;
    bottom: 16px;
  }

  .cbs-launcher-label {
    display: none;
  }

  :host([data-position="left"]) .cbs-launcher {
    left: 16px;
    right: auto;
  }

  .cbs-panel {
    right: 8px;
    bottom: 84px;
    left: 8px;
    width: auto;
    height: min(70vh, 560px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cbs-launcher {
    transition: none;
  }

  .cbs-typing span {
    animation: none;
  }
}
`;
