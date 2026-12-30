import { useEffect, useState } from 'react';
import { Contact } from './types';

export interface GameAvatar {
  id: string;
  name: string;
  named: boolean;
  file: string;
  variant: string;
  width: number;
  height: number;
  chibi: string | null;
}

export interface GameChibi {
  id: string;
  name: string;
  file: string;
}

export interface GameEmoji {
  id: string;
  name: string;
  file: string;
  width: number;
  height: number;
}

export interface GameLandmark {
  id: number;
  name: string;
  desc: string;
  bg: string;
  icon: string;
  image?: string;
  sceneImage?: string;
}

export interface GameBackground {
  id: string;
  name: string;
  type: 'scene' | 'landmark';
  file: string;
  width: number;
  height: number;
  bg?: string;
  landmarkId?: number;
}

export interface GameCatalog {
  source: string;
  avatars: GameAvatar[];
  chibis: GameChibi[];
  emojis: GameEmoji[];
  landmarks: GameLandmark[];
  backgrounds: GameBackground[];
}

const EMPTY_CATALOG: GameCatalog = {
  source: '',
  avatars: [],
  chibis: [],
  emojis: [],
  landmarks: [],
  backgrounds: [],
};

let catalogCache: GameCatalog | null = null;
let catalogPromise: Promise<GameCatalog> | null = null;

export function loadGameCatalog(): Promise<GameCatalog> {
  if (catalogCache) return Promise.resolve(catalogCache);
  if (!catalogPromise) {
    catalogPromise = fetch('/game/catalog.json')
      .then((response) => {
        if (!response.ok) throw new Error(`catalog HTTP ${response.status}`);
        return response.json() as Promise<GameCatalog>;
      })
      .then((catalog) => {
        catalogCache = {
          source: catalog.source || '',
          avatars: Array.isArray(catalog.avatars) ? catalog.avatars : [],
          chibis: Array.isArray(catalog.chibis) ? catalog.chibis : [],
          emojis: Array.isArray(catalog.emojis) ? catalog.emojis : [],
          landmarks: Array.isArray(catalog.landmarks) ? catalog.landmarks : [],
          backgrounds: Array.isArray(catalog.backgrounds) ? catalog.backgrounds : [],
        };
        return catalogCache;
      })
      .catch((error) => {
        console.warn('[Heart Link] 游戏资源目录加载失败，使用空目录', error);
        catalogPromise = null;
        return EMPTY_CATALOG;
      });
  }
  return catalogPromise;
}

/** 读取解包资源目录。目录只请求一次，并在所有组件之间复用。 */
export function useGameCatalog(): GameCatalog | null {
  const [catalog, setCatalog] = useState<GameCatalog | null>(catalogCache);
  useEffect(() => {
    let alive = true;
    void loadGameCatalog().then((value) => {
      if (alive) setCatalog(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return catalog;
}

/** 为一则角色寻找可用的 Q 版立绘，找不到时返回 null（使用头像代替）。 */
export function findContactArt(contact: Contact | undefined, catalog: GameCatalog | null): string | null {
  if (!contact || !catalog) return null;
  if (contact.gameAvatarId) {
    const direct = catalog.avatars.find((item) => item.id === contact.gameAvatarId);
    if (direct?.chibi) return direct.chibi;
  }
  const byFile = catalog.avatars.find((item) => item.file === contact.avatar && item.chibi);
  if (byFile?.chibi) return byFile.chibi;
  const names = [contact.avatarName, contact.name, ...(contact.aliases || [])].filter(Boolean) as string[];
  const byName = catalog.avatars.find((item) => item.chibi && names.includes(item.name));
  return byName?.chibi || null;
}

/** 头像库/表情库里的资源都来自游戏原始 AssetBundle。 */
export function gameAvatarUrl(avatar: GameAvatar): string {
  return avatar.file;
}
