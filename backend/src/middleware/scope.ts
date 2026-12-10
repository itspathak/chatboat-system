import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestScope {
  userId: string;
  isAdmin: boolean;
}

const storage = new AsyncLocalStorage<RequestScope>();

export function runWithScope<T>(scope: RequestScope, callback: () => T): T {
  return storage.run(scope, callback);
}

/** SUPER_ADMIN requests can read and manage every tenant's resources from the dashboard. */
export function isAdminScope(): boolean {
  return storage.getStore()?.isAdmin === true;
}
