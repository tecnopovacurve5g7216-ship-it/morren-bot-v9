const sharp = require('sharp');
const axiosLib = require('axios');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Suntikkan metadata EXIF stiker WhatsApp resmi (Pack Name & Author: MORREN BOT)
 * Mendukung WebP statis (VP8 / VP8L) maupun WebP animasi (VP8X + ANIM/ANMF)
 */
function buildWhatsAppExifPayload(packName = 'MORREN BOT', publisher = 'MORREN BOT', emojis = ['✨']) {
  const json = JSON.stringify({
    'sticker-pack-id': 'com.morrenbot.whatsapp.stickers',
    'sticker-pack-name': String(packName || 'MORREN BOT'),
    'sticker-pack-publisher': String(publisher || 'MORREN BOT'),
    emojis: Array.isArray(emojis) ? emojis : ['✨'],
  });
  const jsonBuf = Buffer.from(json, 'utf8');
  const exifHeader = Buffer.from([
    0x49, 0x49, 0x2a, 0x00,
    0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00,
    0x00, 0x00,
  ]);
  exifHeader.writeUInt32LE(jsonBuf.length, 14);
  return Buffer.concat([exifHeader, jsonBuf]);
}

function makeWebpChunk(fourCC, dataBuf) {
  const head = Buffer.alloc(8);
  head.write(fourCC, 0, 4, 'ascii');
  head.writeUInt32LE(dataBuf.length, 4);
  const pad = dataBuf.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  return Buffer.concat([head, dataBuf, pad]);
}

function addStickerExif(webpBuffer, packName = 'MORREN BOT', publisher = 'MORREN BOT', emojis = ['✨']) {
  try {
    if (!Buffer.isBuffer(webpBuffer) || webpBuffer.length < 16) return webpBuffer;
    if (webpBuffer.toString('ascii', 0, 4) !== 'RIFF' || webpBuffer.toString('ascii', 8, 12) !== 'WEBP') {
      return webpBuffer;
    }

    const exifPayload = buildWhatsAppExifPayload(packName, publisher, emojis);
    const exifChunk = makeWebpChunk('EXIF', exifPayload);

    // Parse existing chunks after 'RIFF'<size>'WEBP'
    const chunks = [];
    let offset = 12;
    let vp8xChunkIndex = -1;
    let width = 512;
    let height = 512;

    while (offset + 8 <= webpBuffer.length) {
      const id = webpBuffer.toString('ascii', offset, offset + 4);
      const size = webpBuffer.readUInt32LE(offset + 4);
      const dataStart = offset + 8;
      const dataEnd = Math.min(webpBuffer.length, dataStart + size);
      const data = Buffer.from(webpBuffer.subarray(dataStart, dataEnd));
      if (id === 'EXIF') {
        // Replace existing EXIF chunk
      } else {
        if (id === 'VP8X' && data.length >= 10) {
          vp8xChunkIndex = chunks.length;
          width = 1 + data.readUIntLE(4, 3);
          height = 1 + data.readUIntLE(7, 3);
        } else if (id === 'VP8 ' && data.length >= 10) {
          width = data.readUInt16LE(6) & 0x3fff;
          height = data.readUInt16LE(8) & 0x3fff;
        } else if (id === 'VP8L' && data.length >= 5) {
          const bits = data.readUInt32LE(1);
          width = 1 + (bits & 0x3fff);
          height = 1 + ((bits >> 14) & 0x3fff);
        }
        chunks.push({ id, data });
      }
      offset = dataStart + size + (size % 2);
    }

    if (vp8xChunkIndex >= 0) {
      // Set EXIF flag (bit 3 => 0x08)
      chunks[vp8xChunkIndex].data[0] |= 0x08;
    } else {
      // Create VP8X header chunk
      const vp8xData = Buffer.alloc(10, 0);
      vp8xData[0] = 0x08; // EXIF flag
      const w = Math.max(1, Math.min(16777215, width)) - 1;
      const h = Math.max(1, Math.min(16777215, height)) - 1;
      vp8xData.writeUIntLE(w, 4, 3);
      vp8xData.writeUIntLE(h, 7, 3);
      chunks.unshift({ id: 'VP8X', data: vp8xData });
    }

    const bodyParts = [Buffer.from('WEBP', 'ascii')];
    for (const ch of chunks) {
      bodyParts.push(makeWebpChunk(ch.id, ch.data));
    }
    bodyParts.push(exifChunk);
    const body = Buffer.concat(bodyParts);

    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0, 4, 'ascii');
    riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
  } catch {
    return webpBuffer;
  }
}

