import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';

function parse(schema: ZodTypeAny, value: unknown) {
  return (_req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(value);
    if (!result.success) return next(result.error);
    next();
  };
}

export const validateBody = (schema: ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) return next(result.error);
  req.body = result.data;
  next();
};

export const validateQuery = (schema: ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.query);
  if (!result.success) return next(result.error);
  Object.defineProperty(req, 'validatedQuery', { value: result.data, configurable: true });
  next();
};

export const validateParams = (schema: ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.params);
  if (!result.success) return next(result.error);
  Object.defineProperty(req, 'validatedParams', { value: result.data, configurable: true });
  next();
};

export { parse as validateValue };
