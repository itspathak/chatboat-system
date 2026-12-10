import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { NotFoundError } from '../../utils/errors';
import { isAdminScope } from '../../middleware/scope';
import type { BusinessInput } from './business.validation';

function jsonOrNull(value: unknown): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (value === null || value === undefined) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

export async function listBusinesses(userId: string) {
  return prisma.business.findMany({
    where: { deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { chatbots: { where: { deletedAt: null } } } } },
  });
}

export async function getBusiness(userId: string, businessId: string) {
  const business = await prisma.business.findFirst({
    where: { id: businessId, deletedAt: null, ...(isAdminScope() ? {} : { ownerId: userId }) },
  });
  if (!business) throw new NotFoundError('Business not found');
  return business;
}

export async function createBusiness(userId: string, input: BusinessInput) {
  return prisma.business.create({
    data: {
      ownerId: userId,
      name: input.name,
      category: input.category,
      description: input.description ?? '',
      websiteUrl: input.websiteUrl || null,
      address: input.address ?? null,
      phone: input.phone ?? null,
      email: input.email || null,
      openingHours: jsonOrNull(input.openingHours),
      services: jsonOrNull(input.services),
      additionalInstructions: input.additionalInstructions ?? null,
    },
  });
}

export async function updateBusiness(userId: string, businessId: string, input: Partial<BusinessInput>) {
  await getBusiness(userId, businessId);
  const data: Prisma.BusinessUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.category !== undefined) data.category = input.category;
  if (input.description !== undefined) data.description = input.description;
  if (input.websiteUrl !== undefined) data.websiteUrl = input.websiteUrl || null;
  if (input.address !== undefined) data.address = input.address;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.email !== undefined) data.email = input.email || null;
  if (input.openingHours !== undefined) data.openingHours = jsonOrNull(input.openingHours);
  if (input.services !== undefined) data.services = jsonOrNull(input.services);
  if (input.additionalInstructions !== undefined) data.additionalInstructions = input.additionalInstructions;
  return prisma.business.update({ where: { id: businessId }, data });
}

export async function deleteBusiness(userId: string, businessId: string): Promise<void> {
  await getBusiness(userId, businessId);
  await prisma.business.update({ where: { id: businessId }, data: { deletedAt: new Date() } });
}
