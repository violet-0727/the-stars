import React, { useRef, useState } from 'react';
import { GameAvatar, useGameCatalog } from '../gameCatalog';
import { resizeSquareImageFile } from '../imageUtils';

export interface AvatarSelection {
  url: string;
  name: string;
  source: 'game' | 'upload';
  gameAvatarId?: string;
}

interface AvatarPickerProps {
  value: string;
  onChange: (selection: AvatarSelection) => void;
  compact?: boolean;
}

/** 游戏头像库 + 上传图片，自定义角色页和“添加消息组/角色对话”弹窗共用。 */
export default function AvatarPicker({ value, onChange, compact = false }: AvatarPickerProps) {
  const gameCatalog = useGameCatalog();
  const [tab, setTab] = useState<'library' | 'upload'>('library');
  const [search, setSearch] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const libraryAvatars = gameCatalog?.avatars || [];
  const query = search.trim().toLowerCase();
  const filteredAvatars = libraryAvatars.filter(avatar => (
    !query
    || avatar.name.toLowerCase().includes(query)
    || avatar.id.toLowerCase().includes(query)
  ));
  const isUploaded = value.startsWith('data:');

  const handlePickLibraryAvatar = (avatar: GameAvatar) => {
    setUploadError('');
    onChange({
      url: avatar.file,
      name: avatar.name,
      source: 'game',
      gameAvatarId: avatar.id,
    });
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await resizeSquareImageFile(file, 256);
      const name = file.name.replace(/\.[^.]+$/, '').trim() || '上传头像';
      onChange({ url: dataUrl, name, source: 'upload' });
    } catch (error) {
      console.error(error);
      setUploadError('头像处理失败，请换一张图片再试。');
    }
  };

  return (
    <div className={`avatar-library ${compact ? 'compact' : ''}`}>
      <div className="avatar-library-tabs">
        <button
          type="button"
          className={`avatar-library-tab ${tab === 'library' ? 'active' : ''}`}
          onClick={() => setTab('library')}
        >
          游戏头像库 <span>{libraryAvatars.length}</span>
        </button>
        <button
          type="button"
          className={`avatar-library-tab ${tab === 'upload' ? 'active' : ''}`}
          onClick={() => setTab('upload')}
        >
          上传图片
        </button>
      </div>

      {tab === 'library' ? (
        <>
          <div className="avatar-library-tools">
            <div className="avatar-library-search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                placeholder="搜索角色名或编号，例如 苍兰 / 125"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <span className="avatar-library-count">显示 {filteredAvatars.length} / {libraryAvatars.length}</span>
          </div>
          {filteredAvatars.length > 0 ? (
            <div className="avatar-library-grid">
              {filteredAvatars.map(avatar => (
                <button
                  key={avatar.id}
                  type="button"
                  className={`avatar-library-item ${value === avatar.file ? 'selected' : ''}`}
                  title={`${avatar.name} · 编号 ${avatar.id}`}
                  onClick={() => handlePickLibraryAvatar(avatar)}
                >
                  <img src={avatar.file} alt={avatar.name} loading="lazy" />
                </button>
              ))}
            </div>
          ) : (
            <div className="avatar-library-empty">
              {gameCatalog ? '没有匹配的角色头像' : '正在加载游戏头像库…'}
            </div>
          )}
        </>
      ) : (
        <>
          <div
            className={`avatar-upload-area library-upload ${isUploaded ? 'has-upload' : ''}`}
            onClick={() => fileInputRef.current?.click()}
          >
            {isUploaded && value ? (
              <img src={value} alt="上传头像预览" className="avatar-upload-preview" />
            ) : (
              <div className="avatar-upload-placeholder">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <span>点击上传图片，会自动裁切为 256×256 圆形头像</span>
              </div>
            )}
          </div>
          {uploadError && <div className="avatar-upload-error">{uploadError}</div>}
        </>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleUpload}
      />
    </div>
  );
}
