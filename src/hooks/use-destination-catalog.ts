import { useCallback, useEffect, useState } from 'react';

import { destinationCatalog } from '@/services/destinationCatalogService';
import type {
  DestinationCatalogEntry,
  DestinationSearchOptions,
  DestinationSummary,
} from '@/services/destinationCatalogService';

export type DestinationCatalogState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
};

type CatalogResponse<T> = {
  key: string;
  data: T | null;
  loading: boolean;
  error: string | null;
};

function useCatalogRequest<T>(key: string, load: () => Promise<T>): DestinationCatalogState<T> {
  const [response, setResponse] = useState<CatalogResponse<T>>({
    key: '',
    data: null,
    loading: true,
    error: null,
  });
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = `${key}:${retryCount}`;

  useEffect(() => {
    let active = true;
    void load()
      .then((data) => {
        if (active) setResponse({ key: requestKey, data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (active) {
          setResponse({
            key: requestKey,
            data: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Destination catalogue could not be loaded.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [load, requestKey]);

  const retry = useCallback(() => setRetryCount((current) => current + 1), []);
  const currentResponse = response.key === requestKey ? response : null;
  return {
    data: currentResponse?.data ?? null,
    loading: !currentResponse || currentResponse.loading,
    error: currentResponse?.error ?? null,
    retry,
  };
}

export function useDestinationList(): DestinationCatalogState<DestinationSummary[]> {
  const load = useCallback(() => destinationCatalog.list(), []);
  return useCatalogRequest('destination-list', load);
}

export function useDestinationSearch(
  options: DestinationSearchOptions,
): DestinationCatalogState<DestinationSummary[]> {
  const query = options.query?.trim() ?? '';
  const region = options.region?.trim() ?? '';
  const key = `destination-search:${query}:${region}`;
  const load = useCallback(
    () => destinationCatalog.search({ query, region: region || undefined }),
    [query, region],
  );
  return useCatalogRequest(key, load);
}

export function useDestinationDetails(
  id?: string | null,
): DestinationCatalogState<DestinationCatalogEntry | null> {
  const key = `destination-details:${id ?? ''}`;
  const load = useCallback(() => destinationCatalog.getById(id), [id]);
  return useCatalogRequest(key, load);
}
