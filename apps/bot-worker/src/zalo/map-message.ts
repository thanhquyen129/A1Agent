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

function collectHttpUrls(content: Record<string, unknown>): string[] {
  const urls: string[] = [];
  const push = (v: unknown) => {
    if (typeof v === 'string' && /^https?:\/\//i.test(v.trim())) {
      const clean = v.trim();
      if (!urls.includes(clean)) urls.push(clean);
    }
  };
  push(content['href']);
  push(content['oriUrl']);
  push(content['url']);
  if (typeof content['params'] === 'string' && content['params'].trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(content['params']) as Record<string, unknown>;
      push(parsed['hd']);
      push(parsed['ori']);
      push(parsed['oriUrl']);
      push(parsed['normalUrl']);
      push(parsed['normal']);
      push(parsed['url']);
      push(parsed['href']);
    } catch {
      // Ignore malformed params JSON
    }
  }
  push(content['thumb']);
  return urls;
}

function parseAttachmentObject(content: unknown, msgType: string): Record<string, unknown> | null {
  if (content && typeof content === 'object') {
    return content as Record<string, unknown>;
  }
  if (
    typeof content === 'string' &&
    (msgType === 'chat.photo' || msgType === 'share.file') &&
    content.trim().startsWith('{')
  ) {
    try {
      const parsed = JSON.parse(content) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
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
    quote && (quote['msgId'] || quote['messageId'] || quote['globalMsgId'])
      ? String(quote['msgId'] ?? quote['messageId'] ?? quote['globalMsgId'])
      : undefined;
  const tsRaw = data['ts'] ?? data['timestamp'] ?? Date.now();
  const tsNum = typeof tsRaw === 'number' ? tsRaw : Number(tsRaw);
  const attachments: InboundMessage['attachments'] = [];
  const attachmentObj = parseAttachmentObject(content, msgType);
  if (attachmentObj) {
    if (typeof content === 'string') {
      text = '';
    }
    const candidateUrls = collectHttpUrls(attachmentObj);
    const primaryUrl = candidateUrls[0];
    const title =
      typeof attachmentObj['title'] === 'string' ? attachmentObj['title'].trim() : undefined;
    const description =
      typeof attachmentObj['description'] === 'string' ? attachmentObj['description'].trim() : '';
    if (primaryUrl) {
      const att: InboundMessage['attachments'][number] = {
        mediaUrl: primaryUrl,
        mimeType: inferMimeType(attachmentObj['type'], msgType, primaryUrl, title),
      };
      if (candidateUrls.length > 1) att.fallbackUrls = candidateUrls.slice(1);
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
