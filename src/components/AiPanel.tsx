import React, { useMemo, useRef, useState } from 'react';
import { ProjectData } from '../types';
import AvatarPicker, { AvatarSelection } from './AvatarPicker';
import {
  AI_PRESETS,
  AIProvider,
  AISettings,
  buildCharacterSystemPrompt,
  isAIConfigured,
  loadAISettings,
  saveAISettings,
  testAIConnection,
} from '../ai/aiService';
import {
  CharacterCard,
  decodeCharacterShare,
  encodeCharacterShare,
  loadCharacterCards,
  newCharacterCard,
  normalizeCharacterCard,
  saveCharacterCards,
} from '../ai/characterCards';

interface AiPanelProps {
  projectData: ProjectData;
  tab: 'api' | 'cards';
  onTabChange: (tab: 'api' | 'cards') => void;
}

interface Notice {
  type: 'success' | 'error' | 'info';
  message: string;
}

const parseAliases = (text: string): string[] => (
  text
    .split(/[,，;；\n]/)
    .map(item => item.trim())
    .filter(Boolean)
    .filter((item, index, list) => list.indexOf(item) === index)
    .slice(0, 20)
);

function draftFromCard(card: CharacterCard | null): CharacterCard | null {
  if (!card) return null;
  const normalized = normalizeCharacterCard(card, false);
  return normalized ? { ...normalized, aliases: [...(normalized.aliases || [])] } : null;
}

