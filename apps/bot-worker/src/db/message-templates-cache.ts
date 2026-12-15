import {
  DEFAULT_LSS_TEMPLATES,
  MessageTemplateSchema,
  type MessageTemplate,
} from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';

const log = createLogger('message-templates-cache');

export interface SnapshotUnsubscribe {
  (): void;
}

export interface TemplatesSnapshotSource {
  onSnapshot(
    onNext: (templates: MessageTemplate[]) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
  listOnce(): Promise<MessageTemplate[]>;
  seedDefaults(templates: MessageTemplate[]): Promise<void>;
}

/**
 * CR-01 — realtime RAM cache for `message_templates` (+ seed DEFAULT_LSS_TEMPLATES).
 */
export class MessageTemplatesCache {
  private templates: MessageTemplate[] = [...DEFAULT_LSS_TEMPLATES];
  private unsub: SnapshotUnsubscribe | undefined;

  constructor(private readonly source?: TemplatesSnapshotSource) {}

  async start(): Promise<void> {
    if (!this.source) return;
    const existing = await this.source.listOnce();
    if (existing.length === 0) {
      log.info('message_templates_empty_seeding_defaults');
      await this.source.seedDefaults(DEFAULT_LSS_TEMPLATES);
      this.templates = [...DEFAULT_LSS_TEMPLATES];
    } else {
      this.templates = existing;
    }
    this.unsub = this.source.onSnapshot(
      (templates) => {
        this.templates = templates.length > 0 ? templates : [...DEFAULT_LSS_TEMPLATES];
        log.info({ count: this.templates.length }, 'message_templates_cache_synced');
      },
      (err) => log.error({ err }, 'message_templates_snapshot_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  seed(templates: MessageTemplate[]): void {
    this.templates = templates.map((t) => MessageTemplateSchema.parse(t));
  }

  list(): MessageTemplate[] {
    return this.templates.filter((t) => t.enabled);
  }

  listAll(): MessageTemplate[] {
    return [...this.templates];
  }
}

export function createFirestoreTemplatesSource(db: {
  collection: (name: string) => {
    get: () => Promise<{
      empty: boolean;
      docs: Array<{ id: string; data: () => Record<string, unknown> }>;
    }>;
    doc: (id: string) => { set: (data: Record<string, unknown>) => Promise<unknown> };
    onSnapshot: (
      onNext: (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
      onError?: (err: Error) => void,
    ) => SnapshotUnsubscribe;
  };
}): TemplatesSnapshotSource {
  const col = () => db.collection('message_templates');

  const parseDocs = (docs: Array<{ id: string; data: () => Record<string, unknown> }>) => {
    const out: MessageTemplate[] = [];
    for (const d of docs) {
      const parsed = MessageTemplateSchema.safeParse({ id: d.id, ...d.data() });
      if (parsed.success) out.push(parsed.data);
      else log.warn({ id: d.id, issues: parsed.error.issues }, 'message_template_invalid');
    }
    return out;
  };

  return {
    async listOnce() {
      const snap = await col().get();
      return parseDocs(snap.docs);
    },
    async seedDefaults(templates) {
      for (const t of templates) {
        await col()
          .doc(t.id)
          .set(t as unknown as Record<string, unknown>);
      }
    },
    onSnapshot(onNext, onError) {
      return col().onSnapshot((snap) => onNext(parseDocs(snap.docs)), onError);
    },
  };
}
