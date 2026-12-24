import { type InboundMessage } from './types.js';

function inferMimeType(rawType: unknown, msgType: string, href: string, title?: string): string {
  if (typeof rawType === 'string' && rawType.includes('/')) {
    return rawType;
  }
  const combined = `${title ?? ''} ${href}`.toLowerCase();
  if (/\.png(?:\?|$|\s)/.test(combined)) return 'image/png';
  if (/\.webp(?:\?|$|\s)/.test(combined)) return 'image/webp';
  if (/\.jpe?g(?:\?|$|\s)/.test(combined)) return 'image/jpeg';
  if (/\.pdf(?:\?|$|\s)/.test(combined)) return 'application/pdf';
  if (/\.xlsx(?:\?|$|\s)/.test(combined)) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (/\.docx(?:\?|$|\s)/.test(combined)) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (/\.csv(?:\?|$|\s)/.test(combined)) return 'text/csv';
  if (msgType === 'chat.photo' || rawType === 'photo') return 'image/jpeg';
  return typeof rawType === 'string' && rawType.trim().length > 0
    ? rawType
    : 'application/octet-stream';
}

export function mapZcaMessage(raw: unknown): InboundMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const data = (r['data'] ?? {}) as Record<string, unknown>;
  const threadId = String(r['threadId'] ?? data['threadId'] ?? '');
  if (!threadId) return null;
  const msgType = typeof data['msgType'] === 'string' ? data['msgType'] : '';
  const content = data['content'];
  let text = typeof content === 'string' ? content : '';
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
    const title = typeof c['title'] === 'string' ? c['title'].trim() : undefined;
    const description = typeof c['description'] === 'string' ? c['description'].trim() : '';
    if (typeof href === 'string' && href.length > 0) {
      const att: InboundMessage['attachments'][number] = {
        mediaUrl: href,
        mimeType: inferMimeType(c['type'], msgType, href, title),
      };
      if (title) att.fileName = title;
      attachments.push(att);
    }
    if (!text) {
      if (msgType === 'chat.photo' && title) {
        text = title;
      } else if (description) {
        text = description;
      }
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
