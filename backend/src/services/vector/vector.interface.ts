export interface VectorPoint {
  id: string;
  knowledgeBaseId: string;
  sourceId: string;
  chunkIndex: number;
  title?: string | null;
  content: string;
  embedding: number[];
}

export interface SearchHit {
  chunkId: string;
  sourceId: string;
  title?: string | null;
  content: string;
  score: number;
  /** URL of the crawled page this chunk came from, when available. */
  sourceUrl?: string | null;
}

export interface VectorStore {
  readonly name: string;
  upsert(points: VectorPoint[]): Promise<void>;
  search(params: { knowledgeBaseId: string; query: string; sourceIds: string[]; embedding?: number[]; topK: number }): Promise<SearchHit[]>;
  remove(ids: string[]): Promise<void>;
}
