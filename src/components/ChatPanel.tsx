import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Contact, Announcement } from '../types';
import { useGameCatalog } from '../gameCatalog';
import {
  chatImageHtml,
  dataTransferHasImageFiles,
  fileToChatImageDataUrl,
  getImageFilesFromDataTransfer,
  installChatImageFallback,
  isSupportedImageFile,
} from '../imageUtils';

// Emoji definitions
const EMOJIS_PATH = '/emojis/';
const EMOJI_LIST: { name: string; file: string }[] = [
  { name: '生气a', file: 'emoji_angry_a.png' },
  { name: '生气b', file: 'emoji_angry_b.png' },
  { name: '生气c', file: 'emoji_angry_c.png' },
  { name: '生气d', file: 'emoji_angry_d.png' },
  { name: '尴尬a', file: 'emoji_awkward_a.png' },
  { name: '尴尬b', file: 'emoji_awkward_b.png' },
  { name: '尴尬c', file: 'emoji_awkward_c.png' },
  { name: '尴尬d', file: 'emoji_awkward_d.png' },
  { name: '再见a', file: 'emoji_bye_a.png' },
  { name: '再见b', file: 'emoji_bye_b.png' },
  { name: '再见c', file: 'emoji_bye_c.png' },
  { name: '再见d', file: 'emoji_bye_d.png' },
  { name: '加油a', file: 'emoji_cheerup_a.png' },
  { name: '加油b', file: 'emoji_cheerup_b.png' },
  { name: '加油c', file: 'emoji_cheerup_c.png' },
  { name: '加油d', file: 'emoji_cheerup_d.png' },
  { name: '安慰a', file: 'emoji_comfort_a.png' },
  { name: '安慰b', file: 'emoji_comfort_b.png' },
  { name: '安慰c', file: 'emoji_comfort_c.png' },
  { name: '安慰d', file: 'emoji_comfort_d.png' },
  { name: '暴躁a', file: 'emoji_cranky_a.png' },
  { name: '暴躁b', file: 'emoji_cranky_b.png' },
  { name: '暴躁c', file: 'emoji_cranky_c.png' },
  { name: '暴躁d', file: 'emoji_cranky_d.png' },
  { name: '哭泣a', file: 'emoji_cry_a.png' },
  { name: '哭泣b', file: 'emoji_cry_b.png' },
  { name: '哭泣c', file: 'emoji_cry_c.png' },
  { name: '哭泣d', file: 'emoji_cry_d.png' },
  { name: '走神a', file: 'emoji_distract_a.png' },
  { name: '走神b', file: 'emoji_distract_b.png' },
  { name: '走神c', file: 'emoji_distract_c.png' },
  { name: '走神d', file: 'emoji_distract_d.png' },
  { name: '送花a', file: 'emoji_flower_a.png' },
  { name: '送花b', file: 'emoji_flower_b.png' },
  { name: '送花c', file: 'emoji_flower_c.png' },
  { name: '送花d', file: 'emoji_flower_d.png' },
  { name: '厉害a', file: 'emoji_great_a.png' },
  { name: '厉害b', file: 'emoji_great_b.png' },
  { name: '厉害c', file: 'emoji_great_c.png' },
  { name: '厉害d', file: 'emoji_great_d.png' },
  { name: '爱心a', file: 'emoji_heart_a.png' },
  { name: '爱心b', file: 'emoji_heart_b.png' },
  { name: '爱心c', file: 'emoji_heart_c.png' },
  { name: '爱心d', file: 'emoji_heart_d.png' },
  { name: '开心a', file: 'emoji_joy_a.png' },
  { name: '开心b', file: 'emoji_joy_b.png' },
  { name: '开心c', file: 'emoji_joy_c.png' },
  { name: '开心d', file: 'emoji_joy_d.png' },
  { name: '不要', file: 'emoji_nope.png' },
  { name: '纸条', file: 'emoji_paper.png' },
  { name: '得意a', file: 'emoji_pride_a.png' },
  { name: '得意b', file: 'emoji_pride_b.png' },
  { name: '得意c', file: 'emoji_pride_c.png' },
  { name: '得意d', file: 'emoji_pride_d.png' },
  { name: '揍你a', file: 'emoji_punch_a.png' },
  { name: '揍你b', file: 'emoji_punch_b.png' },
  { name: '揍你c', file: 'emoji_punch_c.png' },
  { name: '揍你d', file: 'emoji_punch_d.png' },
  { name: '疑问a', file: 'emoji_question_a.png' },
  { name: '疑问b', file: 'emoji_question_b.png' },
  { name: '疑问c', file: 'emoji_question_c.png' },
  { name: '疑问d', file: 'emoji_question_d.png' },
  { name: '石头', file: 'emoji_rock.png' },
  { name: '玫瑰', file: 'emoji_rose.png' },
  { name: '难过a', file: 'emoji_sad_a.png' },
  { name: '难过b', file: 'emoji_sad_b.png' },
  { name: '难过c', file: 'emoji_sad_c.png' },
  { name: '难过d', file: 'emoji_sad_d.png' },
  { name: '剪刀', file: 'emoji_scissors.png' },
  { name: '叹气a', file: 'emoji_sigh_a.png' },
  { name: '叹气b', file: 'emoji_sigh_b.png' },
  { name: '叹气c', file: 'emoji_sigh_c.png' },
  { name: '叹气d', file: 'emoji_sigh_d.png' },
  { name: '唱歌a', file: 'emoji_sing_a.png' },
  { name: '唱歌b', file: 'emoji_sing_b.png' },
  { name: '唱歌c', file: 'emoji_sing_c.png' },
  { name: '唱歌d', file: 'emoji_sing_d.png' },
  { name: '偷笑a', file: 'emoji_sneaky_a.png' },
  { name: '偷笑b', file: 'emoji_sneaky_b.png' },
  { name: '偷笑c', file: 'emoji_sneaky_c.png' },
  { name: '偷笑d', file: 'emoji_sneaky_d.png' },
  { name: '惊讶a', file: 'emoji_surprise_a.png' },
  { name: '惊讶b', file: 'emoji_surprise_b.png' },
  { name: '惊讶c', file: 'emoji_surprise_c.png' },
  { name: '惊讶d', file: 'emoji_surprise_d.png' },
  { name: '害羞a', file: 'emoji_tete_a.png' },
  { name: '害羞b', file: 'emoji_tete_b.png' },
  { name: '害羞c', file: 'emoji_tete_c.png' },
  { name: '害羞d', file: 'emoji_tete_d.png' },
];

