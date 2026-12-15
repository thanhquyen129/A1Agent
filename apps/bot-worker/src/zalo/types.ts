export type GatewayStatus = 'OFFLINE' | 'AWAITING_QR' | 'ONLINE' | 'CIRCUIT_OPEN' | 'DISCONNECTING';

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
}

export interface ZcaFactory {
  loginWithSession?: (sessionJson: string) => Promise<ZcaLoginResult>;
  loginQR: (hooks?: {
    onQRCode?: (qrBase64DataUrl: string) => void | Promise<void>;
  }) => Promise<ZcaLoginResult>;
}

export interface InboundAttachment {
  mediaUrl: string;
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
  disconnect(): Promise<void>;
  getStatus(): GatewayStatus;
}
