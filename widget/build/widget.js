"use strict";(()=>{var _=`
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
`;var O="chatbot-saas:session:",w="chatbot-saas:mode:",R="#4f46e5",M='system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',P="Hello! How can I help you today?",v="Chat with us",I="http://www.w3.org/2000/svg",U=/^[A-Z0-9_]{4,32}$/,q=/^#[0-9a-fA-F]{6}$/,j=/^[A-Za-z0-9 ,.'"_-]+$/,E={MessageCircle:["M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"],Chat:["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],Bot:["M12 8V4H8","M10 6h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4z","M9 13h.01","M15 13h.01","M9 17h6"],Headphones:["M3 18v-6a9 9 0 0 1 18 0v6","M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z","M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"]};function V(n){return typeof n=="object"&&n!==null}function r(n){return typeof n=="string"?n.trim():""}function W(n){let e=r(n);return q.test(e)?e:R}function Y(n){let e=r(n);return!e||e.length>100||!j.test(e)?M:`${e}, ${M}`}function J(n){let e=r(n);if(!e)return null;try{let t=new URL(e,window.location.href);return t.protocol==="https:"||t.protocol==="http:"?t.href:null}catch(t){return null}}function T(n){return n instanceof Error&&n.message?n.message:"Something went wrong. Please try again."}function a(n,e,t){let s=document.createElement(n);return e&&(s.className=e),t!==void 0&&(s.textContent=t),s}function x(n,e){let t=document.createElementNS(I,"svg");t.setAttribute("class",n),t.setAttribute("viewBox","0 0 24 24"),t.setAttribute("aria-hidden","true");for(let s of e){let i=document.createElementNS(I,"path");i.setAttribute("d",s),t.appendChild(i)}return t}function N(){var e,t;let n=Array.from(document.querySelectorAll("script[data-bot-id]"));return(t=(e=n.filter(s=>s.src.includes("widget.js")).pop())!=null?e:n.pop())!=null?t:null}function G(n){var o;let e=r(n==null?void 0:n.dataset.botId),t=r(window.CHATBOT_SAAS_BOT_ID),s=e||t?"":r((o=N())==null?void 0:o.dataset.botId),i=(e||t||s).toUpperCase();return U.test(i)?i:(console.error("[chatbot-saas] Missing or invalid bot ID. Add data-bot-id to the script tag."),null)}function K(n){let e=n!=null?n:N(),t=r(e==null?void 0:e.dataset.apiBase),s=r(window.CHATBOT_SAAS_API_BASE),i="";if(e!=null&&e.src)try{i=`${new URL(e.src,window.location.href).origin}/api/v1`}catch(l){i=""}return(t||s||i||`${window.location.origin}/api/v1`).replace(/\/+$/,"")}function z(){let n=window.crypto.getRandomValues(new Uint8Array(16));return n[6]=n[6]&15|64,n[8]=n[8]&63|128,Array.from(n,t=>t.toString(16).padStart(2,"0")).join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5")}function X(n){let e=`${O}${n}`;try{let s=window.localStorage.getItem(e);if(s&&/^visitor-[a-f0-9]{32}$/i.test(s))return s}catch(s){}let t="visitor-"+z().replace(/-/g,"");try{window.localStorage.setItem(e,t),window.localStorage.removeItem(`${w}${n}`)}catch(s){}return t}var k=class{constructor(e,t){this.botId=e;this.apiBase=t;this.history=[];this.suggestionLabels=[];this.welcomeMessage=P;this.headerLabel="Chat";this.busy=!1;this.polling=!1;this.configLoading=null;this.configError=null;this.handoffTimer=null;this.humanChat=!1;this.seenMessageIds=new Set;this.sessionId=X(e);try{this.humanChat=window.localStorage.getItem(`${w}${e}`)==="human"}catch(c){this.humanChat=!1}this.host=document.createElement("div"),this.host.setAttribute("data-chatbot-saas-widget",e),this.host.setAttribute("data-open","false"),this.host.setAttribute("data-position","right"),this.host.style.setProperty("--cbs-primary",R),this.host.style.setProperty("--cbs-font",M),this.shadow=this.host.attachShadow({mode:"open"});let s=document.createElement("style");s.textContent=_,this.shadow.appendChild(s),this.launcher=a("button","cbs-launcher"),this.launcher.type="button",this.launcher.setAttribute("aria-label",v),this.launcherIcon=x("cbs-icon-chat",E.MessageCircle);let i=x("cbs-icon-close",["M18 6 6 18","M6 6l12 12"]);this.launcherLabel=a("span","cbs-launcher-label",v),this.launcher.append(this.launcherIcon,i,this.launcherLabel),this.panel=a("section","cbs-panel"),this.panel.setAttribute("role","dialog"),this.panel.setAttribute("aria-label","Chat");let o=a("header","cbs-header");this.avatar=a("img","cbs-avatar"),this.avatar.alt="",this.avatar.hidden=!0;let l=a("div","cbs-header-copy");this.headerTitle=a("div","cbs-header-title",this.headerLabel);let d=a("div","cbs-header-subtitle","We usually reply right away");l.append(this.headerTitle,d),this.resetButton=a("button","cbs-reset"),this.resetButton.type="button",this.resetButton.setAttribute("aria-label","Start a new chat with AI answers"),this.resetButton.setAttribute("title","New chat \xE2\u20AC\u201D AI answers again"),this.resetButton.appendChild(x("",["M20 11a8 8 0 1 0-2.3 5.7","M20 4v7h-7"])),this.closeButton=a("button","cbs-close"),this.closeButton.type="button",this.closeButton.setAttribute("aria-label","Close chat"),this.closeButton.appendChild(x("",["M18 6 6 18","M6 6l12 12"])),o.append(this.avatar,l,this.resetButton,this.closeButton),this.messages=a("div","cbs-messages"),this.messages.setAttribute("role","log"),this.messages.setAttribute("aria-live","polite"),this.messages.setAttribute("aria-label","Conversation"),this.suggestions=a("div","cbs-suggestions"),this.form=a("form","cbs-composer"),this.input=a("input","cbs-input"),this.input.type="text",this.input.maxLength=4e3,this.input.placeholder="Type your message\xE2\u20AC\xA6",this.input.setAttribute("aria-label","Message"),this.sendButton=a("button","cbs-send","Send"),this.sendButton.type="submit",this.form.append(this.input,this.sendButton),this.panel.append(o,this.messages,this.suggestions,this.form),this.shadow.append(this.launcher,this.panel),this.launcher.addEventListener("click",()=>this.setOpen(this.host.getAttribute("data-open")!=="true")),this.closeButton.addEventListener("click",()=>this.setOpen(!1)),this.resetButton.addEventListener("click",()=>this.resetChat()),this.form.addEventListener("submit",c=>{c.preventDefault();let h=this.input.value;this.input.value="",this.sendMessage(h)})}mount(){let e=`[data-chatbot-saas-widget="${this.botId}"]`;document.querySelector(e)||(document.body.appendChild(this.host),this.loadConfig())}resetChat(){try{window.localStorage.removeItem(`${O}${this.botId}`),window.localStorage.removeItem(`${w}${this.botId}`)}catch(e){}window.location.reload()}setOpen(e){this.host.setAttribute("data-open",e?"true":"false"),this.launcher.setAttribute("aria-label",e?"Close chat":this.launcherLabel.textContent||v),e&&(this.scrollToBottom(),this.input.focus())}scrollToBottom(){let e=()=>{this.messages.scrollTop=this.messages.scrollHeight};typeof window.requestAnimationFrame=="function"?window.requestAnimationFrame(e):e()}appendTyping(){let e=a("div","cbs-message cbs-assistant"),t=a("div","cbs-bubble cbs-typing");t.setAttribute("aria-label","Loading");for(let s=0;s<3;s+=1)t.appendChild(a("span"));return e.appendChild(t),this.messages.appendChild(e),this.scrollToBottom(),e}appendMessage(e,t,s=!1){let i=a("div",`cbs-message cbs-${e}${s?" cbs-expert":""}`),o=a("div","cbs-bubble");s&&o.appendChild(a("div","cbs-expert-label","Expert"));let l=a("div","cbs-message-body",t);return o.appendChild(l),i.appendChild(o),this.messages.appendChild(i),this.scrollToBottom(),i}appendSystemNote(e){let t=a("div","cbs-message cbs-system"),s=a("div","cbs-bubble",e);t.appendChild(s),this.messages.appendChild(t),this.scrollToBottom()}appendHandoffButton(e,t){let s=a("button","cbs-handoff","Talk to expert");s.type="button",s.addEventListener("click",()=>{this.busy||this.humanChat||(this.busy=!0,this.setComposerEnabled(!1),s.disabled=!0,s.textContent="Connecting\xE2\u20AC\xA6",this.sendHandoff(t).then(()=>{s.remove(),this.appendSystemNote("You're connected to an expert. We'll reply here shortly.")}).catch(i=>{s.disabled=!1,s.textContent="Talk to expert",this.appendError(T(i))}).finally(()=>{this.busy=!1,this.setComposerEnabled(!0),this.humanChat&&this.startExpertPolling()}))}),e.appendChild(s),this.scrollToBottom()}async sendHandoff(e){var s;let t=await this.requestJson(`${this.apiBase}/chat/handoff`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chatbotId:this.botId,sessionId:this.sessionId,message:e,pageUrl:window.location.href})});if(t.success!==!0)throw new Error(r((s=t.error)==null?void 0:s.message)||"Could not reach an expert. Please try again.");this.humanChat=!0,this.messages.replaceChildren(),this.seenMessageIds.clear(),this.expertCursor=void 0;try{window.localStorage.setItem(`${w}${this.botId}`,"human")}catch(i){}}startExpertPolling(){this.handoffTimer===null&&(this.pollExpertReplies(),this.handoffTimer=window.setInterval(()=>void this.pollExpertReplies(),4e3))}async pollExpertReplies(){if(!(this.busy||this.polling)){this.polling=!0;try{let e=new URLSearchParams({chatbotId:this.botId,history:"1"});this.expertCursor&&e.set("after",this.expertCursor);let t=await this.requestJson(this.apiBase+"/chat/messages?"+e.toString(),{headers:{Authorization:"Bearer "+this.sessionId}},1e4);if(this.busy||t.success!==!0||!Array.isArray(t.data))return;for(let s of t.data){let i=r(s.id);if(!i||(this.expertCursor=i,this.seenMessageIds.has(i)))continue;this.seenMessageIds.add(i);let o=r(s.content);if(!o)continue;let l=r(s.role);if(l==="system"){let d="Visitor asked to speak with an expert. Question: ";o.startsWith(d)&&this.appendMessage("user",o.slice(d.length));continue}(l==="user"||s.expert===!0||s.websiteAssistant===!0)&&this.appendMessage(l==="user"?"user":"assistant",o,s.expert===!0)}}catch(e){}finally{this.polling=!1}}}appendError(e,t){let s=a("div","cbs-message cbs-error"),i=a("div","cbs-bubble");if(i.appendChild(a("span","",e)),t){let o=a("button","cbs-retry","Retry");o.type="button",o.addEventListener("click",t),i.appendChild(o)}return s.appendChild(i),this.messages.appendChild(s),this.scrollToBottom(),s}async requestJson(e,t,s=2e4){var l,d;let i=new AbortController,o=window.setTimeout(()=>i.abort(),s);try{let c=await fetch(e,{...t,signal:i.signal,headers:{Accept:"application/json",...(l=t==null?void 0:t.headers)!=null?l:{}}});if(!c.ok){let h=`Request failed (${c.status}). Please try again.`;try{let u=await c.json(),f=r((d=u.error)==null?void 0:d.message);f&&(h=f)}catch(u){}throw new Error(h)}return await c.json()}catch(c){throw c instanceof DOMException&&c.name==="AbortError"?new Error("The request timed out. Please try again."):c instanceof TypeError?new Error("Network error. Check your connection and try again."):c}finally{window.clearTimeout(o)}}async loadConfig(){var e,t,s,i,o;this.configLoading=this.appendTyping();try{let l=await this.requestJson(`${this.apiBase}/chat/config/${encodeURIComponent(this.botId)}`),d=l.data;if(l.success!==!0||!d)throw new Error(r((e=l.error)==null?void 0:e.message)||"Chat configuration is unavailable.");this.applyConfig(d),(t=this.configLoading)==null||t.remove(),this.configLoading=null,(s=this.configError)==null||s.remove(),this.configError=null,this.humanChat?this.startExpertPolling():(this.appendMessage("assistant",this.welcomeMessage),this.renderSuggestions())}catch(l){(i=this.configLoading)==null||i.remove(),this.configLoading=null,(o=this.configError)==null||o.remove(),this.configError=this.appendError(T(l),()=>void this.loadConfig())}}applyConfig(e){let t=V(e.appearance)?e.appearance:{};this.host.style.setProperty("--cbs-primary",W(t.primaryColor)),this.host.style.setProperty("--cbs-font",Y(t.fontFamily)),this.host.setAttribute("data-position",t.position==="bottom-left"?"left":"right"),this.headerLabel=r(t.headerText)||r(t.chatbotName)||r(e.name)||"Chat",this.headerTitle.textContent=this.headerLabel;let s=r(t.buttonText)||v;this.launcherLabel.textContent=s,this.launcher.setAttribute("aria-label",s);let i=J(t.avatar);i?(this.avatar.src=i,this.avatar.hidden=!1):(this.avatar.removeAttribute("src"),this.avatar.hidden=!0);let o=r(t.icon);if(E[o]){for(;this.launcherIcon.firstChild;)this.launcherIcon.removeChild(this.launcherIcon.firstChild);for(let c of E[o]){let h=document.createElementNS(I,"path");h.setAttribute("d",c),this.launcherIcon.appendChild(h)}}let l=r(t.chatbotName)||r(e.name);this.welcomeMessage=r(e.welcomeMessage)||r(t.welcomeMessage)||(l?`Hello! I'm ${l}. How can I help you today?`:P);let d=Array.isArray(t.initialSuggestions)?t.initialSuggestions:[];this.suggestionLabels=d.filter(c=>typeof c=="string"&&c.trim().length>0).map(c=>c.trim().slice(0,200)).slice(0,10)}renderSuggestions(){for(;this.suggestions.firstChild;)this.suggestions.removeChild(this.suggestions.firstChild);for(let e of this.suggestionLabels){let t=a("button","cbs-suggestion",e);t.type="button",t.addEventListener("click",()=>void this.sendMessage(e)),this.suggestions.appendChild(t)}}clearSuggestions(){for(;this.suggestions.firstChild;)this.suggestions.removeChild(this.suggestions.firstChild)}setComposerEnabled(e){this.input.disabled=!e,this.sendButton.disabled=!e}remember(e,t){this.history.push({role:e,content:t}),this.history.length>20&&this.history.splice(0,this.history.length-20)}async sendMessage(e,t){var c,h,u,f,A,S,L,B,H;let s=e.trim();if(!s||this.busy||t&&t.humanChat!==this.humanChat)return;this.busy=!0,this.setComposerEnabled(!1),this.clearSuggestions(),t||this.remember("user",s);let i=this.humanChat;!i&&!t&&this.appendMessage("user",s);let o=i?(c=t==null?void 0:t.clientMessageId)!=null?c:z():void 0,l=this.appendTyping(),d=JSON.stringify({chatbotId:this.botId,sessionId:this.sessionId,message:s,clientMessageId:o,pageUrl:window.location.href});try{if(this.humanChat){let g=await this.requestJson(`${this.apiBase}/chat/live-message`,{method:"POST",headers:{"Content-Type":"application/json"},body:d},6e4);if(g.success!==!0)throw new Error(r((h=g.error)==null?void 0:h.message)||"Could not send your message. Please try again.");l.remove();let m=r((u=g.data)==null?void 0:u.messageId),C=r((f=g.data)==null?void 0:f.reply),y=r((A=g.data)==null?void 0:A.replyId);(!m||!this.seenMessageIds.has(m))&&(m&&this.seenMessageIds.add(m),this.appendMessage("user",s)),C?(!y||!this.seenMessageIds.has(y))&&(y&&this.seenMessageIds.add(y),this.remember("assistant",C),this.appendMessage("assistant",C)):this.appendSystemNote("Sent to our team \xE2\u20AC\u201D an expert will reply here shortly."),this.startExpertPolling();return}let p=await this.requestJson(`${this.apiBase}/chat/message`,{method:"POST",headers:{"Content-Type":"application/json"},body:d},6e4),b=r((S=p.data)==null?void 0:S.reply);if(p.success!==!0||!b)throw new Error(r((L=p.error)==null?void 0:L.message)||"The assistant did not return a reply.");let $=r((B=p.data)==null?void 0:B.messageId);$&&this.seenMessageIds.add($);let D=((H=p.data)==null?void 0:H.needsHuman)===!0;this.remember("assistant",b),l.remove();let F=this.appendMessage("assistant",b);D&&this.appendHandoffButton(F,s)}catch(p){l.remove();let b=this.appendError(T(p),()=>{this.busy||this.humanChat!==i||(b.remove(),this.sendMessage(s,{clientMessageId:o,humanChat:i}))})}finally{this.busy=!1,this.setComposerEnabled(!0),this.host.getAttribute("data-open")==="true"&&this.input.focus()}}};function Z(){let n=document.currentScript,e=G(n);if(!e)return;let t=new k(e,K(n));document.body?t.mount():document.addEventListener("DOMContentLoaded",()=>t.mount(),{once:!0})}Z();})();