export default function ChatPanel({ projectData, setProjectData, activeContactId, setContextMenu, setActiveContactId, editModalTrigger, setEditModalTrigger, deleteModalTrigger, setDeleteModalTrigger, showTimestamp = true, announcements = [] }: any) {
  const [inputText, setInputText] = useState('');
  const [senderVal, setSenderVal] = useState('self');
  const chatMessagesRef = useRef<HTMLDivElement>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState<'penguin' | 'game'>('penguin');
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const gameCatalog = useGameCatalog();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // In-app modals state
  const [editModal, setEditModal] = useState<{ show: boolean; idx: number; content: string }>({ show: false, idx: -1, content: '' });
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; idx: number }>({ show: false, idx: -1 });

  // Group settings modal
  const [groupSettingsOpen, setGroupSettingsOpen] = useState(false);
  const groupAvatarInputRef = useRef<HTMLInputElement>(null);

  // Choice branch editor state
  const [choiceEditorOpen, setChoiceEditorOpen] = useState(false);
  const [choiceEditIndex, setChoiceEditIndex] = useState<number | null>(null);
  const [choiceTitle, setChoiceTitle] = useState('');
  const [choiceOptions, setChoiceOptions] = useState<string[]>(['', '']);
  const [choiceAutoPick, setChoiceAutoPick] = useState<number | null>(null);
  const [choiceAutoDelaySec, setChoiceAutoDelaySec] = useState(1.5);
  const [choiceError, setChoiceError] = useState('');

  function resetChoiceForm() {
    setChoiceEditIndex(null);
    setChoiceTitle('');
    setChoiceOptions(['', '']);
    setChoiceAutoPick(null);
    setChoiceAutoDelaySec(1.5);
    setChoiceError('');
  }

  function openAddChoiceModal() {
    resetChoiceForm();
    setChoiceEditorOpen(true);
  }

  function openChoiceEditor(idx: number) {
    if (!activeContactId) return;
    const target = (projectData.chats[activeContactId] || [])[idx];
    if (!target || target.type !== 'choice') return;
    const options = Array.isArray(target.options) && target.options.length > 0 ? [...target.options] : ['', ''];
    setChoiceEditIndex(idx);
    setChoiceTitle(target.title || '');
    setChoiceOptions(options);
    setChoiceAutoPick(
      typeof target.autoSelectIndex === 'number' && target.autoSelectIndex >= 0 && target.autoSelectIndex < options.length
        ? target.autoSelectIndex
        : null,
    );
    setChoiceAutoDelaySec(target.autoSelectDelayMs ? Math.max(0.2, target.autoSelectDelayMs / 1000) : 1.5);
    setChoiceError('');
    setChoiceEditorOpen(true);
  }

  // Listen for triggers from parent (context menu -> open modal)
  useEffect(() => {
    if (editModalTrigger) {
      setEditModal({ show: true, idx: editModalTrigger.idx, content: editModalTrigger.content });
      setEditModalTrigger(null);
    }
  }, [editModalTrigger]);

  useEffect(() => {
    if (deleteModalTrigger) {
      setDeleteModal({ show: true, idx: deleteModalTrigger.idx });
      setDeleteModalTrigger(null);
    }
  }, [deleteModalTrigger]);
  const [systemMsgModal, setSystemMsgModal] = useState(false);
  const [systemMsgText, setSystemMsgText] = useState('');

  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [projectData, activeContactId]);

  // 聊天图片加载失败时替换成可读的占位文字，避免留下破图图标
  useEffect(() => installChatImageFallback(chatMessagesRef.current), [projectData, activeContactId]);

  // Reset sender when active contact changes
  useEffect(() => {
    setSenderVal('self');
    setGroupSettingsOpen(false);
    setChoiceEditorOpen(false);
  }, [activeContactId]);

  // Listen for openGroupSettings event from context menu
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.groupId === activeContactId) {
        setGroupSettingsOpen(true);
      }
    };
    window.addEventListener('openGroupSettings', handler);
    return () => window.removeEventListener('openGroupSettings', handler);
  }, [activeContactId]);

  // 右键选择“编辑消息”时，如果目标是选项分支，则打开选项编辑器
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail?.idx === 'number') {
        openChoiceEditor(detail.idx);
      }
    };
    window.addEventListener('openChoiceEditor', handler);
    return () => window.removeEventListener('openChoiceEditor', handler);
  }, [activeContactId, projectData]);

  // Close emoji picker on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setEmojiPickerOpen(false);
      }
    };
    if (emojiPickerOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [emojiPickerOpen]);

  const handleSendEmoji = (emoji: { name: string; url: string; size?: number }) => {
    const size = emoji.size || 100;
    const emojiHtml = `<img src="${emoji.url}" alt="${emoji.name}" style="width:${size}px; height:${size}px; object-fit:contain; vertical-align:middle;" />`;
    const now = new Date();
    const time = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
    const msg: any = { type: 'message', content: emojiHtml, time };

    if (senderVal === 'self') {
      msg.sender = 'self';
    } else {
      const c = projectData.contacts.find((c: any) => c.id === senderVal);
      if (c) {
        msg.sender = c.id;
        msg.senderName = c.name;
        msg.avatar = c.avatar;
      }
    }

    const newProjectData = { ...projectData };
    newProjectData.chats[activeContactId].push(msg);
    setProjectData(newProjectData);
    setEmojiPickerOpen(false);
  };

  const appendImageMessages = async (incoming: File[]) => {
    if (!activeContactId) return;
    if (imageBusy) {
      window.alert('上一批图片还在处理中，请稍候。');
      return;
    }
    const supported = incoming.filter(isSupportedImageFile);
    const imageFiles = supported.slice(0, 6);
    if (imageFiles.length === 0) {
      window.alert('请选择图片文件（PNG / JPG / WebP / GIF 等）。');
      return;
    }
    if (supported.length > 6) {
      window.alert('一次最多发送 6 张图片，已取前 6 张。');
    }

    setImageBusy(true);
    try {
      const processed: { url: string; alt: string }[] = [];
      for (const file of imageFiles) {
        try {
          processed.push({
            url: await fileToChatImageDataUrl(file),
            alt: file.name || '图片',
          });
        } catch (error) {
          console.error('[Heart Link] 图片处理失败', file.name, error);
        }
      }
      if (processed.length === 0) {
        window.alert('图片处理失败，请确认文件没有损坏、大小不超过 24MB。');
        return;
      }

      const now = new Date();
      const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const base: any = { type: 'message', time, sender: 'self' };
      if (senderVal !== 'self') {
        const sender = projectData.contacts.find((c: any) => c.id === senderVal);
        if (sender) {
          base.sender = sender.id;
          base.senderName = sender.name;
          base.avatar = sender.avatar;
        }
      }
      const imageMessages = processed.map(item => ({
        ...base,
        content: chatImageHtml(item.url, item.alt),
      }));
      setProjectData({
        ...projectData,
        chats: {
          ...projectData.chats,
          [activeContactId]: [...(projectData.chats[activeContactId] || []), ...imageMessages],
        },
      });
    } finally {
      setImageBusy(false);
    }
  };

  const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length > 0) void appendImageMessages(files);
  };

  const handleInsertImageUrl = () => {
    if (!activeContactId) return;
    const url = window.prompt('输入图片链接（http/https、/game/... 或 data:image/...）：')?.trim();
    if (!url) return;
    if (!/^(https?:\/\/|data:image\/|\/(?!\/))/i.test(url)) {
      window.alert('请输入有效的图片链接，例如 https://... 或 /game/chibis/chibi_12501.png。');
      return;
    }
    const now = new Date();
    const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
    const msg: any = { type: 'message', content: chatImageHtml(url, '图片链接'), time, sender: 'self' };
    if (senderVal !== 'self') {
      const sender = projectData.contacts.find((c: any) => c.id === senderVal);
      if (sender) {
        msg.sender = sender.id;
        msg.senderName = sender.name;
        msg.avatar = sender.avatar;
      }
    }
    setProjectData({
      ...projectData,
      chats: {
        ...projectData.chats,
        [activeContactId]: [...(projectData.chats[activeContactId] || []), msg],
      },
    });
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = getImageFilesFromDataTransfer(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    void appendImageMessages(files);
  };

  const handleChatDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!dataTransferHasImageFiles(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!dragActive) setDragActive(true);
  };

  const handleChatDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragActive(false);
    }
  };

  const handleChatDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const files = getImageFilesFromDataTransfer(e.dataTransfer);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    void appendImageMessages(files);
  };

  // Double-click sender toggle (only for non-group contacts)
  const handleSenderDoubleClick = useCallback(() => {
    if (!activeContactId) return;
    const contact = projectData.contacts.find((c: any) => c.id === activeContactId);
    if (contact?.type === 'group') return; // 消息组不使用双击切换
    setSenderVal(prev => prev === 'self' ? activeContactId : 'self');
  }, [activeContactId, projectData]);

  if (!activeContactId) {
    return (
      <div className="chat-panel" id="chatPanel">
        <div className="empty-state" id="emptyState">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          <p>选择一个对话开始编辑剧情</p>
          <p style={{fontSize:'12px', color: 'var(--text-muted)'}}>或点击左侧 "添加角色对话" 创建新对话</p>
        </div>
      </div>
    );
  }

  const contact: Contact | undefined = projectData.contacts.find((c: any) => c.id === activeContactId);
  const messages = projectData.chats[activeContactId] || [];
  const isGroup = contact?.type === 'group';
  const isChannel = contact?.type === 'channel';

  const mobileBackButton = (
    <button
      type="button"
      className="chat-mobile-back"
      aria-label="返回会话列表"
      title="返回会话列表"
      onClick={() => setActiveContactId(null)}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <polyline points="15 18 9 12 15 6" />
      </svg>
    </button>
  );

  // Channel: render read-only announcement cards
  if (isChannel) {
    const sortedAnnouncements = [...(announcements as Announcement[])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    return (
      <div className="chat-panel" id="chatPanel">
        <div className="chat-header" id="chatHeader">
          {mobileBackButton}
          <div className="chat-header-left">
            <div className="chat-header-avatar" id="chatHeaderAvatar">
              <img src={contact?.avatar} alt="" />
            </div>
            <div className="chat-header-info">
              <h3 id="chatHeaderName">{contact?.name}</h3>
              <p id="chatHeaderStatus">{sortedAnnouncements.length} 条公告</p>
            </div>
          </div>
        </div>
        <div className="announcement-list">
          {sortedAnnouncements.map((ann: Announcement) => (
            <div key={ann.id} className={`announcement-card ${ann.pinned ? 'pinned' : ''}`}>
              {ann.pinned && (
                <div className="announcement-pin-badge">
                  <img src="/icons/icon_phone_pinned.png" alt="pinned" />
                  <span>置顶</span>
                </div>
              )}
              <div className="announcement-header">
                <div className="announcement-avatar">
                  <img src={ann.avatar} alt={ann.avatarName} />
                </div>
                <div className="announcement-meta">
                  <span className="announcement-author">{ann.avatarName}</span>
                  <span className="announcement-title">{ann.title}</span>
                </div>
              </div>
              <div className="announcement-content">
                {ann.content.split('\n').map((line, i) => (
                  <React.Fragment key={i}>
                    {line.startsWith('http') ? (
                      <a href={line} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-teal)', wordBreak: 'break-all' }}>{line}</a>
                    ) : line.includes('https://') ? (
                      // Handle lines containing URLs mixed with text
                      <span>{line.split(/(https?:\/\/[^\s]+)/).map((part, j) =>
                        part.match(/^https?:\/\//) ? (
                          <a key={j} href={part} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-teal)', wordBreak: 'break-all' }}>{part}</a>
                        ) : (
                          <span key={j}>{part}</span>
                        )
                      )}</span>
                    ) : (
                      <span>{line}</span>
                    )}
                    {i < ann.content.split('\n').length - 1 && <br />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Build sender options based on type
  const buildSenderOptions = () => {
    const options = [{ id: 'self', name: '自己' }];
    if (isGroup && contact?.members) {
      // 消息组：自己 + 所有组内成员
      contact.members.forEach((memberId: string) => {
        const member = projectData.contacts.find((c: any) => c.id === memberId);
        if (member) {
          options.push({ id: member.id, name: member.name });
        }
      });
    } else if (contact) {
      // 邀约：自己 + 当前联系人
      options.push({ id: contact.id, name: contact.name });
    }
    return options;
  };

  const senderOptions = buildSenderOptions();

  // ===== Group member management =====
  const AVAILABLE_AVATARS = [
    '苍兰', '尘沙', '赤霞', '冬香', '多娜', '翡冷翠', '风影', '格芮',
    '琥珀', '花原', '焦糖', '璟麟', '卡娜丝', '卡西米拉', '珂赛特',
    '科洛妮丝', '菈露', '岭川', '密涅瓦', '千都世', '师渺', '特丽莎',
    '缇莉娅', '雾语', '希娅', '夏花', '小禾', '杏子', '鸢尾', '紫槿',
    '埃利诺', '奥尔贝德', '贝缇丽', '贝修丽娜', '波西亚', '达尔茜娅',
    '枫', '红宝石', '花玲', '火垂', '蓝宝石', '蓝锥', '米娜', '珀尔娜',
    '青叶', '维嘉尔', '星雁', '优叶'
  ];
  const AVATARS_PATH = '/avatars/';

  const allMessageContacts = projectData.contacts.filter((c: any) => c.type === 'message');
  const groupMembers = isGroup && contact?.members
    ? contact.members.map((id: string) => projectData.contacts.find((c: any) => c.id === id)).filter(Boolean) as Contact[]
    : [];

  // Build full character list: existing contacts + virtual entries for built-in avatars not yet in contacts
  const existingAvatarNames = new Set(allMessageContacts.map((c: any) => c.avatarName || c.name));
  const allCharacters: Contact[] = [
    ...allMessageContacts,
    ...AVAILABLE_AVATARS
      .filter(name => !existingAvatarNames.has(name))
      .map(name => ({
        id: `__virtual__${name}`,
        name,
        avatar: `${AVATARS_PATH}${name}.png`,
        avatarName: name,
        type: 'message' as const,
        pinned: false,
      }))
  ];
  const availableToAdd = allCharacters.filter((c: any) =>
    !contact?.members?.includes(c.id)
  );

  const handleAddMemberToGroup = (memberId: string) => {
    if (!contact || !isGroup) return;
    const newProjectData = { ...projectData };

    // If it's a virtual character, auto-create the contact first
    let actualId = memberId;
    if (memberId.startsWith('__virtual__')) {
      const name = memberId.replace('__virtual__', '');
      actualId = 'contact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const newContact: Contact = {
        id: actualId,
        name,
        avatar: `${AVATARS_PATH}${name}.png`,
        avatarName: name,
        type: 'message',
        pinned: false,
        status: 'online',
        isDefault: true,
      };
      newProjectData.contacts = [...newProjectData.contacts, newContact];
      if (!newProjectData.chats[actualId]) newProjectData.chats[actualId] = [];
    }

    const group = newProjectData.contacts.find((c: any) => c.id === activeContactId);
    if (!group) return;
    if (!group.members) group.members = [];
    if (!group.members.includes(actualId)) {
      group.members.push(actualId);
      setProjectData(newProjectData);
    }
  };

  const handleRemoveMemberFromGroup = (memberId: string) => {
    if (!contact || !isGroup) return;
    const newProjectData = { ...projectData };
    const group = newProjectData.contacts.find((c: any) => c.id === activeContactId);
    if (!group || !group.members) return;
    group.members = group.members.filter((id: string) => id !== memberId);
    setProjectData(newProjectData);
    // If current sender was removed, reset to self
    if (senderVal === memberId) setSenderVal('self');
  };

  const handleGroupAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const newProjectData = { ...projectData };
      const group = newProjectData.contacts.find((c: any) => c.id === activeContactId);
      if (group) {
        group.avatar = ev.target?.result as string;
        group.isCustomAvatar = true;
        setProjectData(newProjectData);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGroupNameChange = (newName: string) => {
    if (!newName.trim()) return;
    const newProjectData = { ...projectData };
    const group = newProjectData.contacts.find((c: any) => c.id === activeContactId);
    if (group) {
      group.name = newName.trim();
      setProjectData(newProjectData);
    }
  };

  const handleSendMessage = () => {
    const content = inputText.trim();
    if (!content) return;

    const now = new Date();
    const time = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;

    const msg: any = { type: 'message', content, time };

    if (senderVal === 'self') {
      msg.sender = 'self';
    } else {
      const c = projectData.contacts.find((c: any) => c.id === senderVal);
      if (c) {
        msg.sender = c.id;
        msg.senderName = c.name;
        msg.avatar = c.avatar;
      }
    }

    const newProjectData = { ...projectData };
    newProjectData.chats[activeContactId].push(msg);
    setProjectData(newProjectData);
    setInputText('');
  };

  const handleInputKeydown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const showBubbleContextMenu = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 170;
    const menuHeight = 90;
    let x = e.clientX;
    let y = e.clientY;
    if (x + menuWidth > window.innerWidth) x = window.innerWidth - menuWidth - 8;
    if (y + menuHeight > window.innerHeight) y = window.innerHeight - menuHeight - 8;
    if (x < 8) x = 8;
    if (y < 8) y = 8;
    setContextMenu({ show: true, x, y, target: { type: 'message', idx } });
  };

  const handleConfirmEdit = () => {
    if (editModal.idx < 0) return;
    const newProjectData = { ...projectData };
    newProjectData.chats[activeContactId][editModal.idx].content = editModal.content;
    setProjectData(newProjectData);
    setEditModal({ show: false, idx: -1, content: '' });
  };

  const handleConfirmDelete = () => {
    if (deleteModal.idx < 0) return;
    const newProjectData = { ...projectData };
    newProjectData.chats[activeContactId].splice(deleteModal.idx, 1);
    setProjectData(newProjectData);
    setDeleteModal({ show: false, idx: -1 });
  };

  const handleConfirmSystemMsg = () => {
    const text = systemMsgText.trim();
    if (!text) return;
    const newProjectData = { ...projectData };
    newProjectData.chats[activeContactId].push({ type: 'system', content: text });
    setProjectData(newProjectData);
    setSystemMsgModal(false);
    setSystemMsgText('');
  };

  const addChoiceOption = () => {
    setChoiceOptions(prev => [...prev, '']);
    setChoiceError('');
  };

  const updateChoiceOption = (index: number, value: string) => {
    setChoiceOptions(prev => prev.map((option, i) => (i === index ? value : option)));
    setChoiceError('');
  };

  const removeChoiceOption = (index: number) => {
    if (choiceOptions.length <= 2) return;
    setChoiceOptions(prev => prev.filter((_, i) => i !== index));
    setChoiceAutoPick(prev => {
      if (prev === null) return null;
      if (prev === index) return null;
      if (prev > index) return prev - 1;
      return prev;
    });
    setChoiceError('');
  };

  const moveChoiceOption = (index: number, direction: number) => {
    const target = index + direction;
    if (target < 0 || target >= choiceOptions.length) return;
    setChoiceOptions(prev => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setChoiceAutoPick(prev => {
      if (prev === null) return null;
      if (prev === index) return target;
      if (prev === target) return index;
      return prev;
    });
    setChoiceError('');
  };

  const handleSaveChoice = () => {
    if (!activeContactId) return;
    const options = choiceOptions.map(option => option.trim());
    if (options.some(option => !option)) {
      setChoiceError('请填写每个选项，或删除空选项。');
      return;
    }
    if (options.length < 2) {
      setChoiceError('至少需要两个选项。');
      return;
    }
    if (choiceAutoPick !== null && (choiceAutoPick < 0 || choiceAutoPick >= options.length)) {
      setChoiceError('自动选择的选项已失效，请重新选择。');
      return;
    }

    const message: any = { type: 'choice', title: choiceTitle.trim() || '请选择', options };
    if (choiceAutoPick !== null) {
      const delaySec = Number.isFinite(choiceAutoDelaySec)
        ? Math.min(10, Math.max(0.2, choiceAutoDelaySec))
        : 1.5;
      message.autoSelectIndex = choiceAutoPick;
      message.autoSelectDelayMs = Math.round(delaySec * 1000);
    }
    const current = projectData.chats[activeContactId] || [];
    const nextMessages = choiceEditIndex !== null
      ? current.map((item: any, index: number) => (index === choiceEditIndex ? message : item))
      : [...current, message];
    setProjectData({
      ...projectData,
      chats: { ...projectData.chats, [activeContactId]: nextMessages },
    });
    setChoiceEditorOpen(false);
    resetChoiceForm();
  };

  return (
    <div
      className="chat-panel"
      id="chatPanel"
      onDragOver={handleChatDragOver}
      onDragLeave={handleChatDragLeave}
      onDrop={handleChatDrop}
    >
      <div className="chat-header" id="chatHeader">
        {mobileBackButton}
        <div className="chat-header-left">
          <div className="chat-header-avatar" id="chatHeaderAvatar">
            <img src={contact?.avatar} alt="" />
          </div>
          <div className="chat-header-info">
            <h3 id="chatHeaderName">{contact?.name}</h3>
            <p id="chatHeaderStatus">
              {messages.length} 条消息
              {isGroup && contact?.members && ` · ${contact.members.length} 位成员`}
            </p>
          </div>
        </div>
        <div className="chat-header-actions">
          <button className="chat-action-btn" title="添加选项分支" onClick={openAddChoiceModal}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          <button className="chat-action-btn" title="清空对话" onClick={() => {
            setDeleteModal({ show: false, idx: -1 });
            if (!window.confirm('确定要清空当前对话的所有消息吗？')) return;
            const newProjectData = { ...projectData };
            newProjectData.chats[activeContactId] = [];
            setProjectData(newProjectData);
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
          {/* 消息组设置按钮 */}
          {isGroup && (
            <button className="chat-action-btn" title="消息设置" onClick={() => setGroupSettingsOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
          )}
        </div>
      </div>

      {/* Prevent context menu on empty chat area */}
      <div className="chat-messages" id="chatMessages" ref={chatMessagesRef} onContextMenu={(e) => e.preventDefault()}>
        {messages.map((msg: any, idx: number) => {
          if (msg.type === 'system') {
            return (
              <div key={idx} className="system-message" onContextMenu={(e) => showBubbleContextMenu(e, idx)}>
                <span className="sys-content">{msg.content}</span>
              </div>
            );
          }
          if (msg.type === 'choice') {
            const autoIndex = typeof msg.autoSelectIndex === 'number'
              && msg.autoSelectIndex >= 0
              && msg.autoSelectIndex < (msg.options?.length || 0)
              ? msg.autoSelectIndex
              : -1;
            return (
              <div key={idx} className="choice-message" onContextMenu={(e) => showBubbleContextMenu(e, idx)}>
                <div className="choice-container editor-choice">
                  <button
                    type="button"
                    className="choice-edit-btn"
                    title="编辑选项设置"
                    onClick={(e) => { e.stopPropagation(); openChoiceEditor(idx); }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
                    </svg>
                  </button>
                  <div className="choice-title">{msg.title || '请选择'}</div>
                  {autoIndex >= 0 && (
                    <div className="choice-auto-badge">自动播放选择：{msg.options?.[autoIndex]}</div>
                  )}
                  <div className="choice-options">
                    {(msg.options || []).map((opt: string, i: number) => (
                      <button
                        key={i}
                        type="button"
                        className={`choice-option ${autoIndex === i ? 'auto-target' : ''}`}
                        disabled
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          }
          if (msg.type === 'message') {
            const isSelf = msg.sender === 'self';
            const c = projectData.contacts.find((c: any) => c.id === msg.sender);
            const avatar = msg.avatar || (c ? c.avatar : '');
            return (
              <div key={idx} className={`message-row ${isSelf ? 'self' : ''}`}>
                {!isSelf && <div className="msg-avatar"><img src={avatar} alt="" /></div>}
                <div className="msg-content">
                  {!isSelf && <span className="msg-sender">{msg.senderName || ''}</span>}
                  <div className="msg-bubble" dangerouslySetInnerHTML={{ __html: msg.content }} onContextMenu={(e) => showBubbleContextMenu(e, idx)}></div>
                  {showTimestamp && <span className="msg-time">{msg.time || ''}</span>}
                </div>
              </div>
            );
          }
          return null;
        })}
      </div>

      <div className="chat-input-area" id="chatInputArea">
        <div className="chat-input-toolbar">
          <button
            className="input-tool-btn"
            title="发送图片（支持选择文件、粘贴、拖拽，一次最多 6 张）"
            disabled={imageBusy}
            onClick={() => imageInputRef.current?.click()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          </button>
          <button className="input-tool-btn" title="通过图片链接插入" onClick={handleInsertImageUrl}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93"/>
              <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07"/>
            </svg>
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={handleImageInputChange}
          />
          {imageBusy && <span className="image-send-status">正在处理图片…</span>}
          <button className="input-tool-btn" title="插入旁白/系统消息" onClick={() => {
            setSystemMsgText('');
            setSystemMsgModal(true);
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
          </button>
          <button className="input-tool-btn" title="插入延迟" onClick={() => {
            const newProjectData = { ...projectData };
            newProjectData.chats[activeContactId].push({ type: 'system', content: '⏳ 延迟 1.5 秒' });
            setProjectData(newProjectData);
          }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </button>
          <div style={{ position: 'relative' }} ref={emojiPickerRef}>
            <button className="input-tool-btn" title="表情" onClick={() => setEmojiPickerOpen(!emojiPickerOpen)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
            </button>
            {emojiPickerOpen && (
              <div className="emoji-picker">
                <div className="emoji-picker-tabs">
                  <button
                    type="button"
                    className={emojiTab === 'penguin' ? 'active' : ''}
                    onClick={() => setEmojiTab('penguin')}
                  >
                    企鹅表情
                  </button>
                  <button
                    type="button"
                    className={emojiTab === 'game' ? 'active' : ''}
                    onClick={() => setEmojiTab('game')}
                  >
                    游戏表情
                  </button>
                </div>
                <div className="emoji-picker-header">
                  {emojiTab === 'game' ? '游戏对话表情 · 来自游戏资源' : '选择企鹅表情'}
                </div>
                <div className={`emoji-picker-grid ${emojiTab === 'game' ? 'game-emojis' : ''}`}>
                  {emojiTab === 'game' ? (
                    gameCatalog?.emojis.length ? (
                      gameCatalog.emojis.map((emoji) => (
                        <div
                          key={emoji.id}
                          className="emoji-picker-item"
                          title={emoji.name}
                          onClick={() => handleSendEmoji({ name: emoji.name, url: emoji.file, size: 88 })}
                        >
                          <img src={emoji.file} alt={emoji.name} />
                        </div>
                      ))
                    ) : (
                      <div className="emoji-picker-empty">
                        {gameCatalog ? '没有可用的游戏表情' : '正在加载游戏表情…'}
                      </div>
                    )
                  ) : (
                    EMOJI_LIST.map((emoji) => (
                      <div
                        key={emoji.file}
                        className="emoji-picker-item"
                        title={emoji.name}
                        onClick={() => handleSendEmoji({ name: emoji.name, url: `${EMOJIS_PATH}${emoji.file}`, size: 100 })}
                      >
                        <img src={`${EMOJIS_PATH}${emoji.file}`} alt={emoji.name} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="chat-input-row">
          <div className="chat-input-wrap">
            <select
              id="senderSelect"
              value={senderVal}
              onChange={(e) => setSenderVal(e.target.value)}
              onDoubleClick={isGroup ? undefined : handleSenderDoubleClick}
            >
              {senderOptions.map((opt) => <option key={opt.id} value={opt.id}>{opt.name}</option>)}
            </select>
            <textarea
              className="chat-input"
              id="messageInput"
              placeholder="输入对话内容..."
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleInputKeydown}
              onPaste={handleInputPaste}
            ></textarea>
          </div>
          <button className="send-btn" id="sendBtn" onClick={handleSendMessage}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </div>
      </div>

      {dragActive && (
        <div className="chat-drop-overlay">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21 15 16 10 5 21"/>
          </svg>
          <strong>松开鼠标发送图片</strong>
          <span>支持 JPG / PNG / WebP / GIF，一次最多 6 张</span>
        </div>
      )}

      {/* ===== In-app Edit Modal ===== */}
      <div className={`modal-overlay ${editModal.show ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setEditModal({ show: false, idx: -1, content: '' })}>
        <div className="modal">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
            编辑消息
          </h3>
          <div className="modal-field">
            <label>消息内容</label>
            <input
              type="text"
              value={editModal.content}
              onChange={(e) => setEditModal({ ...editModal, content: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') handleConfirmEdit(); }}
              autoFocus
            />
          </div>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setEditModal({ show: false, idx: -1, content: '' })}>取消</button>
            <button className="modal-btn confirm" onClick={handleConfirmEdit}>确认</button>
          </div>
        </div>
      </div>

      {/* ===== In-app Delete Confirm Modal ===== */}
      <div className={`modal-overlay ${deleteModal.show ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setDeleteModal({ show: false, idx: -1 })}>
        <div className="modal">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="#E04848" strokeWidth="2" width="22" height="22"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            确认删除
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '8px' }}>确定要删除这条消息吗？此操作不可撤销。</p>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setDeleteModal({ show: false, idx: -1 })}>取消</button>
            <button className="modal-btn confirm" style={{ background: 'linear-gradient(135deg, #E04848 0%, #c0392b 100%)' }} onClick={handleConfirmDelete}>删除</button>
          </div>
        </div>
      </div>

      {/* ===== In-app System Message / Narration Modal ===== */}
      <div className={`modal-overlay ${systemMsgModal ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setSystemMsgModal(false)}>
        <div className="modal">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            插入旁白 / 系统消息
          </h3>
          <div className="modal-field">
            <label>消息内容</label>
            <input
              type="text"
              placeholder="例如：第二天清晨... / 【旁白】沉默了片刻..."
              value={systemMsgText}
              onChange={(e) => setSystemMsgText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleConfirmSystemMsg(); }}
              autoFocus
            />
          </div>
          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setSystemMsgModal(false)}>取消</button>
            <button className="modal-btn confirm" onClick={handleConfirmSystemMsg}>插入</button>
          </div>
        </div>
      </div>

      {/* ===== Choice Branch Editor Modal ===== */}
      <div className={`modal-overlay ${choiceEditorOpen ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setChoiceEditorOpen(false)}>
        <div className="modal choice-editor-modal">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22"><polyline points="9 18 15 12 9 6"/></svg>
            {choiceEditIndex !== null ? '编辑选项分支' : '添加选项分支'}
          </h3>

          <div className="modal-field">
            <label>提示文本（可选）</label>
            <input
              type="text"
              placeholder="例如：你想怎么回答？"
              value={choiceTitle}
              onChange={e => { setChoiceTitle(e.target.value); setChoiceError(''); }}
            />
          </div>

          <div className="modal-field">
            <label>选项列表 <span className="field-hint">（至少 2 个，可调整顺序）</span></label>
            <div className="choice-option-editor">
              {choiceOptions.map((opt, i) => (
                <div className="choice-option-editor-row" key={i}>
                  <span className="choice-option-number">{i + 1}</span>
                  <input
                    type="text"
                    placeholder="输入选项文本..."
                    value={opt}
                    onChange={e => updateChoiceOption(i, e.target.value)}
                  />
                  <button
                    type="button"
                    className="choice-row-btn"
                    title="上移"
                    disabled={i === 0}
                    onClick={() => moveChoiceOption(i, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="choice-row-btn"
                    title="下移"
                    disabled={i === choiceOptions.length - 1}
                    onClick={() => moveChoiceOption(i, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="choice-row-btn danger"
                    title="删除选项"
                    disabled={choiceOptions.length <= 2}
                    onClick={() => removeChoiceOption(i)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="choice-add-option-btn" onClick={addChoiceOption}>+ 添加选项</button>
          </div>

          <div className="choice-auto-settings">
            <div className="choice-auto-settings-title">自动播放设置</div>
            <div className="modal-field">
              <label>自动播放到此处时</label>
              <select
                value={choiceAutoPick === null ? 'manual' : String(choiceAutoPick)}
                onChange={e => {
                  const value = e.target.value;
                  setChoiceAutoPick(value === 'manual' ? null : Number(value));
                  setChoiceError('');
                }}
              >
                <option value="manual">暂停，等待点击选择</option>
                {choiceOptions.map((opt, i) => (
                  <option key={i} value={i}>自动选择「{opt.trim() || `选项 ${i + 1}`}」</option>
                ))}
              </select>
            </div>
            {choiceAutoPick !== null && (
              <div className="modal-field choice-delay-field">
                <label>自动选择前的等待时间（秒）</label>
                <input
                  type="number"
                  min={0.2}
                  max={10}
                  step={0.1}
                  value={choiceAutoDelaySec}
                  onChange={e => {
                    const value = parseFloat(e.target.value);
                    setChoiceAutoDelaySec(Number.isFinite(value) ? value : 1.5);
                    setChoiceError('');
                  }}
                />
              </div>
            )}
          </div>

          {choiceError && <div className="modal-error">{choiceError}</div>}

          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => { setChoiceEditorOpen(false); resetChoiceForm(); }}>取消</button>
            <button className="modal-btn confirm" onClick={handleSaveChoice}>
              {choiceEditIndex !== null ? '保存选项' : '插入'}
            </button>
          </div>
        </div>
      </div>

      {/* ===== Group Settings Modal ===== */}
      <div className={`modal-overlay ${groupSettingsOpen ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setGroupSettingsOpen(false)}>
        <div className="modal" style={{ minWidth: '480px', maxWidth: '560px' }}>
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            消息设置
          </h3>

          {/* 组名编辑 */}
          <div className="modal-field">
            <label>消息组名称</label>
            <input
              type="text"
              value={contact?.name || ''}
              onChange={(e) => handleGroupNameChange(e.target.value)}
            />
          </div>

          {/* 组头像 */}
          <div className="modal-field">
            <label>消息组头像</label>
            <div className="group-avatar-edit" onClick={() => groupAvatarInputRef.current?.click()}>
              <img src={contact?.avatar || ''} alt="" className="group-avatar-img" />
              <div className="group-avatar-overlay">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <span>更换</span>
              </div>
              <input
                ref={groupAvatarInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleGroupAvatarChange}
              />
            </div>
          </div>

          {/* 组内成员列表 */}
          <div className="modal-field">
            <label>组内成员 ({groupMembers.length})</label>
            <div className="group-members-list">
              {groupMembers.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '12px', padding: '8px 0' }}>暂无成员，请从下方添加</p>
              )}
              {groupMembers.map((member: Contact) => (
                <div key={member.id} className="group-member-item">
                  <div className="group-member-avatar">
                    <img src={member.avatar} alt="" />
                  </div>
                  <span className="group-member-name">{member.name}</span>
                  <button
                    className="group-member-remove"
                    onClick={() => handleRemoveMemberFromGroup(member.id)}
                    title="移除成员"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                      <line x1="18" y1="6" x2="6" y2="18"/>
                      <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 添加成员 */}
          <div className="modal-field">
            <label>添加成员</label>
            <div className="group-add-members">
              {availableToAdd.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '12px', padding: '8px 0' }}>所有角色均已加入该消息组</p>
              ) : (
                availableToAdd.map((c: Contact) => (
                  <div
                    key={c.id}
                    className="group-add-member-item"
                    onClick={() => handleAddMemberToGroup(c.id)}
                  >
                    <div className="group-member-avatar">
                      <img src={c.avatar} alt="" />
                    </div>
                    <span className="group-member-name">{c.name}</span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="16" height="16" style={{ marginLeft: 'auto', flexShrink: 0 }}>
                      <line x1="12" y1="5" x2="12" y2="19"/>
                      <line x1="5" y1="12" x2="19" y2="12"/>
                    </svg>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="modal-actions">
            <button className="modal-btn confirm" onClick={() => setGroupSettingsOpen(false)}>完成</button>
          </div>
        </div>
      </div>
    </div>
  );
}
