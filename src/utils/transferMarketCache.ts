let transferMarketCacheRevision = 0;

export function getTransferMarketCacheRevision(): number {
  return transferMarketCacheRevision;
}

export function invalidateTransferMarketCache(): void {
  transferMarketCacheRevision += 1;
}
