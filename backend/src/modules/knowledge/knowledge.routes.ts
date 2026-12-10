import { Router } from 'express';
import multer from 'multer';
import { authenticate, requireCustomer } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { asyncHandler } from '../../utils/async';
import { sendSuccess } from '../../utils/response';
import { BadRequestError } from '../../utils/errors';
import { z } from 'zod';
import * as service from './knowledge.service';
import * as crawler from './crawler.service';

export const knowledgeRouter = Router();
knowledgeRouter.use(authenticate, requireCustomer);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

const manualSchema = z.object({
  name: z.string().min(2).max(255),
  content: z.string().min(10).max(100_000),
  type: z.enum(['MANUAL', 'FAQ']).default('MANUAL'),
});

const crawlSchema = z.object({
  chatbotId: z.string().min(4).max(32),
  url: z.string().url().max(1024),
  maxPages: z.number().int().min(1).max(200).optional(),
  maxDepth: z.number().int().min(0).max(6).optional(),
  pageUrls: z.array(z.string().url()).max(50).optional(),
});

knowledgeRouter.get(
  '/chatbots/:chatbotId/sources',
  asyncHandler(async (req, res) => sendSuccess(res, await service.listSources(req.user!.id, req.params.chatbotId))),
);

knowledgeRouter.post(
  '/chatbots/:chatbotId/sources',
  validateBody(manualSchema),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await service.createManualSource(req.user!.id, req.params.chatbotId, req.body), undefined, 201),
  ),
);

knowledgeRouter.post(
  '/chatbots/:chatbotId/reindex',
  asyncHandler(async (req, res) => sendSuccess(res, { queued: await service.reindexAll(req.user!.id, req.params.chatbotId) })),
);

knowledgeRouter.delete(
  '/sources/:sourceId',
  asyncHandler(async (req, res) => {
    await service.deleteSource(req.user!.id, req.params.sourceId);
    sendSuccess(res, { deleted: true });
  }),
);

knowledgeRouter.post(
  '/sources/:sourceId/retry',
  asyncHandler(async (req, res) => {
    await service.retrySource(req.user!.id, req.params.sourceId);
    sendSuccess(res, { queued: true });
  }),
);

knowledgeRouter.get(
  '/sources/:sourceId/download',
  asyncHandler(async (req, res) => {
    const file = await service.getSourceForDownload(req.user!.id, req.params.sourceId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.name.replace(/"/g, '')}"`);
    res.send(file.buffer);
  }),
);

knowledgeRouter.post(
  '/documents/upload',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new BadRequestError('A file is required');
    const chatbotId = req.body?.chatbotId;
    if (typeof chatbotId !== 'string' || !chatbotId) throw new BadRequestError('chatbotId is required');
    sendSuccess(
      res,
      await service.uploadDocument(req.user!.id, chatbotId, {
        buffer: req.file.buffer,
        originalname: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
      }),
      undefined,
      201,
    );
  }),
);

knowledgeRouter.post(
  '/crawler/start',
  validateBody(crawlSchema),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await crawler.startCrawl(req.user!.id, req.body.chatbotId, req.body.url, req.body), undefined, 201),
  ),
);

knowledgeRouter.get(
  '/crawler/jobs',
  asyncHandler(async (req, res) => {
    const chatbotId = typeof req.query.chatbotId === 'string' ? req.query.chatbotId : undefined;
    sendSuccess(res, await crawler.listCrawlJobs(req.user!.id, chatbotId));
  }),
);

knowledgeRouter.get(
  '/crawler/jobs/:jobId',
  asyncHandler(async (req, res) =>
    sendSuccess(res, await crawler.getCrawlJob(req.user!.id, req.params.jobId)),
  ),
);

knowledgeRouter.post(
  '/crawler/jobs/:jobId/retry',
  asyncHandler(async (req, res) => {
    await crawler.retryCrawlJob(req.user!.id, req.params.jobId);
    sendSuccess(res, { queued: true });
  }),
);

knowledgeRouter.post(
  '/crawler/jobs/:jobId/retry-failed',
  validateBody(z.object({ chatbotId: z.string().min(4).max(32) })),
  asyncHandler(async (req, res) =>
    sendSuccess(res, await crawler.retryFailedPages(req.user!.id, req.body.chatbotId, req.params.jobId), undefined, 201),
  ),
);
