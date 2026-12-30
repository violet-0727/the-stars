import React, { useEffect, useState } from 'react';
import { Contact } from '../types';
import AvatarPicker, { AvatarSelection } from './AvatarPicker';

export default function Modals({ projectData, setProjectData, addContactModal, setAddContactModal, setActiveContactId, setCurrentTab, currentTab }: any) {
  const [contactName, setContactName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarSelection | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [modalError, setModalError] = useState('');

  const isGroupMode = currentTab === 'groups';
  const messageContacts: Contact[] = (projectData.contacts || []).filter((c: Contact) => c.type === 'message');

  // 每次打开“添加”弹窗时重置，避免上一次的输入或头像残留
  useEffect(() => {
    if (!addContactModal) return;
    setContactName('');
    setSelectedAvatar(null);
    setSelectedMemberIds([]);
    setModalError('');
  }, [addContactModal, currentTab]);

  const toggleMember = (id: string) => {
    setSelectedMemberIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const handleAddContact = () => {
    if (!selectedAvatar) {
      setModalError('请先选择一个头像。');
      return;
    }
    const name = contactName.trim() || (isGroupMode ? '新的消息组' : selectedAvatar.name);
    const id = 'contact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const base = {
      id,
      name,
      avatar: selectedAvatar.url,
      avatarName: selectedAvatar.name,
      avatarSource: selectedAvatar.source,
      gameAvatarId: selectedAvatar.gameAvatarId,
      pinned: false,
      status: 'online',
    };

    const newContact: Contact = isGroupMode
      ? {
          ...base,
          type: 'group',
          members: [...selectedMemberIds],
        }
      : {
          ...base,
          type: 'message',
          isDefault: false,
          isCustomAvatar: selectedAvatar.source === 'upload',
        };

    const newProjectData = {
      ...projectData,
      invitations: projectData.invitations || [],
      contacts: [...projectData.contacts, newContact],
      chats: { ...projectData.chats, [id]: projectData.chats[id] || [] },
    };

    setProjectData(newProjectData);
    setAddContactModal(false);
    setActiveContactId(id);
    setCurrentTab(isGroupMode ? 'groups' : 'messages');
  };

  return (
    <>
      <div className={`modal-overlay ${addContactModal ? 'show' : ''}`} onClick={(e) => e.target === e.currentTarget && setAddContactModal(false)}>
        <div className="modal modal-wide">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="var(--accent-teal)" strokeWidth="2" width="22" height="22"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
            {isGroupMode ? '添加消息组' : '添加角色对话'}
          </h3>

          <div className="modal-field">
            <label>{isGroupMode ? '消息组名称' : '角色名称'}</label>
            <input
              type="text"
              placeholder={isGroupMode ? '输入消息组名称...' : '输入角色名称...'}
              value={contactName}
              onChange={e => { setContactName(e.target.value); if (modalError) setModalError(''); }}
            />
          </div>

          <div className="modal-field">
            <label>
              {isGroupMode ? '选择消息组头像 *' : '选择头像 *'}
              {selectedAvatar && <span className="field-hint">（当前：{selectedAvatar.name}）</span>}
            </label>
            {addContactModal && (
              <AvatarPicker
                compact
                value={selectedAvatar?.url || ''}
                onChange={(selection) => {
                  setSelectedAvatar(selection);
                  setModalError('');
                  if (!isGroupMode && !contactName.trim()) setContactName(selection.name);
                }}
              />
            )}
          </div>

          {isGroupMode && (
            <div className="modal-field">
              <label>
                初始成员
                <span className="field-hint">（可选，已选 {selectedMemberIds.length} 位；稍后也可在消息设置里调整）</span>
              </label>
              {messageContacts.length > 0 ? (
                <div className="initial-member-picker">
                  {messageContacts.map(contact => {
                    const selected = selectedMemberIds.includes(contact.id);
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        className={`initial-member-item ${selected ? 'selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => toggleMember(contact.id)}
                      >
                        <img src={contact.avatar} alt="" />
                        <span className="initial-member-name">{contact.name}</span>
                        <span className="initial-member-check">
                          {selected && (
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="initial-member-empty">还没有可加入的角色，创建消息组后可以先在消息设置里继续添加成员。</div>
              )}
            </div>
          )}

          {modalError && <div className="modal-error">{modalError}</div>}

          <div className="modal-actions">
            <button className="modal-btn cancel" onClick={() => setAddContactModal(false)}>取消</button>
            <button className="modal-btn confirm" onClick={handleAddContact} disabled={!selectedAvatar}>
              确认添加
            </button>
          </div>
        </div>
      </div>

    </>
  );
}
