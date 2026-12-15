import { type InboundMessage } from './types.js';

export function mapZcaMessage(raw: unknown): InboundMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const data = (r['data'] ?? {}) as Record<string, unknown>;
  const threadId = String(r['threadId'] ?? data['threadId'] ?? '');
  if (!threadId) return null;
  const content = data['content'];
  const text = typeof content === 'string' ? content : '';
  const msgId = String(data['msgId'] ?? data['messageId'] ?? r['messageId'] ?? '');
  if (!msgId) return null;
  const uidFrom = String(data['uidFrom'] ?? data['senderId'] ?? '');
  const dName = String(data['dName'] ?? data['senderName'] ?? uidFrom);
  const quote = data['quote'] as Record<string, unknown> | undefined;
  const quoteMessageId =
    quote && (quote['msgId'] || quote['messageId'])
      ? String(quote['msgId'] ?? quote['messageId'])
      : undefined;
  const tsRaw = data['ts'] ?? data['timestamp'] ?? Date.now();
  const tsNum = typeof tsRaw === 'number' ? tsRaw : Number(tsRaw);
  const attachments: InboundMessage['attachments'] = [];
  if (content && typeof content === 'object') {
    const c = content as Record<string, unknown>;
    const href = c['href'] ?? c['url'];
    if (typeof href === 'string') {
      const att: InboundMessage['attachments'][number] = {
        mediaUrl: href,
        mimeType: String(c['type'] ?? 'application/octet-stream'),
      };
      if (typeof c['title'] === 'string') att.fileName = c['title'];
      attachments.push(att);
    }
  }
  const msg: InboundMessage = {
    sourceMessageId: msgId,
    groupId: threadId,
    senderId: uidFrom,
    senderName: dName,
    text,
    timestamp: new Date(Number.isFinite(tsNum) ? tsNum : Date.now()),
    attachments,
    isSelf: Boolean(r['isSelf']),
  };
  if (quoteMessageId) msg.quoteMessageId = quoteMessageId;
  if (typeof r['groupName'] === 'string') msg.groupName = r['groupName'];
  return msg;
}
