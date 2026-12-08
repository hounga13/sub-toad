import type { Catalog, FxRates } from '@sub-toad/shared';

export interface ConnectorFetchResult<T> {
  data: T;
  usedFallback: boolean;
  note: string;
}

export interface SourceConnector<T> {
  readonly name: string;
  fetch(previous: T | null): Promise<ConnectorFetchResult<T>>;
}

export type FxConnector = SourceConnector<FxRates>;
export type CatalogConnector = SourceConnector<Catalog>;
