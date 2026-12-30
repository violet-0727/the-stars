import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ProjectData, ChatMessage, AppSettings } from '../types';
import { installChatImageFallback } from '../imageUtils';

interface PreviewPanelProps {
  projectData: ProjectData;
  activeContactId: string | null;
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export default function PreviewPanel({ projectData, activeContactId, settings, setSettings }: PreviewPanelProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [visibleCount, setVisibleCount] = useState(0);
  const [selections, setSelections] = useState<Record<number, string>>({});
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const previewMessagesRef = useRef<HTMLDivElement>(null);
  const autoStartedRef = useRef<string | null>(null);

  const contact = activeContactId ? projectData.contacts.find(c => c.id === activeContactId) : null;
  const messages: ChatMessage[] = activeContactId ? (projectData.chats[activeContactId] || []) : [];
  const speed = settings.previewSpeed || 1;
  const interval = Math.max(160, Math.round(settings.previewInterval / speed));

  // 当前播放位置与进度：未开始/重置时视为显示全部消息
  const showAll = !isPlaying && visibleCount === 0 && !isPaused;
  const finished = !isPlaying && visibleCount >= messages.length && visibleCount > 0;
  const currentPosition = showAll ? messages.length : visibleCount;
  const progressPercent = messages.length > 0 ? (currentPosition / messages.length) * 100 : 0;
  const awaitingChoiceIndex = isPlaying && visibleCount > 0
    && messages[visibleCount - 1]?.type === 'choice'
    && !selections[visibleCount - 1]
    ? visibleCount - 1
    : -1;
  const awaitingMessage = awaitingChoiceIndex >= 0 ? messages[awaitingChoiceIndex] : null;
  const autoPickIndex = awaitingMessage?.type === 'choice' && typeof awaitingMessage.autoSelectIndex === 'number'
    ? awaitingMessage.autoSelectIndex
    : -1;
  const autoPickOption = autoPickIndex >= 0 && awaitingMessage?.options
    ? awaitingMessage.options[autoPickIndex]
    : undefined;

  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [visibleCount, scrollToBottom]);

  // 失效的图片链接在预览中同样显示文字占位，而不是破图图标
  useEffect(() => installChatImageFallback(previewMessagesRef.current));

  const startPreview = useCallback(() => {
    autoStartedRef.current = activeContactId;
    setSelections({});
    setVisibleCount(0);
    setIsPaused(false);
    setIsPlaying(true);
  }, [activeContactId]);

  const stopPreview = useCallback(() => {
    autoStartedRef.current = activeContactId;
    setIsPlaying(false);
    setIsPaused(false);
    setVisibleCount(0);
    setSelections({});
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [activeContactId]);

  const togglePause = useCallback(() => {
    setIsPaused(prev => !prev);
  }, []);

  // 跳转到任意消息位置；拖动进度条或点上/下一条时暂停在当前位置
  const seekTo = useCallback((position: number, pauseAtPosition = true) => {
    if (!activeContactId) return;
    autoStartedRef.current = activeContactId;
    const end = messages.length;
    const next = Math.max(0, Math.min(end, Math.round(position)));
    if (next <= 0) {
      setIsPlaying(false);
      setIsPaused(false);
      setVisibleCount(0);
      setSelections({});
      return;
    }
    if (next >= end) {
      setIsPlaying(false);
      setIsPaused(false);
      setVisibleCount(end);
      return;
    }
    setVisibleCount(next);
    setIsPlaying(true);
    setIsPaused(pauseAtPosition);
  }, [activeContactId, messages.length]);

  const stepPreview = useCallback((direction: number) => {
    const base = (!isPlaying && visibleCount === 0 && !isPaused) ? messages.length : visibleCount;
    if (direction < 0 && base <= 1) return;
    if (direction > 0 && base >= messages.length) return;
    const next = Math.max(1, Math.min(messages.length, base + direction));
    seekTo(next, true);
  }, [isPlaying, isPaused, visibleCount, messages.length, seekTo]);

  // 切换角色时重置播放状态
  useEffect(() => {
    setIsPlaying(false);
    setIsPaused(false);
    setVisibleCount(0);
    setSelections({});
    autoStartedRef.current = null;
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeContactId]);

  // 进入预览后自动开始（每个角色只自动开始一次，手动停止后不会反复抢播）
  useEffect(() => {
    if (!settings.autoPlayOnEnter) {
      autoStartedRef.current = null;
      return;
    }
    if (!activeContactId || !contact || messages.length === 0) return;
    if (autoStartedRef.current === activeContactId) return;
    startPreview();
  }, [activeContactId, contact, messages.length, settings.autoPlayOnEnter, startPreview]);

  // 自动播放：逐条显示；遇到尚未选择的选项时停下等待玩家选择
  useEffect(() => {
    if (!isPlaying || isPaused) return;
    if (awaitingChoiceIndex >= 0) return;
    if (visibleCount >= messages.length) {
      setIsPlaying(false);
      return;
    }
    timerRef.current = setTimeout(() => {
      setVisibleCount(prev => Math.min(prev + 1, messages.length));
    }, interval);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, isPaused, visibleCount, messages.length, interval, awaitingChoiceIndex]);

  // 选项设置了自动选择时的延迟计时；用户提前点击选项会取消它
  useEffect(() => {
    if (!isPlaying || isPaused || awaitingChoiceIndex < 0) return;
    if (autoPickOption === undefined) return;
    const delay = Math.max(200, Math.min(10000, awaitingMessage?.autoSelectDelayMs ?? 1500));
    const autoTimer = setTimeout(() => {
      setSelections(prev => (prev[awaitingChoiceIndex] ? prev : { ...prev, [awaitingChoiceIndex]: autoPickOption }));
    }, delay);
    return () => clearTimeout(autoTimer);
  }, [isPlaying, isPaused, awaitingChoiceIndex, autoPickOption, awaitingMessage?.autoSelectDelayMs]);

  const chooseOption = useCallback((idx: number, option: string) => {
    if (!isPlaying) {
      // 从某个选项重新开始时，保留此前的选择，但清空后续分支的选择，让后面的选项重新等待
      setSelections(prev => {
        const next: Record<number, string> = {};
        for (const [key, value] of Object.entries(prev)) {
          const messageIndex = Number(key);
          if (messageIndex < idx) next[messageIndex] = value;
        }
        next[idx] = option;
        return next;
      });
      autoStartedRef.current = activeContactId;
      const next = Math.min(messages.length, idx + 1);
      setVisibleCount(next);
      setIsPlaying(next < messages.length);
      setIsPaused(false);
    } else {
      setSelections(prev => ({ ...prev, [idx]: option }));
      setIsPaused(false);
    }
  }, [activeContactId, isPlaying, messages.length]);

  // 键盘快捷操作：空格播放/暂停，方向键上一条/下一条
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, button, [contenteditable="true"]')) {
        return;
      }
      if (messages.length === 0) return;
      if (event.code === 'Space') {
        event.preventDefault();
        if (isPlaying) togglePause();
        else startPreview();
      } else if (event.code === 'ArrowLeft') {
        event.preventDefault();
        stepPreview(-1);
      } else if (event.code === 'ArrowRight') {
        event.preventDefault();
        stepPreview(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, messages.length, startPreview, togglePause, stepPreview]);

