import { ChatMessage, Contact, Invitation, ProjectData } from '../types';

export interface ProjectStats {
  contacts: number;
  messageContacts: number;
  groups: number;
  customCharacters: number;
  messages: number;
  imageMessages: number;
  choices: number;
  autoChoices: number;
  invitations: number;
}

export interface OfflineViewerData {
  exportedAt: string;
  contacts: Contact[];
  chats: Record<string, ChatMessage[]>;
  invitations: Invitation[];
  stats: ProjectStats;
}

const TYPE_LABELS: Record<string, string> = {
  message: '私信',
  group: '消息组',
  channel: '频道',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  pending: '待回应',
  accepted: '已接受',
  declined: '已婉拒',
};

export function getProjectStats(projectData: ProjectData): ProjectStats {
  const contacts = projectData.contacts || [];
  const chats = projectData.chats || {};
  let messages = 0;
  let imageMessages = 0;
  let choices = 0;
  let autoChoices = 0;
  for (const list of Object.values(chats)) {
    for (const message of (list || []) as ChatMessage[]) {
      messages += 1;
      if (message.type === 'choice') {
        choices += 1;
        if (typeof message.autoSelectIndex === 'number') autoChoices += 1;
      }
      if (message.type === 'message' && typeof message.content === 'string' && /<img\b/i.test(message.content)) {
        imageMessages += 1;
      }
    }
  }
  return {
    contacts: contacts.length,
    messageContacts: contacts.filter(contact => contact.type === 'message').length,
    groups: contacts.filter(contact => contact.type === 'group').length,
    customCharacters: contacts.filter(contact => contact.type === 'message' && !contact.isDefault).length,
    messages,
    imageMessages,
    choices,
    autoChoices,
    invitations: (projectData.invitations || []).length,
  };
}

export function buildExportFileName(prefix: string, extension: string, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${prefix}_${stamp}.${extension}`;
}

function htmlToMarkdownText(content?: string): string {
  const value = content || '';
  if (!value) return '';
  if (typeof DOMParser === 'undefined') {
    return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(`<body>${value}</body>`, 'text/html');
  doc.querySelectorAll('img').forEach(image => {
    const src = image.getAttribute('src') || '';
    const alt = image.getAttribute('alt') || '';
    const isEmoji = src.includes('/emojis/');
    const label = isEmoji ? '表情' : '图片';
    image.replaceWith(doc.createTextNode(`[${label}${alt ? `：${alt}` : ''}]`));
  });
  doc.querySelectorAll('br').forEach(br => br.replaceWith(doc.createTextNode('\n')));
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

/** 生成便于阅读和分享的 Markdown 剧本。 */
export function buildProjectMarkdown(projectData: ProjectData): string {
  const contacts = (projectData.contacts || []).filter(contact => contact.type !== 'channel');
  const invitations = projectData.invitations || [];
  const stats = getProjectStats(projectData);
  const lines: string[] = [];

  lines.push('# 心链 Heart Link · 项目导出');
  lines.push('');
  lines.push(`> 导出时间：${new Date().toLocaleString('zh-CN')}`);
  lines.push(`> 项目统计：${stats.contacts} 位角色、${stats.messages} 条消息、${stats.choices} 个选项、${stats.invitations} 条邀约`);
  lines.push('');
  lines.push('## 目录');
  lines.push('');
  contacts.forEach((contact, index) => {
    lines.push(`${index + 1}. ${contact.name}（${TYPE_LABELS[contact.type] || '对话'}）`);
  });
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## 对话');
  lines.push('');

  contacts.forEach((contact, contactIndex) => {
    lines.push(`### ${contactIndex + 1}. ${contact.name}`);
    lines.push('');
    lines.push(`- 类型：${TYPE_LABELS[contact.type] || '对话'}`);
    if (contact.title) lines.push(`- 身份：${contact.title}`);
    if (contact.aliases && contact.aliases.length > 0) lines.push(`- 别名：${contact.aliases.join('、')}`);
    if (contact.bio) lines.push(`- 简介：${contact.bio}`);
    lines.push('');

    const messages = projectData.chats?.[contact.id] || [];
    if (messages.length === 0) {
      lines.push('*（暂无消息）*');
      lines.push('');
      return;
    }

    messages.forEach(message => {
      if (message.type === 'system') {
        lines.push(`*（旁白）${message.content || ''}*`);
        lines.push('');
        return;
      }
      if (message.type === 'choice') {
        lines.push(`**选项：${message.title || '请选择'}**`);
        lines.push('');
        (message.options || []).forEach((option, optionIndex) => {
          const auto = message.autoSelectIndex === optionIndex ? '（自动播放默认选择）' : '';
          lines.push(`${optionIndex + 1}. ${option}${auto}`);
        });
        lines.push('');
        return;
      }
      if (message.type === 'message') {
        const sender = message.sender === 'self'
          ? '我'
          : (message.senderName || projectData.contacts.find(item => item.id === message.sender)?.name || '未知角色');
        const text = htmlToMarkdownText(message.content);
        lines.push(`**${sender}**${message.time ? ` · ${message.time}` : ''}：${text}`);
        lines.push('');
      }
    });
    lines.push('---');
    lines.push('');
  });

  lines.push('## 邀约');
  lines.push('');
  if (invitations.length === 0) {
    lines.push('*（暂无邀约）*');
    lines.push('');
  } else {
    invitations.forEach(invitation => {
      const contact = projectData.contacts.find(item => item.id === invitation.contactId);
      lines.push(`### ${invitation.title || '未命名邀约'}`);
      lines.push('');
      lines.push(`- 对象：${contact?.name || '角色已删除'}`);
      lines.push(`- 地点：${invitation.place || '待定'}${invitation.placeDesc ? `（${invitation.placeDesc}）` : ''}`);
      lines.push(`- 时间：${invitation.datetime || '待定'}`);
      lines.push(`- 状态：${STATUS_LABELS[invitation.status] || invitation.status}`);
      lines.push('');
      if (invitation.message) {
        lines.push(`> ${invitation.message.replace(/\n/g, '\n> ')}`);
        lines.push('');
      }
    });
  }

  lines.push('---');
  lines.push('');
  lines.push('*由 Heart Link 导出。游戏原作与角色权利归其权利人所有，本导出仅用于同人创作与交流。*');
  lines.push('');
  return lines.join('\n');
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取资源失败'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

