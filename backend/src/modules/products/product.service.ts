import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError } from '../../utils/errors';
import type { productSchema, planSchema } from './product.validation';
import type { z } from 'zod';

type ProductInput = z.infer<typeof productSchema>;
type PlanInput = z.infer<typeof planSchema>;

export async function listPublicProducts() {
  const products = await prisma.chatbotProduct.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      plans: {
        where: { isActive: true, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
      },
    },
  });
  return products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    monthlyPrice: Number(p.monthlyPrice),
    yearlyPrice: Number(p.yearlyPrice),
    currency: p.currency,
    features: p.features,
    appearance: p.appearance,
    limits: {
      messages: p.messageLimit,
      tokens: p.tokenLimit,
      documents: p.documentLimit,
      pages: p.websitePageLimit,
      chatbots: p.maxChatbots,
    },
    plans: p.plans.map((plan) => ({
      id: plan.id,
      code: plan.code,
      name: plan.name,
      billingCycle: plan.billingCycle,
      price: Number(plan.price),
      currency: plan.currency,
      razorpayPlanId: plan.razorpayPlanId,
      limits: {
        messages: plan.messageLimit,
        tokens: plan.tokenLimit,
        documents: plan.documentLimit,
        pages: plan.websitePageLimit,
        chatbots: plan.maxChatbots,
      },
    })),
  }));
}

export async function getPublicProduct(slug: string) {
  const products = await listPublicProducts();
  const product = products.find((p) => p.slug === slug);
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

export async function listAllProducts() {
  return prisma.chatbotProduct.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { _count: { select: { chatbots: true, plans: true } } },
  });
}

export async function getProduct(id: string) {
  const product = await prisma.chatbotProduct.findFirst({ where: { id, deletedAt: null } });
  if (!product) throw new NotFoundError('Product not found');
  return product;
}

export async function createProduct(input: ProductInput) {
  return prisma.chatbotProduct.create({
    data: {
      ...input,
      features: input.features as Prisma.InputJsonValue,
      appearance: input.appearance as Prisma.InputJsonValue,
    },
  });
}

export async function updateProduct(id: string, input: Partial<ProductInput>) {
  await getProduct(id);
  const { features, appearance, ...rest } = input;
  const data: Prisma.ChatbotProductUpdateInput = {
    ...rest,
    ...(features !== undefined ? { features: features as Prisma.InputJsonValue } : {}),
    ...(appearance !== undefined ? { appearance: appearance as Prisma.InputJsonValue } : {}),
  };
  return prisma.chatbotProduct.update({ where: { id }, data });
}

export async function deleteProduct(id: string): Promise<void> {
  await getProduct(id);
  await prisma.chatbotProduct.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
}

export async function listPlans(productId?: string) {
  return prisma.subscriptionPlan.findMany({
    where: { ...(productId ? { productId } : {}), deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { product: { select: { id: true, name: true, slug: true } } },
  });
}

export async function getPlan(id: string) {
  const plan = await prisma.subscriptionPlan.findFirst({ where: { id, deletedAt: null } });
  if (!plan) throw new NotFoundError('Plan not found');
  return plan;
}

export async function createPlan(input: PlanInput) {
  await getProduct(input.productId);
  return prisma.subscriptionPlan.create({ data: input });
}

export async function updatePlan(id: string, input: Partial<PlanInput>) {
  await getPlan(id);
  return prisma.subscriptionPlan.update({ where: { id }, data: input });
}

export async function deletePlan(id: string): Promise<void> {
  await getPlan(id);
  await prisma.subscriptionPlan.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
}
