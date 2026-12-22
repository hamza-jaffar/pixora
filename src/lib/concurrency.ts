export async function runWithConcurrency<T>(
  items: readonly T[],
  maxWorkers: number,
  processItem: (item: T, index: number) => Promise<void>,
) {
  const workerCount = Math.min(items.length, Math.max(1, Math.floor(maxWorkers)));
  let nextIndex = 0;

  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      await processItem(items[index], index);
    }
  });
  const results = await Promise.allSettled(workers);
  const failure = results.find((result) => result.status === "rejected");
  if (failure?.status === "rejected") throw failure.reason;
}
