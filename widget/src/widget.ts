import { WIDGET_STYLES } from './styles';

/** Standalone widget: no framework, no customer-side dependencies. */

type ChatRole = 'user' | 'assistant';

interface Appearance {
  chatbotName?: unknown;
  welcomeMessage?: unknown;
  primaryColor?: unknown;
  position?: unknown;
  buttonText?: unknown;
  headerText?: unknown;
  icon?: unknown;
  avatar?: unknown;
  initialSuggestions?: unknown;
  fontFamily?: unknown;
}

interface PublicConfig {
  id?: unknown;
  name?: unknown;
  welcomeMessage?: unknown;
  appearance?: Appearance | null;
}

interface ChatData {
  reply?: unknown;
  conversationId?: unknown;
  messageId?: unknown;
  needsHuman?: unknown;
}

interface HandoffData {
  conversationId?: unknown;
  messageId?: unknown;
}

interface LiveMessageData {
  reply?: unknown;
  replyId?: unknown;
  conversationId?: unknown;
  messageId?: unknown;
}

interface ExpertMessage {
  id?: unknown;
  role?: unknown;
  content?: unknown;
  expert?: unknown;
  websiteAssistant?: unknown;
}

interface ApiEnvelope<T> {
  success?: unknown;
  data?: T;
  error?: { code?: unknown; message?: unknown };
}

interface HistoryEntry {
  role: ChatRole;
  content: string;
}

declare global {
  interface Window {
    CHATBOT_SAAS_BOT_ID?: string;
    CHATBOT_SAAS_API_BASE?: string;
  }
}

