import type { UserRole } from '@prisma/client';
import type { Chatbot } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
      };
      chatbot?: Chatbot;
      requestId?: string;
      rawBody?: string;
      validatedQuery?: Record<string, unknown>;
      validatedParams?: Record<string, unknown>;
    }
  }
}

export {};
