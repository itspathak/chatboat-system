import { env } from '../../config/env';
import { logger } from '../../config/logger';
import type { SearchHit, VectorPoint, VectorStore } from './vector.interface';

/** Minimal Qdrant-compatible adapter. Requires VECTOR_ENDPOINT and a pre-created
 *  collection (named by VECTOR_COLLECTION) with a vector size matching the embedding model. */
export class QdrantStore implements VectorStore {
  readonly name = 'qdrant';

  private get base(): string {
    return `${env.vectorEndpoint.replace(/\/$/, '')}/collections/${env.vectorCollection}`;
  }

  private headers(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      ...(env.vectorApiKey ? { 'api-key': env.vectorApiKey } : {}),
    };
  }

  async upsert(points: VectorPoint[]): Promise<void> {
    if (!points.length) return;
    const response = await fetch(`${this.base}/points?wait=true`, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify({
        points: points.map((point) => ({
          id: point.id,
          vector: point.embedding,
          payload: {
            knowledgeBaseId: point.knowledgeBaseId,
            sourceId: point.sourceId,
            chunkIndex: point.chunkIndex,
            title: point.title,
            content: point.content,
          },
        })),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Vector upsert failed: ${response.status} ${await response.text()}`);
  }

  async search(params: {
    knowledgeBaseId: string;
    query: string;
    sourceIds: string[];
    embedding?: number[];
    topK: number;
  }): Promise<SearchHit[]> {
    if (!params.embedding) return [];
    const response = await fetch(`${this.base}/points/search`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        vector: params.embedding,
        limit: params.topK,
        with_payload: true,
        filter: {
          must: [
            { key: 'knowledgeBaseId', match: { value: params.knowledgeBaseId } },
            { key: 'sourceId', match: { any: params.sourceIds } },
          ],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      logger.error({ status: response.status }, 'Vector search failed');
      return [];
    }
    const body = (await response.json()) as {
      result?: { id: string; score: number; payload?: Record<string, unknown> }[];
    };
    return (body.result ?? []).map((hit) => ({
      chunkId: String(hit.id),
      sourceId: String(hit.payload?.sourceId ?? ''),
      title: typeof hit.payload?.title === 'string' ? hit.payload.title : null,
      content: String(hit.payload?.content ?? ''),
      score: hit.score,
    }));
  }

  async remove(ids: string[]): Promise<void> {
    if (!ids.length) return;
    await fetch(`${this.base}/points/delete?wait=true`, {
      method: 'POST',
      headers: this.headers(),
      // Callers pass source IDs. The upsert payload stores sourceId but not a
      // chunkId, so filtering on chunkId silently left orphaned vectors behind.
      body: JSON.stringify({ filter: { must: [{ key: 'sourceId', match: { any: ids } }] } }),
      signal: AbortSignal.timeout(15_000),
    }).catch((error) => logger.warn({ err: error }, 'Vector delete failed'));
  }
}
