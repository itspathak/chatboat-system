import type { AiProvider, ChatOptions, ChatResult } from './provider.interface';

const VECTOR_SIZE = 256;

/** Question words alone often miss the wording used on a website; add the same
 *  intent terms the retrieval layer uses so extractive answers stay grounded. */
const INTENT_TERMS: { pattern: RegExp; terms: string[] }[] = [
  { pattern: /\b(location|located|where|based|address|global|clients)\b/i, terms: ['based', 'location', 'address', 'located'] },
  { pattern: /\b(service|services|offer|provide|work)\b/i, terms: ['services', 'service', 'solutions', 'offer'] },
  { pattern: /\b(contact|email|phone|call|reach)\b/i, terms: ['contact', 'email', 'phone', 'reach'] },
  { pattern: /\b(about|about us|yourself|your company|your business)\b/i, terms: ['services', 'solutions', 'company', 'business', 'team', 'platform'] },
  { pattern: /\b(project|projects|portfolio|case study)\b/i, terms: ['projects', 'portfolio', 'case', 'studies', 'clients', 'work'] },
  { pattern: /\b(cost|costing|price|pricing|charge|budget|quote|estimate)\b/i, terms: ['cost', 'pricing', 'price', 'budget', 'estimate', 'fee', 'fees'] },
  { pattern: /\b(book|booking|appointment|reserve|reservation|schedule)\b/i, terms: ['book', 'booking', 'appointment', 'reserve', 'reservation', 'schedule'] },
  { pattern: /\b(hours|timings|open|close|opening)\b/i, terms: ['hours', 'timings', 'opens', 'closes', 'opening'] },
];

const STOPWORDS = new Set([
  'are', 'can', 'do', 'does', 'for', 'from', 'do', 'offer', 'provide', 'get', 'how', 'is', 'me', 'my', 'our', 'please',
  'tell', 'the', 'their', 'there', 'this', 'what', 'when', 'where', 'which', 'who',
  'why', 'with', 'you', 'your',
]);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter(Boolean);
}

function hash(value: string): number {
  let hashValue = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hashValue ^= value.charCodeAt(i);
    hashValue = Math.imul(hashValue, 16777619);
  }
  return hashValue >>> 0;
}

/** Deterministic hashed bag-of-words embedding. No network or external key required. */
export function localEmbedding(text: string): number[] {
  const vector = new Array<number>(VECTOR_SIZE).fill(0);
  for (const token of tokenize(text)) vector[hash(token) % VECTOR_SIZE] += 1;
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  return norm ? vector.map((value) => value / norm) : vector;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function extractKnowledge(system: string): string[] {
  const match = system.match(/Knowledge base excerpts \(authoritative for business facts\):\n([\s\S]*?)\n\nIf the answer is not present/);
  if (!match?.[1] || match[1].includes('No relevant knowledge was found.')) return [];
  return match[1]
    .split(/\n(?=\[Source )/)
    .map((block) => block.replace(/^\[Source[^\]]*\]\n/, '').trim())
    .filter(Boolean);
}

interface SourceExcerpt {
  title?: string;
  url?: string;
  content: string;
}

/** Parse the source blocks from the system prompt, including the crawled page URL. */
function extractSources(system: string): SourceExcerpt[] {
  const section = system.match(/Knowledge base excerpts \(authoritative for business facts\):\n([\s\S]*?)\n\nIf the answer is not present/)?.[1];
  if (!section || section.includes('No relevant knowledge was found.')) return [];
  const blocks = section.split(/\n(?=\[Source )/);
  return blocks.map((block) => {
    const header = block.match(/^\[Source \d+(?:: ([^\]|]+))?(?: \| URL: ([^\]]+))?\]/);
    return {
      title: header?.[1]?.trim(),
      url: header?.[2]?.trim(),
      content: block.replace(/^\[Source[^\]]*\]\n/, '').trim(),
    };
  });
}

/** True when the visitor wants a clickable page link rather than a factual answer. */
function wantsLink(question: string): boolean {
  return /\b(link|url|page link|bhej|bhejo|visit|open kare?|kahan se dekhe?n?|where can i (find|read|see))\b/i.test(question);
}