async function inlineAsset(source: string | undefined, cache: Map<string, Promise<string | null>>): Promise<string | undefined> {
  const value = (source || '').trim();
  if (!value) return source;
  if (/^(data:|blob:)/i.test(value)) return value;
  if (/^(https?:)?\/\//i.test(value)) return value;
  if (value.startsWith('file:')) return value;

  let fetchUrl = value;
  if (!fetchUrl.startsWith('/') && !fetchUrl.startsWith('./') && !fetchUrl.startsWith('../')) {
    fetchUrl = `/${fetchUrl}`;
  }
  if (!cache.has(fetchUrl)) {
    cache.set(fetchUrl, fetch(fetchUrl)
      .then(async response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return blobToDataUrl(await response.blob());
      })
      .catch(error => {
        console.warn('[Heart Link] 导出时无法内嵌资源', fetchUrl, error);
        return null;
      }));
  }
  const inlined = await cache.get(fetchUrl);
  return inlined || value;
}

async function sanitizeMessageHtml(html: string, cache: Map<string, Promise<string | null>>): Promise<string> {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.querySelectorAll('script, iframe, object, embed, link, meta, style').forEach(node => node.remove());
  for (const image of Array.from(doc.querySelectorAll('img'))) {
    const src = image.getAttribute('src');
    image.removeAttribute('srcset');
    if (!src) {
      image.remove();
      continue;
    }
    const inlined = await inlineAsset(src, cache);
    if (inlined) image.setAttribute('src', inlined);
  }
  doc.querySelectorAll('*').forEach(element => {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on')) element.removeAttribute(attribute.name);
      if ((name === 'href' || name === 'src' || name === 'xlink:href') && /^\s*javascript:/i.test(attribute.value)) {
        element.removeAttribute(attribute.name);
      }
    }
  });
  return doc.body.innerHTML;
}

/** 生成自包含、可离线播放的 HTML 查看器。 */
export async function buildOfflineHtml(projectData: ProjectData): Promise<string> {
  const cache = new Map<string, Promise<string | null>>();
  const stats = getProjectStats(projectData);
  const sourceContacts = (projectData.contacts || []).filter(contact => contact.type !== 'channel');

  const contacts: Contact[] = [];
  for (const source of sourceContacts) {
    const contact: Contact = { ...source, avatar: (await inlineAsset(source.avatar, cache)) || source.avatar };
    contacts.push(contact);
  }
  const allowedIds = new Set(contacts.map(contact => contact.id));
  const chats: Record<string, ChatMessage[]> = {};
  for (const contact of contacts) {
    const sourceMessages = projectData.chats?.[contact.id] || [];
    const messages: ChatMessage[] = [];
    for (const source of sourceMessages) {
      const message: ChatMessage = { ...source };
      if (message.type === 'message' && typeof message.content === 'string') {
        message.content = await sanitizeMessageHtml(message.content, cache);
      }
      if (message.avatar) {
        message.avatar = (await inlineAsset(message.avatar, cache)) || message.avatar;
      }
      messages.push(message);
    }
    chats[contact.id] = messages;
  }
  const invitations: Invitation[] = (projectData.invitations || []).map(invitation => ({ ...invitation }));

  const viewerData: OfflineViewerData = {
    exportedAt: new Date().toISOString(),
    contacts,
    chats: Object.fromEntries(Object.entries(chats).filter(([id]) => allowedIds.has(id))),
    invitations,
    stats,
  };
  const dataJson = JSON.stringify(viewerData)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return renderViewerShell(dataJson);
}

