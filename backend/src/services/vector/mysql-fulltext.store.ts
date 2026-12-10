import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import type { SearchHit, VectorPoint, VectorStore } from './vector.interface';

const STOPWORDS = new Set([
  'about', 'are', 'can', 'does', 'for', 'how', 'the', 'tell', 'what', 'when', 'where', 'which',
  'who', 'with', 'you', 'your', 'please', 'and', 'could', 'would',
]);

function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((term) => term.length >= 3 && !STOPWORDS.has(term));
}

/** Keyword retrieval backed by MySQL FULLTEXT. Embeddings are stored in MySQL for
 *  future reranking but are not required for this store. */
export class MySqlFullTextStore implements VectorStore {
  readonly name = 'mysql-fulltext';

  async upsert(points: VectorPoint[]): Promise<void> {
    // Chunks are written by the indexing service; embeddings are stored there as JSON.
    // This method exists so external stores can be swapped in without changing callers.
    void points;
  }

  async search(params: {
    knowledgeBaseId: string;
    query: string;
    sourceIds: string[];
    embedding?: number[];
    topK: number;
  }): Promise<SearchHit[]> {
    const queryWords = [...new Set(words(params.query))];
    if (!queryWords.length || !params.sourceIds.length) return [];

    const matchExpression = queryWords.join(' ');
    const chunks = await prisma.$queryRaw<Array<{
      id: string;
      sourceId: string;
      title: string | null;
      content: string;
    }>>(Prisma.sql`
      SELECT id, sourceId, title, content
      FROM KnowledgeChunk
      WHERE knowledgeBaseId = ${params.knowledgeBaseId}
        AND sourceId IN (${Prisma.join(params.sourceIds)})
        AND MATCH(content) AGAINST (${matchExpression} IN BOOLEAN MODE)
      ORDER BY MATCH(content) AGAINST (${matchExpression} IN BOOLEAN MODE) DESC, id ASC
      LIMIT 200
    `);
    if (!chunks.length) return [];

    const tokenized = chunks.map((chunk) => ({
      chunk,
      words: new Set(words(chunk.content)),
    }));
    const documentFrequency = new Map(
      queryWords.map((word) => [word, tokenized.filter((item) => item.words.has(word)).length]),
    );
    const idf = new Map(
      queryWords.map((word) => [word, Math.log(1 + chunks.length / (1 + (documentFrequency.get(word) ?? 0)))]),
    );
    const totalWeight = queryWords.reduce((sum, word) => sum + (idf.get(word) ?? 0), 0) || 1;

    const ranked = tokenized
      .map(({ chunk, words }) => {
        const score = queryWords.reduce(
          (sum, word) => sum + (words.has(word) ? (idf.get(word) ?? 0) : 0),
          0,
        ) / totalWeight;
        return { ...chunk, score };
      })
      .filter((chunk) => chunk.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, params.topK);

    return ranked.map((chunk) => ({
      chunkId: chunk.id,
      sourceId: chunk.sourceId,
      title: chunk.title,
      content: chunk.content,
      score: chunk.score,
    }));
  }

  async remove(ids: string[]): Promise<void> {
    void ids; // Deletion is handled by foreign keys in MySQL.
  }
}
