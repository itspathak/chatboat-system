export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  [key: string]: unknown;
}

export type UserRole = 'SUPER_ADMIN' | 'CUSTOMER';
export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED';
export type ChatbotStatus = 'DRAFT' | 'ACTIVE' | 'SUSPENDED';
export type BillingCycle = 'MONTHLY' | 'YEARLY';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  businesses?: Array<{ id: string; name: string }>;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  businessName?: string;
  businessCategory?: string;
}

export interface LoginResponse {
  user: AuthUser;
  accessToken: string;
}

export interface RefreshResponse {
  accessToken: string;
  expiresIn: number;
}

export interface PlanLimits {
  messages: number;
  tokens: number;
  documents: number;
  pages: number;
  chatbots: number;
}

export interface Plan {
  id: string;
  code: string;
  name: string;
  billingCycle: BillingCycle;
  price: number;
  currency: string;
  razorpayPlanId?: string | null;
  limits: PlanLimits;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  features: string[];
  appearance: Record<string, unknown>;
  limits: PlanLimits;
  plans: Plan[];
}

export interface Business {
  id: string;
  ownerId?: string;
  name: string;
  category: string;
  description?: string | null;
  websiteUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  openingHours?: Record<string, string> | null;
  services?: string[] | null;
  additionalInstructions?: string | null;
  createdAt?: string;
  updatedAt?: string;
  owner?: { id: string; name: string; email: string };
}

export interface Appearance {
  chatbotName?: string;
  welcomeMessage?: string;
  primaryColor?: string;
  position?: 'bottom-right' | 'bottom-left';
  buttonText?: string;
  headerText?: string;
  icon?: string;
  avatar?: string;
  initialSuggestions?: string[];
  fontFamily?: string;
  [key: string]: unknown;
}

export interface AiConfig {
  model?: string;
  embeddingModel?: string;
  temperature?: number;
  maxTokens?: number;
  [key: string]: unknown;
}

export interface Chatbot {
  id: string;
  ownerId?: string;
  businessId: string;
  productId: string;
  subscriptionId?: string | null;
  name: string;
  status: ChatbotStatus;
  welcomeMessage: string;
  systemPromptOverride?: string | null;
  customInstructions?: string | null;
  appearance: Appearance;
  aiConfig: AiConfig;
  knowledgeBaseId?: string | null;
  createdAt: string;
  updatedAt: string;
  business?: { id: string; name: string; category?: string } | null;
  product?: { id: string; name: string; slug?: string } | null;
  _count?: { conversations?: number; domains?: number };
}

export interface CreateChatbotInput {
  businessId: string;
  productId: string;
  name: string;
  welcomeMessage?: string;
  systemPromptOverride?: string;
  customInstructions?: string;
  appearance?: Partial<Appearance>;
  aiConfig?: Partial<AiConfig>;
  domain?: string;
}

export interface UpdateChatbotInput {
  name?: string;
  welcomeMessage?: string;
  systemPromptOverride?: string | null;
  customInstructions?: string | null;
  appearance?: Partial<Appearance>;
  aiConfig?: Partial<AiConfig>;
  status?: ChatbotStatus;
}

