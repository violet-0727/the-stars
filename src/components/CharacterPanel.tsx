import React, { useState } from 'react';
import { Contact, ProjectData } from '../types';
import AvatarPicker, { AvatarSelection } from './AvatarPicker';

const ACCENT_COLORS = ['#3ECDC6', '#4B73D3', '#E84C88', '#F5A623', '#8B5CF6', '#F472B6', '#34D399', '#F87171'];

interface CharacterPanelProps {
  projectData: ProjectData;
  setProjectData: (data: ProjectData) => void;
}

interface CharacterForm {
  name: string;
  status: string;
  title: string;
  bio: string;
  accentColor: string;
  aliases: string[];
  aliasInput: string;
  avatar: string;
  avatarName: string;
  avatarSource: 'builtin' | 'game' | 'upload';
  gameAvatarId?: string;
}

const emptyForm = (): CharacterForm => ({
  name: '',
  status: 'online',
  title: '',
  bio: '',
  accentColor: ACCENT_COLORS[0],
  aliases: [],
  aliasInput: '',
  avatar: '',
  avatarName: '',
  avatarSource: 'game',
});

const randomAccent = () => ACCENT_COLORS[Math.floor(Math.random() * ACCENT_COLORS.length)];

/**
 * 自定义角色面板。
 * 这里只保留“新建自定义角色”表单：角色选择列表已移除，保存后会清空表单以便继续创建。
 */
export default function CharacterPanel({ projectData, setProjectData }: CharacterPanelProps) {
  const [form, setForm] = useState<CharacterForm>(() => ({ ...emptyForm(), accentColor: randomAccent() }));
  const [pickerVersion, setPickerVersion] = useState(0);
  const [notice, setNotice] = useState('');

  const updateField = <K extends keyof CharacterForm>(key: K, value: CharacterForm[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (notice) setNotice('');
  };

  const resetForm = (nextNotice = '') => {
    setForm({ ...emptyForm(), accentColor: randomAccent() });
    setPickerVersion(version => version + 1);
    setNotice(nextNotice);
  };

  const handleAvatarSelection = (selection: AvatarSelection) => {
    setForm(prev => ({
      ...prev,
      avatar: selection.url,
      avatarName: selection.name,
      avatarSource: selection.source,
      gameAvatarId: selection.source === 'game' ? selection.gameAvatarId : undefined,
      name: selection.source === 'game' && !prev.name.trim() ? selection.name : prev.name,
    }));
    if (notice) setNotice('');
  };

  const addAlias = () => {
    const alias = form.aliasInput.trim();
    if (!alias || form.aliases.includes(alias)) return;
    setForm(prev => ({ ...prev, aliases: [...prev.aliases, alias], aliasInput: '' }));
  };

  const removeAlias = (idx: number) => {
    setForm(prev => ({ ...prev, aliases: prev.aliases.filter((_, i) => i !== idx) }));
  };

  const handleSaveNew = () => {
    const name = form.name.trim();
    if (!form.avatar || !name) return;
    const id = 'contact_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const newContact: Contact = {
      id,
      name,
      avatar: form.avatar,
      avatarName: form.avatarName || name,
      type: 'message',
      pinned: false,
      status: form.status,
      isDefault: false,
      isCustomAvatar: true,
      avatarSource: form.avatarSource,
      gameAvatarId: form.avatarSource === 'game' ? form.gameAvatarId : undefined,
      aliases: form.aliases.length > 0 ? [...form.aliases] : undefined,
      title: form.title.trim() || undefined,
      bio: form.bio.trim() || undefined,
      accentColor: form.accentColor || undefined,
    };
    const newProjectData: ProjectData = {
      ...projectData,
      invitations: projectData.invitations || [],
      contacts: [...projectData.contacts, newContact],
      chats: { ...projectData.chats, [id]: projectData.chats[id] || [] },
    };
    setProjectData(newProjectData);
    resetForm(`已创建自定义角色「${name}」，可以继续创建下一位，或前往对话 / 邀约中使用。`);
  };

  return (
    <div className="character-editor character-editor-solo">
      <div className="character-editor-form">
        <div className="character-editor-header">
          <div className="editor-header-avatar" style={{ borderColor: form.accentColor || undefined }}>
            {form.avatar
              ? <img src={form.avatar} alt={form.name || '新头像'} />
              : <div className="editor-header-avatar-placeholder"><span>+</span></div>}
          </div>
          <div className="editor-header-info">
            <h3>新建自定义角色</h3>
            <p>从游戏头像库选择，或上传一张自己喜欢的图片</p>
          </div>
        </div>

        <div className="editor-form-body">
          {notice && <div className="character-notice">{notice}</div>}

          <div className="modal-field">
            <label>选择头像 *</label>
            <AvatarPicker
              key={pickerVersion}
              value={form.avatar}
              onChange={handleAvatarSelection}
            />
          </div>

          <div className="editor-grid">
            <div className="modal-field">
              <label>角色名称 *</label>
              <input
                type="text"
                placeholder="输入角色名称..."
                value={form.name}
                onChange={e => updateField('name', e.target.value)}
              />
            </div>
            <div className="modal-field">
              <label>角色身份 / 头衔</label>
              <input
                type="text"
                placeholder="例：万送屋信使 / 星塔研究员"
                value={form.title}
                onChange={e => updateField('title', e.target.value)}
              />
            </div>
          </div>

          <div className="editor-grid">
            <div className="modal-field">
              <label>状态</label>
              <select value={form.status} onChange={e => updateField('status', e.target.value)}>
                <option value="online">在线</option>
                <option value="away">离开</option>
                <option value="offline">离线</option>
              </select>
            </div>
            <div className="modal-field">
              <label>角色主题色</label>
              <div className="accent-swatches">
                {ACCENT_COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    className={`accent-swatch ${form.accentColor === color ? 'active' : ''}`}
                    style={{ background: color }}
                    title={color}
                    onClick={() => updateField('accentColor', color)}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="modal-field">
            <label>角色简介</label>
            <textarea
              rows={3}
              placeholder="写下这个角色的性格、背景或说话习惯..."
              value={form.bio}
              onChange={e => updateField('bio', e.target.value)}
            />
          </div>

          <div className="modal-field">
            <label>角色备注（别名）</label>
            <div className="alias-input-row">
              <input
                type="text"
                placeholder="输入备注后按回车添加..."
                value={form.aliasInput}
                onChange={e => updateField('aliasInput', e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAlias(); } }}
              />
              <button className="alias-add-btn" onClick={addAlias} type="button">添加</button>
            </div>
            {form.aliases.length > 0 && (
              <div className="alias-tags">
                {form.aliases.map((alias, i) => (
                  <span key={i} className="alias-tag removable" onClick={() => removeAlias(i)}>
                    {alias} <span className="alias-remove">&times;</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="editor-actions">
            <button className="modal-btn cancel" onClick={() => resetForm()}>清空表单</button>
            <div style={{ flex: 1 }}></div>
            <button
              className="modal-btn confirm"
              onClick={handleSaveNew}
              disabled={!form.avatar || !form.name.trim()}
            >
              保存角色
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
