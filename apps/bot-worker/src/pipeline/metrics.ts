export interface WorkerMetricsSnapshot {
  messages_received_total: number;
  messages_ignored_total: number;
  regex_parse_hit_total: number;
  gemini_api_hit_total: number;
  rate_limit_errors_total: number;
  drive_upload_fail_total: number;
  shipments_written_total: number;
}

export class WorkerMetrics {
  private data: WorkerMetricsSnapshot = {
    messages_received_total: 0,
    messages_ignored_total: 0,
    regex_parse_hit_total: 0,
    gemini_api_hit_total: 0,
    rate_limit_errors_total: 0,
    drive_upload_fail_total: 0,
    shipments_written_total: 0,
  };

  inc(key: keyof WorkerMetricsSnapshot, by = 1): void {
    this.data[key] += by;
  }

  snapshot(): WorkerMetricsSnapshot {
    return { ...this.data };
  }

  resetForTests(): void {
    for (const k of Object.keys(this.data) as Array<keyof WorkerMetricsSnapshot>) {
      this.data[k] = 0;
    }
  }
}

let singleton: WorkerMetrics | undefined;

export function getWorkerMetrics(): WorkerMetrics {
  if (!singleton) singleton = new WorkerMetrics();
  return singleton;
}

export function resetWorkerMetricsForTests(): void {
  singleton = new WorkerMetrics();
}