const SESSION_KEY_PREFIX = 'chatbot-saas:session:';
const MODE_KEY_PREFIX = 'chatbot-saas:mode:';
const DEFAULT_PRIMARY_COLOR = '#4f46e5';
const DEFAULT_FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const DEFAULT_WELCOME = 'Hello! How can I help you today?';
const DEFAULT_BUTTON_TEXT = 'Chat with us';
const SVG_NS = 'http://www.w3.org/2000/svg';
const BOT_ID_PATTERN = /^[A-Z0-9_]{4,32}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const FONT_PATTERN = /^[A-Za-z0-9 ,.'"_-]+$/;

const ICON_PATHS: Record<string, string[]> = {
  MessageCircle: ['M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z'],
  Chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
  Bot: [
    'M12 8V4H8',
    'M10 6h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4z',
    'M9 13h.01',
    'M15 13h.01',
    'M9 17h6',
  ],
  Headphones: [
    'M3 18v-6a9 9 0 0 1 18 0v6',
    'M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z',
    'M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z',
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function safeColor(value: unknown): string {
  const text = asText(value);
  return COLOR_PATTERN.test(text) ? text : DEFAULT_PRIMARY_COLOR;
}

function safeFont(value: unknown): string {
  const text = asText(value);
  if (!text || text.length > 100 || !FONT_PATTERN.test(text)) return DEFAULT_FONT;
  return `${text}, ${DEFAULT_FONT}`;
}

function safeUrl(value: unknown): string | null {
  const text = asText(value);
  if (!text) return null;
  try {
    const url = new URL(text, window.location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgIcon(className: string, paths: string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const pathData of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
  }
  return svg;
}

/** Dynamically inserted scripts (React, page builders) have no document.currentScript. */
function findWidgetScript(): HTMLScriptElement | null {
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>('script[data-bot-id]'));
  return scripts.filter((node) => node.src.includes('widget.js')).pop() ?? scripts.pop() ?? null;
}

function readBotId(script: HTMLScriptElement | null): string | null {
  const fromScript = asText(script?.dataset.botId);
  const fromWindow = asText(window.CHATBOT_SAAS_BOT_ID);
  const fromDom = fromScript || fromWindow ? '' : asText(findWidgetScript()?.dataset.botId);
  const botId = (fromScript || fromWindow || fromDom).toUpperCase();
  if (!BOT_ID_PATTERN.test(botId)) {
    console.error('[chatbot-saas] Missing or invalid bot ID. Add data-bot-id to the script tag.');
    return null;
  }
  return botId;
}

function readApiBase(script: HTMLScriptElement | null): string {
  const source = script ?? findWidgetScript();
  const fromAttribute = asText(source?.dataset.apiBase);
  const fromWindow = asText(window.CHATBOT_SAAS_API_BASE);
  let fromScriptOrigin = '';
  if (source?.src) {
    try {
      fromScriptOrigin = `${new URL(source.src, window.location.href).origin}/api/v1`;
    } catch {
      fromScriptOrigin = '';
    }
  }
  const base = fromAttribute || fromWindow || fromScriptOrigin || `${window.location.origin}/api/v1`;
  return base.replace(/\/+$/, '');
}

function randomId(): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

function createSessionId(botId: string): string {
  const key = `${SESSION_KEY_PREFIX}${botId}`;
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && /^visitor-[a-f0-9]{32}$/i.test(existing)) return existing;
  } catch {
    // Storage can be blocked by privacy settings; fall back to an in-memory ID.
  }

  const id = 'visitor-' + randomId().replace(/-/g, '');
  try {
    window.localStorage.setItem(key, id);
    // A new session always starts with website Q&A, never with an old handoff.
    window.localStorage.removeItem(`${MODE_KEY_PREFIX}${botId}`);
  } catch {
    // Non-fatal: the backend still accepts the generated ID for this page load.
  }
  return id;
}

class ChatbotWidget {
  private readonly host: HTMLElement;
  private readonly shadow: ShadowRoot;
  private readonly launcher: HTMLButtonElement;
  private readonly launcherIcon: SVGSVGElement;
  private readonly launcherLabel: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly avatar: HTMLImageElement;
  private readonly headerTitle: HTMLElement;
  private readonly resetButton: HTMLButtonElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly messages: HTMLElement;
  private readonly suggestions: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly sendButton: HTMLButtonElement;
  private readonly sessionId: string;
  private readonly history: HistoryEntry[] = [];
  private suggestionLabels: string[] = [];
  private welcomeMessage = DEFAULT_WELCOME;
  private headerLabel = 'Chat';
  private busy = false;
  private polling = false;
  private expertCursor: string | undefined;
  private configLoading: HTMLElement | null = null;
  private configError: HTMLElement | null = null;
  private handoffTimer: number | null = null;
  private humanChat = false;
  private readonly seenMessageIds = new Set<string>();

  constructor(
    private readonly botId: string,
    private readonly apiBase: string,
  ) {
    this.sessionId = createSessionId(botId);
    try {
      // Only a visitor who actually clicked Talk to expert stays in human mode.
      this.humanChat = window.localStorage.getItem(`${MODE_KEY_PREFIX}${botId}`) === 'human';
    } catch {
      this.humanChat = false;
    }
    this.host = document.createElement('div');
    this.host.setAttribute('data-chatbot-saas-widget', botId);
    this.host.setAttribute('data-open', 'false');
    this.host.setAttribute('data-position', 'right');
    this.host.style.setProperty('--cbs-primary', DEFAULT_PRIMARY_COLOR);
    this.host.style.setProperty('--cbs-font', DEFAULT_FONT);
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = WIDGET_STYLES;
    this.shadow.appendChild(style);

    this.launcher = element('button', 'cbs-launcher');
    this.launcher.type = 'button';
    this.launcher.setAttribute('aria-label', DEFAULT_BUTTON_TEXT);
    this.launcherIcon = svgIcon('cbs-icon-chat', ICON_PATHS.MessageCircle);
    const closeIcon = svgIcon('cbs-icon-close', ['M18 6 6 18', 'M6 6l12 12']);
    this.launcherLabel = element('span', 'cbs-launcher-label', DEFAULT_BUTTON_TEXT);
    this.launcher.append(this.launcherIcon, closeIcon, this.launcherLabel);

    this.panel = element('section', 'cbs-panel');
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Chat');

    const header = element('header', 'cbs-header');
    this.avatar = element('img', 'cbs-avatar');
    this.avatar.alt = '';
    this.avatar.hidden = true;
    const headerCopy = element('div', 'cbs-header-copy');
    this.headerTitle = element('div', 'cbs-header-title', this.headerLabel);
    const subtitle = element('div', 'cbs-header-subtitle', 'We usually reply right away');
    headerCopy.append(this.headerTitle, subtitle);
    this.resetButton = element('button', 'cbs-reset');
    this.resetButton.type = 'button';
    this.resetButton.setAttribute('aria-label', 'Start a new chat with AI answers');
    this.resetButton.setAttribute('title', 'New chat — AI answers again');
    this.resetButton.appendChild(svgIcon('', ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7']));
    this.closeButton = element('button', 'cbs-close');
    this.closeButton.type = 'button';
    this.closeButton.setAttribute('aria-label', 'Close chat');
    this.closeButton.appendChild(svgIcon('', ['M18 6 6 18', 'M6 6l12 12']));
    header.append(this.avatar, headerCopy, this.resetButton, this.closeButton);

    this.messages = element('div', 'cbs-messages');
    this.messages.setAttribute('role', 'log');
    this.messages.setAttribute('aria-live', 'polite');
    this.messages.setAttribute('aria-label', 'Conversation');
    this.suggestions = element('div', 'cbs-suggestions');

    this.form = element('form', 'cbs-composer');
    this.input = element('input', 'cbs-input');
    this.input.type = 'text';
    this.input.maxLength = 4000;
    this.input.placeholder = 'Type your message…';
    this.input.setAttribute('aria-label', 'Message');
    this.sendButton = element('button', 'cbs-send', 'Send');
    this.sendButton.type = 'submit';
    this.form.append(this.input, this.sendButton);

    this.panel.append(header, this.messages, this.suggestions, this.form);
    this.shadow.append(this.launcher, this.panel);

    this.launcher.addEventListener('click', () => this.setOpen(this.host.getAttribute('data-open') !== 'true'));
    this.closeButton.addEventListener('click', () => this.setOpen(false));
    this.resetButton.addEventListener('click', () => this.resetChat());
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const message = this.input.value;
      this.input.value = '';
      void this.sendMessage(message);
    });
  }

  public mount(): void {
    // Repeated embed tags share one widget and polling loop.
    const selector = `[data-chatbot-saas-widget="${this.botId}"]`;
    const existing = document.querySelector(selector);
    if (existing) return;
    document.body.appendChild(this.host);
    void this.loadConfig();
  }

  /** Drop the saved session + handoff mode so the next chat starts fresh with AI answers. */
  private resetChat(): void {
    try {
      window.localStorage.removeItem(`${SESSION_KEY_PREFIX}${this.botId}`);
      window.localStorage.removeItem(`${MODE_KEY_PREFIX}${this.botId}`);
    } catch {
      // In-memory state still resets on reload when storage is unavailable.
    }
    window.location.reload();
  }

  private setOpen(open: boolean): void {
    this.host.setAttribute('data-open', open ? 'true' : 'false');
    this.launcher.setAttribute('aria-label', open ? 'Close chat' : this.launcherLabel.textContent || DEFAULT_BUTTON_TEXT);
    if (open) {
      this.scrollToBottom();
      this.input.focus();
    }
  }

  private scrollToBottom(): void {
    const scroll = (): void => {
      this.messages.scrollTop = this.messages.scrollHeight;
    };
    if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(scroll);
    else scroll();
  }

  private appendTyping(): HTMLElement {
    const row = element('div', 'cbs-message cbs-assistant');
    const bubble = element('div', 'cbs-bubble cbs-typing');
    bubble.setAttribute('aria-label', 'Loading');
    for (let i = 0; i < 3; i += 1) bubble.appendChild(element('span'));
    row.appendChild(bubble);
    this.messages.appendChild(row);
    this.scrollToBottom();
    return row;
  }

  private appendMessage(role: ChatRole, text: string, expert = false): HTMLElement {
    const row = element('div', `cbs-message cbs-${role}${expert ? ' cbs-expert' : ''}`);
    const bubble = element('div', 'cbs-bubble');
    if (expert) bubble.appendChild(element('div', 'cbs-expert-label', 'Expert'));
    const body = element('div', 'cbs-message-body', text);
    bubble.appendChild(body);
    row.appendChild(bubble);
    this.messages.appendChild(row);
    this.scrollToBottom();
    return row;
  }

  private appendSystemNote(text: string): void {
    const row = element('div', 'cbs-message cbs-system');
    const bubble = element('div', 'cbs-bubble', text);
    row.appendChild(bubble);
    this.messages.appendChild(row);
    this.scrollToBottom();
  }

  private appendHandoffButton(row: HTMLElement, question: string): void {
    const button = element('button', 'cbs-handoff', 'Talk to expert');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (this.busy || this.humanChat) return;
      this.busy = true;
      this.setComposerEnabled(false);
      button.disabled = true;
      button.textContent = 'Connecting…';
      void this.sendHandoff(question)
        .then(() => {
          button.remove();
          this.appendSystemNote("You're connected to an expert. We'll reply here shortly.");
        })
        .catch((error) => {
          button.disabled = false;
          button.textContent = 'Talk to expert';
          this.appendError(errorText(error));
        })
        .finally(() => {
          this.busy = false;
          this.setComposerEnabled(true);
          if (this.humanChat) this.startExpertPolling();
        });
    });
    row.appendChild(button);
    this.scrollToBottom();
  }

  private async sendHandoff(question: string): Promise<void> {
    const envelope = await this.requestJson<ApiEnvelope<HandoffData>>(`${this.apiBase}/chat/handoff`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatbotId: this.botId,
        sessionId: this.sessionId,
        message: question,
        pageUrl: window.location.href,
      }),
    });
    if (envelope.success !== true) {
      throw new Error(asText(envelope.error?.message) || 'Could not reach an expert. Please try again.');
    }
    this.humanChat = true;
    this.messages.replaceChildren();
    this.seenMessageIds.clear();
    this.expertCursor = undefined;
    try {
      window.localStorage.setItem(`${MODE_KEY_PREFIX}${this.botId}`, 'human');
    } catch {
      // In-memory mode still works for this page load.
    }
  }

  private startExpertPolling(): void {
    if (this.handoffTimer !== null) return;
    void this.pollExpertReplies();
    this.handoffTimer = window.setInterval(() => void this.pollExpertReplies(), 4000);
  }

  private async pollExpertReplies(): Promise<void> {
    if (this.busy || this.polling) return;
    this.polling = true;
    try {
      const query = new URLSearchParams({ chatbotId: this.botId, history: '1' });
      if (this.expertCursor) query.set('after', this.expertCursor);
      const envelope = await this.requestJson<ApiEnvelope<ExpertMessage[]>>(
        this.apiBase + '/chat/messages?' + query.toString(),
        { headers: { Authorization: 'Bearer ' + this.sessionId } },
        10_000,
      );
      if (this.busy || envelope.success !== true || !Array.isArray(envelope.data)) return;
      for (const item of envelope.data) {
        const id = asText(item.id);
        if (!id) continue;
        this.expertCursor = id;
        if (this.seenMessageIds.has(id)) continue;
        this.seenMessageIds.add(id);

        const content = asText(item.content);
        if (!content) continue;
        const role = asText(item.role);
        if (role === 'system') {
          const questionPrefix = 'Visitor asked to speak with an expert. Question: ';
          if (content.startsWith(questionPrefix)) this.appendMessage('user', content.slice(questionPrefix.length));
          continue;
        }
        // Historical mixed records can contain AI replies from before separation.
        if (role === 'user' || item.expert === true || item.websiteAssistant === true) {
          this.appendMessage(role === 'user' ? 'user' : 'assistant', content, item.expert === true);
        }
      }
    } catch {
      // The next tick resumes from the last rendered message.
    } finally {
      this.polling = false;
    }
  }

  private appendError(message: string, retry?: () => void): HTMLElement {
    const row = element('div', 'cbs-message cbs-error');
    const bubble = element('div', 'cbs-bubble');
    bubble.appendChild(element('span', '', message));
    if (retry) {
      const button = element('button', 'cbs-retry', 'Retry');
      button.type = 'button';
      button.addEventListener('click', retry);
      bubble.appendChild(button);
    }
    row.appendChild(bubble);
    this.messages.appendChild(row);
    this.scrollToBottom();
    return row;
  }

  private async requestJson<T>(url: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
      });
      if (!response.ok) {
        let message = `Request failed (${response.status}). Please try again.`;
        try {
          const body = (await response.json()) as ApiEnvelope<unknown>;
          const serverMessage = asText(body.error?.message);
          if (serverMessage) message = serverMessage;
        } catch {
          // Non-JSON error responses still get a generic, safe message.
        }
        throw new Error(message);
      }
      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('The request timed out. Please try again.');
      }
      if (error instanceof TypeError) {
        throw new Error('Network error. Check your connection and try again.');
      }
      throw error;
    } finally {
      window.clearTimeout(timer);
    }
  }

  private async loadConfig(): Promise<void> {
    this.configLoading = this.appendTyping();
    try {
      const envelope = await this.requestJson<ApiEnvelope<PublicConfig>>(
        `${this.apiBase}/chat/config/${encodeURIComponent(this.botId)}`,
      );
      const config = envelope.data;
      if (envelope.success !== true || !config) {
        throw new Error(asText(envelope.error?.message) || 'Chat configuration is unavailable.');
      }
      this.applyConfig(config);
      this.configLoading?.remove();
      this.configLoading = null;
      this.configError?.remove();
      this.configError = null;
      if (this.humanChat) {
        this.startExpertPolling();
      } else {
        this.appendMessage('assistant', this.welcomeMessage);
        this.renderSuggestions();
      }
    } catch (error) {
      this.configLoading?.remove();
      this.configLoading = null;
      this.configError?.remove();
      this.configError = this.appendError(errorText(error), () => void this.loadConfig());
    }
  }

  private applyConfig(config: PublicConfig): void {
    const appearance = isRecord(config.appearance) ? (config.appearance as Appearance) : {};
    this.host.style.setProperty('--cbs-primary', safeColor(appearance.primaryColor));
    this.host.style.setProperty('--cbs-font', safeFont(appearance.fontFamily));
    this.host.setAttribute('data-position', appearance.position === 'bottom-left' ? 'left' : 'right');

    this.headerLabel = asText(appearance.headerText) || asText(appearance.chatbotName) || asText(config.name) || 'Chat';
    this.headerTitle.textContent = this.headerLabel;
    const buttonText = asText(appearance.buttonText) || DEFAULT_BUTTON_TEXT;
    this.launcherLabel.textContent = buttonText;
    this.launcher.setAttribute('aria-label', buttonText);

    const avatarUrl = safeUrl(appearance.avatar);
    if (avatarUrl) {
      this.avatar.src = avatarUrl;
      this.avatar.hidden = false;
    } else {
      this.avatar.removeAttribute('src');
      this.avatar.hidden = true;
    }

    const iconName = asText(appearance.icon);
    if (ICON_PATHS[iconName]) {
      while (this.launcherIcon.firstChild) this.launcherIcon.removeChild(this.launcherIcon.firstChild);
      for (const pathData of ICON_PATHS[iconName]) {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', pathData);
        this.launcherIcon.appendChild(path);
      }
    }

    const name = asText(appearance.chatbotName) || asText(config.name);
    this.welcomeMessage =
      asText(config.welcomeMessage) ||
      asText(appearance.welcomeMessage) ||
      (name ? `Hello! I'm ${name}. How can I help you today?` : DEFAULT_WELCOME);

    const suggestions = Array.isArray(appearance.initialSuggestions) ? appearance.initialSuggestions : [];
    this.suggestionLabels = suggestions
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim().slice(0, 200))
      .slice(0, 10);
  }

  private renderSuggestions(): void {
    while (this.suggestions.firstChild) this.suggestions.removeChild(this.suggestions.firstChild);
    for (const label of this.suggestionLabels) {
      const chip = element('button', 'cbs-suggestion', label);
      chip.type = 'button';
      chip.addEventListener('click', () => void this.sendMessage(label));
      this.suggestions.appendChild(chip);
    }
  }

  private clearSuggestions(): void {
    while (this.suggestions.firstChild) this.suggestions.removeChild(this.suggestions.firstChild);
  }

  private setComposerEnabled(enabled: boolean): void {
    this.input.disabled = !enabled;
    this.sendButton.disabled = !enabled;
  }

  private remember(role: ChatRole, content: string): void {
    this.history.push({ role, content });
    if (this.history.length > 20) this.history.splice(0, this.history.length - 20);
  }

  private async sendMessage(rawMessage: string, retry?: { clientMessageId?: string; humanChat: boolean }): Promise<void> {
    const message = rawMessage.trim();
    if (!message || this.busy || (retry && retry.humanChat !== this.humanChat)) return;
    this.busy = true;
    this.setComposerEnabled(false);
    this.clearSuggestions();
    if (!retry) this.remember('user', message);
    const humanChat = this.humanChat;
    if (!humanChat && !retry) this.appendMessage('user', message);
    const clientMessageId = humanChat ? retry?.clientMessageId ?? randomId() : undefined;

    const typing = this.appendTyping();
    const payload = JSON.stringify({
      chatbotId: this.botId,
      sessionId: this.sessionId,
      message,
      clientMessageId,
      pageUrl: window.location.href,
    });
    try {
      if (this.humanChat) {
        const live = await this.requestJson<ApiEnvelope<LiveMessageData>>(
          `${this.apiBase}/chat/live-message`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
          },
          60_000,
        );
        if (live.success !== true) {
          throw new Error(asText(live.error?.message) || 'Could not send your message. Please try again.');
        }
        typing.remove();
        const messageId = asText(live.data?.messageId);
        const reply = asText(live.data?.reply);
        const replyId = asText(live.data?.replyId);
        if (!messageId || !this.seenMessageIds.has(messageId)) {
          if (messageId) this.seenMessageIds.add(messageId);
          this.appendMessage('user', message);
        }
        if (reply) {
          if (!replyId || !this.seenMessageIds.has(replyId)) {
            if (replyId) this.seenMessageIds.add(replyId);
            this.remember('assistant', reply);
            this.appendMessage('assistant', reply);
          }
        } else {
          this.appendSystemNote('Sent to our team — an expert will reply here shortly.');
        }
        this.startExpertPolling();
        return;
      }

      const envelope = await this.requestJson<ApiEnvelope<ChatData>>(
        `${this.apiBase}/chat/message`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        },
        60_000,
      );
      const reply = asText(envelope.data?.reply);
      if (envelope.success !== true || !reply) {
        throw new Error(asText(envelope.error?.message) || 'The assistant did not return a reply.');
      }
      const messageId = asText(envelope.data?.messageId);
      if (messageId) {
        this.seenMessageIds.add(messageId);
      }
      const needsHuman = envelope.data?.needsHuman === true;
      this.remember('assistant', reply);
      typing.remove();
      const row = this.appendMessage('assistant', reply);
      if (needsHuman) this.appendHandoffButton(row, message);
    } catch (error) {
      typing.remove();
      const failure = this.appendError(errorText(error), () => {
        if (this.busy || this.humanChat !== humanChat) return;
        failure.remove();
        void this.sendMessage(message, { clientMessageId, humanChat });
      });
    } finally {
      this.busy = false;
      this.setComposerEnabled(true);
      if (this.host.getAttribute('data-open') === 'true') this.input.focus();
    }
  }
}

function start(): void {
  const script = document.currentScript as HTMLScriptElement | null;
  const botId = readBotId(script);
  if (!botId) return;

  const widget = new ChatbotWidget(botId, readApiBase(script));
  if (document.body) widget.mount();
  else document.addEventListener('DOMContentLoaded', () => widget.mount(), { once: true });
}

start();