export default function AiPanel({ projectData, tab, onTabChange }: AiPanelProps) {
  const initialSettings = useMemo(() => loadAISettings(), []);
  const initialCards = useMemo(() => loadCharacterCards(), []);

  const [api, setApi] = useState<AISettings>(initialSettings);
  const [apiStatus, setApiStatus] = useState<Notice | null>(null);
  const [testing, setTesting] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const [cards, setCards] = useState<CharacterCard[]>(initialCards);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(initialCards[0]?.id || null);
  const [draft, setDraft] = useState<CharacterCard | null>(() => draftFromCard(initialCards[0] || null));
  const [aliasesText, setAliasesText] = useState(initialCards[0]?.aliases?.join('，') || '');
  const [cardNotice, setCardNotice] = useState<Notice | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareState, setShareState] = useState<{ title: string; code: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const shareTextareaRef = useRef<HTMLTextAreaElement>(null);

  const contactOptions = (projectData.contacts || []).filter(contact => contact.type === 'message');
  const linkedContact = draft?.linkedContactId
    ? contactOptions.find(contact => contact.id === draft.linkedContactId)
    : undefined;

  const persistCards = (next: CharacterCard[]): boolean => {
    try {
      saveCharacterCards(next);
      setCards(next);
      return true;
    } catch (error) {
      console.error('[Heart Link] 保存角色卡失败', error);
      setCardNotice({ type: 'error', message: '保存失败：本地存储空间可能不足，请尝试删除旧角色卡或减小头像。' });
      return false;
    }
  };

  const selectCard = (card: CharacterCard) => {
    setSelectedCardId(card.id);
    setDraft(draftFromCard(card));
    setAliasesText((card.aliases || []).join('，'));
    setCardNotice(null);
  };

  const startNewCard = () => {
    setSelectedCardId(null);
    setDraft(newCharacterCard());
    setAliasesText('');
    setCardNotice(null);
  };

  const handleDiscardNew = () => {
    if (selectedCardId) return;
    setDraft(null);
    setAliasesText('');
    setCardNotice(null);
  };

  const updateDraftField = <K extends keyof CharacterCard>(key: K, value: CharacterCard[K]) => {
    setDraft(prev => (prev ? { ...prev, [key]: value } : prev));
    if (cardNotice) setCardNotice(null);
  };

  const handleAvatarSelection = (selection: AvatarSelection) => {
    setDraft(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        avatar: selection.url,
        name: !prev.name.trim() && selection.source === 'game' ? selection.name : prev.name,
      };
    });
    if (cardNotice) setCardNotice(null);
  };

  const handleLinkedContactChange = (contactId: string) => {
    const contact = contactOptions.find(item => item.id === contactId);
    setDraft(prev => {
      if (!prev) return prev;
      const next: CharacterCard = { ...prev, linkedContactId: contactId || undefined };
      if (contact) {
        if (!next.name.trim()) next.name = contact.name;
        if (!next.title?.trim() && contact.title) next.title = contact.title;
        if (!next.avatar && contact.avatar) next.avatar = contact.avatar;
        if (!next.aliases || next.aliases.length === 0) next.aliases = contact.aliases ? [...contact.aliases] : [];
      }
      return next;
    });
    if (contact && !aliasesText.trim() && contact.aliases && contact.aliases.length > 0) {
      setAliasesText(contact.aliases.join('，'));
    }
    if (cardNotice) setCardNotice(null);
  };

  const buildDraftCard = (): CharacterCard | null => {
    if (!draft) return null;
    const aliases = parseAliases(aliasesText);
    return {
      ...draft,
      name: draft.name.trim(),
      title: draft.title?.trim() || '',
      aliases,
      avatar: draft.avatar || '',
      personality: draft.personality?.trim() || '',
      background: draft.background?.trim() || '',
      speechStyle: draft.speechStyle?.trim() || '',
      greeting: draft.greeting?.trim() || '',
      exampleDialogue: draft.exampleDialogue?.trim() || '',
      extraPrompt: draft.extraPrompt?.trim() || '',
      linkedContactId: draft.linkedContactId || undefined,
    };
  };

  const handleSaveCard = () => {
    const candidate = buildDraftCard();
    if (!candidate) return;
    if (!candidate.name) {
      setCardNotice({ type: 'error', message: '请先填写角色卡名称。' });
      return;
    }
    const now = new Date().toISOString();
    const saved: CharacterCard = {
      ...candidate,
      id: candidate.id || newCharacterCard().id,
      createdAt: candidate.createdAt || now,
      updatedAt: now,
    };
    let next = selectedCardId
      ? cards.map(card => (card.id === selectedCardId ? saved : card))
      : [...cards, saved];
    if (saved.linkedContactId) {
      next = next.map(card => (
        card.id !== saved.id && card.linkedContactId === saved.linkedContactId
          ? { ...card, linkedContactId: undefined }
          : card
      ));
    }
    if (!persistCards(next)) return;
    setSelectedCardId(saved.id);
    setDraft(draftFromCard(saved));
    setAliasesText((saved.aliases || []).join('，'));
    setCardNotice({ type: 'success', message: `角色卡「${saved.name}」已保存，可作为 AI 提示词使用。` });
  };

  const handleDeleteCard = () => {
    if (!selectedCardId || !draft) return;
    if (!window.confirm(`确定要删除角色卡「${draft.name || '未命名角色'}」吗？`)) return;
    const next = cards.filter(card => card.id !== selectedCardId);
    if (!persistCards(next)) return;
    if (next.length > 0) {
      selectCard(next[0]);
    } else {
      setSelectedCardId(null);
      setDraft(null);
      setAliasesText('');
    }
    setCardNotice({ type: 'success', message: '角色卡已删除。' });
  };

  const handleShareCard = async () => {
    const candidate = buildDraftCard();
    if (!candidate) return;
    if (!candidate.name) {
      setCardNotice({ type: 'error', message: '请先填写角色卡名称，再生成分享码。' });
      return;
    }
    setShareBusy(true);
    try {
      const code = await encodeCharacterShare([candidate]);
      setCopied(false);
      setShareState({ title: `角色卡「${candidate.name}」`, code });
    } catch (error: any) {
      setCardNotice({ type: 'error', message: error?.message || '生成分享码失败。' });
    } finally {
      setShareBusy(false);
    }
  };

  const handleShareAll = async () => {
    if (cards.length === 0) {
      setCardNotice({ type: 'error', message: '还没有可分享的角色卡。' });
      return;
    }
    setShareBusy(true);
    try {
      const code = await encodeCharacterShare(cards);
      setCopied(false);
      setShareState({ title: `全部角色卡（${cards.length} 张）`, code });
    } catch (error: any) {
      setCardNotice({ type: 'error', message: error?.message || '生成分享码失败。' });
    } finally {
      setShareBusy(false);
    }
  };

  const copyShareCode = async () => {
    if (!shareState) return;
    try {
      await navigator.clipboard.writeText(shareState.code);
      setCopied(true);
    } catch {
      const textarea = shareTextareaRef.current;
      if (textarea) {
        textarea.focus();
        textarea.select();
        try {
          document.execCommand('copy');
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }
    }
    setTimeout(() => setCopied(false), 1800);
  };

  const openImport = () => {
    setImportText('');
    setImportError('');
    setImportOpen(true);
  };

  const handleImport = async () => {
    setImportBusy(true);
    setImportError('');
    try {
      const imported = await decodeCharacterShare(importText);
      const existingNames = new Set(cards.map(card => card.name));
      const next = [...cards];
      for (const source of imported) {
        let name = source.name || '未命名角色';
        if (existingNames.has(name)) name = `${name}（导入）`;
        let candidate = name;
        let counter = 2;
        while (existingNames.has(candidate)) {
          candidate = `${name}${counter}`;
          counter += 1;
        }
        existingNames.add(candidate);
        next.push({ ...source, name: candidate });
      }
      const firstImported = next[next.length - imported.length];
      if (!persistCards(next)) {
        setImportError('角色卡保存失败，请检查本地存储空间。');
        return;
      }
      setImportOpen(false);
      setImportText('');
      selectCard(firstImported);
      setCardNotice({ type: 'success', message: `已导入 ${imported.length} 张角色卡。` });
    } catch (error: any) {
      setImportError(error?.message || '导入失败，请检查分享码是否完整。');
    } finally {
      setImportBusy(false);
    }
  };

  const normalizeApiForSave = (value: AISettings): AISettings => ({
    provider: value.provider,
    baseUrl: value.baseUrl.trim().replace(/\/+$/, ''),
    apiKey: value.apiKey.trim(),
    model: value.model.trim(),
    temperature: Number.isFinite(value.temperature) ? Math.min(2, Math.max(0, value.temperature)) : 0.85,
    maxTokens: Number.isFinite(value.maxTokens) ? Math.round(Math.min(8192, Math.max(32, value.maxTokens))) : 900,
  });

  const handleSaveApi = () => {
    const normalized = normalizeApiForSave(api);
    if (!normalized.baseUrl || !normalized.model) {
      setApiStatus({ type: 'error', message: 'API 地址和模型名称不能为空。' });
      return;
    }
    try {
      saveAISettings(normalized);
      setApi(normalized);
      setApiStatus({ type: 'success', message: 'AI 设置已保存到本机。' });
    } catch {
      setApiStatus({ type: 'error', message: '保存设置失败，请检查浏览器存储空间。' });
    }
  };

  const handleTestApi = async () => {
    if (testing) return;
    setTesting(true);
    setApiStatus(null);
    try {
      const reply = await testAIConnection(api);
      setApiStatus({ type: 'success', message: `连接成功，模型返回：${reply.slice(0, 80)}` });
    } catch (error: any) {
      setApiStatus({ type: 'error', message: `连接失败：${error?.message || '未知错误'}` });
    } finally {
      setTesting(false);
    }
  };

  const handleProviderChange = (provider: AIProvider) => {
    const preset = AI_PRESETS.find(item => item.id === provider);
    if (preset) {
      setApi(prev => ({
        ...prev,
        provider,
        ...(provider !== 'custom' ? { baseUrl: preset.baseUrl, model: preset.model } : {}),
      }));
    }
    setApiStatus(null);
  };

  const promptPreview = draft ? buildCharacterSystemPrompt(draft, linkedContact) : '';

  return (
    <div className="ai-panel">
      <div className="ai-header">
        <div className="ai-header-title">
          <span className="ai-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>
              <path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z"/>
            </svg>
          </span>
          <div>
            <h2>AI 与角色卡</h2>
            <p>接入 OpenAI 兼容 API，用角色卡作为提示词，让邀约与回复更贴合角色。</p>
          </div>
        </div>
        <div className="ai-tabs">
          <button type="button" className={tab === 'api' ? 'active' : ''} onClick={() => onTabChange('api')}>API 设置</button>
          <button type="button" className={tab === 'cards' ? 'active' : ''} onClick={() => onTabChange('cards')}>
            角色卡 <span>{cards.length}</span>
          </button>
        </div>
      </div>

      {tab === 'api' ? (
        <div className="ai-body api-mode">
          <div className="ai-api-wrap">
            <section className="ai-section-card">
              <div className="ai-section-head">
                <div>
                  <h3>API 连接</h3>
                  <p>支持 OpenAI 兼容的 Chat Completions 接口，例如 DeepSeek、OpenAI、OpenRouter、本地 Ollama 等。</p>
                </div>
                <span className={`ai-badge ${isAIConfigured(api) ? 'ok' : 'off'}`}>
                  {isAIConfigured(api) ? '已配置' : '未配置'}
                </span>
              </div>

              <div className="modal-field">
                <label>服务预设</label>
                <select value={api.provider} onChange={e => handleProviderChange(e.target.value as AIProvider)}>
                  {AI_PRESETS.map(preset => (
                    <option key={preset.id} value={preset.id}>{preset.name}</option>
                  ))}
                </select>
                <div className="ai-field-hint">选择预设会自动填入 API 地址和默认模型；也可以选“自定义”手动填写任意兼容接口。</div>
              </div>

              <div className="editor-grid">
                <div className="modal-field">
                  <label>API 地址</label>
                  <input
                    type="text"
                    placeholder="https://api.deepseek.com/v1"
                    value={api.baseUrl}
                    onChange={e => { setApi(prev => ({ ...prev, baseUrl: e.target.value })); setApiStatus(null); }}
                  />
                  <div className="ai-field-hint">会请求 <code>{api.baseUrl.trim().replace(/\/+$/, '') || '<API 地址>'}/chat/completions</code></div>
                </div>
                <div className="modal-field">
                  <label>模型名称</label>
                  <input
                    type="text"
                    placeholder="deepseek-chat"
                    value={api.model}
                    onChange={e => { setApi(prev => ({ ...prev, model: e.target.value })); setApiStatus(null); }}
                  />
                </div>
              </div>

              <div className="modal-field">
                <label>API Key</label>
                <div className="ai-key-row">
                  <input
                    type={showKey ? 'text' : 'password'}
                    placeholder="sk-..."
                    value={api.apiKey}
                    autoComplete="off"
                    onChange={e => { setApi(prev => ({ ...prev, apiKey: e.target.value })); setApiStatus(null); }}
                  />
                  <button type="button" className="invite-secondary-btn" onClick={() => setShowKey(value => !value)}>
                    {showKey ? '隐藏' : '显示'}
                  </button>
                </div>
                <div className="ai-field-hint">API Key 只保存在本机浏览器存储中，不加密，也不会上传到 Heart Link 之外的地方；本地模型可留空。</div>
              </div>

              <div className="editor-grid">
                <div className="modal-field">
                  <label>Temperature · {api.temperature.toFixed(2)}</label>
                  <input
                    type="range"
                    className="settings-slider"
                    min="0"
                    max="2"
                    step="0.05"
                    value={api.temperature}
                    onChange={e => setApi(prev => ({ ...prev, temperature: parseFloat(e.target.value) || 0 }))}
                  />
                  <div className="ai-field-hint">数值越高越有创造性，角色对话建议 0.6～1.0。</div>
                </div>
                <div className="modal-field">
                  <label>最大回复 Token</label>
                  <input
                    type="number"
                    min="64"
                    max="8192"
                    step="32"
                    value={api.maxTokens}
                    onChange={e => setApi(prev => ({ ...prev, maxTokens: parseInt(e.target.value, 10) || 900 }))}
                  />
                  <div className="ai-field-hint">普通聊天回复 300～900 通常足够。</div>
                </div>
              </div>

              <div className="ai-api-actions">
                <button type="button" className="invite-primary-btn" onClick={handleSaveApi}>保存设置</button>
                <button type="button" className="invite-secondary-btn" onClick={handleTestApi} disabled={testing}>
                  {testing ? '正在测试连接…' : '测试连接'}
                </button>
                <span className="ai-api-saved-hint">
                  {tab === 'api' && cards.length === 0 ? '配置完成后，可在「角色卡」中创建用于提示词的角色设定。' : ''}
                </span>
              </div>

              {apiStatus && (
                <div className={`ai-notice ${apiStatus.type}`}>
                  <span>{apiStatus.message}</span>
                </div>
              )}
            </section>

            <div className="export-tip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>提示：在邀约面板点击「AI 写邀约」「AI 写回复」，即可让模型用选中角色的语气生成内容。启用「接受/婉拒时由 AI 生成角色回复」后，接受或婉拒邀约会自动调用 AI 并写入对话。API 调用产生的费用由你的 API 服务商计算。</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="ai-body cards-mode">
          {cardNotice && (
            <div className={`ai-notice ${cardNotice.type} ai-notice-float`}>
              <span>{cardNotice.message}</span>
              <button type="button" onClick={() => setCardNotice(null)} aria-label="关闭提示">×</button>
            </div>
          )}
          <div className="ai-cards-layout">
            <aside className="ai-card-sidebar">
              <div className="ai-card-sidebar-head">
                <h3>我的角色卡</h3>
                <p>每张卡是一组角色设定，可作为 AI 提示词使用。</p>
              </div>
              <div className="ai-card-actions">
                <button type="button" className="invite-primary-btn" onClick={startNewCard}>+ 新建角色卡</button>
                <button type="button" className="invite-secondary-btn" onClick={openImport}>导入分享码</button>
                <button type="button" className="invite-secondary-btn" onClick={handleShareAll} disabled={shareBusy || cards.length === 0}>
                  {shareBusy ? '生成中…' : '分享全部'}
                </button>
              </div>
              <div className="ai-card-list">
                {cards.length === 0 && (
                  <div className="ai-card-list-empty">还没有角色卡，点击「新建角色卡」或导入分享码。</div>
                )}
                {cards.map(card => {
                  const linked = card.linkedContactId
                    ? contactOptions.find(contact => contact.id === card.linkedContactId)
                    : undefined;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={`ai-card-item ${selectedCardId === card.id ? 'active' : ''}`}
                      onClick={() => selectCard(card)}
                    >
                      <span className="ai-card-item-avatar">
                        {card.avatar ? <img src={card.avatar} alt="" /> : <span>?</span>}
                      </span>
                      <span className="ai-card-item-info">
                        <strong>{card.name || '未命名角色'}</strong>
                        <small>{linked ? `已关联：${linked.name}` : (card.title || '未关联对话角色')}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="ai-card-sidebar-foot">
                角色卡保存在本机；分享码不包含上传头像和本机联系人关联。
              </div>
            </aside>

            <section className="ai-card-editor">
              {draft ? (
                <div className="ai-card-editor-inner">
                  <div className="ai-card-editor-head">
                    <div className="ai-card-editor-avatar">
                      {draft.avatar ? <img src={draft.avatar} alt="" /> : <span>?</span>}
                    </div>
                    <div>
                      <h3>{selectedCardId ? '编辑角色卡' : '新建角色卡'}</h3>
                      <p>这些字段会组成 AI 的系统提示词，写得越具体，角色的语气和反应越稳定。</p>
                    </div>
                  </div>

                  <div className="ai-card-section">
                    <div className="ai-card-section-title">头像与身份</div>
                    <div className="modal-field">
                      <label>角色头像</label>
                      <AvatarPicker
                        key={draft.id}
                        compact
                        value={draft.avatar || ''}
                        onChange={handleAvatarSelection}
                      />
                    </div>
                    <div className="editor-grid">
                      <div className="modal-field">
                        <label>角色卡名称 *</label>
                        <input
                          type="text"
                          placeholder="例如：苍兰"
                          value={draft.name}
                          onChange={e => updateDraftField('name', e.target.value)}
                        />
                      </div>
                      <div className="modal-field">
                        <label>身份 / 头衔</label>
                        <input
                          type="text"
                          placeholder="例如：万送屋信使"
                          value={draft.title || ''}
                          onChange={e => updateDraftField('title', e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="editor-grid">
                      <div className="modal-field">
                        <label>别名（用逗号分隔）</label>
                        <input
                          type="text"
                          placeholder="例如：小苍、信使"
                          value={aliasesText}
                          onChange={e => { setAliasesText(e.target.value); if (cardNotice) setCardNotice(null); }}
                        />
                      </div>
                      <div className="modal-field">
                        <label>关联对话角色（可选）</label>
                        <select
                          value={draft.linkedContactId || ''}
                          onChange={e => handleLinkedContactChange(e.target.value)}
                        >
                          <option value="">不关联（按角色名称 / 别名自动匹配）</option>
                          {contactOptions.map(contact => (
                            <option key={contact.id} value={contact.id}>{contact.name}</option>
                          ))}
                        </select>
                        <div className="ai-field-hint">关联后，这个角色在邀约中使用这张角色卡作为提示词；同一角色只保留一张关联卡。</div>
                      </div>
                    </div>
                  </div>

                  <div className="ai-card-section">
                    <div className="ai-card-section-title">性格与背景</div>
                    <div className="modal-field">
                      <label>性格</label>
                      <textarea
                        rows={2}
                        placeholder="例如：认真、礼貌、容易紧张，对朋友很可靠..."
                        value={draft.personality || ''}
                        onChange={e => updateDraftField('personality', e.target.value)}
                      />
                    </div>
                    <div className="modal-field">
                      <label>背景设定</label>
                      <textarea
                        rows={3}
                        placeholder="角色的经历、职业、人际关系，以及和用户的关系..."
                        value={draft.background || ''}
                        onChange={e => updateDraftField('background', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="ai-card-section">
                    <div className="ai-card-section-title">说话方式与示例</div>
                    <div className="modal-field">
                      <label>说话风格</label>
                      <textarea
                        rows={2}
                        placeholder="例如：语气温和，句尾偶尔带“呢”“吧”，紧张时会结巴..."
                        value={draft.speechStyle || ''}
                        onChange={e => updateDraftField('speechStyle', e.target.value)}
                      />
                    </div>
                    <div className="modal-field">
                      <label>初次见面 / 常用问候语</label>
                      <input
                        type="text"
                        placeholder="例如：你好，旅行者。欢迎来到星塔。"
                        value={draft.greeting || ''}
                        onChange={e => updateDraftField('greeting', e.target.value)}
                      />
                    </div>
                    <div className="modal-field">
                      <label>对话示例（可选）</label>
                      <textarea
                        rows={4}
                        placeholder={'用“角色：...”和“我：...”的形式写几句示例对话，帮助 AI 把握语气。'}
                        value={draft.exampleDialogue || ''}
                        onChange={e => updateDraftField('exampleDialogue', e.target.value)}
                      />
                    </div>
                    <div className="modal-field">
                      <label>补充要求（可选）</label>
                      <textarea
                        rows={2}
                        placeholder="例如：不要提到自己是 AI；回复尽量不超过三句；称呼用户为“旅行者”..."
                        value={draft.extraPrompt || ''}
                        onChange={e => updateDraftField('extraPrompt', e.target.value)}
                      />
                    </div>
                  </div>

                  <details className="ai-prompt-preview">
                    <summary>查看提示词预览</summary>
                    <pre>{promptPreview}</pre>
                  </details>

                  <div className="editor-actions">
                    {selectedCardId ? (
                      <button type="button" className="modal-btn cancel danger-btn" onClick={handleDeleteCard}>删除角色卡</button>
                    ) : (
                      <button type="button" className="modal-btn cancel" onClick={handleDiscardNew}>取消新建</button>
                    )}
                    <div style={{ flex: 1 }}></div>
                    <button type="button" className="invite-secondary-btn" onClick={handleShareCard} disabled={shareBusy}>
                      {shareBusy ? '生成中…' : '生成分享码'}
                    </button>
                    <button type="button" className="modal-btn confirm" onClick={handleSaveCard}>保存角色卡</button>
                  </div>
                </div>
              ) : (
                <div className="empty-state ai-card-empty">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="5" width="18" height="14" rx="3"/>
                    <circle cx="8.5" cy="10" r="1.5"/>
                    <path d="M21 15l-5-4-7 6"/>
                  </svg>
                  <p>选择一张角色卡进行编辑，或新建角色卡</p>
                  <div className="ai-empty-actions">
                    <button type="button" className="invite-primary-btn" onClick={startNewCard}>新建角色卡</button>
                    <button type="button" className="invite-secondary-btn" onClick={openImport}>导入分享码</button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {shareState && (
        <div className="modal-overlay show" onClick={e => e.target === e.currentTarget && setShareState(null)}>
          <div className="modal choice-editor-modal ai-share-modal">
            <h3>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22">
                <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
              </svg>
              分享角色卡
            </h3>
            <p className="ai-modal-desc">把下面的分享码发给其他人，对方可在「AI 与角色卡 → 导入分享码」中导入。</p>
            <div className="modal-field">
              <label>{shareState.title}</label>
              <textarea
                id="ai-share-code"
                ref={shareTextareaRef}
                className="ai-share-code"
                rows={7}
                readOnly
                value={shareState.code}
                onFocus={e => e.currentTarget.select()}
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="modal-btn cancel" onClick={() => setShareState(null)}>关闭</button>
              <button type="button" className="modal-btn confirm" onClick={copyShareCode}>{copied ? '已复制' : '复制分享码'}</button>
            </div>
          </div>
        </div>
      )}

      {importOpen && (
        <div className="modal-overlay show" onClick={e => e.target === e.currentTarget && !importBusy && setImportOpen(false)}>
          <div className="modal choice-editor-modal ai-share-modal">
            <h3>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              导入角色卡分享码
            </h3>
            <p className="ai-modal-desc">支持单张角色卡或多张角色卡的分享码（HLCARD1. 或 HLCARDG1. 开头）。导入后会作为新角色卡保存，不会覆盖现有卡片。</p>
            <div className="modal-field">
              <label>分享码</label>
              <textarea
                className="ai-share-code"
                rows={7}
                placeholder="粘贴角色卡分享码..."
                value={importText}
                onChange={e => { setImportText(e.target.value); setImportError(''); }}
              />
            </div>
            {importError && <div className="modal-error">{importError}</div>}
            <div className="modal-actions">
              <button type="button" className="modal-btn cancel" onClick={() => setImportOpen(false)} disabled={importBusy}>取消</button>
              <button type="button" className="modal-btn confirm" onClick={handleImport} disabled={importBusy || !importText.trim()}>
                {importBusy ? '正在导入…' : '导入'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
