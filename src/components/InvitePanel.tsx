import React, { useEffect, useState } from 'react';
import { ChatMessage, Contact, Invitation, InvitationStatus, InvitationTheme, ProjectData } from '../types';
import { findContactArt, useGameCatalog } from '../gameCatalog';
import { generateInvitationReply, generateInviteDraft, isAIConfigured, loadAISettings } from '../ai/aiService';
import { loadCharacterCards, resolveCharacterCard } from '../ai/characterCards';

interface InvitePanelProps {
  projectData: ProjectData;
  setProjectData: (data: ProjectData) => void;
  setActiveContactId: (id: string | null) => void;
  setCurrentTab: (tab: 'messages' | 'groups' | 'channels') => void;
  goToChat: () => void;
  goToCharacters: () => void;
  goToAI: (tab?: 'api' | 'cards') => void;
}

const DEFAULT_ACCEPT_REPLY = '好呀，那就说定了。我会准时到的。';
const DEFAULT_DECLINE_REPLY = '抱歉，这次可能去不了了……下次再约吧。';

const THEME_OPTIONS: { value: InvitationTheme; label: string; hint: string }[] = [
  { value: 'sunset', label: '黄昏', hint: '暖色落日' },
  { value: 'starlight', label: '星夜', hint: '深蓝星光' },
  { value: 'dawn', label: '清晨', hint: '薄雾晨曦' },
  { value: 'snow', label: '雪日', hint: '清冷雪色' },
];

const STATUS_LABELS: Record<InvitationStatus, string> = {
  draft: '草稿',
  pending: '待回应',
  accepted: '已接受',
  declined: '已婉拒',
};

const nowTime = () => {
  const now = new Date();
  return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
};

