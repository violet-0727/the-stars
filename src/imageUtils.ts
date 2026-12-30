/** 让用户上传的图片居中裁成正方形，再压缩为固定尺寸，避免工程文件膨胀。 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error('图片格式不受支持或文件已损坏'));
    image.onload = () => resolve(image);
    image.src = src;
  });
}

export async function resizeSquareImageFile(file: File, size = 256): Promise<string> {
  const dataUrl = await fileToDataUrl(file);
  const image = await loadImageElement(dataUrl);
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  if (!side) throw new Error('无法读取图片尺寸');
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法处理该图片');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  return canvas.toDataURL('image/png');
}

const CHAT_IMAGE_KEEP_BYTES = 1_200_000;
const CHAT_IMAGE_MAX_BYTES = 24 * 1024 * 1024;
const CHAT_IMAGE_MAX_SIDE = 1600;

export function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name);
}

/**
 * 聊天图片转成可直接写入工程的数据 URL。
 * 小图保留原文件（不丢失 GIF 动图）；大图缩到最长边 1600px 并用 WebP 压缩。
 */
export async function fileToChatImageDataUrl(file: File): Promise<string> {
  if (!isSupportedImageFile(file)) throw new Error('不是受支持的图片文件');
  if (file.size > CHAT_IMAGE_MAX_BYTES) throw new Error('图片超过 24MB 上限');
  const original = await fileToDataUrl(file);
  if (file.size <= CHAT_IMAGE_KEEP_BYTES) return original;

  try {
    const image = await loadImageElement(original);
    const maxSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (!maxSide) return original;
    const scale = Math.min(1, CHAT_IMAGE_MAX_SIDE / maxSide);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    const compressed = canvas.toDataURL('image/webp', 0.86);
    if (!compressed || compressed === 'data:,') return original;
    return compressed.length < original.length ? compressed : original;
  } catch {
    // SVG 或浏览器无法再次编码的格式：直接使用原始数据
    return original;
  }
}

export function getImageFilesFromDataTransfer(dataTransfer: DataTransfer | null): File[] {
  if (!dataTransfer) return [];
  const files: File[] = [];
  const seen = new Set<string>();
  const add = (file: File | null) => {
    if (!file || !isSupportedImageFile(file)) return;
    const key = `${file.name}:${file.size}:${file.type}`;
    if (seen.has(key)) return;
    seen.add(key);
    files.push(file);
  };
  if (dataTransfer.items && dataTransfer.items.length > 0) {
    for (const item of Array.from(dataTransfer.items)) {
      if (item.kind === 'file') add(item.getAsFile());
    }
  }
  for (const file of Array.from(dataTransfer.files || [])) add(file);
  return files;
}

export function dataTransferHasImageFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  if (Array.from(dataTransfer.items || []).some(item => item.kind === 'file' && item.type.startsWith('image/'))) {
    return true;
  }
  return Array.from(dataTransfer.files || []).some(file => file.type.startsWith('image/'));
}

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function chatImageHtml(src: string, alt = '图片'): string {
  return `<img src="${escapeHtmlAttribute(src)}" class="chat-sent-image" alt="${escapeHtmlAttribute(alt)}" />`;
}

/**
 * 监听消息区里图片的加载失败事件，把失效链接的破图图标替换成文字占位。
 * 只处理 .chat-sent-image，不影响头像和表情。
 */
export function installChatImageFallback(root: HTMLElement | null): () => void {
  if (!root) return () => undefined;
  const replaceFailed = (image: HTMLImageElement) => {
    if (!image.isConnected || image.dataset.failed === '1') return;
    image.dataset.failed = '1';
    const placeholder = document.createElement('span');
    placeholder.className = 'chat-image-failed';
    placeholder.textContent = '图片加载失败（链接无效或已失效）';
    image.replaceWith(placeholder);
  };
  const onError = (event: Event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.classList.contains('chat-sent-image')) {
      replaceFailed(target);
    }
  };
  root.addEventListener('error', onError, true);
  root.querySelectorAll<HTMLImageElement>('img.chat-sent-image').forEach(image => {
    if (image.complete && image.naturalWidth === 0 && image.getAttribute('src')) {
      replaceFailed(image);
    }
  });
  return () => root.removeEventListener('error', onError, true);
}