const LINK_WORDS = new Set([
  'link', 'links', 'url', 'urls', 'page', 'pages', 'bhej', 'bhejo', 'bhejiye', 'dijiye',
  'visit', 'open', 'kahan', 'dekhe', 'chaie', 'chahiye', 'muje', 'mere', 'please', 'kya',
]);

function pathTokens(url: string): string[] {
  try {
    return tokenize(new URL(url).pathname);
  } catch {
    return tokenize(url);
  }
}

function answerWithLink(question: string, sources: SourceExcerpt[], website?: string): string | null {
  const candidates = sources.filter((source) => source.url && /^https?:\/\//i.test(source.url));
  if (!candidates.length) {
    return website && /^https?:\/\//i.test(website) ? `You can visit us at ${website}.` : null;
  }
  // Keep short/stopword tokens (e.g. "why us" → /why-us) for URL matching;
  // link-intent words are excluded so "page link" alone falls back to home.
  const wanted = tokenize(question).filter((token) => token.length >= 2 && !LINK_WORDS.has(token));
  const scored = candidates.map((source) => {
    const pathWords = pathTokens(source.url!);
    const pathHits = wanted.filter((word) => pathWords.includes(word)).length;
    const phraseMatch = wanted.length > 1 && pathWords.join('').includes(wanted.join('')) ? 20 : 0;
    const words = new Set(tokenize(`${source.title ?? ''} ${source.content}`));
    const contentHits = wanted.filter((word) => words.has(word)).length;
    return { source, score: phraseMatch + pathHits * 8 + contentHits };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (best.score === 0) return null;
  return `You can view it here: ${best.source.url}`;
}

function extractFallback(system: string): string {
  const match = system.match(/reply exactly: "([^"]+)"/);
  return match?.[1] ?? "I don't have that information right now. Please contact the business directly.";
}

function businessLines(system: string): Record<string, string> {
  const block = system.match(/Business information:\n([\s\S]*?)(?:\nBusiness-specific|\nCustomer customizations|\nKnowledge base excerpts)/)?.[1] ?? '';
  const result: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const match = line.match(/^- ([^:]+):\s*(.+)$/);
    if (match) result[match[1].toLowerCase()] = match[2];
  }
  return result;
}

function sentences(text: string): string[] {
  // Crawled SPA copy is often a stack of short labels ("All work" / "View Case Study").
  // Re-join lines that don't end a sentence so each thought becomes one readable candidate.
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const merged: string[] = [];
  for (const line of lines) {
    const previous = merged[merged.length - 1];
    if (previous && !/[.!?:]["']?$/.test(previous) && `${previous} ${line}`.length < 320) {
      merged[merged.length - 1] = `${previous} ${line}`;
    } else {
      merged.push(line);
    }
  }

  return merged
    .join('\n')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => {
      if (sentence.length < 12 || sentence.endsWith('?')) return false;
      if (/^(?:For .+; )?(?:Name|Opening hours|Opens|Day of week|Price|Service|Street address|Return policy): /.test(sentence)) return true;
      if (sentence.length < 24) return false;
      // Label stacks ("All work / View Case Study / Filter case studies") are UI text, not prose.
      if (!/[.!?]["']?$/.test(sentence) && sentence.length < 90) return false;
      // Form labels and CTA buttons are not business facts, even when they contain "email" or "book".
      if (/^(enter|select|choose|submit|click|book|start with|sign up|invalid|required|tell us|enquire|learn more|read more|get started|explore|view all|see all)\b/i.test(sentence)) return false;
      // Contact details come from the business profile; placeholder addresses (jane@company.com) must never leak.
      if (/\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(sentence)) return false;
      // CSS class names and minified UI fragments ("case-detail__orbit--one") are not readable content.
      if (/\w__|\w--\w/.test(sentence)) return false;
      // App-shell strings from the site's JS bundle (theme toggles, React warnings).
      // App-shell strings from the site's JS bundle (theme toggles, React warnings).
      if (/\b(useTheme|must be used inside|switch to (light|dark) (mode|theme)|light (mode|theme)|dark (mode|theme)|querySelector|addEventListener|componentDid|not allowed)\b/i.test(sentence)) return false;
      if (/(navigate\(\)|React\.useEffect|fetch\(|=>\s)/.test(sentence)) return false;
      // Skip JS-bundle label lists such as "Mobile UX Fixes API-First Web Apps".
      const lowercaseWords = sentence.match(/\b[a-z][a-z'-]{2,}\b/g)?.length ?? 0;
      return lowercaseWords >= 1 || sentence.length >= 90;
    });
}

/** The email that belongs to the crawled site (matches its host label) beats random inbox addresses. */
function pickEmail(corpora: string[], website?: string): string | undefined {
  const emails = [...new Set(corpora.flatMap((value) => [...value.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)].map((m) => m[0])))];
  if (!emails.length) return undefined;
  const label = website
    ? website.replace(/^https?:\/\//, '').split('/')[0].split('.').filter((part) => !['www'].includes(part))[0].toLowerCase()
    : '';
  return (label ? emails.find((value) => value.toLowerCase().includes(label)) : undefined) ?? emails[0];
}

function answerFromKnowledge(
  question: string,
  knowledge: string[],
  website?: string,
  preferred?: { email?: string; phone?: string },
): string | null {
  const corpus = knowledge.join('\n');
  const wantsContact = /\b(contact|email|mail|phone|call|reach|write to|talk to)\b/i.test(question);
  if (wantsContact) {
    const parts: string[] = [];
    const email = preferred?.email || pickEmail(knowledge, website);
    const phone = preferred?.phone || corpus.match(/\+?\d[\d()\s-]{7,}\d/)?.[0].trim();
    if (/\b(email|mail|write|contact)\b/i.test(question) && email) parts.push(`email us at ${email}`);
    if (/\b(phone|call|contact|reach|talk)\b/i.test(question) && phone) parts.push(`call us at ${phone}`);
    if (parts.length) return `You can ${parts.join(' or ')}.`;
    // Never answer a contact question with marketing copy such as "email sequences".
    return null;
  }

  const wanted = new Set(tokenize(question).filter((token) => token.length >= 3 && !STOPWORDS.has(token)));
  const intents = INTENT_TERMS.filter((intent) => intent.pattern.test(question));
  const topics = [...wanted].filter((word) => !intents.some((intent) =>
    intent.pattern.test(word) || intent.terms.includes(word)));
  const wantsPrice = /\b(price|prices|pricing|cost|fee|fees|how much)\b/i.test(question);
  for (const intent of intents) {
    if (intent.pattern.test(question)) intent.terms.forEach((term) => wanted.add(term));
  }
  if (!wanted.size) return null;

  const scored = knowledge
    .flatMap(sentences)
    .map((sentence) => {
      const unique = new Set(tokenize(sentence).filter((word) => !STOPWORDS.has(word)));
      if (topics.length && !topics.every((topic) => unique.has(topic))) return { sentence, score: 0 };
      if (wantsPrice && !/(?:[$€£₹]\s*\d|\d\s*(?:USD|EUR|GBP|INR)\b|\bfree of charge\b|\bno fee\b)/i.test(sentence)) return { sentence, score: 0 };
      const overlap = [...wanted].filter((word) => unique.has(word)).length;
      const lexical = overlap / Math.sqrt(Math.max(1, wanted.size * unique.size));
      const informative = Math.min(0.12, sentence.length / 1200);
      return { sentence, score: lexical + informative };
    })
    .filter((item) => item.score >= 0.2)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) return null;

  // Long passages already read as a paragraph, so one is enough; short facts need up to two.
  const limit = scored[0].sentence.length >= 200 ? 1 : 2;
  const chosen: string[] = [];
  for (const item of scored) {
    const words = new Set(tokenize(item.sentence));
    const repeated = chosen.some((previous) => {
      const previousWords = new Set(tokenize(previous));
      const shared = [...words].filter((word) => previousWords.has(word)).length;
      const union = new Set([...words, ...previousWords]).size;
      return shared / Math.max(1, union) > 0.55;
    });
    if (!repeated) chosen.push(item.sentence);
    if (chosen.length >= limit) break;
  }
  const trimToSentence = (sentence: string): string => {
    if (sentence.length <= 200) return sentence;
    const parts = sentence.split(/(?<=[.!?])/).map((part) => part.trim()).filter(Boolean);
    const first = parts[0] ?? '';
    return (first.length >= 100 ? parts.slice(0, 1) : parts.slice(0, 2)).join(' ');
  };

  // A single passage can carry unrelated footer copy; stop once we have a complete answer.
  const answer = trimToSentence(chosen[0]);
  if (answer.length >= 120) return answer.slice(0, 1200);
  return [answer, ...chosen.slice(1).map(trimToSentence)].join(' ').slice(0, 1200);
}

function answerFromBusiness(question: string, system: string): string | null {
  const fields = businessLines(system);
  const has = (...keys: string[]) => keys.some((key) => Boolean(fields[key] && fields[key] !== 'Not provided'));
  const value = (...keys: string[]) => keys.map((key) => fields[key]).find((item) => item && item !== 'Not provided');

  if (/\b(website ka naam|site ka naam|company ka naam|business ka naam|naam kya hai|company name|what is your (company|business) name)\b/.test(question)) {
    const name = value('name');
    if (name) return `The website is ${name}.`;
  }
  if (/\b(email|mail)\b/.test(question) && has('email')) {
    return `You can email us at ${value('email')}.`;
  }
  if (/\b(phone|call|contact|contact number|mobile|telephone|reach|get in touch)\b/.test(question)) {
    const options: string[] = [];
    if (has('email')) options.push(`email us at ${value('email')}`);
    if (has('phone')) options.push(`call us at ${value('phone')}`);
    if (options.length) return `You can ${options.join(' or ')}.`;
  }
  if (/\b(address|location|where are you)\b/.test(question) && has('address')) {
    return `Our address is ${value('address')}.`;
  }
  if (/\b(hours|open|timing|opening hours)\b/.test(question) && has('opening hours')) {
    return `Our opening hours are ${value('opening hours')}.`;
  }
  if (/\b(website|site)\b/.test(question) && has('website')) {
    return `Our website is ${value('website')}.`;
  }
  if (
    /\b(service|services|offer|offering|what do you (do|offer)|what can you do|aap kya karte ho|ap kya karte ho|tum kya karte ho|kya dete ho|kaise madad|madad kya|help)\b/.test(question) &&
    has('description') &&
    !/\b(cost|price|pricing|project|case study|portfolio)\b/.test(question)
  ) {
    const description = value('description');
    if (description) return description;
  }
  if (
    /\b(who are you|what do you do|about you|about us|tell me about|what is your company|what is this business|aap kaun ho|aap kon ho|tum kaun ho|ap kaun ho|tu kaun hai|aap kya ho|apne bare me|apne baare me|apna naam kya|your name|who r u)\b/.test(question) &&
    !/\b(project|projects|cost|price|pricing|service|services|product|products|case|portfolio)\b/.test(question)
  ) {
    const name = value('name');
    const category = value('category');
    const description = value('description');
    if (name || description) {
      const intro = name ? `We are ${name}${category ? `, a ${category.toLowerCase()} business` : ''}.` : '';
      return [intro, description].filter(Boolean).join(' ');
    }
  }
  return null;
}

/**
 * Local, grounded provider. It never invents facts: answers are assembled only from
 * retrieved knowledge excerpts and explicit business profile fields in the system prompt.
 * Use AI_PROVIDER=openai with a real key for generative answers.
 */
export class LocalProvider implements AiProvider {
  readonly name = 'local-extractive';

  async chat(options: ChatOptions): Promise<ChatResult> {
    const system = options.messages.find((message) => message.role === 'system')?.content ?? '';
    const question = [...options.messages].reverse().find((message) => message.role === 'user')?.content ?? '';
    const fallback = extractFallback(system);
    const knowledge = extractKnowledge(system);

    let content: string;
    if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))[!.,\s]*$/i.test(question.trim())) {
      content = 'Hello! How can I help you today?';
    } else {
      const fields = businessLines(system);
      const provided = (key: string) => {
        const value = fields[key];
        return value && value !== 'Not provided' ? value : undefined;
      };
      const website = provided('website');
      // The crawled website is authoritative; business-profile fields are only a fallback.
      content =
        (wantsLink(question) ? answerWithLink(question, extractSources(system), website) : null) ??
        answerFromKnowledge(question, knowledge, website, {
          email: provided('email'),
          phone: provided('phone'),
        }) ??
        (system.includes('Use the website excerpts as the sole evidence for business facts.') ? null : answerFromBusiness(question, system)) ??
        fallback;
    }

    const promptTokens = options.messages.reduce((sum, message) => sum + estimateTokens(message.content), 0);
    const completionTokens = estimateTokens(content);
    return {
      content,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
      },
      model: this.name,
    };
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map(localEmbedding);
  }
}
