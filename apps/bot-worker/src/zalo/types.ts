export type GatewayStatus = 'OFFLINE' | 'AWAITING_QR' | 'ONLINE' | 'CIRCUIT_OPEN' | 'DISCONNECTING';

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
  downloadAttachment(mediaUrl: string, destinationPath: string): Promise<Buffer>;
  disconnect(): Promise<void>;
  getStatus(): GatewayStatus;
}
