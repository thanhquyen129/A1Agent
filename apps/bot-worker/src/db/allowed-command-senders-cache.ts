import { createLogger } from '../ops/logger.js';

const log = createLogger('allowed-command-senders-cache');

export interface SnapshotUnsubscribe {
  (): void;
}

export interface SendersSnapshotSource {
  onSnapshot(onNext: (ids: string[]) => void, onError?: (err: Error) => void): SnapshotUnsubscribe;
}

/**
 * RAM whitelist of Zalo sender IDs allowed to run chat export commands.
 */
export class AllowedCommandSendersCache {
  private ids = new Set<string>();
  private unsub: SnapshotUnsubscribe | undefined;

  constructor(private readonly source?: SendersSnapshotSource) {}

  start(): void {
    if (!this.source) return;
    this.unsub = this.source.onSnapshot(
      (list) => {
        this.ids = new Set(list.filter((x) => x.length > 0));
        log.info({ count: this.ids.size }, 'allowed_command_senders_synced');
      },
      (err) => log.error({ err }, 'allowed_command_senders_snapshot_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  seed(ids: string[]): void {
    this.ids = new Set(ids);
  }

  isAllowed(senderId: string): boolean {
    if (this.ids.size === 0) {
      // Empty whitelist = deny all commands (safe default).
      return false;
    }
    return this.ids.has(senderId);
  }

  size(): number {
    return this.ids.size;
  }
}

export function createFirestoreSendersSource(db: {
  collection: (name: string) => {
    onSnapshot: (
      onNext: (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
      onError?: (err: Error) => void,
    ) => SnapshotUnsubscribe;
  };
}): SendersSnapshotSource {
  return {
    onSnapshot(onNext, onError) {
      return db.collection('allowed_command_senders').onSnapshot((snap) => {
        const ids = snap.docs.map((d) => {
          const data = d.data();
          return String(data['senderId'] ?? d.id);
        });
        onNext(ids);
      }, onError);
    },
  };
}