export interface WebsiteDomain {
  id: string;
  domain: string;
  verified: boolean;
  verificationToken: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export type KnowledgeSourceType = 'WEBSITE' | 'DOCUMENT' | 'MANUAL' | 'FAQ';
export type ProcessingStatus = 'queued' | 'processing' | 'ready' | 'failed';

export interface KnowledgeSource {
  id: string;
  name: string;
  type: KnowledgeSourceType;
  sourceUrl?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  status: ProcessingStatus;
  chunkCount: number;
  errorMessage?: string | null;
  retryCount: number;
  lastIndexedAt?: string | null;
  createdAt: string;
}

export type CrawlStatus = 'queued' | 'running' | 'completed' | 'partially_completed' | 'failed';

export interface CrawlJob {
  id: string;
  chatbotId: string;
  baseUrl: string;
  status: CrawlStatus;
  maxPages: number;
  maxDepth: number;
  pagesCrawled: number;
  pagesFailed: number;
  config?: Record<string, unknown> | null;
  error?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  chatbot?: { id: string; name: string; owner?: { email: string } };
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tokensIn?: number | null;
  tokensOut?: number | null;
  responseTimeMs?: number | null;
  sources?: unknown;
  createdAt: string;
}

export interface ChatSource {
  title: string | null;
  excerpt: string;
  url?: string | null;
}

export interface ChatReply {
  reply: string;
  conversationId: string;
  messageId: string;
  sources: ChatSource[];
  needsHuman?: boolean;
}

export type ConversationType = 'ai' | 'expert';

export interface Conversation {
  id: string;
  chatbotId: string;
  visitorSessionId: string;
  websiteHost?: string | null;
  conversationType: ConversationType;
  visitorName?: string | null;
  visitorEmail?: string | null;
  status: string;
  messageCount: number;
  lastMessageAt?: string | null;
  createdAt: string;
  chatbot?: { id: string; name: string; owner?: { email: string } };
  _count?: { messages: number };
  messages?: ChatMessage[];
}

export interface DashboardStats {
  chatbots: number;
  activeChatbots: number;
  conversations: number;
  messages: number;
  remainingMessages: number;
  subscription: {
    status: string;
    planName: string;
    currentPeriodEnd: string | null;
    usable: boolean;
  } | null;
}

export interface UsageData {
  limits: PlanLimits | null;
  subscription: { status: string; usable: boolean } | null;
  currentPeriod: {
    periodStart: string;
    messages: number;
    tokens: number;
    documents: number;
    pages: number;
    estimatedCost: number;
  };
  chatbots: Array<{
    id: string;
    chatbotId: string;
    messages: number;
    tokensIn: number;
    tokensOut: number;
    documents: number;
    pages: number;
    estimatedCost: number;
    chatbot?: { id: string; name: string } | null;
  }>;
}

export interface Entitlement {
  subscriptionId: string;
  status: string;
  productId: string;
  planId: string;
  limits: PlanLimits;
  currentPeriodEnd: string | null;
  gracePeriodEndsAt: string | null;
  usable: boolean;
  price: number;
  currency: string;
  planName: string;
}

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  razorpaySubscriptionId?: string | null;
  status: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  nextBillingAt?: string | null;
  gracePeriodEndsAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  plan?: {
    id: string;
    name: string;
    billingCycle: BillingCycle;
    price: number;
    product?: { name: string; slug: string };
  };
  user?: { id: string; name: string; email: string };
}

export interface Payment {
  id: string;
  userId: string;
  subscriptionId?: string | null;
  razorpayPaymentId?: string | null;
  razorpayOrderId?: string | null;
  razorpaySubscriptionId?: string | null;
  amount: number;
  currency: string;
  status: string;
  method?: string | null;
  invoiceNumber?: string | null;
  receiptUrl?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
  user?: { id: string; name: string; email: string };
}

export interface Billing {
  subscription: Entitlement | null;
  usage: UsageData['currentPeriod'];
  payments: Payment[];
}

export interface CheckoutResponse {
  keyId: string;
  subscriptionId: string;
  shortUrl?: string | null;
  status: string;
  amount: number;
  currency: string;
  billingCycle: BillingCycle;
  planName: string;
}

export interface AdminSetting {
  key: string;
  value: unknown;
  description?: string | null;
  updatedAt: string;
}

export interface AiProviderConfig {
  id: string;
  name: string;
  provider: string;
  chatModel: string;
  embeddingModel: string;
  config?: unknown;
  costPerMillionInputTokens: number;
  costPerMillionOutputTokens: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverview {
  customers: number;
  activeSubscriptions: number;
  chatbots: number;
  conversations: number;
  suspendedUsers: number;
  failedPayments: number;
  monthlyRecurringRevenue: number;
  totalRevenue: number;
  ai: { messages: number; tokens: number; estimatedCost: number };
}

/** Generic row type for the admin tables, which expose different Prisma models. */
export type AdminRow = Record<string, any>;