  if (!activeContactId || !contact) {
    return (
      <div className="preview-panel">
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
          <p>请先在「对话编辑」中选择一个对话</p>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>然后点击「预览播放」查看效果</p>
        </div>
      </div>
    );
  }

  const visibleMessages = showAll ? messages : messages.slice(0, visibleCount);
  const nextMessage = isPlaying && !isPaused && awaitingChoiceIndex < 0 && visibleCount < messages.length
    ? messages[visibleCount]
    : null;
  const showTyping = nextMessage?.type === 'message' && nextMessage.sender !== 'self';
  const typingSender = nextMessage
    ? (nextMessage.senderName || projectData.contacts.find(c => c.id === nextMessage.sender)?.name || '对方')
    : '对方';
  const autoDelaySeconds = awaitingMessage?.autoSelectDelayMs
    ? Math.max(0.2, awaitingMessage.autoSelectDelayMs / 1000).toFixed(1)
    : '1.5';

  let statusText: string;
  if (finished) statusText = `播放完毕 · ${messages.length} 条消息`;
  else if (isPlaying && awaitingChoiceIndex >= 0) {
    statusText = autoPickOption !== undefined
      ? `即将自动选择「${autoPickOption}」 · ${visibleCount}/${messages.length}`
      : `等待你的选择... · ${visibleCount}/${messages.length}`;
  } else if (isPaused) statusText = `已暂停 · ${visibleCount}/${messages.length}`;
  else if (isPlaying) statusText = `播放中 · ${visibleCount}/${messages.length} · ${speed}x`;
  else statusText = `预览模式 · ${messages.length} 条消息`;

