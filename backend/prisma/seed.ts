import 'dotenv/config';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { FREE_PLAN_CODE, ensureFreeSubscription } from '../src/modules/subscriptions/free-plan';

const prisma = new PrismaClient();

const products = [
  {
    name: 'Website Customer Support Bot',
    slug: 'customer-support',
    description: 'Answers product, pricing and policy questions from your website and help docs.',
    systemPrompt:
      'You are a friendly customer support assistant. Answer accurately using the knowledge base. Be concise, helpful and never invent facts. Offer to connect the visitor with a human when information is unavailable.',
    monthlyPrice: 1499,
    yearlyPrice: 14990,
    messageLimit: 2000,
    tokenLimit: 2_000_000,
    documentLimit: 20,
    websitePageLimit: 100,
    maxChatbots: 2,
    features: ['Website import', 'Document upload', 'FAQ training', 'Conversation history', 'Custom branding'],
    appearance: { primaryColor: '#4f46e5', buttonText: 'Chat with us', position: 'bottom-right' },
  },
  {
    name: 'Lead Generation Bot',
    slug: 'lead-generation',
    description: 'Qualifies visitors, collects contact details and routes hot leads to your team.',
    systemPrompt:
      'You are a lead qualification assistant. Ask concise questions to understand the visitor needs, collect their name, email and phone when appropriate, and summarize the lead. Never invent business information.',
    monthlyPrice: 1999,
    yearlyPrice: 19990,
    messageLimit: 3000,
    tokenLimit: 3_000_000,
    documentLimit: 20,
    websitePageLimit: 100,
    maxChatbots: 3,
    features: ['Lead capture', 'Custom questions', 'Website import', 'Conversation export'],
    appearance: { primaryColor: '#0ea5e9', buttonText: 'Talk to our team', position: 'bottom-right' },
  },
  {
    name: 'Real Estate Assistant',
    slug: 'real-estate',
    description: 'Helps buyers explore listings, amenities, pricing and site visits.',
    systemPrompt:
      'You are a real-estate assistant. Share property details only from the knowledge base. Do not promise availability, discounts or returns. Suggest scheduling a site visit.',
    monthlyPrice: 2499,
    yearlyPrice: 24990,
    messageLimit: 3000,
    tokenLimit: 3_000_000,
    documentLimit: 30,
    websitePageLimit: 150,
    maxChatbots: 3,
    features: ['Listing import', 'Document upload', 'Visit scheduling guidance'],
    appearance: { primaryColor: '#16a34a', buttonText: 'Explore properties', position: 'bottom-right' },
  },
  {
    name: 'Clinic Information Bot',
    slug: 'clinic',
    description: 'Handles appointment questions, timings, services and clinic policies.',
    systemPrompt:
      'You are a clinic information assistant. Never diagnose, prescribe or give emergency advice. Share timings, services and contact details only from the knowledge base.',
    monthlyPrice: 1499,
    yearlyPrice: 14990,
    messageLimit: 2000,
    tokenLimit: 2_000_000,
    documentLimit: 20,
    websitePageLimit: 100,
    maxChatbots: 2,
    features: ['Appointment guidance', 'Service information', 'Website import'],
    appearance: { primaryColor: '#059669', buttonText: 'Ask us', position: 'bottom-right' },
  },
  {
    name: 'Coaching Institute Bot',
    slug: 'coaching',
    description: 'Answers course, fee, batch and admission questions for institutes.',
    systemPrompt:
      'You are a coaching institute assistant. Share course and admission information only from the knowledge base. Never guarantee results or placements.',
    monthlyPrice: 1299,
    yearlyPrice: 12990,
    messageLimit: 2000,
    tokenLimit: 2_000_000,
    documentLimit: 20,
    websitePageLimit: 100,
    maxChatbots: 2,
    features: ['Course details', 'Admission guidance', 'FAQ training'],
    appearance: { primaryColor: '#7c3aed', buttonText: 'Ask about courses', position: 'bottom-right' },
  },
  {
    name: 'Automobile Garage Bot',
    slug: 'garage',
    description: 'Explains services, estimates, timings and booking steps for garages.',
    systemPrompt:
      'You are an automobile garage assistant. Share services and pricing only from the knowledge base. Do not invent repair costs or technical diagnoses.',
    monthlyPrice: 999,
    yearlyPrice: 9990,
    messageLimit: 1000,
    tokenLimit: 1_000_000,
    documentLimit: 10,
    websitePageLimit: 50,
    maxChatbots: 1,
    features: ['Service information', 'Booking guidance', 'Custom branding'],
    appearance: { primaryColor: '#f97316', buttonText: 'Book a service', position: 'bottom-right' },
  },
];

