export interface BufferedMessage {
  sourceMessageId: string;
  groupId: string;
  senderId: string;
  text: string;
  timestampMs: number;
  attachmentUrls: string[];
  attachmentBuffers: Array<{ buffer: Buffer; mimeType: string; fileName?: string }>;
}

export interface ContextWindowOptions {
  maxMessages?: number;
  windowMs?: number;
  now?: () => number;
}

/**
 * Sliding window: last N messages per (groupId, senderId) within TTL.
 */
export class SlidingContextWindow {
  private readonly buckets = new Map<string, BufferedMessage[]>();
  private readonly maxMessages: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(opts: ContextWindowOptions = {}) {
    this.maxMessages = opts.maxMessages ?? 5;
    this.windowMs = opts.windowMs ?? 180_000;
    this.now = opts.now ?? (() => Date.now());
  }

  private key(groupId: string, senderId: string): string {
    return `${groupId}::${senderId}`;
  }

  private prune(list: BufferedMessage[]): BufferedMessage[] {
    const cutoff = this.now() - this.windowMs;
    return list.filter((m) => m.timestampMs >= cutoff).slice(-this.maxMessages);
  }

  push(msg: BufferedMessage): void {
    const k = this.key(msg.groupId, msg.senderId);
    const next = this.prune([...(this.buckets.get(k) ?? []), msg]);
    this.buckets.set(k, next);
  }

  getRecent(groupId: string, senderId: string): BufferedMessage[] {
    const k = this.key(groupId, senderId);
    const pruned = this.prune(this.buckets.get(k) ?? []);
    this.buckets.set(k, pruned);
    return [...pruned];
  }

  /**
   * Merge adjacent image-only + caption text into one logical context.
   */
  buildAdjacentContext(
    groupId: string,
    senderId: string,
  ): {
    textParts: string[];
    attachments: BufferedMessage['attachmentBuffers'];
    attachmentUrls: string[];
  } {
    const recent = this.getRecent(groupId, senderId);
    const textParts: string[] = [];
    const attachments: BufferedMessage['attachmentBuffers'] = [];
    const attachmentUrls: string[] = [];
    for (const m of recent) {
      if (m.text.trim()) textParts.push(m.text.trim());
      attachments.push(...m.attachmentBuffers);
      attachmentUrls.push(...m.attachmentUrls);
    }
    return { textParts, attachments, attachmentUrls };
  }

  clear(): void {
    this.buckets.clear();
  }
}
