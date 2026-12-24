import type { ZaloContactCatalogItem, ZaloGroupCatalogItem } from '@a1agent/shared';

export type GatewayStatus = 'OFFLINE' | 'AWAITING_QR' | 'ONLINE' | 'CIRCUIT_OPEN' | 'DISCONNECTING';

interface ZcaRawGroupInfo {
  groupId?: string;
  name?: string;
  avt?: string;
  fullAvt?: string;
  totalMember?: number;
  memberIds?: string[];
  adminIds?: string[];
  memVerList?: string[];
  currentMems?: Array<{
    id?: string;
    dName?: string;
    zaloName?: string;
    avatar?: string;
  }>;
}

interface ZcaRawUserProfile {
  userId?: string;
  displayName?: string;
  zaloName?: string;
  avatar?: string;
}

/** Narrow runtime surface used from zca-js (injectable). */
export interface ZcaLoginResult {
  listener: {
    on: (event: string, cb: (...args: unknown[]) => void) => void;
    start: () => void;
    stop?: () => void;
  };
  sendMessage: (
    payload: {
      msg: string;
      quote?: unknown;
      attachments?:
        | string
        | {
            data: Buffer;
            filename: `${string}.${string}`;
            metadata: { totalSize: number; width?: number; height?: number };
          }
        | Array<
            | string
            | {
                data: Buffer;
                filename: `${string}.${string}`;
                metadata: { totalSize: number; width?: number; height?: number };
              }
          >;
    },
    threadId: string,
    type: number,
  ) => Promise<unknown>;
  getContext?: () => unknown;
  getAllGroups?: () => Promise<{ version?: string; gridVerMap?: Record<string, string> }>;
  getGroupInfo?: (
    groupId: string | string[],
  ) => Promise<{ gridInfoMap?: Record<string, ZcaRawGroupInfo> }>;
  getAllFriends?: (count?: number, page?: number) => Promise<ZcaRawUserProfile[]>;
  getUserInfo?: (
    userId: string | string[],
  ) => Promise<{ changed_profiles?: Record<string, ZcaRawUserProfile> }>;
}

export interface ZcaFactory {
  loginWithSession?: (sessionJson: string) => Promise<ZcaLoginResult>;
  loginQR: (hooks?: {
    onQRCode?: (qrBase64DataUrl: string) => void | Promise<void>;
  }) => Promise<ZcaLoginResult>;
}

interface InboundAttachment {
  mediaUrl: string;
  fallbackUrls?: string[] | undefined;
  mimeType: string;
  fileName?: string | undefined;
  sizeBytes?: number | undefined;
  /** Populated after gateway download (or test injection). */
  buffer?: Buffer | undefined;
}

export interface InboundMessage {
  sourceMessageId: string;
  groupId: string;
  groupName?: string | undefined;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: Date;
  quoteMessageId?: string | undefined;
  attachments: InboundAttachment[];
  isSelf: boolean;
}

export type MessageHandler = (msg: InboundMessage) => Promise<void>;

export interface IMessagingGateway {
  initialize(): Promise<void>;
  onMessage(handler: MessageHandler): void;
  sendMessage(groupId: string, text: string, quoteMsgId?: string): Promise<string>;
  /** Optional Excel/file send (Sprint 3 cron & chat commands). */
  sendFile?(groupId: string, filename: string, data: Buffer): Promise<string>;
  downloadAttachment(mediaUrl: string, destinationPath: string): Promise<Buffer>;
  /** CR-03: list joined Zalo groups (anti-ban batched). */
  listJoinedGroups?(): Promise<ZaloGroupCatalogItem[]>;
  /** CR-03: list members of target monitored/report groups + bot friends. */
  listSelectableContacts?(targetGroupIds: string[]): Promise<ZaloContactCatalogItem[]>;
  disconnect(): Promise<void>;
  getStatus(): GatewayStatus;
}
