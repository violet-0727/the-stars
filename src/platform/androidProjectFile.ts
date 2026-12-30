import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { ProjectData } from '../types';

function isProjectShape(data: unknown): data is ProjectData {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return Array.isArray(o.contacts) && o.chats !== null && typeof o.chats === 'object';
}

/** 将文本写入缓存目录并通过系统分享面板导出（Android 上保存 .ssp / 截图 JSON 的通用方式） */
export async function shareUtf8FileAndroid(fileName: string, utf8Content: string): Promise<void> {
  await Filesystem.writeFile({
    path: fileName,
    data: utf8Content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  const { uri } = await Filesystem.getUri({
    path: fileName,
    directory: Directory.Cache,
  });
  await Share.share({
    title: 'Heart Link',
    dialogTitle: '导出文件',
    url: uri,
  });
}

export async function shareProjectSspAndroid(data: ProjectData): Promise<void> {
  const fileName = `heart_link_${Date.now()}.ssp`;
  await shareUtf8FileAndroid(fileName, JSON.stringify(data, null, 2));
}

export function pickSspFile(): Promise<ProjectData | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.ssp,application/json,.json';
    input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0';
    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };
    input.onchange = () => {
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      file
        .text()
        .then((text) => {
          try {
            const parsed = JSON.parse(text) as unknown;
            resolve(isProjectShape(parsed) ? parsed : null);
          } catch {
            resolve(null);
          }
        })
        .catch(() => resolve(null));
    };
    input.addEventListener(
      'cancel',
      () => {
        cleanup();
        resolve(null);
      },
      { once: true }
    );
    document.body.appendChild(input);
    input.click();
  });
}
