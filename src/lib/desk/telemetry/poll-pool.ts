/** Runs `work` over `items` with at most `size` in flight and starts nothing once `deadline` has passed; returns how many were started. */
export async function runUntil<T>(
  items: readonly T[],
  work: (item: T) => Promise<void>,
  deadline: number,
  size = 6,
): Promise<number> {
  let next = 0;
  const lane = async () => {
    while (next < items.length && Date.now() < deadline) {
      const item = items[next++] as T;
      await work(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, lane));
  return next;
}

/** Settles with `task`, or rejects once `deadline` passes so one slow provider cannot hold a whole run. */
export function before<T>(task: Promise<T>, deadline: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("انتهت مهلة الدورة قبل وصول رد المزود")),
      Math.max(0, deadline - Date.now()),
    );
  });
  task.catch(() => {});
  return Promise.race([task, late]).finally(() => clearTimeout(timer));
}
