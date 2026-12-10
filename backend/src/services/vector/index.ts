import { env } from '../../config/env';
import { MySqlFullTextStore } from './mysql-fulltext.store';
import { QdrantStore } from './qdrant.store';
import type { VectorStore } from './vector.interface';

let instance: VectorStore | null = null;

export function getVectorStore(): VectorStore {
  if (!instance) {
    if (env.vectorProvider === 'qdrant') {
      if (!env.vectorEndpoint) throw new Error('VECTOR_ENDPOINT is required when VECTOR_PROVIDER=qdrant');
      instance = new QdrantStore();
    } else {
      instance = new MySqlFullTextStore();
    }
  }
  return instance;
}