  return (
    <div className="preview-panel">
      {/* Preview Header */}
      <div className="preview-header">
        <div className="chat-header-left">
          <div className="chat-header-avatar">
            <img src={contact.avatar} alt="" />
          </div>
          <div className="chat-header-info">
            <h3>{contact.name}</h3>
            <p>{statusText}</p>
          </div>
        </div>
        <div className="preview-controls">
          <div className="preview-speed-group" title="播放倍速">
            {SPEED_OPTIONS.map(value => (
              <button
                key={value}
                type="button"
                className={`preview-speed-btn ${speed === value ? 'active' : ''}`}
                onClick={() => setSettings({ ...settings, previewSpeed: value })}
              >
                {value}x
              </button>
            ))}
          </div>
          <button
            type="button"
            className="preview-control-btn step"
            onClick={() => stepPreview(-1)}
            title="上一条（←）"
            disabled={currentPosition <= 1 || messages.length === 0}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="19 20 9 12 19 4 19 20"/>
              <line x1="5" y1="19" x2="5" y2="5"/>
            </svg>
          </button>
          {!isPlaying ? (
            <button
              className="preview-control-btn play"
              onClick={startPreview}
              title={finished ? '重新播放（空格）' : '开始播放（空格）'}
              disabled={messages.length === 0}
            >
              {finished ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="1 4 1 10 7 10"/>
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              )}
            </button>
          ) : (
            <>
              <button className="preview-control-btn" onClick={togglePause} title={isPaused ? '继续（空格）' : '暂停（空格）'}>
                {isPaused ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                )}
              </button>
              <button className="preview-control-btn stop" onClick={stopPreview} title="停止">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="6" width="12" height="12"/></svg>
              </button>
            </>
          )}
          <button
            type="button"
            className="preview-control-btn step"
            onClick={() => stepPreview(1)}
            title="下一条（→）"
            disabled={currentPosition >= messages.length || messages.length === 0}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="5 4 15 12 5 20 5 4"/>
              <line x1="19" y1="5" x2="19" y2="19"/>
            </svg>
          </button>
        </div>
      </div>

      {/* 可点击 / 可拖动的播放进度条 */}
      <div className="preview-seek-wrap">
        <div className="preview-seek-track">
          <input
            type="range"
            className="preview-seek-input"
            min={messages.length > 0 ? 1 : 0}
            max={messages.length}
            step={1}
            value={currentPosition}
            disabled={messages.length === 0}
            onChange={e => seekTo(Number(e.target.value), true)}
            aria-label="播放进度，点击或拖动跳转到任意消息"
            title="点击或拖动跳转到任意消息"
            style={{ '--seek-progress': `${progressPercent}%` } as React.CSSProperties}
          />
          {messages.length > 0 && messages.map((msg, idx) => (
            msg.type === 'choice' ? (
              <span
                key={idx}
                className="preview-seek-choice-tick"
                style={{ left: `${((idx + 1) / messages.length) * 100}%` }}
              />
            ) : null
          ))}
        </div>
      </div>

      {/* Preview Messages */}
      <div className="preview-messages" ref={previewMessagesRef}>
        {visibleMessages.map((msg, idx) => {
          if (msg.type === 'system') {
            return (
              <div key={idx} className="system-message preview-msg-enter">
                <span className="sys-content">{msg.content}</span>
              </div>
            );
          }
          if (msg.type === 'choice') {
            const chosen = selections[idx];
            const awaiting = awaitingChoiceIndex === idx;
            const canChoose = awaiting || (!isPlaying && !isPaused);
            const autoIndex = typeof msg.autoSelectIndex === 'number'
              && msg.autoSelectIndex >= 0
              && msg.autoSelectIndex < (msg.options?.length || 0)
              ? msg.autoSelectIndex
              : -1;
            return (
              <div key={idx} className="choice-message preview-msg-enter">
                <div className={`choice-container ${awaiting ? 'awaiting' : ''}`}>
                  <div className="choice-title">{msg.title || '请选择'}</div>
                  {autoIndex >= 0 && (
                    <div className="choice-auto-hint">
                      {awaiting && !chosen
                        ? `自动选择「${msg.options?.[autoIndex]}」· ${autoDelaySeconds} 秒后生效`
                        : `自动播放时选择「${msg.options?.[autoIndex]}」`}
                    </div>
                  )}
                  <div className="choice-options">
                    {(msg.options || []).map((opt, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`choice-option ${chosen === opt ? 'selected' : ''} ${autoIndex === i && !chosen ? 'auto-target' : ''}`}
                        disabled={!canChoose}
                        onClick={() => chooseOption(idx, opt)}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {chosen && <div className="choice-confirm-note">已选择：{chosen}</div>}
                  {!isPlaying && !isPaused && !chosen && (
                    <div className="choice-tap-hint">点按任意选项，会从这一条继续播放</div>
                  )}
                </div>
              </div>
            );
          }
          if (msg.type === 'message') {
            const isSelf = msg.sender === 'self';
            const c = projectData.contacts.find(c => c.id === msg.sender);
            const avatar = msg.avatar || (c ? c.avatar : '');
            return (
              <div key={idx} className={`message-row ${isSelf ? 'self' : ''} preview-msg-enter`}>
                {!isSelf && <div className="msg-avatar"><img src={avatar} alt="" /></div>}
                <div className="msg-content">
                  {!isSelf && <span className="msg-sender">{msg.senderName || ''}</span>}
                  <div className="msg-bubble" dangerouslySetInnerHTML={{ __html: msg.content || '' }}></div>
                  {settings.showTimestamp && <span className="msg-time">{msg.time || ''}</span>}
                </div>
              </div>
            );
          }
          return null;
        })}
        {showTyping && (
          <div className="preview-typing preview-msg-enter">
            <div className="msg-avatar"><img src={contact.avatar} alt="" /></div>
            <div className="preview-typing-bubble">
              <span>{typingSender} 正在输入</span>
              <i className="typing-dot" />
              <i className="typing-dot" />
              <i className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef}></div>
      </div>

      <div className="preview-footnote">
        {settings.autoPlayOnEnter ? '自动播放已开启' : '自动播放已关闭'} · 空格：播放/暂停 · ←/→：上一条/下一条 · 点按或拖动进度条可跳转
      </div>
    </div>
  );
}
