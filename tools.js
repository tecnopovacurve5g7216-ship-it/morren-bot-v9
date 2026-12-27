const crypto = require('crypto');
const QRCode = require('qrcode');

// Safe arithmetic evaluator (tanpa eval berbahaya)
function safeCalc(expr) {
  const cleaned = expr.replace(/[^0-9+\-*/().%^ ]/g, '').replace(/\^/g, '**');
  if (!cleaned) throw new Error('Ekspresi kosong');
  // eslint-disable-next-line no-new-func
  const val = Function(`"use strict"; return (${cleaned});`)();
  if (typeof val !== 'number' || !isFinite(val)) throw new Error('Hasil tidak valid');
  return val;
}

const MORSE = {
  a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',
  m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',
  y:'-.--',z:'--..',0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',
  8:'---..',9:'----.',' ':'/'
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

const ROMAN = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
function toRoman(num) {
  let n = Math.floor(num);
  if (n <= 0 || n > 3999) return 'Rentang 1-3999';
  let out = '';
  for (const [v, s] of ROMAN) { while (n >= v) { out += s; n -= v; } }
  return out;
}

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
}

function gcd(a, b) { return b === 0 ? Math.abs(a) : gcd(b, a % b); }
function lcm(a, b) { return a && b ? Math.abs(a * b) / gcd(a, b) : 0; }
function factorial(n) {
  if (n < 0 || n > 170) return 'Rentang 0-170';
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

module.exports = function registerTools(registry) {
  const CAT = 'TOOLS';
  const tl = (name, desc, run) => registry.register({ name, category: CAT, desc, run });

  // 1. KALKULATOR & MATEMATIKA (30)
  tl('calc', 'Kalkulator cepat (contoh: 12*8+5)', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}calc (12 + 8) * 5`);
    return ctx.reply(`🧮 ${ctx.text} = *${safeCalc(ctx.text)}*`);
  });

  const mathUnary = [
    ['sqrt', 'Akar kuadrat angka', Math.sqrt],
    ['cbrt', 'Akar pangkat 3', Math.cbrt],
    ['square', 'Kuadratkan angka (x²)', (x) => x * x],
    ['cube', 'Pangkat 3 angka (x³)', (x) => x * x * x],
    ['abs', 'Nilai absolut angka', Math.abs],
    ['ceil', 'Bulatkan ke atas', Math.ceil],
    ['floor', 'Bulatkan ke bawah', Math.floor],
    ['round', 'Bulatkan terdekat', Math.round],
    ['sin', 'Sinus (derajat)', (x) => Math.sin((x * Math.PI) / 180).toFixed(6)],
    ['cos', 'Cosinus (derajat)', (x) => Math.cos((x * Math.PI) / 180).toFixed(6)],
    ['tan', 'Tangen (derajat)', (x) => Math.tan((x * Math.PI) / 180).toFixed(6)],
    ['log10', 'Logaritma basis 10', (x) => Math.log10(x).toFixed(6)],
    ['ln', 'Logaritma natural (ln)', (x) => Math.log(x).toFixed(6)],
    ['exp', 'Eksponensial e^x', (x) => Math.exp(x).toFixed(4)],
    ['fact', 'Faktorial (n!)', factorial],
    ['roman', 'Angka ke Romawi', toRoman],
    ['isprime', 'Cek bilangan prima', (x) => (isPrime(Math.floor(x)) ? 'PRIMA ✅' : 'Bukan prima ❌')],
    ['iseven', 'Cek genap atau ganjil', (x) => (Math.floor(x) % 2 === 0 ? 'GENAP' : 'GANJIL')],
    ['degtorad', 'Derajat ke Radian', (x) => ((x * Math.PI) / 180).toFixed(6)],
    ['radtodeg', 'Radian ke Derajat', (x) => ((x * 180) / Math.PI).toFixed(4)],
  ];
  for (const [n, d, fn] of mathUnary) {
    tl(n, d, async (ctx) => {
      const x = Number(ctx.text);
      if (isNaN(x)) return ctx.reply(`Contoh: ${ctx.prefix}${n} 25`);
      return ctx.reply(`📐 *${n}(${x})* = *${fn(x)}*`);
    });
  }

  tl('pow', 'Pangkat (a b)', async (ctx) => { const [a, b] = ctx.args.map(Number); return isNaN(a) || isNaN(b) ? ctx.reply(`Contoh: ${ctx.prefix}pow 2 10`) : ctx.reply(`*${a}^${b}* = *${a ** b}*`); });
  tl('mod', 'Sisa bagi (a b)', async (ctx) => { const [a, b] = ctx.args.map(Number); return isNaN(a) || !b ? ctx.reply(`Contoh: ${ctx.prefix}mod 17 5`) : ctx.reply(`*${a} % ${b}* = *${a % b}*`); });
  tl('gcd', 'FPB dua angka (a b)', async (ctx) => { const [a, b] = ctx.args.map(Number); return isNaN(a) || isNaN(b) ? ctx.reply(`Contoh: ${ctx.prefix}gcd 24 36`) : ctx.reply(`FPB(${a}, ${b}) = *${gcd(a, b)}*`); });
  tl('lcm', 'KPK dua angka (a b)', async (ctx) => { const [a, b] = ctx.args.map(Number); return isNaN(a) || isNaN(b) ? ctx.reply(`Contoh: ${ctx.prefix}lcm 6 8`) : ctx.reply(`KPK(${a}, ${b}) = *${lcm(a, b)}*`); });
  tl('persen', 'Hitung X% dari Y', async (ctx) => { const [p, y] = ctx.args.map(Number); return isNaN(p) || isNaN(y) ? ctx.reply(`Contoh: ${ctx.prefix}persen 20 150000`) : ctx.reply(`${p}% dari ${y} = *${(p / 100) * y}*`); });
  tl('diskon', 'Hitung harga setelah diskon', async (ctx) => { const [h, d] = ctx.args.map(Number); return isNaN(h) || isNaN(d) ? ctx.reply(`Contoh: ${ctx.prefix}diskon 200000 30`) : ctx.reply(`Harga awal: ${h}\nDiskon ${d}%: -${(h * d) / 100}\nTotal bayar: *${h - (h * d) / 100}*`); });
  tl('avg', 'Rata-rata daftar angka', async (ctx) => { const nums = ctx.args.map(Number).filter((x) => !isNaN(x)); return nums.length ? ctx.reply(`Rata-rata: *${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)}*`) : ctx.reply(`Contoh: ${ctx.prefix}avg 80 90 75`); });
  tl('sum', 'Jumlahkan daftar angka', async (ctx) => { const nums = ctx.args.map(Number).filter((x) => !isNaN(x)); return nums.length ? ctx.reply(`Total: *${nums.reduce((a, b) => a + b, 0)}*`) : ctx.reply(`Contoh: ${ctx.prefix}sum 10 20 30`); });
  tl('minmax', 'Cari nilai min & max', async (ctx) => { const nums = ctx.args.map(Number).filter((x) => !isNaN(x)); return nums.length ? ctx.reply(`Min: *${Math.min(...nums)}* | Max: *${Math.max(...nums)}*`) : ctx.reply(`Contoh: ${ctx.prefix}minmax 5 12 3 9`); });

  // 2. KONVERSI UNIT LENGKAP (60 perintah langsung!)
  const unitConverters = [
    ['ctof', 'Celsius -> Fahrenheit', '°F', (v) => (v * 9) / 5 + 32],
    ['ftoc', 'Fahrenheit -> Celsius', '°C', (v) => ((v - 32) * 5) / 9],
    ['ctok', 'Celsius -> Kelvin', 'K', (v) => v + 273.15],
    ['ktoc', 'Kelvin -> Celsius', '°C', (v) => v - 273.15],
    ['ftok', 'Fahrenheit -> Kelvin', 'K', (v) => ((v - 32) * 5) / 9 + 273.15],
    ['ktof', 'Kelvin -> Fahrenheit', '°F', (v) => ((v - 273.15) * 9) / 5 + 32],
    ['kmtom', 'Kilometer -> Meter', 'm', (v) => v * 1000],
    ['mtokm', 'Meter -> Kilometer', 'km', (v) => v / 1000],
    ['mtocm', 'Meter -> Sentimeter', 'cm', (v) => v * 100],
    ['cmtom', 'Sentimeter -> Meter', 'm', (v) => v / 100],
    ['cmtomm', 'Sentimeter -> Milimeter', 'mm', (v) => v * 10],
    ['mmtocm', 'Milimeter -> Sentimeter', 'cm', (v) => v / 10],
    ['kmtomi', 'Kilometer -> Mil', 'mi', (v) => v * 0.621371],
    ['mitokm', 'Mil -> Kilometer', 'km', (v) => v * 1.60934],
    ['mtoft', 'Meter -> Kaki (ft)', 'ft', (v) => v * 3.28084],
    ['fttom', 'Kaki (ft) -> Meter', 'm', (v) => v * 0.3048],
    ['cmtoin', 'Sentimeter -> Inci', 'in', (v) => v / 2.54],
    ['intocm', 'Inci -> Sentimeter', 'cm', (v) => v * 2.54],
    ['ydtom', 'Yard -> Meter', 'm', (v) => v * 0.9144],
    ['mtoyd', 'Meter -> Yard', 'yd', (v) => v / 0.9144],
    ['kgtog', 'Kilogram -> Gram', 'g', (v) => v * 1000],
    ['gtokg', 'Gram -> Kilogram', 'kg', (v) => v / 1000],
    ['gtomg', 'Gram -> Miligram', 'mg', (v) => v * 1000],
    ['mgtog', 'Miligram -> Gram', 'g', (v) => v / 1000],
    ['kgtolb', 'Kilogram -> Pound (lb)', 'lb', (v) => v * 2.20462],
    ['lbtokg', 'Pound (lb) -> Kilogram', 'kg', (v) => v * 0.453592],
    ['gtooz', 'Gram -> Ounce (oz)', 'oz', (v) => v / 28.3495],
    ['oztog', 'Ounce (oz) -> Gram', 'g', (v) => v * 28.3495],
    ['tontokg', 'Ton -> Kilogram', 'kg', (v) => v * 1000],
    ['kgtoton', 'Kilogram -> Ton', 'ton', (v) => v / 1000],
    ['ltoml', 'Liter -> Mililiter', 'ml', (v) => v * 1000],
    ['mltol', 'Mililiter -> Liter', 'L', (v) => v / 1000],
    ['ltogal', 'Liter -> Galon US', 'gal', (v) => v * 0.264172],
    ['galtol', 'Galon US -> Liter', 'L', (v) => v * 3.78541],
    ['m3tol', 'Meter³ -> Liter', 'L', (v) => v * 1000],
    ['ltom3', 'Liter -> Meter³', 'm³', (v) => v / 1000],
    ['kmhtoms', 'km/jam -> m/detik', 'm/s', (v) => v / 3.6],
    ['mstokmh', 'm/detik -> km/jam', 'km/jam', (v) => v * 3.6],
    ['kmhtomph', 'km/jam -> mph', 'mph', (v) => v * 0.621371],
    ['mphtokmh', 'mph -> km/jam', 'km/jam', (v) => v * 1.60934],
    ['knotokmh', 'Knot -> km/jam', 'km/jam', (v) => v * 1.852],
    ['hrstomin', 'Jam -> Menit', 'menit', (v) => v * 60],
    ['mintosec', 'Menit -> Detik', 'detik', (v) => v * 60],
    ['sectomin', 'Detik -> Menit', 'menit', (v) => v / 60],
    ['hrstosec', 'Jam -> Detik', 'detik', (v) => v * 3600],
    ['daystohrs', 'Hari -> Jam', 'jam', (v) => v * 24],
    ['hrstodays', 'Jam -> Hari', 'hari', (v) => v / 24],
    ['weektodays', 'Minggu -> Hari', 'hari', (v) => v * 7],
    ['yeartodays', 'Tahun -> Hari', 'hari', (v) => v * 365],
    ['kbtomb', 'KB -> MB', 'MB', (v) => v / 1024],
    ['mbtokb', 'MB -> KB', 'KB', (v) => v * 1024],
    ['mbtogb', 'MB -> GB', 'GB', (v) => v / 1024],
    ['gbtomb', 'GB -> MB', 'MB', (v) => v * 1024],
    ['gbtotb', 'GB -> TB', 'TB', (v) => v / 1024],
    ['tbtogb', 'TB -> GB', 'GB', (v) => v * 1024],
    ['bytetobit', 'Byte -> Bit', 'bit', (v) => v * 8],
    ['bittobyte', 'Bit -> Byte', 'byte', (v) => v / 8],
    ['jtokcal', 'Joule -> Kilokalori', 'kkal', (v) => v / 4184],
    ['kcaltoj', 'Kilokalori -> Joule', 'J', (v) => v * 4184],
    ['bartopsi', 'Bar -> PSI', 'PSI', (v) => v * 14.5038],
  ];
  for (const [n, d, unit, fn] of unitConverters) {
    tl(n, d, async (ctx) => {
      const v = Number(ctx.text);
      if (isNaN(v)) return ctx.reply(`Contoh: ${ctx.prefix}${n} 10`);
      return ctx.reply(`🔁 *${d}*\n${v} → *${Number(fn(v)).toFixed(4).replace(/\.?0+$/, '')} ${unit}*`);
    });
  }

  // 3. ENCODE, DECODE, HASH & GENERATOR (30)
  const encTools = [
    ['b64enc', 'Encode teks ke Base64', (t) => Buffer.from(t, 'utf8').toString('base64')],
    ['b64dec', 'Decode Base64 ke teks', (t) => Buffer.from(t, 'base64').toString('utf8')],
    ['urlenc', 'Encode URL', (t) => encodeURIComponent(t)],
    ['urldec', 'Decode URL', (t) => decodeURIComponent(t)],
    ['hexenc', 'Encode teks ke Hex', (t) => Buffer.from(t, 'utf8').toString('hex')],
    ['hexdec', 'Decode Hex ke teks', (t) => Buffer.from(t, 'hex').toString('utf8')],
    ['binenc', 'Encode teks ke Biner', (t) => [...t].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ')],
    ['bindec', 'Decode Biner ke teks', (t) => t.split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join('')],
    ['morseenc', 'Encode teks ke Kode Morse', (t) => [...t.toLowerCase()].map((c) => MORSE[c] || c).join(' ')],
    ['morsedec', 'Decode Morse ke teks', (t) => t.split(/\s+/).map((m) => MORSE_REV[m] || m).join('')],
    ['rot13', 'Sandikan teks dengan ROT13', (t) => t.replace(/[a-zA-Z]/g, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); })],
    ['md5', 'Hash MD5 dari teks', (t) => crypto.createHash('md5').update(t).digest('hex')],
    ['sha1', 'Hash SHA-1 dari teks', (t) => crypto.createHash('sha1').update(t).digest('hex')],
    ['sha256', 'Hash SHA-256 dari teks', (t) => crypto.createHash('sha256').update(t).digest('hex')],
    ['sha512', 'Hash SHA-512 dari teks', (t) => crypto.createHash('sha512').update(t).digest('hex')],
    ['dectobin', 'Angka Desimal ke Biner', (t) => Number(t).toString(2)],
    ['bintodec', 'Angka Biner ke Desimal', (t) => String(parseInt(t, 2))],
    ['dectohex', 'Angka Desimal ke Hex', (t) => Number(t).toString(16).toUpperCase()],
    ['hextodec', 'Angka Hex ke Desimal', (t) => String(parseInt(t, 16))],
    ['dectooct', 'Angka Desimal ke Oktal', (t) => Number(t).toString(8)],
  ];
  for (const [n, d, fn] of encTools) {
    tl(n, d, async (ctx) => {
      const t = ctx.text || ctx.getQuotedText();
      if (!t) return ctx.reply(`Contoh: ${ctx.prefix}${n} halo`);
      return ctx.reply(`🔐 *${d}*\n${fn(t)}`);
    });
  }

  tl('qr', 'Buat gambar QR Code dari teks/link', async (ctx) => {
    const t = ctx.text || ctx.getQuotedText();
    if (!t) return ctx.reply(`Contoh: ${ctx.prefix}qr https://google.com`);
    const buf = await QRCode.toBuffer(t, { width: 420, margin: 2 });
    return ctx.replyImage(buf, `📱 QR Code untuk:\n${t}`);
  });

  tl('password', 'Buat password acak aman', async (ctx) => {
    const len = Math.min(64, Math.max(6, Number(ctx.text) || 14));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    const pw = Array.from(crypto.randomBytes(len), (b) => chars[b % chars.length]).join('');
    return ctx.reply(`🔑 Password (${len} karakter):\n\`${pw}\``);
  });

  tl('uuid', 'Buat UUID v4 acak', async (ctx) => ctx.reply(`🆔 \`${crypto.randomUUID()}\``));
  tl('pin', 'Buat PIN acak 6 digit', async (ctx) => ctx.reply(`🔢 PIN: \`${crypto.randomInt(100000, 999999)}\``));
  tl('otp', 'Buat kode OTP 4 digit', async (ctx) => ctx.reply(`📩 OTP: \`${crypto.randomInt(1000, 9999)}\``));
  tl('hexcolor', 'Acak kode warna HEX', async (ctx) => ctx.reply(`🎨 Warna: *#${crypto.randomBytes(3).toString('hex').toUpperCase()}*`));
  tl('randnum', 'Acak angka (min max)', async (ctx) => {
    const [a = 1, b = 100] = ctx.args.map(Number);
    return ctx.reply(`🎲 Angka acak (${a}-${b}): *${Math.floor(Math.random() * (b - a + 1)) + a}*`);
  });
  tl('shuffle', 'Acak urutan item (pisah spasi)', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}shuffle apel mangga jeruk`);
    return ctx.reply(ctx.args.sort(() => Math.random() - 0.5).join(' • '));
  });
  tl('jwtdecode', 'Lihat isi payload token JWT', async (ctx) => {
    const parts = ctx.text.split('.');
    if (parts.length < 2) return ctx.reply('Format JWT tidak valid.');
    return ctx.reply('```' + Buffer.from(parts[1], 'base64url').toString('utf8') + '```');
  });
  tl('jsonpretty', 'Rapikan teks JSON', async (ctx) => ctx.reply('```' + JSON.stringify(JSON.parse(ctx.text || ctx.getQuotedText()), null, 2) + '```'));

  // 4. ALAT TEKS (40)
  const textTools = [
    ['countchar', 'Hitung jumlah karakter', (t) => `Karakter: *${t.length}* (tanpa spasi: *${t.replace(/\s/g, '').length}*)`],
    ['countword', 'Hitung jumlah kata', (t) => `Jumlah kata: *${t.trim().split(/\s+/).filter(Boolean).length}*`],
    ['countline', 'Hitung jumlah baris', (t) => `Jumlah baris: *${t.split(/\r?\n/).length}*`],
    ['slugify', 'Ubah teks jadi slug URL', (t) => t.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-')],
    ['camelcase', 'Ubah teks jadi camelCase', (t) => t.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase())],
    ['snakecase', 'Ubah teks jadi snake_case', (t) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_')],
    ['kebabcase', 'Ubah teks jadi kebab-case', (t) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')],
    ['pascalcase', 'Ubah teks jadi PascalCase', (t) => t.toLowerCase().replace(/(^|[^a-z0-9]+)(.)/g, (_, __, c) => c.toUpperCase())],
    ['constcase', 'Ubah teks jadi CONSTANT_CASE', (t) => t.toUpperCase().trim().replace(/[^A-Z0-9]+/g, '_')],
    ['trim', 'Hapus spasi berlebih', (t) => t.replace(/\s+/g, ' ').trim()],
    ['nospace', 'Hapus semua spasi', (t) => t.replace(/\s+/g, '')],
    ['sortwords', 'Urutkan kata A-Z', (t) => t.split(/\s+/).sort().join(' ')],
    ['sortlines', 'Urutkan baris A-Z', (t) => t.split(/\r?\n/).sort().join('\n')],
    ['dedupwords', 'Hapus kata duplikat', (t) => [...new Set(t.split(/\s+/))].join(' ')],
    ['deduplines', 'Hapus baris duplikat', (t) => [...new Set(t.split(/\r?\n/))].join('\n')],
    ['extractnum', 'Ambil semua angka dari teks', (t) => (t.match(/\d+/g) || []).join(', ') || '-'],
    ['extracturl', 'Ambil semua link dari teks', (t) => (t.match(/https?:\/\/[^\s]+/g) || []).join('\n') || '-'],
    ['extractemail', 'Ambil semua email dari teks', (t) => (t.match(/[\w.-]+@[\w.-]+\.\w+/g) || []).join('\n') || '-'],
    ['extracttag', 'Ambil semua #hashtag dari teks', (t) => (t.match(/#\w+/g) || []).join(' ') || '-'],
    ['removenum', 'Hapus semua angka dari teks', (t) => t.replace(/\d+/g, '')],
    ['removepunct', 'Hapus tanda baca', (t) => t.replace(/[^\w\s]/g, '')],
    ['swapcase', 'Tukar huruf besar & kecil', (t) => [...t].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('')],
    ['firstword', 'Ambil kata pertama', (t) => t.trim().split(/\s+/)[0] || ''],
    ['lastword', 'Ambil kata terakhir', (t) => { const w = t.trim().split(/\s+/); return w[w.length - 1] || ''; }],
    ['palindrome', 'Cek apakah teks palindrom', (t) => { const c = t.toLowerCase().replace(/[^a-z0-9]/g, ''); return c === [...c].reverse().join('') ? '✅ YA, Palindrom!' : '❌ Bukan palindrom.'; }],
    ['repeat2', 'Ulang teks 2 kali', (t) => `${t}\n${t}`],
    ['repeat3', 'Ulang teks 3 kali', (t) => `${t}\n${t}\n${t}`],
    ['repeat5', 'Ulang teks 5 kali', (t) => Array(5).fill(t).join('\n')],
    ['wrapquote', 'Beri tanda > kutipan WA', (t) => t.split(/\r?\n/).map((l) => `> ${l}`).join('\n')],
    ['wrapcode', 'Bungkus teks jadi blok kode', (t) => '```' + t + '```'],
    ['wrapmono', 'Bungkus teks monospace', (t) => '`' + t + '`'],
    ['bulletlist', 'Ubah baris jadi bullet list', (t) => t.split(/\r?\n/).map((l) => `• ${l}`).join('\n')],
    ['numberlist', 'Ubah baris jadi daftar angka', (t) => t.split(/\r?\n/).map((l, i) => `${i + 1}. ${l}`).join('\n')],
    ['csvtoline', 'Ubah koma jadi baris baru', (t) => t.split(',').map((s) => s.trim()).join('\n')],
    ['linetocsv', 'Ubah baris jadi pisah koma', (t) => t.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join(', ')],
    ['sentence', 'Ubah ke format kalimat rapi', (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()],
    ['vowelcount', 'Hitung jumlah huruf vokal', (t) => `Vokal: *${(t.match(/[aiueoAIUEO]/g) || []).length}*`],
    ['consonantcount', 'Hitung jumlah huruf konsonan', (t) => `Konsonan: *${(t.match(/[bcdfghjklmnpqrstvwxyz]/gi) || []).length}*`],
    ['longestword', 'Cari kata terpanjang di teks', (t) => t.split(/\s+/).reduce((a, b) => (b.length > a.length ? b : a), '')],
    ['readtime', 'Estimasi waktu baca teks', (t) => `Estimasi baca: *${Math.max(1, Math.ceil(t.trim().split(/\s+/).length / 200))} menit*`],
  ];
  for (const [n, d, fn] of textTools) {
    tl(n, d, async (ctx) => {
      const t = ctx.text || ctx.getQuotedText();
      if (!t) return ctx.reply(`Contoh: ${ctx.prefix}${n} Halo Dunia`);
      return ctx.reply(fn(t));
    });
  }

  // 5. WAKTU, KESEHATAN, KEUANGAN & GEOMETRI (60 perintah -> total tepat 220!)
  const zones = [
    ['wib', 'Waktu Jakarta (WIB)', 'Asia/Jakarta'],
    ['wita', 'Waktu Makassar/Bali (WITA)', 'Asia/Makassar'],
    ['wit', 'Waktu Jayapura (WIT)', 'Asia/Jayapura'],
    ['tokyo', 'Waktu Tokyo (JST)', 'Asia/Tokyo'],
    ['seoul', 'Waktu Seoul (KST)', 'Asia/Seoul'],
    ['sgtime', 'Waktu Singapura (SGT)', 'Asia/Singapore'],
    ['london', 'Waktu London (UK)', 'Europe/London'],
    ['paris', 'Waktu Paris (CET)', 'Europe/Paris'],
    ['dubai', 'Waktu Dubai (GST)', 'Asia/Dubai'],
    ['riyadh', 'Waktu Riyadh (AST)', 'Asia/Riyadh'],
    ['nyc', 'Waktu New York (EST)', 'America/New_York'],
    ['la', 'Waktu Los Angeles (PST)', 'America/Los_Angeles'],
    ['sydney', 'Waktu Sydney (AEST)', 'Australia/Sydney'],
    ['utc', 'Waktu Universal (UTC)', 'UTC'],
  ];
  for (const [n, d, tz] of zones) {
    tl(n, d, async (ctx) => ctx.reply(`🕒 *${d}*\n${new Date().toLocaleString('id-ID', { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' })}`));
  }

  const extras = [
    ['hari', 'Cek nama hari sekarang', () => new Date().toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' })],
    ['tanggal', 'Cek tanggal lengkap hari ini', () => new Date().toLocaleDateString('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' })],
    ['timestamp', 'Ambil Unix Timestamp saat ini', () => `Unix Timestamp: \`${Math.floor(Date.now() / 1000)}\``],
    ['bmi', 'Hitung BMI (berat_kg tinggi_cm)', (ctx) => {
      const [w, h] = ctx.args.map(Number);
      if (!w || !h) return `Contoh: ${ctx.prefix}bmi 65 170`;
      const b = w / ((h / 100) ** 2);
      const st = b < 18.5 ? 'Kurus' : b < 25 ? 'Normal' : b < 30 ? 'Berlebih' : 'Obesitas';
      return `⚖️ BMI kamu: *${b.toFixed(1)}* (${st})`;
    }],
    ['bmr', 'Hitung BMR pria (bb tb umur)', (ctx) => {
      const [w, h, a] = ctx.args.map(Number);
      if (!w || !h || !a) return `Contoh: ${ctx.prefix}bmr 65 170 20`;
      return `🔥 Estimasi BMR: *${Math.round(10 * w + 6.25 * h - 5 * a + 5)} kkal/hari*`;
    }],
    ['air', 'Hitung kebutuhan air (kg)', (ctx) => {
      const w = Number(ctx.text);
      return w ? `💧 Kebutuhan air harian: *${(w * 0.035).toFixed(2)} liter/hari*` : `Contoh: ${ctx.prefix}air 60`;
    }],
    ['splitbill', 'Patungan tagihan (total orang)', (ctx) => {
      const [t, o] = ctx.args.map(Number);
      return t && o ? `🧾 Per orang: *Rp ${Math.ceil(t / o).toLocaleString('id-ID')}*` : `Contoh: ${ctx.prefix}splitbill 150000 3`;
    }],
    ['tip', 'Hitung tip restoran (total %tip)', (ctx) => {
      const [t, p = 10] = ctx.args.map(Number);
      return t ? `💵 Tip (${p}%): *Rp ${Math.round((t * p) / 100).toLocaleString('id-ID')}*\nTotal: *Rp ${Math.round(t + (t * p) / 100).toLocaleString('id-ID')}*` : `Contoh: ${ctx.prefix}tip 100000 10`;
    }],
    ['ppn', 'Hitung harga + PPN 11%', (ctx) => {
      const h = Number(ctx.text);
      return h ? `🧾 PPN 11%: Rp ${Math.round(h * 0.11).toLocaleString('id-ID')}\nTotal: *Rp ${Math.round(h * 1.11).toLocaleString('id-ID')}*` : `Contoh: ${ctx.prefix}ppn 100000`;
    }],
    ['cicilan', 'Simulasi cicilan flat (pinjaman %tahun bulan)', (ctx) => {
      const [p, r, m] = ctx.args.map(Number);
      if (!p || !r || !m) return `Contoh: ${ctx.prefix}cicilan 10000000 12 12`;
      const bungaTotal = p * (r / 100) * (m / 12);
      return `🏦 Cicilan/bulan: *Rp ${Math.round((p + bungaTotal) / m).toLocaleString('id-ID')}*`;
    }],
    ['luas_persegi', 'Hitung luas persegi (sisi)', (ctx) => { const s = Number(ctx.text); return s ? `Luas: *${s * s}*` : `Contoh: ${ctx.prefix}luas_persegi 8`; }],
    ['keliling_persegi', 'Keliling persegi (sisi)', (ctx) => { const s = Number(ctx.text); return s ? `Keliling: *${4 * s}*` : `Contoh: ${ctx.prefix}keliling_persegi 8`; }],
    ['luas_persegipjg', 'Luas persegi panjang (p l)', (ctx) => { const [p, l] = ctx.args.map(Number); return p && l ? `Luas: *${p * l}*` : `Contoh: ${ctx.prefix}luas_persegipjg 10 5`; }],
    ['luas_segitiga', 'Luas segitiga (alas tinggi)', (ctx) => { const [a, t] = ctx.args.map(Number); return a && t ? `Luas: *${0.5 * a * t}*` : `Contoh: ${ctx.prefix}luas_segitiga 10 6`; }],
    ['luas_lingkaran', 'Luas lingkaran (radius)', (ctx) => { const r = Number(ctx.text); return r ? `Luas: *${(Math.PI * r * r).toFixed(2)}*` : `Contoh: ${ctx.prefix}luas_lingkaran 7`; }],
    ['keliling_lingkaran', 'Keliling lingkaran (radius)', (ctx) => { const r = Number(ctx.text); return r ? `Keliling: *${(2 * Math.PI * r).toFixed(2)}*` : `Contoh: ${ctx.prefix}keliling_lingkaran 7`; }],
    ['vol_kubus', 'Volume kubus (sisi)', (ctx) => { const s = Number(ctx.text); return s ? `Volume: *${s ** 3}*` : `Contoh: ${ctx.prefix}vol_kubus 5`; }],
    ['vol_balok', 'Volume balok (p l t)', (ctx) => { const [p, l, t] = ctx.args.map(Number); return p && l && t ? `Volume: *${p * l * t}*` : `Contoh: ${ctx.prefix}vol_balok 4 5 6`; }],
    ['vol_tabung', 'Volume tabung (r t)', (ctx) => { const [r, t] = ctx.args.map(Number); return r && t ? `Volume: *${(Math.PI * r * r * t).toFixed(2)}*` : `Contoh: ${ctx.prefix}vol_tabung 7 10`; }],
    ['vol_bola', 'Volume bola (radius)', (ctx) => { const r = Number(ctx.text); return r ? `Volume: *${((4 / 3) * Math.PI * r ** 3).toFixed(2)}*` : `Contoh: ${ctx.prefix}vol_bola 7`; }],
    ['pythagoras', 'Sisi miring segitiga (a b)', (ctx) => { const [a, b] = ctx.args.map(Number); return a && b ? `Sisi miring: *${Math.hypot(a, b).toFixed(4)}*` : `Contoh: ${ctx.prefix}pythagoras 3 4`; }],
    ['umur', 'Hitung umur dari tahun lahir', (ctx) => { const y = Number(ctx.text); return y ? `Umur kamu sekitar: *${new Date().getFullYear() - y} tahun*` : `Contoh: ${ctx.prefix}umur 2008`; }],
    ['kabisat', 'Cek apakah tahun kabisat', (ctx) => { const y = Number(ctx.text) || new Date().getFullYear(); return ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? `✅ Tahun ${y} adalah *Kabisat*` : `❌ Tahun ${y} bukan kabisat`; }],
    ['waclick', 'Buat link chat WhatsApp cepat', (ctx) => { const n = ctx.text.replace(/\D/g, ''); return n ? `https://wa.me/${n}` : `Contoh: ${ctx.prefix}waclick 6281234567890`; }],
    ['mailto', 'Buat format link email mailto', (ctx) => ctx.text ? `mailto:${ctx.text.trim()}` : `Contoh: ${ctx.prefix}mailto halo@email.com`],
    ['lorem', 'Buat teks contoh Lorem Ipsum', () => 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'],
    ['id_bulan', 'Nama bulan sekarang', () => new Date().toLocaleDateString('id-ID', { month: 'long', timeZone: 'Asia/Jakarta' })],
    ['tahun', 'Cek tahun saat ini', () => `Tahun sekarang: *${new Date().getFullYear()}*`],
    ['hari_tahun', 'Hari ke berapa tahun ini', () => { const n = new Date(); const s = new Date(n.getFullYear(), 0, 0); return `Hari ke-*${Math.floor((n - s) / 86400000)}* tahun ${n.getFullYear()}`; }],
    ['sisatahun', 'Sisa hari sampai Tahun Baru', () => { const n = new Date(); const e = new Date(n.getFullYear() + 1, 0, 1); return `Sisa *${Math.ceil((e - n) / 86400000)} hari* lagi ke Tahun Baru!`; }],
    ['ohm_v', 'Hukum Ohm: Tegangan V = I * R', (ctx) => { const [i, r] = ctx.args.map(Number); return i && r ? `Tegangan V = *${i * r} Volt*` : `Contoh: ${ctx.prefix}ohm_v 2 5`; }],
    ['ohm_i', 'Hukum Ohm: Arus I = V / R', (ctx) => { const [v, r] = ctx.args.map(Number); return v && r ? `Arus I = *${(v / r).toFixed(3)} Ampere*` : `Contoh: ${ctx.prefix}ohm_i 12 4`; }],
    ['ohm_r', 'Hukum Ohm: Hambatan R = V / I', (ctx) => { const [v, i] = ctx.args.map(Number); return v && i ? `Hambatan R = *${(v / i).toFixed(3)} Ohm*` : `Contoh: ${ctx.prefix}ohm_r 12 2`; }],
    ['watt', 'Hitung daya listrik P = V * I', (ctx) => { const [v, i] = ctx.args.map(Number); return v && i ? `Daya = *${v * i} Watt*` : `Contoh: ${ctx.prefix}watt 220 2`; }],
    ['kecepatan', 'Hitung kecepatan (jarak waktu)', (ctx) => { const [s, t] = ctx.args.map(Number); return s && t ? `Kecepatan = *${(s / t).toFixed(2)}*` : `Contoh: ${ctx.prefix}kecepatan 120 2`; }],
    ['jarak', 'Hitung jarak (kecepatan waktu)', (ctx) => { const [v, t] = ctx.args.map(Number); return v && t ? `Jarak = *${v * t}*` : `Contoh: ${ctx.prefix}jarak 60 2`; }],
    ['waktu_tempuh', 'Hitung waktu (jarak kecepatan)', (ctx) => { const [s, v] = ctx.args.map(Number); return s && v ? `Waktu = *${(s / v).toFixed(2)}*` : `Contoh: ${ctx.prefix}waktu_tempuh 120 60`; }],
    ['densitas', 'Massa jenis rho = m / V', (ctx) => { const [m, v] = ctx.args.map(Number); return m && v ? `Densitas = *${(m / v).toFixed(3)}*` : `Contoh: ${ctx.prefix}densitas 500 2`; }],
    ['energy_kinetik', 'Energi kinetik (m v)', (ctx) => { const [m, v] = ctx.args.map(Number); return m && v ? `Ek = *${0.5 * m * v * v} Joule*` : `Contoh: ${ctx.prefix}energy_kinetik 4 10`; }],
    ['energy_potensial', 'Energi potensial (m h)', (ctx) => { const [m, h] = ctx.args.map(Number); return m && h ? `Ep = *${(m * 9.81 * h).toFixed(2)} Joule*` : `Contoh: ${ctx.prefix}energy_potensial 5 10`; }],
    ['bunga_sederhana', 'Bunga sederhana (modal % tahun)', (ctx) => { const [p, r, t] = ctx.args.map(Number); return p && r && t ? `Bunga: *Rp ${Math.round(p * (r/100) * t).toLocaleString('id-ID')}*` : `Contoh: ${ctx.prefix}bunga_sederhana 1000000 5 2`; }],
    ['profit', 'Hitung untung jualan (modal jual)', (ctx) => { const [m, j] = ctx.args.map(Number); return m && j ? `Untung: *Rp ${(j - m).toLocaleString('id-ID')}* (${(((j - m)/m)*100).toFixed(1)}%)` : `Contoh: ${ctx.prefix}profit 50000 75000`; }],
    ['mark_up', 'Harga jual dari modal & margin%', (ctx) => { const [m, p] = ctx.args.map(Number); return m && p ? `Harga jual: *Rp ${Math.round(m * (1 + p/100)).toLocaleString('id-ID')}*` : `Contoh: ${ctx.prefix}mark_up 50000 20`; }],
    ['ratio', 'Sederhanakan rasio (a b)', (ctx) => { const [a, b] = ctx.args.map(Number); if (!a || !b) return `Contoh: ${ctx.prefix}ratio 1920 1080`; const d = gcd(a, b); return `Rasio: *${a / d}:${b / d}*`; }],
    ['dpi_px', 'Estimasi ukuran cetak (px dpi)', (ctx) => { const [px, dpi = 300] = ctx.args.map(Number); return px ? `${px}px @${dpi}dpi = *${((px / dpi) * 2.54).toFixed(2)} cm*` : `Contoh: ${ctx.prefix}dpi_px 1080 300`; }],
    ['hex2rgb', 'Konversi warna HEX ke RGB', (ctx) => { const h = ctx.text.replace('#', ''); if (!/^[0-9a-fA-F]{6}$/.test(h)) return `Contoh: ${ctx.prefix}hex2rgb #ff5733`; return `RGB(${parseInt(h.slice(0,2),16)}, ${parseInt(h.slice(2,4),16)}, ${parseInt(h.slice(4,6),16)})`; }],
  ];

  for (const [n, d, fn] of extras) {
    tl(n, d, async (ctx) => ctx.reply(fn(ctx)));
  }

  for (const n of ['qr', 'jwtdecode', 'jsonpretty', 'cicilan', 'sha512']) {
    const c = registry.get(n);
    if (c) c.tier = 'premium';
  }

};