const EMOJI_RE = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;
const emojiCache = new Map();

function emojiToCodepoint(emoji) {
  const cps = [];
  for (const ch of emoji) {
    const cp = ch.codePointAt(0);
    if (cp === 0xfe0f && !emoji.includes('\u200d')) continue;
    cps.push(cp.toString(16));
  }
  return cps.join('-');
}

async function fetchEmojiPng(emoji, px) {
  const code = emojiToCodepoint(emoji);
  let raw = emojiCache.get(code);
  if (!raw) {
    const urls = [
      `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${code}.png`,
      `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${code.replace(/-fe0f/g, '')}.png`,
    ];
    for (const u of urls) {
      try {
        const res = await axiosLib.get(u, { responseType: 'arraybuffer', timeout: 5000 });
        raw = Buffer.from(res.data);
        emojiCache.set(code, raw);
        break;
      } catch (_) {}
    }
  }
  if (!raw) return null;
  return sharp(raw).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

function tokenizeEmojiText(line) {
  const tokens = [];
  let last = 0;
  EMOJI_RE.lastIndex = 0;
  let m;
  while ((m = EMOJI_RE.exec(line)) !== null) {
    if (m.index > last) tokens.push({ type: 'text', value: line.slice(last, m.index) });
    tokens.push({ type: 'emoji', value: m[0] });
    last = m.index + m[0].length;
  }
  if (last < line.length) tokens.push({ type: 'text', value: line.slice(last) });
  return tokens;
}

/**
 * Pengukuran lebar karakter akurat agar HURUF KAPITAL / LEBAR (M, W, G, O, dll)
 * tidak pernah terpotong keluar kotak 512x512!
 */
function charWidthFactor(ch) {
  if (ch === ' ') return 0.34;
  if ('MW'.includes(ch)) return 0.98;
  if ('mw'.includes(ch)) return 0.86;
  if ('QGOCD'.includes(ch)) return 0.84;
  if ('ABEFHKLNPRSTUVXYZ'.includes(ch)) return 0.76;
  if ('IJ'.includes(ch)) return 0.42;
  if ('iljtfrI1!.,:;\'"|'.includes(ch)) return 0.38;
  if (/[A-Z]/.test(ch)) return 0.76;
  if (/[0-9]/.test(ch)) return 0.64;
  return 0.60;
}

function measureTextWidth(str, fontSize) {
  const tokens = tokenizeEmojiText(str);
  let width = 0;
  for (const tk of tokens) {
    if (tk.type === 'emoji') {
      width += fontSize * 1.08;
    } else {
      for (const ch of tk.value) {
        width += charWidthFactor(ch) * fontSize;
      }
    }
  }
  // Margin pengaman kecil (4%) agar font Liberation/DejaVu di Linux tidak meluap
  return width * 1.04;
}

function splitWordByPixelWidth(word, fontSize, maxWidth) {
  const chunks = [];
  let current = '';
  const tokens = tokenizeEmojiText(word);
  for (const tk of tokens) {
    if (tk.type === 'emoji') {
      const next = current + tk.value;
      if (current && measureTextWidth(next, fontSize) > maxWidth) {
        chunks.push(current);
        current = tk.value;
      } else {
        current = next;
      }
    } else {
      for (const ch of tk.value) {
        const next = current + ch;
        if (current && measureTextWidth(next, fontSize) > maxWidth) {
          chunks.push(current);
          current = ch;
        } else {
          current = next;
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function wrapTextByPixelWidth(text, fontSize, maxWidth) {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const wWidth = measureTextWidth(word, fontSize);
      if (wWidth > maxWidth) {
        if (current) {
          lines.push(current);
          current = '';
        }
        const parts = splitWordByPixelWidth(word, fontSize, maxWidth);
        for (let i = 0; i < parts.length - 1; i++) lines.push(parts[i]);
        current = parts[parts.length - 1] || '';
      } else if (!current) {
        current = word;
      } else {
        const candidate = `${current} ${word}`;
        if (measureTextWidth(candidate, fontSize) <= maxWidth) {
          current = candidate;
        } else {
          lines.push(current);
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function wrapText(text, maxChars) {
  const safeMax = Math.max(2, maxChars);
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) { lines.push(''); continue; }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (word.length > safeMax) {
        if (current) { lines.push(current); current = ''; }
        for (let i = 0; i < word.length; i += safeMax) {
          const part = word.slice(i, i + safeMax);
          if (i + safeMax < word.length) lines.push(part);
          else current = part;
        }
      } else if (!current) current = word;
      else if (current.length + 1 + word.length <= safeMax) current += ' ' + word;
      else { lines.push(current); current = word; }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Cari ukuran font terbesar agar teks pas sempurna di kanvas 512x512 tanpa terpotong
 */
function calculateBestLayout(text, boxWidth, boxHeight, _widthFactor = 0.72, lineHeight = 1.18) {
  const cleaned = String(text || 'haloo').trim() || 'haloo';
  const maxFont = 112;
  const minFont = 14;

  for (let fontSize = maxFont; fontSize >= minFont; fontSize -= 2) {
    const lines = wrapTextByPixelWidth(cleaned, fontSize, boxWidth);
    const totalHeight = lines.length * fontSize * lineHeight;
    const maxLineW = Math.max(...lines.map((l) => measureTextWidth(l, fontSize)), 0);
    if (totalHeight <= boxHeight && maxLineW <= boxWidth) {
      return { fontSize, lines, lineHeight };
    }
  }

  const fallbackFont = 13;
  const lines = wrapTextByPixelWidth(cleaned, fallbackFont, boxWidth);
  return {
    fontSize: fallbackFont,
    lines: lines.slice(0, Math.max(1, Math.floor(boxHeight / (fallbackFont * lineHeight)))),
    lineHeight,
  };
}

/**
 * Render satu frame PNG 512x512 untuk .brat dan .bratvid
 */
async function renderBratFramePng(text, options = {}) {
  const size = 512;
  const padding = options.padding ?? 32;
  const boxWidth = size - padding * 2;
  const boxHeight = size - padding * 2;

  const bg = options.bg || '#FFFFFF';
  const fg = options.fg || '#000000';
  const align = options.align || 'left';
  const weight = options.weight || '500';
  const fontStyle = options.italic ? 'italic' : 'normal';
  const rawText = options.upper ? String(text).toUpperCase() : options.lower ? String(text).toLowerCase() : String(text);
  const blur = options.blur || 0;
  const cleaned = (rawText || 'haloo').trim();

  let layout;
  if (options.fixedLayout) {
    layout = options.fixedLayout;
  } else {
    layout = calculateBestLayout(cleaned, boxWidth, boxHeight, 0.72, 1.18);
  }

  const { fontSize, lines, lineHeight } = layout;
  const stepY = fontSize * lineHeight;
  const totalHeight = lines.length * stepY;
  const startY = options.vCenter
    ? (size - totalHeight) / 2 + fontSize * 0.86
    : padding + fontSize * 0.88;

  const svgParts = [];
  const composites = [];
  const emojiPx = Math.max(12, Math.round(fontSize * 0.98));

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const y = startY + idx * stepY;
    const tokens = tokenizeEmojiText(line);

    const estW = measureTextWidth(line, fontSize) / 1.04;
    let curX = align === 'center' ? Math.max(padding, (size - estW) / 2) : padding;

    for (const tk of tokens) {
      if (tk.type === 'text') {
        if (!tk.value) continue;
        svgParts.push(
          `<text x="${curX.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="start" fill="${fg}" font-family="Liberation Sans, DejaVu Sans, Noto Color Emoji, Arial, sans-serif" font-size="${fontSize}" font-weight="${weight}" font-style="${fontStyle}">${escapeXml(tk.value)}</text>`
        );
        for (const ch of tk.value) {
          curX += charWidthFactor(ch) * fontSize;
        }
      } else {
        const pngBuf = await fetchEmojiPng(tk.value, emojiPx);
        if (pngBuf) {
          const top = Math.max(0, Math.min(size - emojiPx, Math.round(y - fontSize * 0.84)));
          const left = Math.max(0, Math.min(size - emojiPx, Math.round(curX)));
          composites.push({ input: pngBuf, top, left });
        } else {
          svgParts.push(
            `<text x="${curX.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="start" font-family="Noto Color Emoji, DejaVu Sans" font-size="${fontSize}">${escapeXml(tk.value)}</text>`
          );
        }
        curX += fontSize * 1.08;
      }
    }
  }

  const filterDef = blur > 0 ? `<defs><filter id="b"><feGaussianBlur stdDeviation="${blur}" /></filter></defs>` : '';
  const groupAttr = blur > 0 ? ' filter="url(#b)"' : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  ${filterDef}
  <rect width="${size}" height="${size}" fill="${bg}" />
  <g${groupAttr}>
  ${svgParts.join('\n  ')}
  </g>
</svg>`;

  let pipeline = sharp(Buffer.from(svg)).resize(512, 512);
  if (composites.length > 0) pipeline = pipeline.composite(composites);
  return pipeline.png().toBuffer();
}

/**
 * Generate buffer stiker WebP 512x512 gaya .brat dengan EXIF pembuat: MORREN BOT
 */
async function createBratSticker(text, options = {}) {
  const pngBuf = await renderBratFramePng(text, options);
  const webpBuf = await sharp(pngBuf).webp({ quality: 92 }).toBuffer();
  return addStickerExif(webpBuf, options.packName || 'MORREN BOT', options.authorName || 'MORREN BOT');
}

/**
 * Generate stiker animasi kata-per-kata gaya .bratvid (persis video 6872.mp4)
 * Contoh: "oiy oiy oiy" -> "oiy" -> "oiy oiy" -> "oiy oiy oiy" (loop WebP 512x512)
 */
async function createBratVidSticker(text, options = {}) {
  const cleaned = String(text || 'oiy oiy oiy').trim().replace(/\s+/g, ' ');
  const words = cleaned.split(' ').filter(Boolean).slice(0, 14);
  if (words.length === 0) words.push('oiy');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'morren_bratvid_'));
  const outWebp = path.join(tmpDir, 'out.webp');

  try {
    // Hitung ukuran font berdasarkan kalimat penuh agar tidak lompat-lompat ukuran
    const fullLayout = calculateBestLayout(words.join(' '), 512 - 64, 512 - 64, 0.72, 1.18);
    const frameFiles = [];

    for (let i = 0; i < words.length; i++) {
      const partialText = words.slice(0, i + 1).join(' ');
      const partialLines = wrapTextByPixelWidth(partialText, fullLayout.fontSize, 512 - 64);
      const pngBuf = await renderBratFramePng(partialText, {
        ...options,
        align: options.align || 'left',
        fixedLayout: {
          fontSize: fullLayout.fontSize,
          lines: partialLines,
          lineHeight: fullLayout.lineHeight,
        },
      });
      const filePath = path.join(tmpDir, `frame_${String(i).padStart(3, '0')}.png`);
      fs.writeFileSync(filePath, pngBuf);
      frameFiles.push(filePath);
    }

    // Duplikasi frame terakhir 2x supaya teks lengkap sempat terbaca sebelum loop
    const lastBuf = fs.readFileSync(frameFiles[frameFiles.length - 1]);
    for (let extra = 1; extra <= 2; extra++) {
      const extraPath = path.join(tmpDir, `frame_${String(frameFiles.length).padStart(3, '0')}.png`);
      fs.writeFileSync(extraPath, lastBuf);
      frameFiles.push(extraPath);
    }

    const fps = words.length <= 3 ? 2 : words.length <= 6 ? 2.5 : 3;
    const args = [
      '-y',
      '-framerate', String(fps),
      '-i', path.join(tmpDir, 'frame_%03d.png'),
      '-vf', 'scale=512:512:flags=lanczos,format=yuva420p',
      '-vcodec', 'libwebp',
      '-lossless', '0',
      '-q:v', '68',
      '-loop', '0',
      '-an',
      '-vsync', '0',
      outWebp,
    ];

    await new Promise((resolve, reject) => {
      execFile('ffmpeg', args, { timeout: 30000 }, (err) => {
        if (err) return reject(new Error('Gagal membuat bratvid (ffmpeg): ' + err.message));
        resolve();
      });
    });

    if (!fs.existsSync(outWebp)) {
      throw new Error('File output bratvid kosong.');
    }
    const rawWebp = fs.readFileSync(outWebp);
    return addStickerExif(rawWebp, options.packName || 'MORREN BOT', options.authorName || 'MORREN BOT');
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

/**
 * Konversi gambar biasa (buffer jpg/png) menjadi stiker WebP 512x512 dengan EXIF MORREN BOT
 */
async function imageToSticker(inputBuffer, options = {}) {
  const fit = options.crop ? 'cover' : 'contain';
  const webpBuf = await sharp(inputBuffer)
    .resize(512, 512, {
      fit,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: 88 })
    .toBuffer();
  return addStickerExif(webpBuf, options.packName || 'MORREN BOT', options.authorName || 'MORREN BOT');
}

/**
 * Konversi stiker WebP kembali menjadi PNG
 */
async function stickerToImage(webpBuffer) {
  return sharp(webpBuffer).png().toBuffer();
}

const IQC_THEMES = {
  hijau:    { name: 'Hijau',         bg: '#E7FFDB', bubble: '#D9FDD3', fg: '#111B21', sub: '#667781', dark: false },
  pink:     { name: 'Pink',          bg: '#FFF0F5', bubble: '#FFD6E7', fg: '#2D1422', sub: '#7A4B63', dark: false },
  biru:     { name: 'Biru',          bg: '#EAF4FF', bubble: '#CFE7FF', fg: '#0F2540', sub: '#4E6B8A', dark: false },
  ungu:     { name: 'Ungu',          bg: '#F3EEFF', bubble: '#E2D4FF', fg: '#241442', sub: '#6A5491', dark: false },
  pantai:   { name: 'Pantai',        bg: '#FFF8E8', bubble: '#D5F5F0', fg: '#13313B', sub: '#4F7785', dark: false },
  gelap:    { name: 'Gelap Hijau',   bg: '#0B141A', bubble: '#005C4B', fg: '#E9EDEF', sub: '#AEBAC1', dark: true },
  navy:     { name: 'Gelap Biru',    bg: '#0A1020', bubble: '#1E3A5F', fg: '#E8F0FE', sub: '#9FB3CE', dark: true },
  merah:    { name: 'Gelap Merah',   bg: '#1A0B0E', bubble: '#5C1A24', fg: '#FEECEC', sub: '#CFA5AB', dark: true },
  magenta:  { name: 'Gelap Magenta', bg: '#1A0B1E', bubble: '#5A1B66', fg: '#FBEAFE', sub: '#CEA7D6', dark: true },
  malam:    { name: 'Malam',         bg: '#0E0E12', bubble: '#22242C', fg: '#F3F4F6', sub: '#9CA3AF', dark: true },
};

async function createIqcImage(text, themeKey = 'hijau', timeStr = '01.21', incoming = false, quoteText = '', quoteAuthor = '') {
  const theme = IQC_THEMES[themeKey] || IQC_THEMES.hijau;
  const W = 720;
  const lines = wrapText(text.trim() || 'halo kamu!', 31).slice(0, 14);
  const qLines = quoteText ? wrapText(quoteText.trim(), 34).slice(0, 3) : [];
  const lineH = 38;
  const bubblePadX = 28;
  const bubblePadY = 22;
  const quoteH = qLines.length ? qLines.length * 26 + 44 : 0;
  const longest = Math.max(...lines.map((l) => l.length), ...qLines.map((l) => l.length), 8);
  const bubbleW = Math.min(580, Math.max(250, longest * 16 + bubblePadX * 2 + 54));
  const bubbleH = quoteH + lines.length * lineH + bubblePadY * 2 + 26;
  const statusBarH = 64;
  const H = Math.max(320, statusBarH + bubbleH + 120);

  const bx = incoming ? 52 : W - bubbleW - 52;
  const by = statusBarH + Math.round((H - statusBarH - bubbleH) / 2);

  const barFg = theme.dark ? '#F4F4F5' : '#18181B';
  const statusSvg = `
    <text x="48" y="42" fill="${barFg}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="22" font-weight="700">${escapeXml(timeStr)}</text>
    <rect x="${W - 86}" y="26" width="38" height="19" rx="5" fill="none" stroke="${barFg}" stroke-width="2" />
    <rect x="${W - 83}" y="29" width="27" height="13" rx="3" fill="${barFg}" />
    <rect x="${W - 46}" y="31" width="3" height="9" rx="1" fill="${barFg}" />
  `;

  let quoteSvg = '';
  let textStartY = by + bubblePadY + 26;
  if (qLines.length) {
    const qBg = theme.dark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)';
    const qAccent = theme.dark ? '#34D399' : '#059669';
    const qBoxY = by + 16;
    const qBoxH = qLines.length * 26 + 34;
    const authorLabel = escapeXml(quoteAuthor || 'Balasan');
    const qTspans = qLines
      .map((l, i) => `<text x="${bx + 30}" y="${qBoxY + 46 + i * 26}" fill="${theme.sub}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="20">${escapeXml(l)}</text>`)
      .join('\n');
    quoteSvg = `
      <rect x="${bx + 14}" y="${qBoxY}" width="${bubbleW - 28}" height="${qBoxH}" rx="12" fill="${qBg}" />
      <rect x="${bx + 14}" y="${qBoxY}" width="5" height="${qBoxH}" rx="2" fill="${qAccent}" />
      <text x="${bx + 30}" y="${qBoxY + 22}" fill="${qAccent}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="18" font-weight="700">${authorLabel}</text>
      ${qTspans}
    `;
    textStartY = qBoxY + qBoxH + 34;
  }

  const tailSvg = incoming
    ? `<path d="M ${bx + 2} ${by + bubbleH - 28} L ${bx - 16} ${by + bubbleH - 12} L ${bx + 8} ${by + bubbleH - 10} Z" fill="${theme.bubble}" />`
    : `<path d="M ${bx + bubbleW - 2} ${by + bubbleH - 28} L ${bx + bubbleW + 16} ${by + bubbleH - 12} L ${bx + bubbleW - 8} ${by + bubbleH - 10} Z" fill="${theme.bubble}" />`;

  const tspans = lines
    .map((line, i) => `<text x="${bx + bubblePadX}" y="${textStartY + i * lineH}" fill="${theme.fg}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="28" font-weight="500">${escapeXml(line)}</text>`)
    .join('\n  ');

  const ticks = incoming ? '' : ' ✓✓';
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${theme.bg}" />
  ${statusSvg}
  ${tailSvg}
  <rect x="${bx}" y="${by}" width="${bubbleW}" height="${bubbleH}" rx="24" ry="24" fill="${theme.bubble}" />
  ${quoteSvg}
  ${tspans}
  <text x="${bx + bubbleW - 24}" y="${by + bubbleH - 18}" text-anchor="end" fill="${theme.sub}" font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif" font-size="18">${escapeXml(timeStr + ticks)}</text>
</svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * Konversi video menjadi stiker WebP animasi 512x512 (maks 30 detik) + ekstrak audio MP3
 */
function videoToAnimatedSticker(videoBuffer) {
  return new Promise((resolve, reject) => {
    const id = `morren_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const tmpDir = os.tmpdir();
    const inFile = path.join(tmpDir, `${id}.mp4`);
    const outWebp = path.join(tmpDir, `${id}.webp`);
    const outAudio = path.join(tmpDir, `${id}.mp3`);

    fs.writeFileSync(inFile, videoBuffer);

    const webpArgs = [
      '-y', '-i', inFile, '-t', '7',
      '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
      '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '60', '-loop', '0', '-an', '-vsync', '0',
      outWebp,
    ];

    execFile('ffmpeg', webpArgs, { timeout: 30000 }, (err) => {
      if (err) {
        cleanup();
        return reject(new Error('Gagal memproses video ke stiker (pastikan ffmpeg tersedia): ' + err.message));
      }
      const rawSticker = fs.existsSync(outWebp) ? fs.readFileSync(outWebp) : null;
      if (!rawSticker) {
        cleanup();
        return reject(new Error('Output stiker kosong.'));
      }
      const stickerBuf = addStickerExif(rawSticker, 'MORREN BOT', 'MORREN BOT');

      const audioArgs = ['-y', '-i', inFile, '-t', '30', '-vn', '-acodec', 'libmp3lame', '-q:a', '4', outAudio];
      execFile('ffmpeg', audioArgs, { timeout: 20000 }, (audErr) => {
        const audioBuf = !audErr && fs.existsSync(outAudio) && fs.statSync(outAudio).size > 256
          ? fs.readFileSync(outAudio)
          : null;
        cleanup();
        resolve({ stickerBuf, audioBuf });
      });
    });

    function cleanup() {
      for (const f of [inFile, outWebp, outAudio]) {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
      }
    }
  });
}

async function createIqcIosMenu(text, customTime = '') {
  const W = 720;
  const H = 1280;
  const cleanText = String(text || 'haloo').trim();
  const timeText =
    String(customTime || '').trim() ||
    new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');

  const maxChars = 24;
  const lines = wrapText(cleanText, maxChars).slice(0, 6);
  const fontSize = 36;
  const lineH = 46;
  const bubblePadX = 28;
  const bubblePadY = 20;
  const longest = Math.max(...lines.map((l) => l.length), 6);
  const bubbleW = Math.max(260, Math.min(600, Math.round(longest * 20.5 + bubblePadX * 2 + 56)));
  const bubbleH = Math.max(112, lines.length * lineH + bubblePadY * 2 + 24);

  const rx = 24;
  const barY = 300;
  const barW = 636;
  const barH = 104;
  const bubbleY = barY + barH + 34;
  const menuY = bubbleY + bubbleH + 28;
  const menuW = 540;
  const rowH = 74;

  const menuItems = [
    { label: 'Beri Bintang', color: '#FFFFFF', icon: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>' },
    { label: 'Balas', color: '#FFFFFF', icon: '<path d="M9 17l-5-5 5-5M4 12h11a5 5 0 0 1 5 5v2" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    { label: 'Teruskan', color: '#FFFFFF', icon: '<path d="M15 17l5-5-5-5M20 12H9a5 5 0 0 0-5 5v2" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
    { label: 'Salin', color: '#FFFFFF', icon: '<rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>' },
    { label: 'Ucapkan', color: '#FFFFFF', icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>' },
    { label: 'Laporkan', color: '#FFFFFF', icon: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/><line x1="12" y1="9" x2="12" y2="13" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1" fill="#FFFFFF"/>' },
    { label: 'Hapus', color: '#FF453A', icon: '<polyline points="3 6 5 6 21 6" fill="none" stroke="#FF453A" stroke-width="1.8" stroke-linecap="round"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 0V4h4v2" fill="none" stroke="#FF453A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' },
  ];
  const menuH = menuItems.length * rowH;

  const textSvgLines = lines
    .map((ln, idx) => `<text x="${rx + bubblePadX}" y="${bubbleY + bubblePadY + 34 + idx * lineH}" fill="#FFFFFF" font-family="Liberation Sans, DejaVu Sans, Noto Color Emoji, Arial, sans-serif" font-size="${fontSize}" font-weight="400">${escapeXml(ln)}</text>`)
    .join('\n  ');

  const menuSvgRows = menuItems
    .map((item, idx) => {
      const y = menuY + idx * rowH;
      const divider = idx < menuItems.length - 1
        ? `<line x1="${rx}" y1="${y + rowH}" x2="${rx + menuW}" y2="${y + rowH}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`
        : '';
      return `
      <text x="${rx + 26}" y="${y + 47}" fill="${item.color}" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="31" font-weight="400">${escapeXml(item.label)}</text>
      <g transform="translate(${rx + menuW - 58}, ${y + 21}) scale(1.35)">${item.icon}</g>
      ${divider}`;
    })
    .join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1514"/>
      <stop offset="50%" stop-color="#111618"/>
      <stop offset="100%" stop-color="#080d0e"/>
    </linearGradient>
    <radialGradient id="glow1" cx="72%" cy="18%" r="48%">
      <stop offset="0%" stop-color="rgba(0,128,105,0.38)"/>
      <stop offset="100%" stop-color="rgba(0,128,105,0)"/>
    </radialGradient>
    <radialGradient id="glow2" cx="25%" cy="62%" r="45%">
      <stop offset="0%" stop-color="rgba(18,78,68,0.28)"/>
      <stop offset="100%" stop-color="rgba(18,78,68,0)"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bgGrad)"/>
  <rect width="${W}" height="${H}" fill="url(#glow1)"/>
  <rect width="${W}" height="${H}" fill="url(#glow2)"/>
  <rect x="${rx}" y="${barY}" width="${barW}" height="${barH}" rx="52" fill="#2c2c2e" fill-opacity="0.96"/>
  <rect x="${rx}" y="${bubbleY}" width="${bubbleW}" height="${bubbleH}" rx="28" fill="#262628"/>
  ${textSvgLines}
  <text x="${rx + bubbleW - 22}" y="${bubbleY + bubbleH - 16}" text-anchor="end" fill="#8e8e93" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="22">${escapeXml(timeText)}</text>
  <rect x="${rx}" y="${menuY}" width="${menuW}" height="${menuH}" rx="26" fill="#262628" fill-opacity="0.96"/>
  ${menuSvgRows}
</svg>`;

  const reactEmojis = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
  const composites = [];
  const eSize = 56;
  const gap = 36;
  const startEx = rx + 42;
  const eTop = barY + Math.round((barH - eSize) / 2);

  for (let i = 0; i < reactEmojis.length; i++) {
    const buf = await fetchEmojiPng(reactEmojis[i], eSize);
    if (buf) composites.push({ input: buf, left: startEx + i * (eSize + gap), top: eTop });
  }

  let pipe = sharp(Buffer.from(svg)).resize(W, H);
  if (composites.length > 0) pipe = pipe.composite(composites);
  return pipe.jpeg({ quality: 92 }).toBuffer();
}

module.exports = {
  addStickerExif,
  createIqcIosMenu,
  createBratSticker,
  createBratVidSticker,
  imageToSticker,
  stickerToImage,
  videoToAnimatedSticker,
  calculateBestLayout,
  createIqcImage,
  IQC_THEMES,
};
