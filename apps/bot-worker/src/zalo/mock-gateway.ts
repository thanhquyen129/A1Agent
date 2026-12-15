import {
  type GatewayStatus,
  type IMessagingGateway,
  type InboundMessage,
  type MessageHandler,
} from './types.js';

/**
 * Deterministic in-memory gateway for unit/integration tests (no zca-js).
 */
export class MockMessagingGateway implements IMessagingGateway {
  private status: GatewayStatus = 'OFFLINE';
  private handler: MessageHandler | undefined;
  readonly sent: Array<{ groupId: string; text: string; quoteMsgId?: string }> = [];
  readonly files: Array<{ groupId: string; filename: string; bytes: number }> = [];
  readonly attachments = new Map<string, Buffer>();

  async initialize(): Promise<void> {
    this.status = 'ONLINE';
  }

  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  async sendMessage(groupId: string, text: string, quoteMsgId?: string): Promise<string> {
    const id = `mock-send-${this.sent.length + 1}`;
    const entry: { groupId: string; text: string; quoteMsgId?: string } = { groupId, text };
    if (quoteMsgId !== undefined) entry.quoteMsgId = quoteMsgId;
    this.sent.push(entry);
    return id;
  }

  async sendFile(groupId: string, filename: string, data: Buffer): Promise<string> {
    const id = `mock-file-${this.files.length + 1}`;
    this.files.push({ groupId, filename, bytes: data.byteLength });
    return id;
  }

  async downloadAttachment(mediaUrl: string, _destinationPath: string): Promise<Buffer> {
    const buf = this.attachments.get(mediaUrl);
    if (!buf) {
      throw new Error(`Mock attachment missing: ${mediaUrl}`);
    }
    return buf;
  }

  async disconnect(): Promise<void> {
    this.status = 'OFFLINE';
  }

  getStatus(): GatewayStatus {
    return this.status;
  }

  async emit(msg: InboundMessage): Promise<void> {
    if (!this.handler) {
      throw new Error('No message handler registered');
    }
    await this.handler(msg);
  }

  setStatus(status: GatewayStatus): void {
    this.status = status;
  }
}
