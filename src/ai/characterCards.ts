import { Contact } from '../types';

export interface CharacterCard {
  id: string;
  name: string;
  avatar?: string;
  title?: string;
  aliases?: string[];
  personality?: string;
  background?: string;
  speechStyle?: string;
  greeting?: string;
  exampleDialogue?: string;
  extraPrompt?: string;
  linkedContactId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const CHARACTER_CARDS_STORAGE_KEY = 'heartLink_characterCards';

const SHARE_PREFIX_PLAIN = 'HLCARD1.';
const SHARE_PREFIX_GZIP = 'HLCARDG1.';

const textField = (value: unknown, maxLength = 4000): string => (
  typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
);

export function createCardId(): string {
  return `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function newCharacterCard(overrides: Partial<CharacterCard> = {}): CharacterCard {
  const now = new Date().toISOString();
  return {
    id: createCardId(),
    name: '',
    avatar: '',
    title: '',
    aliases: [],
    personality: '',
    background: '',
    speechStyle: '',
    greeting: '',
    exampleDialogue: '',
    extraPrompt: '',
    linkedContactId: undefined,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function normalizeCharacterCard(raw: unknown, freshId = false): CharacterCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const now = new Date().toISOString();
  const aliases = Array.isArray(value.aliases)
    ? value.aliases.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean).slice(0, 12)
    : [];
  return {
    id: freshId || typeof value.id !== 'string' || !value.id ? createCardId() : value.id,
    name: textField(value.name, 80),
    avatar: typeof value.avatar === 'string' ? value.avatar.slice(0, 1_500_000) : '',
    title: textField(value.title, 120),
    aliases,
    personality: textField(value.personality),
    background: textField(value.background),
    speechStyle: textField(value.speechStyle),
    greeting: textField(value.greeting, 2000),
    exampleDialogue: textField(value.exampleDialogue),
    extraPrompt: textField(value.extraPrompt),
    linkedContactId: freshId || typeof value.linkedContactId !== 'string' || !value.linkedContactId
      ? undefined
      : value.linkedContactId,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : now,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : now,
  };
}

export function loadCharacterCards(): CharacterCard[] {
  try {
    const raw = localStorage.getItem(CHARACTER_CARDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(item => normalizeCharacterCard(item))
      .filter((item): item is CharacterCard => item !== null);
  } catch (error) {
    console.warn('[Heart Link] 读取角色卡失败', error);
    return [];
  }
}

export function saveCharacterCards(cards: CharacterCard[]): void {
  try {
    localStorage.setItem(CHARACTER_CARDS_STORAGE_KEY, JSON.stringify(cards));
  } catch (error) {
    console.error('[Heart Link] 保存角色卡失败', error);
    throw error;
  }
}

/** 根据角色卡与对话角色的关联或重名关系，找到最合适的提示词卡片。 */
export function resolveCharacterCard(contact: Contact | undefined, cards = loadCharacterCards()): CharacterCard | null {
  if (!contact) return null;
  const byLink = cards.find(card => card.linkedContactId === contact.id);
  if (byLink) return byLink;
  const names = [contact.name, contact.avatarName, ...(contact.aliases || [])].filter(Boolean) as string[];
  const byName = cards.find(card => !card.linkedContactId && names.includes(card.name));
  return byName || null;
}

/** 分享码中去掉用户上传的 data URL 头像与本机联系人 ID，保证短且可移植。 */
function cardForShare(card: CharacterCard): Omit<CharacterCard, 'id' | 'linkedContactId' | 'createdAt' | 'updatedAt'> {
  return {
    name: card.name,
    avatar: card.avatar && !card.avatar.startsWith('data:') ? card.avatar : '',
    title: card.title || '',
    aliases: Array.isArray(card.aliases) ? [...card.aliases] : [],
    personality: card.personality || '',
    background: card.background || '',
    speechStyle: card.speechStyle || '',
    greeting: card.greeting || '',
    exampleDialogue: card.exampleDialogue || '',
    extraPrompt: card.extraPrompt || '',
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '==='.slice((normalized.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** 把一张或多张角色卡编码成可复制的分享码。 */
export async function encodeCharacterShare(cards: CharacterCard[]): Promise<string> {
  if (!cards.length) throw new Error('没有可分享的角色卡');
  const payload = {
    app: 'heartlink',
    kind: 'character-cards',
    version: 1,
    exportedAt: new Date().toISOString(),
    cards: cards.map(cardForShare),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressedStream = new Blob([toArrayBuffer(bytes)]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressed = new Uint8Array(await new Response(compressedStream).arrayBuffer());
      return SHARE_PREFIX_GZIP + bytesToBase64Url(compressed);
    } catch (error) {
      console.warn('[Heart Link] 角色卡分享码压缩失败，改用未压缩格式', error);
    }
  }
  return SHARE_PREFIX_PLAIN + bytesToBase64Url(bytes);
}

/** 解码单卡或多卡分享码，返回已换新 ID、清除本机联系人关联的角色卡。 */
export async function decodeCharacterShare(input: string): Promise<CharacterCard[]> {
  const code = input.trim();
  if (!code) throw new Error('请输入分享码');
  if (code.length > 300_000) throw new Error('分享码过长');
  let encoded: string;
  let compressed = false;
  if (code.startsWith(SHARE_PREFIX_GZIP)) {
    encoded = code.slice(SHARE_PREFIX_GZIP.length);
    compressed = true;
  } else if (code.startsWith(SHARE_PREFIX_PLAIN)) {
    encoded = code.slice(SHARE_PREFIX_PLAIN.length);
  } else {
    throw new Error('分享码格式不正确，应以 HLCARD1. 或 HLCARDG1. 开头');
  }
  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(encoded);
  } catch {
    throw new Error('分享码内容损坏，无法解码');
  }
  if (compressed) {
    if (typeof DecompressionStream === 'undefined') throw new Error('当前环境不支持解压此分享码');
    try {
      const decompressed = new Blob([toArrayBuffer(bytes)]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(decompressed).arrayBuffer());
    } catch {
      throw new Error('分享码解压失败，可能已损坏');
    }
  }
  let payload: any;
  try {
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('分享码内容不是有效的角色卡数据');
  }
  if (!payload || payload.app !== 'heartlink' || payload.kind !== 'character-cards' || !Array.isArray(payload.cards)) {
    throw new Error('分享码不是 Heart Link 角色卡');
  }
  const cards = payload.cards
    .slice(0, 200)
    .map((item: unknown) => normalizeCharacterCard(item, true))
    .filter((item: CharacterCard | null): item is CharacterCard => item !== null)
    .filter((item: CharacterCard) => item.name.trim().length > 0);
  if (!cards.length) throw new Error('分享码里没有有效的角色卡');
  return cards;
}
