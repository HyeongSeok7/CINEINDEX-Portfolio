import { after } from "next/server";
import { aggregateMetrics, type UpstreamMetric } from "./observability";
import { persistUpstreamMetrics } from "./operations-data";

let pending: UpstreamMetric[] = [];
let scheduled = false;
export function queueUpstreamMetric(metric: UpstreamMetric): void {
  pending = aggregateMetrics([...pending, metric]);
  if (scheduled) return;
  scheduled = true;
  try {
    after(async () => {
      try {
        // One writer per process; bounded serial batches cannot fill the pool.
        for (let batchIndex = 0; batchIndex < 2 && pending.length; batchIndex++) {
          const batch = pending;
          pending = [];
          await persistUpstreamMetrics(batch);
        }
      } catch { /* Best effort: a metric write cannot break search, reviews or sync. */ }
      finally { scheduled = false; }
    });
  } catch { scheduled = false; /* Outside a request context, skip scheduling and keep a bounded buffer. */ }
}