function renderViewerShell(dataJson: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Heart Link · 离线项目导出</title>
<style>
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { height: 100%; margin: 0; }
  body { font-family: "Microsoft YaHei", "PingFang SC", system-ui, sans-serif; background: #0f1424; color: #f4f6fb; overflow: hidden; }
  button { font-family: inherit; }
  .viewer { display: flex; width: 100vw; height: 100vh; background: radial-gradient(circle at 70% 20%, #1b2b52 0, #0d1222 55%); }
  .sidebar { width: 300px; flex-shrink: 0; display: flex; flex-direction: column; background: rgba(10,14,28,.8); border-right: 1px solid rgba(255,255,255,.08); }
  .brand { display: flex; align-items: center; gap: 10px; padding: 18px 18px 12px; }
  .logo { width: 36px; height: 36px; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #4b73d3, #3ecdc6); color: #fff; font-size: 20px; }
  .brand strong { display: block; font-size: 15px; }
  .brand small { display: block; margin-top: 2px; font-size: 10px; color: rgba(255,255,255,.45); }
  .tabs { display: flex; gap: 4px; padding: 0 14px 10px; border-bottom: 1px solid rgba(255,255,255,.07); }
  .tabs button { flex: 1; padding: 8px 0; border: none; border-bottom: 2px solid transparent; background: transparent; color: rgba(255,255,255,.45); font-size: 12px; cursor: pointer; }
  .tabs button.active { color: #3ecdc6; border-bottom-color: #3ecdc6; }
  .side-list { flex: 1; overflow-y: auto; padding: 8px 10px; }
  .side-item { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid transparent; border-radius: 12px; background: transparent; color: inherit; text-align: left; cursor: pointer; }
  .side-item:hover { background: rgba(255,255,255,.05); }
  .side-item.active { background: rgba(75,115,211,.2); border-color: rgba(75,115,211,.35); }
  .side-avatar { width: 40px; height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 50%; background: rgba(255,255,255,.08); }
  .side-avatar img { width: 100%; height: 100%; object-fit: cover; }
  .side-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .side-copy b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 600; }
  .side-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; color: rgba(255,255,255,.4); }
  .side-foot { padding: 10px 16px; border-top: 1px solid rgba(255,255,255,.07); font-size: 10px; color: rgba(255,255,255,.35); line-height: 1.5; }
  .side-empty { padding: 24px 10px; text-align: center; font-size: 12px; color: rgba(255,255,255,.4); }
  .pill { padding: 2px 6px; border-radius: 999px; font-size: 9px; font-weight: 700; white-space: nowrap; }
  .pill-draft { color: #cbd5e1; background: rgba(148,163,184,.2); }
  .pill-pending { color: #f5b95b; background: rgba(245,166,35,.18); }
  .pill-accepted { color: #5fe3b0; background: rgba(52,211,153,.18); }
  .pill-declined { color: #f28b82; background: rgba(224,72,72,.18); }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }
  .topbar { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 22px; border-bottom: 1px solid rgba(255,255,255,.08); background: rgba(10,14,28,.45); }
  .who { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .avatar { width: 40px; height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 50%; border: 2px solid #6b8fe8; background: rgba(255,255,255,.08); }
  .avatar img { width: 100%; height: 100%; object-fit: cover; }
  .who h1 { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; }
  .who p { margin: 3px 0 0; font-size: 11px; color: rgba(255,255,255,.45); }
  .controls { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
  .speed { display: flex; gap: 2px; padding: 2px; border: 1px solid rgba(255,255,255,.08); border-radius: 9px; background: rgba(255,255,255,.06); }
  .speed button { padding: 5px 8px; border: none; border-radius: 6px; background: transparent; color: rgba(255,255,255,.45); font-size: 11px; cursor: pointer; }
  .speed button.active { background: #4b73d3; color: #fff; }
  .controls > button { width: 36px; height: 36px; border: 1px solid rgba(255,255,255,.1); border-radius: 9px; background: rgba(255,255,255,.06); color: rgba(255,255,255,.75); font-size: 15px; cursor: pointer; }
  .controls > button.primary { border-color: transparent; background: linear-gradient(135deg, #3ecdc6, #2db5ad); color: #fff; }
  .controls > button:disabled { opacity: .35; cursor: not-allowed; }
  .seek-wrap { flex-shrink: 0; padding: 8px 22px; border-bottom: 1px solid rgba(255,255,255,.08); background: rgba(10,14,28,.25); }
  #seek { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 20px; background: transparent; outline: none; cursor: pointer; }
  #seek::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: linear-gradient(to right, #3ecdc6 0%, #3ecdc6 var(--seek-progress, 0%), rgba(255,255,255,.14) var(--seek-progress, 0%), rgba(255,255,255,.14) 100%); }
  #seek::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; margin-top: -4px; border-radius: 50%; border: 2px solid #3ecdc6; background: #fff; }
  #seek:disabled { opacity: .4; cursor: not-allowed; }
  .messages { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 22px 26px; }
  .sys { margin: 4px 0; text-align: center; }
  .sys span { display: inline-block; padding: 6px 16px; border: 1px solid rgba(62,205,198,.22); border-radius: 14px; background: rgba(62,205,198,.1); color: #3ecdc6; font-size: 11px; font-style: italic; }
  .row { display: flex; gap: 10px; max-width: 76%; animation: enter .25s ease-out; }
  .row.self { align-self: flex-end; flex-direction: row-reverse; }
  @keyframes enter { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .row-avatar { width: 34px; height: 34px; flex-shrink: 0; margin-top: 2px; overflow: hidden; border-radius: 50%; }
  .row-avatar img { width: 100%; height: 100%; object-fit: cover; }
  .bubble-wrap { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .sender { margin-left: 4px; font-size: 10px; color: rgba(255,255,255,.45); }
  .row.self .sender { display: none; }
  .bubble { padding: 10px 15px; border: 1px solid rgba(255,255,255,.06); border-radius: 16px; border-top-left-radius: 4px; background: rgba(255,255,255,.1); font-size: 14px; line-height: 1.55; word-break: break-word; }
  .row.self .bubble { border: none; border-top-left-radius: 16px; border-top-right-radius: 4px; background: linear-gradient(135deg, #4b73d3, #6b8fe8); }
  .time { padding: 0 4px; font-size: 9px; color: rgba(255,255,255,.35); }
  .row.self .time { text-align: right; }
  .bubble img { display: block; width: auto; height: auto; max-width: 240px; max-height: 340px; border-radius: 12px; }
  .img-failed { display: inline-flex; align-items: center; padding: 8px 12px; border: 1px dashed rgba(224,72,72,.4); border-radius: 10px; background: rgba(224,72,72,.15); color: #ffb3ad; font-size: 12px; line-height: 1.4; }
  .choice-card { align-self: center; width: min(720px, 100%); padding: 16px; border: 1px solid rgba(75,115,211,.25); border-radius: 16px; background: rgba(75,115,211,.09); animation: enter .25s ease-out; }
  .choice-card.awaiting { border-color: #3ecdc6; box-shadow: 0 0 0 3px rgba(62,205,198,.08); }
  .choice-title { margin-bottom: 10px; text-align: center; font-size: 13px; font-weight: 600; color: #3ecdc6; }
  .choice-auto { margin: -4px 0 10px; text-align: center; font-size: 11px; color: #f5a623; }
  .choice-options { display: flex; flex-direction: column; gap: 8px; }
  .choice-opt { padding: 10px 15px; border: 1px solid rgba(255,255,255,.1); border-radius: 10px; background: rgba(255,255,255,.06); color: #f4f6fb; font: inherit; font-size: 13px; text-align: left; cursor: pointer; transition: all .2s; }
  .choice-opt:hover:not(:disabled) { border-color: #6b8fe8; background: rgba(75,115,211,.2); }
  .choice-opt:disabled { opacity: .5; cursor: default; }
  .choice-opt.selected { border-color: transparent; background: linear-gradient(135deg, #4b73d3, #6b8fe8); color: #fff; opacity: 1; }
  .choice-opt.auto:not(.selected) { border-color: rgba(245,166,35,.55); box-shadow: inset 3px 0 0 rgba(245,166,35,.65); }
  .choice-done, .choice-tap { margin-top: 10px; text-align: center; font-size: 11px; }
  .choice-done { color: #3ecdc6; }
  .choice-tap { color: rgba(255,255,255,.4); }
  .foot { flex-shrink: 0; padding: 7px 20px; border-top: 1px solid rgba(255,255,255,.08); text-align: center; font-size: 10px; color: rgba(255,255,255,.35); }
  .empty { padding: 60px 20px; text-align: center; font-size: 13px; color: rgba(255,255,255,.35); }
  .invite-card { align-self: center; width: min(620px, 100%); margin-top: 20px; padding: 28px; border: 1px solid rgba(255,255,255,.15); border-radius: 22px; color: #fff; line-height: 1.8; box-shadow: 0 18px 45px rgba(0,0,0,.35); }
  .invite-card.invite-sunset { background: linear-gradient(145deg, #2b2248, #6a3557 48%, #c87658); }
  .invite-card.invite-starlight { background: linear-gradient(145deg, #0c1532, #1d3566 55%, #3f73b8); }
  .invite-card.invite-dawn { background: linear-gradient(145deg, #223a55, #6c8aa0 55%, #f0c5a2); }
  .invite-card.invite-snow { background: linear-gradient(145deg, #22314c, #4d6d8c 55%, #b4d0e2); }
  .invite-top { font-size: 10px; letter-spacing: 2.2px; opacity: .75; }
  .invite-card h2 { margin: 14px 0 6px; font-size: 26px; line-height: 1.3; }
  .invite-meta { margin-bottom: 14px; font-size: 12px; opacity: .8; }
  .invite-letter { margin: 0 0 10px; font-size: 14px; white-space: pre-wrap; }
  .invite-desc { margin: 0 0 10px; font-size: 11px; font-style: italic; opacity: .65; }
  .invite-status { display: inline-block; margin-top: 10px; padding: 4px 12px; border-radius: 999px; background: rgba(255,255,255,.16); font-size: 12px; }
  @media (max-width: 860px) {
    .sidebar { width: 230px; }
    .topbar { padding: 12px; }
    .messages { padding: 16px; }
    .row { max-width: 92%; }
  }
</style>
</head>
<body>
<div class="viewer">
  <aside class="sidebar">
    <div class="brand">
      <div class="logo">✦</div>
      <div><strong>心链 Heart Link</strong><small>离线项目导出 · 只读</small></div>
    </div>
    <div class="tabs">
      <button id="chatTab" class="active" type="button">对话</button>
      <button id="inviteTab" type="button">邀约</button>
    </div>
    <div class="side-list" id="sideList"></div>
    <div class="side-foot" id="exportInfo"></div>
  </aside>
  <main class="main">
    <header class="topbar">
      <div class="who">
        <div class="avatar" id="headerAvatar"></div>
        <div><h1 id="headerName">Heart Link</h1><p id="headerStatus"></p></div>
      </div>
      <div class="controls" id="controls">
        <div class="speed" id="speedGroup"></div>
        <button id="prevBtn" type="button" title="上一条">⏮</button>
        <button id="playBtn" type="button" class="primary" title="播放 / 暂停">▶</button>
        <button id="stopBtn" type="button" title="停止">■</button>
        <button id="nextBtn" type="button" title="下一条">⏭</button>
      </div>
    </header>
    <div class="seek-wrap" id="seekWrap">
      <input id="seek" type="range" min="0" max="0" step="1" value="0" aria-label="播放进度">
    </div>
    <div class="messages" id="messages"></div>
    <div class="foot" id="foot"></div>
  </main>
</div>
<script>
window.__HEARTLINK_EXPORT__ = ${dataJson};
(function () {
  var data = window.__HEARTLINK_EXPORT__;
  var state = {
    tab: 'chats', contactId: null, inviteId: null,
    visibleCount: 0, selections: {}, isPlaying: false, isPaused: false,
    finished: false, speed: 1, interval: 1500, timer: null, autoTimer: null
  };
  var statusLabels = { draft: '草稿', pending: '待回应', accepted: '已接受', declined: '已婉拒' };
  var typeLabels = { message: '私信', group: '消息组', channel: '频道' };
  var messagesEl = document.getElementById('messages');
  var sideEl = document.getElementById('sideList');
  var headerName = document.getElementById('headerName');
  var headerStatus = document.getElementById('headerStatus');
  var headerAvatar = document.getElementById('headerAvatar');
  var controlsEl = document.getElementById('controls');
  var seekWrap = document.getElementById('seekWrap');
  var seekEl = document.getElementById('seek');
  var playBtn = document.getElementById('playBtn');
  var stopBtn = document.getElementById('stopBtn');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var speedGroup = document.getElementById('speedGroup');
  var footEl = document.getElementById('foot');
  var inviteTab = document.getElementById('inviteTab');
  var chatTab = document.getElementById('chatTab');
  var exportInfo = document.getElementById('exportInfo');

  function esc(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function contactById(id) {
    for (var i = 0; i < data.contacts.length; i++) if (data.contacts[i].id === id) return data.contacts[i];
    return null;
  }
  function invitationById(id) {
    for (var i = 0; i < data.invitations.length; i++) if (data.invitations[i].id === id) return data.invitations[i];
    return null;
  }
  function currentMessages() {
    return state.tab === 'chats' && state.contactId ? (data.chats[state.contactId] || []) : [];
  }
  function isShowAll() { return !state.isPlaying && state.visibleCount === 0 && !state.isPaused; }
  function currentPosition() { return isShowAll() ? currentMessages().length : state.visibleCount; }
  function clearTimers() {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (state.autoTimer) { clearTimeout(state.autoTimer); state.autoTimer = null; }
  }
  function resetPlayback() {
    clearTimers();
    state.visibleCount = 0; state.selections = {};
    state.isPlaying = false; state.isPaused = false; state.finished = false;
  }
  function setHeader(avatar, name, status) {
    headerAvatar.innerHTML = avatar ? '<img src="' + esc(avatar) + '" alt="">' : '<span>?</span>';
    headerName.textContent = name || '';
    headerStatus.textContent = status || '';
  }
  function updateTabs() {
    chatTab.className = state.tab === 'chats' ? 'active' : '';
    inviteTab.className = state.tab === 'invites' ? 'active' : '';
  }
  function renderSide() {
    var html = '';
    if (state.tab === 'chats') {
      for (var i = 0; i < data.contacts.length; i++) {
        var c = data.contacts[i];
        var msgs = data.chats[c.id] || [];
        html += '<button class="side-item' + (c.id === state.contactId ? ' active' : '') + '" type="button" data-contact="' + esc(c.id) + '">';
        html += '<span class="side-avatar">' + (c.avatar ? '<img src="' + esc(c.avatar) + '" alt="">' : '<span>?</span>') + '</span>';
        html += '<span class="side-copy"><b>' + esc(c.name) + '</b><small>' + esc(typeLabels[c.type] || '对话') + ' · ' + msgs.length + ' 条</small></span>';
        html += '</button>';
      }
      if (!html) html = '<div class="side-empty">项目中还没有对话角色。</div>';
    } else {
      for (var j = 0; j < data.invitations.length; j++) {
        var inv = data.invitations[j];
        var invContact = contactById(inv.contactId);
        var invAvatar = invContact ? invContact.avatar : '';
        html += '<button class="side-item' + (inv.id === state.inviteId ? ' active' : '') + '" type="button" data-invite="' + esc(inv.id) + '">';
        html += '<span class="side-avatar">' + (invAvatar ? '<img src="' + esc(invAvatar) + '" alt="">' : '<span>?</span>') + '</span>';
        html += '<span class="side-copy"><b>' + esc(inv.title || '未命名邀约') + '</b><small>' + esc(invContact ? invContact.name : '角色已删除') + ' · ' + esc(inv.place || '地点待定') + '</small></span>';
        html += '<span class="pill pill-' + esc(inv.status) + '">' + esc(statusLabels[inv.status] || inv.status) + '</span>';
        html += '</button>';
      }
      if (!html) html = '<div class="side-empty">项目中没有邀约。</div>';
    }
    sideEl.innerHTML = html;
  }
  function autoIndex(msg) {
    if (!msg || msg.type !== 'choice' || typeof msg.autoSelectIndex !== 'number') return -1;
    if (msg.autoSelectIndex < 0 || msg.autoSelectIndex >= (msg.options || []).length) return -1;
    return msg.autoSelectIndex;
  }
  function autoDelay(msg) {
    return Math.max(0.2, Math.min(10, (msg.autoSelectDelayMs || 1500) / 1000)).toFixed(1);
  }
  function messageHtml(msg, idx) {
    if (msg.type === 'system') {
      return '<div class="sys"><span>' + esc(msg.content || '') + '</span></div>';
    }
    if (msg.type === 'choice') {
      var chosen = state.selections[idx];
      var awaiting = state.isPlaying && state.visibleCount - 1 === idx && !chosen;
      var canChoose = awaiting || (!state.isPlaying && !state.isPaused);
      var options = msg.options || [];
      var ai = autoIndex(msg);
      var hint = '';
      if (ai >= 0) {
        if (awaiting && !chosen) hint = '<div class="choice-auto">自动选择「' + esc(options[ai]) + '」· ' + autoDelay(msg) + ' 秒后生效</div>';
        else hint = '<div class="choice-auto">自动播放时选择「' + esc(options[ai]) + '」</div>';
      }
      var html = '<div class="choice-card' + (awaiting ? ' awaiting' : '') + '">';
      html += '<div class="choice-title">' + esc(msg.title || '请选择') + '</div>' + hint + '<div class="choice-options">';
      for (var i = 0; i < options.length; i++) {
        html += '<button type="button" class="choice-opt' + (chosen === options[i] ? ' selected' : '') + (ai === i && !chosen ? ' auto' : '') + '" data-choice-index="' + idx + '" data-choice-option="' + i + '"' + (canChoose ? '' : ' disabled') + '>' + esc(options[i]) + '</button>';
      }
      html += '</div>' + (chosen ? '<div class="choice-done">已选择：' + esc(chosen) + '</div>' : '') + (!state.isPlaying && !state.isPaused && !chosen ? '<div class="choice-tap">点按任意选项，会从这一条继续播放</div>' : '') + '</div>';
      return html;
    }
    if (msg.type === 'message') {
      var self = msg.sender === 'self';
      var c = contactById(msg.sender);
      var av = msg.avatar || (c ? c.avatar : '');
      var name = msg.senderName || (c ? c.name : '');
      var html2 = '<div class="row' + (self ? ' self' : '') + '">';
      if (!self) html2 += '<div class="row-avatar"><img src="' + esc(av) + '" alt=""></div>';
      html2 += '<div class="bubble-wrap">';
      if (!self) html2 += '<div class="sender">' + esc(name) + '</div>';
      html2 += '<div class="bubble">' + (msg.content || '') + '</div>';
      if (msg.time) html2 += '<div class="time">' + esc(msg.time) + '</div>';
      html2 += '</div></div>';
      return html2;
    }
    return '';
  }
  function renderMessages() {
    if (state.tab !== 'chats') return;
    var msgs = currentMessages();
    var list = isShowAll() ? msgs : msgs.slice(0, state.visibleCount);
    var html = '';
    for (var i = 0; i < list.length; i++) html += messageHtml(list[i], i);
    if (!msgs.length) html = '<div class="empty">暂无消息</div>';
    messagesEl.innerHTML = html;
    var messageImages = messagesEl.querySelectorAll('.bubble img');
    for (var im = 0; im < messageImages.length; im++) {
      (function (img) {
        function failImage() {
          if (!img.parentNode) return;
          var fallback = document.createElement('span');
          fallback.className = 'img-failed';
          fallback.textContent = '图片加载失败（链接无效或已失效）';
          img.parentNode.replaceChild(fallback, img);
        }
        img.addEventListener('error', failImage);
        if (img.complete && img.naturalWidth === 0) failImage();
      })(messageImages[im]);
    }
    var buttons = messagesEl.querySelectorAll('button[data-choice-index]');
    for (var b = 0; b < buttons.length; b++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-choice-index'));
          var optionIndex = Number(btn.getAttribute('data-choice-option'));
          var list2 = currentMessages();
          if (list2[idx] && list2[idx].options) selectChoice(idx, list2[idx].options[optionIndex]);
        });
      })(buttons[b]);
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }
  function statusText() {
    var msgs = currentMessages();
    if (state.finished) return '播放完毕 · ' + msgs.length + ' 条消息';
    if (state.isPlaying && state.visibleCount > 0) {
      var last = msgs[state.visibleCount - 1];
      if (last && last.type === 'choice' && !state.selections[state.visibleCount - 1]) {
        var ai = autoIndex(last);
        if (ai >= 0 && last.options) return '即将自动选择「' + last.options[ai] + '」 · ' + state.visibleCount + '/' + msgs.length;
        return '等待你的选择... · ' + state.visibleCount + '/' + msgs.length;
      }
    }
    if (state.isPaused) return '已暂停 · ' + state.visibleCount + '/' + msgs.length;
    if (state.isPlaying) return '播放中 · ' + state.visibleCount + '/' + msgs.length + ' · ' + state.speed + 'x';
    return '只读预览 · ' + msgs.length + ' 条消息';
  }
  function renderControls() {
    var msgs = currentMessages();
    var pos = currentPosition();
    prevBtn.disabled = pos <= 1 || msgs.length === 0;
    nextBtn.disabled = pos >= msgs.length || msgs.length === 0;
    playBtn.textContent = !state.isPlaying ? (state.finished ? '↻' : '▶') : (state.isPaused ? '▶' : '⏸');
    stopBtn.disabled = !state.isPlaying;
    seekEl.min = msgs.length ? 1 : 0;
    seekEl.max = msgs.length;
    seekEl.value = pos;
    seekEl.disabled = msgs.length === 0;
    seekEl.style.setProperty('--seek-progress', (msgs.length ? (pos / msgs.length) * 100 : 0) + '%');
    var btns = speedGroup.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var value = parseFloat(btns[i].getAttribute('data-speed'));
      btns[i].className = value === state.speed ? 'active' : '';
    }
    var c = contactById(state.contactId);
    if (c) headerStatus.textContent = statusText();
  }
  function renderMain() {
    if (state.tab === 'chats') {
      var c = contactById(state.contactId);
      controlsEl.hidden = false;
      seekWrap.hidden = false;
      if (!c) {
        controlsEl.hidden = true;
        seekWrap.hidden = true;
        setHeader('', 'Heart Link', '离线导出');
        messagesEl.innerHTML = '<div class="empty">暂无对话内容</div>';
        footEl.textContent = '';
        return;
      }
      setHeader(c.avatar, c.name, '');
      renderMessages();
      renderControls();
      footEl.textContent = '离线只读预览 · 支持点按选项、播放/暂停与进度跳转';
    } else {
      var inv = invitationById(state.inviteId);
      var c2 = inv ? contactById(inv.contactId) : null;
      controlsEl.hidden = true;
      seekWrap.hidden = true;
      if (!inv) {
        setHeader('', '邀约', '离线导出');
        messagesEl.innerHTML = '<div class="empty">项目中没有邀约</div>';
        footEl.textContent = '';
        return;
      }
      setHeader(c2 ? c2.avatar : '', inv.title || '未命名邀约', (c2 ? c2.name + ' · ' : '') + (statusLabels[inv.status] || inv.status));
      var team = inv.theme || 'sunset';
      var card = '<article class="invite-card invite-' + esc(team) + '">';
      card += '<div class="invite-top">INVITATION</div>';
      card += '<h2>' + esc(inv.title || '未命名邀约') + '</h2>';
      card += '<div class="invite-meta">' + esc(inv.place || '地点待定') + (inv.datetime ? ' · ' + esc(inv.datetime) : '') + '</div>';
      card += '<p class="invite-letter">' + esc(inv.message || '') + '</p>';
      if (inv.placeDesc) card += '<p class="invite-desc">' + esc(inv.placeDesc) + '</p>';
      card += '<div class="invite-status">' + esc(statusLabels[inv.status] || inv.status) + '</div></article>';
      messagesEl.innerHTML = card;
      footEl.textContent = '离线只读预览 · 邀约内容';
    }
  }
  function startPlayback() {
    var msgs = currentMessages();
    if (!msgs.length) return;
    clearTimers();
    state.visibleCount = 0; state.selections = {};
    state.isPlaying = true; state.isPaused = false; state.finished = false;
    renderMessages();
    renderControls();
    scheduleStep();
  }
  function stopPlayback() {
    clearTimers();
    state.visibleCount = 0; state.selections = {};
    state.isPlaying = false; state.isPaused = false; state.finished = false;
    renderMessages();
    renderControls();
  }
  function togglePlay() {
    if (state.tab !== 'chats') return;
    if (!state.isPlaying) { startPlayback(); return; }
    state.isPaused = !state.isPaused;
    clearTimers();
    renderControls();
    if (!state.isPaused) scheduleStep();
  }
  function seekTo(position) {
    var msgs = currentMessages();
    if (!msgs.length) return;
    clearTimers();
    var pos = Math.max(1, Math.min(msgs.length, Math.round(position)));
    if (pos >= msgs.length) {
      state.visibleCount = msgs.length;
      state.isPlaying = false; state.isPaused = false; state.finished = true;
    } else {
      state.visibleCount = pos;
      state.isPlaying = true; state.isPaused = true; state.finished = false;
    }
    renderMessages();
    renderControls();
  }
  function step(direction) {
    var msgs = currentMessages();
    if (!msgs.length) return;
    var base = isShowAll() ? msgs.length : state.visibleCount;
    if (direction < 0 && base <= 1) return;
    if (direction > 0 && base >= msgs.length) return;
    seekTo(base + direction);
  }
  function selectChoice(idx, option) {
    var msgs = currentMessages();
    if (!msgs[idx] || msgs[idx].type !== 'choice') return;
    clearTimers();
    if (!state.isPlaying) {
      var next = {};
      Object.keys(state.selections).forEach(function (key) {
        if (Number(key) < idx) next[key] = state.selections[key];
      });
      next[idx] = option;
      state.selections = next;
      state.visibleCount = Math.min(msgs.length, idx + 1);
      state.isPlaying = state.visibleCount < msgs.length;
      state.isPaused = false;
      state.finished = state.visibleCount >= msgs.length;
      renderMessages();
      renderControls();
      if (state.isPlaying) scheduleStep();
    } else {
      state.selections[idx] = option;
      state.isPaused = false;
      renderMessages();
      renderControls();
      scheduleStep();
    }
  }
  function scheduleStep() {
    clearTimers();
    if (!state.isPlaying || state.isPaused) return;
    var msgs = currentMessages();
    if (state.visibleCount >= msgs.length) {
      state.isPlaying = false; state.isPaused = false; state.finished = true;
      renderMessages();
      renderControls();
      return;
    }
    var last = msgs[state.visibleCount - 1];
    if (last && last.type === 'choice' && !state.selections[state.visibleCount - 1]) {
      var ai = autoIndex(last);
      if (ai >= 0) {
        var delay = Math.max(200, Math.min(10000, last.autoSelectDelayMs || 1500));
        var at = state.visibleCount - 1;
        state.autoTimer = setTimeout(function () {
          if (!state.isPlaying || state.isPaused) return;
          if (state.selections[at]) return;
          state.selections[at] = last.options[ai];
          renderMessages();
          renderControls();
          scheduleStep();
        }, delay);
      }
      return;
    }
    state.timer = setTimeout(function () {
      state.visibleCount = Math.min(msgs.length, state.visibleCount + 1);
      renderMessages();
      renderControls();
      scheduleStep();
    }, Math.max(160, Math.round(state.interval / state.speed)));
  }
  function defaultContactId() {
    for (var i = 0; i < data.contacts.length; i++) {
      if ((data.chats[data.contacts[i].id] || []).length > 0) return data.contacts[i].id;
    }
    return data.contacts.length ? data.contacts[0].id : null;
  }
  function switchTab(tab) {
    if (tab === 'invites' && data.invitations.length === 0) return;
    state.tab = tab;
    resetPlayback();
    if (tab === 'chats') {
      if (!state.contactId) state.contactId = defaultContactId();
    } else if (!state.inviteId) {
      state.inviteId = data.invitations.length ? data.invitations[0].id : null;
    }
    updateTabs();
    renderSide();
    renderMain();
  }
  function bind() {
    var speeds = [0.5, 1, 1.5, 2];
    for (var i = 0; i < speeds.length; i++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-speed', speeds[i]);
      btn.textContent = speeds[i] + 'x';
      speedGroup.appendChild(btn);
      (function (button) {
        button.addEventListener('click', function () {
          state.speed = parseFloat(button.getAttribute('data-speed')) || 1;
          renderControls();
        });
      })(btn);
    }
    playBtn.addEventListener('click', togglePlay);
    stopBtn.addEventListener('click', stopPlayback);
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    seekEl.addEventListener('input', function () { seekTo(Number(seekEl.value)); });
    chatTab.addEventListener('click', function () { switchTab('chats'); });
    inviteTab.addEventListener('click', function () { switchTab('invites'); });
    sideEl.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== sideEl && !target.getAttribute('data-contact') && !target.getAttribute('data-invite')) target = target.parentNode;
      if (!target || target === sideEl) return;
      var contactId = target.getAttribute('data-contact');
      if (contactId) {
        state.tab = 'chats';
        state.contactId = contactId;
        state.inviteId = null;
        resetPlayback();
        updateTabs();
        renderSide();
        renderMain();
        return;
      }
      var inviteId = target.getAttribute('data-invite');
      if (inviteId) {
        state.tab = 'invites';
        state.inviteId = inviteId;
        resetPlayback();
        updateTabs();
        renderSide();
        renderMain();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.code === 'Space') {
        var tag = (event.target && event.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
        event.preventDefault();
        togglePlay();
      } else if (event.code === 'ArrowLeft') {
        step(-1);
      } else if (event.code === 'ArrowRight') {
        step(1);
      }
    });
  }
  function init() {
    exportInfo.textContent = '导出时间：' + new Date(data.exportedAt).toLocaleString('zh-CN');
    if (!data.invitations.length) inviteTab.hidden = true;
    bind();
    state.tab = data.contacts.length > 0 ? 'chats' : (data.invitations.length ? 'invites' : 'chats');
    state.contactId = defaultContactId();
    state.inviteId = data.invitations.length ? data.invitations[0].id : null;
    updateTabs();
    renderSide();
    renderMain();
  }
  init();
})();
</script>
</body>
</html>`;
}