const createId = () => `invite_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

export default function InvitePanel({
  projectData,
  setProjectData,
  setActiveContactId,
  setCurrentTab,
  goToChat,
  goToCharacters,
  goToAI,
}: InvitePanelProps) {
  const gameCatalog = useGameCatalog();
  const contacts = projectData.contacts.filter(c => c.type === 'message');
  const invitations = projectData.invitations || [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Invitation | null>(null);
  const [customPlaceChosen, setCustomPlaceChosen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; contactId?: string } | null>(null);
  const [error, setError] = useState('');
  const [aiBusy, setAiBusy] = useState<'draft' | 'accepted' | 'declined' | 'respond' | null>(null);
  const [mobileInviteOpen, setMobileInviteOpen] = useState(false);

  const draftContact = draft ? contacts.find(c => c.id === draft.contactId) : undefined;
  const aiConfig = loadAISettings();
  const aiConfigured = isAIConfigured(aiConfig);
  const aiCard = draftContact ? resolveCharacterCard(draftContact) : null;
  const aiCardCount = loadCharacterCards().length;
  const landmarkNames = gameCatalog?.landmarks.map(item => item.name) || [];
  const placeIsKnown = Boolean(draft && landmarkNames.includes(draft.place));
  const placeSelectValue = draft
    ? (customPlaceChosen || !placeIsKnown ? '__custom__' : draft.place)
    : '__custom__';

  // 首次进入时展示已有的第一条邀约
  useEffect(() => {
    if (draft) return;
    if (invitations.length === 0) return;
    const first = invitations[0];
    setDraft({ ...first });
    setSelectedId(first.id);
    setCustomPlaceChosen(false);
  }, [draft, invitations]);

  // 若邀约对象已被删除，自动切到当前仍存在的第一位角色
  useEffect(() => {
    if (!draft || contacts.length === 0) return;
    if (contacts.some(c => c.id === draft.contactId)) return;
    setDraft({ ...draft, contactId: contacts[0].id });
  }, [contacts, draft]);

  const updateDraft = (patch: Partial<Invitation>) => {
    setDraft(prev => (prev ? { ...prev, ...patch } : prev));
    setError('');
  };

  const selectInvitation = (invitation: Invitation) => {
    setDraft({ ...invitation });
    setSelectedId(invitation.id);
    setCustomPlaceChosen(false);
    setNotice(null);
    setError('');
    setMobileInviteOpen(true);
  };

  const startNewInvitation = () => {
    const contact = contacts[0];
    if (!contact) {
      setError('请先在「自定义角色」中创建或加入一位角色。');
      return;
    }
    const landmark = gameCatalog?.landmarks[0];
    const place = landmark?.name || '';
    const next: Invitation = {
      id: createId(),
      contactId: contact.id,
      title: `${place || '星塔'}的小小邀约`,
      place,
      placeDesc: landmark?.desc || '',
      datetime: '本周末 · 黄昏 18:30',
      message: `有空吗？想约你一起去${place || '星塔'}走走。我有很多话想和你说。`,
      acceptReply: DEFAULT_ACCEPT_REPLY,
      declineReply: DEFAULT_DECLINE_REPLY,
      theme: 'sunset',
      status: 'draft',
      createdAt: new Date().toISOString(),
      sentToChat: false,
      useAIReplies: false,
    };
    setDraft(next);
    setSelectedId(null);
    setCustomPlaceChosen(!landmark);
    setNotice(null);
    setError('');
    setMobileInviteOpen(true);
  };

  const validateDraft = (candidate: Invitation): string => {
    if (!candidate.contactId || !contacts.some(c => c.id === candidate.contactId)) return '请先选择邀约对象。';
    if (!candidate.title.trim()) return '请填写邀约标题。';
    if (!candidate.place.trim()) return '请选择或填写邀约地点。';
    if (!candidate.message.trim()) return '请写下邀约文案。';
    return '';
  };

  const saveToProject = (candidate: Invitation): ProjectData => {
    const exists = invitations.some(inv => inv.id === candidate.id);
    const nextInvitations = exists
      ? invitations.map(inv => (inv.id === candidate.id ? candidate : inv))
      : [candidate, ...invitations];
    return { ...projectData, invitations: nextInvitations };
  };

  const handleSave = () => {
    if (!draft) return;
    const problem = validateDraft(draft);
    if (problem) {
      setError(problem);
      return;
    }
    const next: Invitation = {
      ...draft,
      title: draft.title.trim(),
      place: draft.place.trim(),
      datetime: draft.datetime.trim(),
      message: draft.message.trim(),
      placeDesc: draft.placeDesc.trim(),
      acceptReply: draft.acceptReply.trim() || DEFAULT_ACCEPT_REPLY,
      declineReply: draft.declineReply.trim() || DEFAULT_DECLINE_REPLY,
    };
    setProjectData(saveToProject(next));
    setDraft(next);
    setSelectedId(next.id);
    setError('');
    setNotice({ text: '邀约已保存到工程。' });
  };

  const appendInviteMessages = (messages: ChatMessage[], contact: Contact, invitation: Invitation) => {
    const theme = THEME_OPTIONS.find(item => item.value === invitation.theme)?.label || '';
    messages.push({ type: 'system', content: `📨 收到来自「${contact.name}」的邀约：${invitation.title}` });
    messages.push({
      type: 'message',
      sender: contact.id,
      senderName: contact.name,
      avatar: contact.avatar,
      content: `【邀约 · ${theme}】${invitation.title}｜${invitation.place}${invitation.datetime ? `｜${invitation.datetime}` : ''}`,
      time: nowTime(),
    });
    messages.push({
      type: 'message',
      sender: contact.id,
      senderName: contact.name,
      avatar: contact.avatar,
      content: invitation.message,
      time: nowTime(),
    });
    messages.push({ type: 'choice', title: '回应这份邀约', options: ['接受邀约', '婉拒邀约'] });
  };

  const handleSendToChat = () => {
    if (!draft || !draftContact) return;
    const problem = validateDraft(draft);
    if (problem) {
      setError(problem);
      return;
    }
    const next: Invitation = {
      ...draft,
      title: draft.title.trim(),
      place: draft.place.trim(),
      datetime: draft.datetime.trim(),
      message: draft.message.trim(),
      placeDesc: draft.placeDesc.trim(),
      acceptReply: draft.acceptReply.trim() || DEFAULT_ACCEPT_REPLY,
      declineReply: draft.declineReply.trim() || DEFAULT_DECLINE_REPLY,
      status: draft.status === 'draft' ? 'pending' : draft.status,
      sentToChat: true,
    };
    const messages = [...(projectData.chats[draftContact.id] || [])];
    appendInviteMessages(messages, draftContact, next);
    const nextProject: ProjectData = {
      ...saveToProject(next),
      chats: { ...projectData.chats, [draftContact.id]: messages },
    };
    setProjectData(nextProject);
    setDraft(next);
    setSelectedId(next.id);
    setError('');
    setNotice({ text: '邀约已写入对话，可在「对话编辑」中继续调整。', contactId: draftContact.id });
  };

  const handleAiDraft = async () => {
    if (!draft) return;
    if (!aiConfigured) {
      setError('请先在「AI 角色卡」中配置 API 地址和模型。');
      return;
    }
    setAiBusy('draft');
    setError('');
    try {
      const result = await generateInviteDraft(aiConfig, aiCard, draftContact, {
        title: draft.title,
        message: draft.message,
        place: draft.place,
        placeDesc: draft.placeDesc,
        datetime: draft.datetime,
        acceptReply: draft.acceptReply,
        declineReply: draft.declineReply,
      });
      const patch: Partial<Invitation> = {};
      if (result.title) patch.title = result.title;
      if (result.message) patch.message = result.message;
      if (result.placeDesc) patch.placeDesc = result.placeDesc;
      if (result.acceptReply) patch.acceptReply = result.acceptReply;
      if (result.declineReply) patch.declineReply = result.declineReply;
      if (Object.keys(patch).length === 0) throw new Error('AI 没有返回可用的邀约内容');
      updateDraft(patch);
      setNotice({
        text: `AI 已补全邀约内容${aiCard ? `（使用角色卡「${aiCard.name}」）` : ''}，可继续修改。`,
      });
    } catch (err: any) {
      setError(`AI 生成失败：${err?.message || '未知错误'}`);
    } finally {
      setAiBusy(null);
    }
  };

  const handleAiReply = async (action: 'accepted' | 'declined') => {
    if (!draft) return;
    if (!aiConfigured) {
      setError('请先在「AI 角色卡」中配置 API 地址和模型。');
      return;
    }
    setAiBusy(action);
    setError('');
    try {
      const reply = await generateInvitationReply(aiConfig, aiCard, draftContact, draft, action);
      if (!reply) throw new Error('AI 回复为空');
      updateDraft(action === 'accepted' ? { acceptReply: reply } : { declineReply: reply });
      setNotice({ text: `AI 已生成${action === 'accepted' ? '接受' : '婉拒'}回复，可继续修改。` });
    } catch (err: any) {
      setError(`AI 生成回复失败：${err?.message || '未知错误'}`);
    } finally {
      setAiBusy(null);
    }
  };

  const handleRespond = async (action: 'accepted' | 'declined') => {
    if (!draft || !draftContact) return;
    if (draft.status === 'accepted' || draft.status === 'declined') return;
    if (aiBusy) return;
    const problem = validateDraft(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    let replyText = action === 'accepted'
      ? (draft.acceptReply.trim() || DEFAULT_ACCEPT_REPLY)
      : (draft.declineReply.trim() || DEFAULT_DECLINE_REPLY);
    let usedAI = false;
    if (draft.useAIReplies) {
      if (!aiConfigured) {
        setError('尚未配置 AI API，已使用预设回复写入对话。');
      } else {
        setAiBusy('respond');
        setNotice({ text: 'AI 正在生成角色回复…' });
        try {
          const generated = await generateInvitationReply(aiConfig, aiCard, draftContact, draft, action);
          if (generated) {
            replyText = generated;
            usedAI = true;
          }
        } catch (err: any) {
          setError(`AI 生成回复失败，已使用预设回复：${err?.message || '未知错误'}`);
        } finally {
          setAiBusy(null);
        }
      }
    }
    const next: Invitation = {
      ...draft,
      title: draft.title.trim(),
      place: draft.place.trim(),
      datetime: draft.datetime.trim(),
      message: draft.message.trim(),
      placeDesc: draft.placeDesc.trim(),
      acceptReply: action === 'accepted' && usedAI ? replyText : (draft.acceptReply.trim() || DEFAULT_ACCEPT_REPLY),
      declineReply: action === 'declined' && usedAI ? replyText : (draft.declineReply.trim() || DEFAULT_DECLINE_REPLY),
      status: action,
      sentToChat: true,
    };
    const messages = [...(projectData.chats[draftContact.id] || [])];
    if (!draft.sentToChat) {
      appendInviteMessages(messages, draftContact, { ...next, status: 'pending' });
    }
    messages.push({
      type: 'system',
      content: action === 'accepted'
        ? `🕊️ 已接受邀约「${next.title}」`
        : `🍃 已婉拒邀约「${next.title}」`,
    });
    messages.push({
      type: 'message',
      sender: 'self',
      content: action === 'accepted'
        ? `我接受了邀约：${next.title}`
        : `我婉拒了邀约：${next.title}`,
      time: nowTime(),
    });
    messages.push({
      type: 'message',
      sender: draftContact.id,
      senderName: draftContact.name,
      avatar: draftContact.avatar,
      content: replyText,
      time: nowTime(),
    });
    const nextProject: ProjectData = {
      ...saveToProject(next),
      chats: { ...projectData.chats, [draftContact.id]: messages },
    };
    setProjectData(nextProject);
    setDraft(next);
    setSelectedId(next.id);
    setNotice({
      text: usedAI
        ? (action === 'accepted' ? '已接受邀约，AI 回复已写入对话。' : '已婉拒邀约，AI 回复已写入对话。')
        : (action === 'accepted' ? '已接受邀约，并把回复写入了对话。' : '已婉拒邀约，并把回复写入了对话。'),
      contactId: draftContact.id,
    });
  };

  const handleDelete = () => {
    if (!draft) return;
    if (!window.confirm(`确定要删除邀约「${draft.title || '未命名邀约'}」吗？`)) return;
    const nextInvitations = invitations.filter(inv => inv.id !== draft.id);
    setProjectData({ ...projectData, invitations: nextInvitations });
    if (nextInvitations.length > 0) {
      setDraft({ ...nextInvitations[0] });
      setSelectedId(nextInvitations[0].id);
    } else {
      setDraft(null);
      setSelectedId(null);
    }
    setNotice(null);
    setError('');
  };

  const openChat = (contactId: string) => {
    setActiveContactId(contactId);
    setCurrentTab('messages');
    goToChat();
  };

  const handleLandmarkChange = (value: string) => {
    if (value === '__custom__') {
      setCustomPlaceChosen(true);
      updateDraft({ place: '', placeDesc: '' });
      return;
    }
    const landmark = gameCatalog?.landmarks.find(item => item.name === value);
    setCustomPlaceChosen(false);
    updateDraft({ place: value, placeDesc: landmark?.desc || '' });
  };

  const handleContactChange = (contactId: string) => {
    updateDraft({ contactId });
  };

  const draftStatus = draft?.status || 'draft';
  const finalStatus = draftStatus === 'accepted' || draftStatus === 'declined';
  const chibi = findContactArt(draftContact, gameCatalog);

  return (
    <div className={`invite-panel ${mobileInviteOpen ? 'invite-mobile-open' : ''}`}>
      <aside className="invite-sidebar">
        <div className="invite-sidebar-head">
          <div className="invite-sidebar-title">
            <h2>
              <span className="invite-title-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <rect x="3" y="4" width="18" height="17" rx="3"/>
                  <path d="M8 2v4M16 2v4M3 10h18"/>
                  <path d="M12 14.4c-1.3-1.5-3.2-.6-3.2 1.1 0 1.6 2.2 3.1 3.2 3.9 1-.8 3.2-2.3 3.2-3.9 0-1.7-1.9-2.6-3.2-1.1z"/>
                </svg>
              </span>
              邀约
            </h2>
            <p>为角色安排一场见面，把心意写进星塔的日常。</p>
          </div>
          <button
            type="button"
            className="invite-new-btn"
            onClick={startNewInvitation}
            disabled={contacts.length === 0}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            新建邀约
          </button>
          <div className="invite-ai-quick">
            <button
              type="button"
              className={`invite-ai-quick-btn ${aiConfigured ? 'configured' : ''}`}
              onClick={() => goToAI('api')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2"/>
                <line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2"/>
                <line x1="4" y1="18" x2="20" y2="18"/><circle cx="7" cy="18" r="2"/>
              </svg>
              <span className="invite-ai-quick-copy">
                <strong>API 设置</strong>
                <small>{aiConfigured ? '已配置 · 点击修改' : '未配置 · 点击接入 AI'}</small>
              </span>
            </button>
            <button
              type="button"
              className="invite-ai-quick-btn"
              onClick={() => goToAI('cards')}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="5" width="18" height="14" rx="3"/>
                <circle cx="8.5" cy="10.5" r="1.5"/>
                <path d="M21 15l-5-4-7 6"/>
              </svg>
              <span className="invite-ai-quick-copy">
                <strong>角色卡</strong>
                <small>{aiCardCount} 张 · 编辑与分享</small>
              </span>
            </button>
          </div>
        </div>

        <div className="invite-list">
          {invitations.length === 0 && (
            <div className="invite-list-empty">还没有邀约，点击上方按钮写一封吧。</div>
          )}
          {invitations.map(invitation => {
            const contact = contacts.find(c => c.id === invitation.contactId);
            return (
              <button
                key={invitation.id}
                type="button"
                className={`invite-list-item ${draft?.id === invitation.id ? 'active' : ''}`}
                onClick={() => selectInvitation(invitation)}
              >
                <span className="invite-list-avatar">
                  {contact
                    ? <img src={contact.avatar} alt="" />
                    : <span className="invite-list-avatar-fallback">?</span>}
                </span>
                <span className="invite-list-copy">
                  <span className="invite-list-title">{invitation.title || '未命名邀约'}</span>
                  <span className="invite-list-meta">
                    {contact?.name || '角色已删除'} · {invitation.place || '地点待定'}
                  </span>
                  <span className={`invite-status-pill invite-status-${invitation.status}`}>
                    {STATUS_LABELS[invitation.status]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="invite-workspace">
        <div className="invite-workspace-head">
          <button
            type="button"
            className="mobile-panel-back invite-mobile-back"
            aria-label="返回邀约列表"
            title="返回邀约列表"
            onClick={() => setMobileInviteOpen(false)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <div>
            <span className="invite-eyebrow">INVITATION</span>
            <h2>{draft ? '编辑邀约' : '邀约工作台'}</h2>
          </div>
          {draft && (
            <div className="invite-head-hints">
              <span className={`invite-status-pill invite-status-${draft.status}`}>
                {STATUS_LABELS[draft.status]}
              </span>
              <span className="invite-head-hint">接受 / 婉拒会自动写入角色对话</span>
            </div>
          )}
        </div>

        {notice && (
          <div className="invite-notice">
            <span>{notice.text}</span>
            {notice.contactId && (
              <button type="button" onClick={() => openChat(notice.contactId!)}>查看对话</button>
            )}
          </div>
        )}

        {contacts.length === 0 ? (
          <div className="empty-state invite-empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <p>邀约需要一个角色作为对象</p>
            <p className="invite-empty-hint">请先在「自定义角色」中加入或创建一位角色。</p>
            <button type="button" className="invite-primary-btn" onClick={goToCharacters}>前往自定义角色</button>
          </div>
        ) : !draft ? (
          <div className="empty-state invite-empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="17" rx="3"/>
              <path d="M8 2v4M16 2v4M3 10h18"/>
            </svg>
            <p>还没有正在编辑的邀约</p>
            <p className="invite-empty-hint">选择左侧的邀约，或新建一封邀请卡。</p>
            <button type="button" className="invite-primary-btn" onClick={startNewInvitation}>新建邀约</button>
          </div>
        ) : (
          <div className="invite-workspace-body">
            <div className="invite-form-col">
              <section className="invite-section">
                <div className="invite-section-title">邀约对象</div>
                <div className="invite-field">
                  <label>角色</label>
                  <select value={draft.contactId} onChange={e => handleContactChange(e.target.value)}>
                    {!draftContact && <option value={draft.contactId}>请选择角色</option>}
                    {contacts.map(contact => (
                      <option key={contact.id} value={contact.id}>
                        {contact.name}{contact.title ? ` · ${contact.title}` : ''}{contact.isDefault ? '' : '（自定义）'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="invite-field">
                  <label>标题</label>
                  <input
                    type="text"
                    placeholder="给这次见面起一个名字"
                    value={draft.title}
                    onChange={e => updateDraft({ title: e.target.value })}
                  />
                </div>
              </section>

              <section className="invite-section">
                <div className="invite-section-title">时间与地点</div>
                <div className="invite-form-grid">
                  <div className="invite-field">
                    <label>地点</label>
                    <select value={placeSelectValue} onChange={e => handleLandmarkChange(e.target.value)}>
                      {(gameCatalog?.landmarks || []).map(landmark => (
                        <option key={landmark.id} value={landmark.name}>{landmark.name}</option>
                      ))}
                      <option value="__custom__">自定义地点…</option>
                    </select>
                  </div>
                  <div className="invite-field">
                    <label>时间</label>
                    <input
                      type="text"
                      placeholder="例：本周末 · 黄昏 18:30"
                      value={draft.datetime}
                      onChange={e => updateDraft({ datetime: e.target.value })}
                    />
                  </div>
                </div>
                {placeSelectValue === '__custom__' && (
                  <div className="invite-field">
                    <label>自定义地点名称</label>
                    <input
                      type="text"
                      placeholder="例：星塔天台 / 港口旧书店"
                      value={draft.place}
                      onChange={e => updateDraft({ place: e.target.value })}
                    />
                  </div>
                )}
                <div className="invite-field">
                  <label>地点描述</label>
                  <input
                    type="text"
                    placeholder="写一句关于这里的气氛或回忆"
                    value={draft.placeDesc}
                    onChange={e => updateDraft({ placeDesc: e.target.value })}
                  />
                </div>
              </section>

              <section className="invite-section">
                <div className="invite-section-title-row">
                  <div className="invite-section-title">邀约文案</div>
                  <button
                    type="button"
                    className="invite-ai-btn"
                    onClick={handleAiDraft}
                    disabled={aiBusy !== null}
                  >
                    {aiBusy === 'draft' ? 'AI 正在撰写…' : '✦ AI 写邀约'}
                  </button>
                </div>
                <div className="invite-ai-context">
                  {aiConfigured
                    ? (aiCard
                      ? `将使用角色卡「${aiCard.name}」作为提示词`
                      : (draftContact
                        ? `未关联角色卡，将使用「${draftContact.name}」的角色资料作为提示词`
                        : '请选择邀约对象'))
                    : '尚未配置 AI API，可前往「AI 角色卡」配置'}
                </div>
                <div className="invite-field">
                  <label>角色想对你说的话</label>
                  <textarea
                    rows={4}
                    placeholder="写下这封邀约的内容..."
                    value={draft.message}
                    onChange={e => updateDraft({ message: e.target.value })}
                  />
                </div>
                <div className="invite-section-title invite-section-title-spaced">回复与回执</div>
                <div className="invite-field">
                  <label>接受邀约时的回复</label>
                  <input
                    type="text"
                    placeholder={DEFAULT_ACCEPT_REPLY}
                    value={draft.acceptReply}
                    onChange={e => updateDraft({ acceptReply: e.target.value })}
                  />
                </div>
                <div className="invite-field">
                  <label>婉拒邀约时的回复</label>
                  <input
                    type="text"
                    placeholder={DEFAULT_DECLINE_REPLY}
                    value={draft.declineReply}
                    onChange={e => updateDraft({ declineReply: e.target.value })}
                  />
                </div>
                <div className="invite-ai-reply-actions">
                  <button
                    type="button"
                    className="invite-ai-btn"
                    onClick={() => handleAiReply('accepted')}
                    disabled={aiBusy !== null}
                  >
                    {aiBusy === 'accepted' ? '生成中…' : '✦ AI 写接受回复'}
                  </button>
                  <button
                    type="button"
                    className="invite-ai-btn"
                    onClick={() => handleAiReply('declined')}
                    disabled={aiBusy !== null}
                  >
                    {aiBusy === 'declined' ? '生成中…' : '✦ AI 写婉拒回复'}
                  </button>
                </div>
                <label className="invite-ai-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.useAIReplies)}
                    onChange={e => updateDraft({ useAIReplies: e.target.checked })}
                    disabled={aiBusy !== null}
                  />
                  <span>接受 / 婉拒时由 AI 生成角色回复</span>
                </label>
                <div className="invite-ai-context invite-ai-context-tight">
                  开启后，点击卡片上的接受或婉拒会自动调用 AI 生成角色回复并写入对话；未配置或失败时回退到上方预设回复。
                </div>
              </section>

              <section className="invite-section">
                <div className="invite-section-title">邀请卡风格</div>
                <div className="invite-theme-picker">
                  {THEME_OPTIONS.map(theme => (
                    <button
                      key={theme.value}
                      type="button"
                      className={`invite-theme-chip invite-theme-chip-${theme.value} ${draft.theme === theme.value ? 'active' : ''}`}
                      onClick={() => updateDraft({ theme: theme.value })}
                    >
                      <span className="invite-theme-label">{theme.label}</span>
                      <span className="invite-theme-hint">{theme.hint}</span>
                    </button>
                  ))}
                </div>
              </section>

              {error && <div className="invite-error">{error}</div>}

              <div className="invite-actions">
                <button type="button" className="invite-primary-btn" onClick={handleSave}>保存邀约</button>
                <button type="button" className="invite-secondary-btn" onClick={handleSendToChat}>
                  {draft.sentToChat ? '再次写入对话' : '写入对话'}
                </button>
                <div style={{ flex: 1 }}></div>
                <button type="button" className="invite-danger-btn" onClick={handleDelete}>删除</button>
              </div>
            </div>

            <div className="invite-preview-col">
              <div className="invite-preview-label">
                <span>预览</span>
                <span>接受或婉拒后，会自动把回应写进与角色的对话</span>
              </div>
              <div className={`invite-preview-card invite-theme-${draft.theme}`}>
                <div className="invite-card-body">
                  <div className="invite-card-top">
                    <span>INVITATION</span>
                    <span className={`invite-status-pill invite-status-${draft.status}`}>
                      {STATUS_LABELS[draft.status]}
                    </span>
                  </div>
                  <div className="invite-card-hero">
                    <div className="invite-card-copy">
                      <span className="invite-card-from">
                        {draftContact ? `${draftContact.name} 的邀约` : '来自星塔的邀约'}
                      </span>
                      <h2 className="invite-card-title">{draft.title || '未命名邀约'}</h2>
                    </div>
                    <div className={`invite-card-art ${chibi ? 'has-chibi' : 'has-avatar'}`}>
                      {draftContact && (
                        <img src={chibi || draftContact.avatar} alt={draftContact.name} />
                      )}
                    </div>
                  </div>
                  <p className="invite-card-letter">{draft.message || '这封邀约还空着，写下你想说的话吧。'}</p>
                  {draft.placeDesc && <p className="invite-card-place-desc">{draft.placeDesc}</p>}
                  <div className="invite-card-meta">
                    <span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11z"/>
                        <circle cx="12" cy="10" r="2.4"/>
                      </svg>
                      {draft.place || '地点待定'}
                    </span>
                    {draft.datetime && (
                      <span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>
                        </svg>
                        {draft.datetime}
                      </span>
                    )}
                  </div>
                  {finalStatus ? (
                    <div className={`invite-card-final invite-card-final-${draft.status}`}>
                      {draft.status === 'accepted' ? '已接受这份邀约' : '已婉拒这份邀约'}
                      {draft.sentToChat && <small>回应已写入角色对话</small>}
                    </div>
                  ) : (
                    <div className="invite-card-answer">
                      <button
                        type="button"
                        className="invite-answer-btn accept"
                        disabled={!draftContact || aiBusy !== null}
                        onClick={() => void handleRespond('accepted')}
                      >
                        接受邀约
                      </button>
                      <button
                        type="button"
                        className="invite-answer-btn decline"
                        disabled={!draftContact || aiBusy !== null}
                        onClick={() => void handleRespond('declined')}
                      >
                        婉拒邀约
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {draftContact && (
                <button
                  type="button"
                  className="invite-open-chat-btn"
                  onClick={() => openChat(draftContact.id)}
                >
                  打开与「{draftContact.name}」的对话
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