async function main(): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@chatbot-saas.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      name: 'Platform Admin',
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
    update: { role: 'SUPER_ADMIN', status: 'ACTIVE', passwordHash },
  });

  for (const product of products) {
    const record = await prisma.chatbotProduct.upsert({
      where: { slug: product.slug },
      create: {
        ...product,
        currency: 'INR',
        defaultModel: process.env.OPENAI_CHAT_MODEL ?? 'gpt-4o-mini',
        defaultEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',
        features: product.features as Prisma.InputJsonValue,
        appearance: product.appearance as Prisma.InputJsonValue,
      },
      update: {
        name: product.name,
        description: product.description,
        systemPrompt: product.systemPrompt,
        monthlyPrice: product.monthlyPrice,
        yearlyPrice: product.yearlyPrice,
        isActive: true,
      },
    });

    await prisma.subscriptionPlan.upsert({
      where: { code: `${product.slug}-monthly` },
      create: {
        productId: record.id,
        name: `${product.name} — Monthly`,
        code: `${product.slug}-monthly`,
        billingCycle: 'MONTHLY',
        price: product.monthlyPrice,
        currency: 'INR',
        messageLimit: product.messageLimit,
        tokenLimit: product.tokenLimit,
        documentLimit: product.documentLimit,
        websitePageLimit: product.websitePageLimit,
        maxChatbots: product.maxChatbots,
        sortOrder: 0,
      },
      update: { price: product.monthlyPrice, isActive: true },
    });

    await prisma.subscriptionPlan.upsert({
      where: { code: `${product.slug}-yearly` },
      create: {
        productId: record.id,
        name: `${product.name} — Yearly`,
        code: `${product.slug}-yearly`,
        billingCycle: 'YEARLY',
        price: product.yearlyPrice,
        currency: 'INR',
        messageLimit: product.messageLimit,
        tokenLimit: product.tokenLimit,
        documentLimit: product.documentLimit,
        websitePageLimit: product.websitePageLimit,
        maxChatbots: product.maxChatbots,
        sortOrder: 1,
      },
      update: { price: product.yearlyPrice, isActive: true },
    });
  }

  // Demo-only plan: every local user gets real, active access without a payment.
  const hostProduct = await prisma.chatbotProduct.findFirst({
    where: { isActive: true, deletedAt: null },
    orderBy: { sortOrder: 'asc' },
  });
  if (!hostProduct) throw new Error('No active product found to host the free plan');

  const freeLimits = {
    messageLimit: 100_000,
    tokenLimit: 10_000_000,
    documentLimit: 1_000,
    websitePageLimit: 10_000,
    maxChatbots: 100,
  };
  await prisma.subscriptionPlan.upsert({
    where: { code: FREE_PLAN_CODE },
    create: {
      productId: hostProduct.id,
      name: 'Free Access — Monthly',
      code: FREE_PLAN_CODE,
      billingCycle: 'MONTHLY',
      price: 0,
      currency: 'INR',
      ...freeLimits,
      trialDays: 0,
      isActive: true,
      sortOrder: -1,
      deletedAt: null,
    },
    update: { price: 0, isActive: true, deletedAt: null, ...freeLimits },
  });

  // Remove old demo subscriptions that were created without any payment record.
  const unpaidDemoSubscriptions = await prisma.subscription.findMany({
    where: {
      status: { in: ['active', 'past_due', 'pending', 'suspended'] },
      plan: { code: { not: FREE_PLAN_CODE } },
      payments: { none: {} },
    },
    select: { id: true },
  });
  if (unpaidDemoSubscriptions.length) {
    await prisma.subscription.updateMany({
      where: { id: { in: unpaidDemoSubscriptions.map((subscription) => subscription.id) } },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });
  }

  // Backfill existing customers so the current account works immediately after seeding.
  const customers = await prisma.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true } });
  for (const customer of customers) {
    await ensureFreeSubscription(customer.id, prisma);
  }

  await prisma.aiProviderConfig.upsert({
    where: { name: 'default' },
    create: {
      name: 'default',
      provider: 'openai',
      chatModel: process.env.OPENAI_CHAT_MODEL ?? 'gpt-4o-mini',
      embeddingModel: process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small',
      costPerMillionInputTokens: 0.15,
      costPerMillionOutputTokens: 0.6,
    },
    update: {},
  });

  await prisma.adminSetting.upsert({
    where: { key: 'subscription.gracePeriodDays' },
    create: { key: 'subscription.gracePeriodDays', value: 3, description: 'Days of chatbot access after a failed payment' },
    update: {},
  });
  await prisma.adminSetting.upsert({
    where: { key: 'crawler.maxPages' },
    create: { key: 'crawler.maxPages', value: 50, description: 'Default website crawl page limit' },
    update: {},
  });
  await prisma.adminSetting.upsert({
    where: { key: 'crawler.maxDepth' },
    create: { key: 'crawler.maxDepth', value: 3, description: 'Default website crawl depth' },
    update: {},
  });
  await prisma.adminSetting.upsert({
    where: { key: 'crawler.requestDelayMs' },
    create: { key: 'crawler.requestDelayMs', value: 500, description: 'Delay between crawler requests' },
    update: {},
  });
  await prisma.adminSetting.upsert({
    where: { key: 'conversation.retentionDays' },
    create: { key: 'conversation.retentionDays', value: 365, description: 'Days of conversation history to keep; 0 disables cleanup' },
    update: {},
  });
  await prisma.adminSetting.upsert({
    where: { key: 'chat.fallbackMessage' },
    create: {
      key: 'chat.fallbackMessage',
      value: "I don't have that information right now. Please contact the business directly.",
      description: 'Fallback used when knowledge is unavailable',
    },
    update: {},
  });

  console.log(`Seed complete. Admin: ${adminEmail} / ${adminPassword}`);
  console.log(`Free access plan ready: ${FREE_PLAN_CODE} (no payment required in local mode).`);
  console.log('Set razorpayPlanId on paid plans before enabling real checkout.');
}

void main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
