'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage, type PagedResult } from '@/lib/api';
import type { ApiMeta } from '@/types';

interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

export function useApi<T>(path: string | null | undefined, refreshMs?: number) {
  const [state, setState] = useState<ApiState<T>>({ data: null, error: null, loading: Boolean(path) });

  const request = useRef(0);
  const pending = useRef(false);
  const load = useCallback(async (silent = false) => {
    if (silent && pending.current) return null;
    const version = ++request.current;
    if (!path) {
      pending.current = false;
      setState({ data: null, error: null, loading: false });
      return null;
    }
    pending.current = true;
    if (!silent) setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const data = await api.get<T>(path);
      if (request.current === version) setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      if (request.current === version && !silent) setState({ data: null, error: errorMessage(error), loading: false });
      return null;
    } finally {
      if (request.current === version) pending.current = false;
    }
  }, [path]);

  useEffect(() => {
    void load();
    if (!refreshMs || !path) return;
    const timer = window.setInterval(() => void load(true), refreshMs);
    return () => window.clearInterval(timer);
  }, [load, path, refreshMs]);

  const refetch = useCallback(() => load(), [load]);
  return { ...state, refetch };
}

export function usePagedApi<T>(path: string | null | undefined, refreshMs?: number) {
  const [state, setState] = useState<ApiState<T> & { meta?: ApiMeta }>({
    data: null,
    error: null,
    loading: Boolean(path),
  });

  const load = useCallback(async (silent = false) => {
    if (!path) {
      setState({ data: null, error: null, loading: false });
      return null;
    }
    if (!silent) setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const result: PagedResult<T> = await api.getPaged<T>(path);
      setState({ data: result.data, meta: result.meta, error: null, loading: false });
      return result.data;
    } catch (error) {
      setState({ data: null, error: errorMessage(error), loading: false });
      return null;
    }
  }, [path]);

  useEffect(() => {
    void load();
    if (!refreshMs || !path) return;
    const timer = window.setInterval(() => void load(true), refreshMs);
    return () => window.clearInterval(timer);
  }, [load, path, refreshMs]);

  return { ...state, refetch: load };
}
