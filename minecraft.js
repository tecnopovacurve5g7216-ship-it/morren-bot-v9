const axios = require('axios');

module.exports = function registerMinecraft(registry) {
  const CAT = 'MINECRAFT';
  const mc = (name, desc, run) => registry.register({ name, category: CAT, desc, run });

  // 1. Live API & Skin (10)
  mc('mcstatus', 'Cek status server Minecraft Java', async (ctx) => {
    const ip = ctx.text.trim() || 'play.hypixel.net';
    const { data } = await axios.get(`https://api.mcsrvstat.us/3/${encodeURIComponent(ip)}`, { timeout: 10000 });
    if (!data.online) return ctx.reply(`🔴 Server *${ip}* sedang *OFFLINE* atau tidak ditemukan.`);
    const motd = data.motd?.clean?.join(' ') || '-';
    return ctx.reply(
      `🟢 *Server Minecraft Online*\n• IP: *${ip}*\n• Pemain: *${data.players?.online || 0} / ${data.players?.max || 0}*\n• Versi: *${data.version || '-'}*\n• MOTD: ${motd}`
    );
  });

  mc('mcbedrock', 'Cek status server MC Bedrock', async (ctx) => {
    const ip = ctx.text.trim() || 'play.lbsg.net';
    const { data } = await axios.get(`https://api.mcsrvstat.us/bedrock/3/${encodeURIComponent(ip)}`, { timeout: 10000 });
    if (!data.online) return ctx.reply(`🔴 Server Bedrock *${ip}* offline.`);
    return ctx.reply(`🟢 *Bedrock Online*\n• IP: *${ip}*\n• Pemain: *${data.players?.online || 0}/${data.players?.max || 0}*\n• Versi: *${data.version || '-'}*`);
  });

  mc('mcskin', 'Ambil skin pemain Minecraft', async (ctx) => {
    const u = ctx.text.trim() || 'Notch';
    const res = await axios.get(`https://mc-heads.net/body/${encodeURIComponent(u)}/256`, { responseType: 'arraybuffer', timeout: 10000 });
    return ctx.replyImage(Buffer.from(res.data), `🧍 Skin Minecraft: *${u}*`);
  });

  mc('mchead', 'Ambil kepala skin Minecraft', async (ctx) => {
    const u = ctx.text.trim() || 'Notch';
    const res = await axios.get(`https://mc-heads.net/avatar/${encodeURIComponent(u)}/256`, { responseType: 'arraybuffer', timeout: 10000 });
    return ctx.replyImage(Buffer.from(res.data), `🙂 Avatar Minecraft: *${u}*`);
  });

  mc('mchead3d', 'Ambil kepala 3D skin Minecraft', async (ctx) => {
    const u = ctx.text.trim() || 'Notch';
    const res = await axios.get(`https://mc-heads.net/head/${encodeURIComponent(u)}/256`, { responseType: 'arraybuffer', timeout: 10000 });
    return ctx.replyImage(Buffer.from(res.data), `🧊 Head 3D: *${u}*`);
  });

  mc('mccombo', 'Ambil tampilan skin combo MC', async (ctx) => {
    const u = ctx.text.trim() || 'Notch';
    const res = await axios.get(`https://mc-heads.net/combo/${encodeURIComponent(u)}/256`, { responseType: 'arraybuffer', timeout: 10000 });
    return ctx.replyImage(Buffer.from(res.data), `🎮 Combo Skin: *${u}*`);
  });

  mc('mcuuid', 'Cek UUID resmi akun MC Java', async (ctx) => {
    const u = ctx.text.trim();
    if (!u) return ctx.reply(`Contoh: ${ctx.prefix}mcuuid Dream`);
    const { data } = await axios.get(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(u)}`, { timeout: 10000 });
    return ctx.reply(`🆔 *${data.name}*\n• UUID: \`${data.id}\``);
  });

  mc('mcskindl', 'Link download file PNG skin MC', async (ctx) => {
    const u = ctx.text.trim() || 'Notch';
    return ctx.reply(`📥 Download skin *${u}*:\nhttps://mc-heads.net/download/${encodeURIComponent(u)}`);
  });

  mc('mcservericon', 'Ambil ikon server Minecraft', async (ctx) => {
    const ip = ctx.text.trim() || 'play.hypixel.net';
    const res = await axios.get(`https://api.mcsrvstat.us/icon/${encodeURIComponent(ip)}`, { responseType: 'arraybuffer', timeout: 10000 });
    return ctx.replyImage(Buffer.from(res.data), `🖼️ Ikon server: *${ip}*`);
  });

  mc('mcapiref', 'Cek IP server populer MC', async (ctx) =>
    ctx.reply(
      `🌍 *Server MC Populer*\n• Hypixel: \`play.hypixel.net\`\n• CubeCraft: \`play.cubecraft.net\`\n• Mineplex (Java): \`us.mineplex.com\`\n• Lifeboat (Bedrock): \`play.lbsg.net\`\nCek status: ${ctx.prefix}mcstatus <ip>`
    )
  );

  // 2. Kalkulator Minecraft (15)
  mc('tonether', 'Hitung koordinat Overworld -> Nether', async (ctx) => {
    const [x, z] = ctx.args.map(Number);
    if (isNaN(x) || isNaN(z)) return ctx.reply(`Contoh: ${ctx.prefix}tonether 800 -400`);
    return ctx.reply(`🔥 Koordinat Nether:\n• X: *${Math.round(x / 8)}*\n• Z: *${Math.round(z / 8)}*`);
  });

  mc('tooverworld', 'Hitung koordinat Nether -> Overworld', async (ctx) => {
    const [x, z] = ctx.args.map(Number);
    if (isNaN(x) || isNaN(z)) return ctx.reply(`Contoh: ${ctx.prefix}tooverworld 100 -50`);
    return ctx.reply(`🌿 Koordinat Overworld:\n• X: *${Math.round(x * 8)}*\n• Z: *${Math.round(z * 8)}*`);
  });

  mc('mcchunk', 'Hitung koordinat Chunk dari X Z', async (ctx) => {
    const [x, z] = ctx.args.map(Number);
    if (isNaN(x) || isNaN(z)) return ctx.reply(`Contoh: ${ctx.prefix}mcchunk 120 -64`);
    return ctx.reply(`🧱 Chunk: *(${Math.floor(x / 16)}, ${Math.floor(z / 16)})* | Region: *(${Math.floor(x / 512)}, ${Math.floor(z / 512)})*`);
  });

  mc('mctick', 'Konversi tick MC ke detik', async (ctx) => {
    const t = Number(ctx.text);
    if (isNaN(t)) return ctx.reply(`Contoh: ${ctx.prefix}mctick 24000`);
    return ctx.reply(`⏱️ *${t} tick* = *${(t / 20).toFixed(2)} detik* (${(t / 1200).toFixed(2)} menit)`);
  });

  mc('sectotick', 'Konversi detik ke tick Minecraft', async (ctx) => {
    const s = Number(ctx.text);
    if (isNaN(s)) return ctx.reply(`Contoh: ${ctx.prefix}sectotick 60`);
    return ctx.reply(`⏱️ *${s} detik* = *${Math.round(s * 20)} tick*`);
  });

  mc('mcstack', 'Hitung jumlah item ke Stack (64)', async (ctx) => {
    const n = Number(ctx.text);
    if (isNaN(n) || n < 0) return ctx.reply(`Contoh: ${ctx.prefix}mcstack 300`);
    return ctx.reply(`📦 *${n} item* = *${Math.floor(n / 64)} stack* + *${n % 64} sisa* (${(n / 1728).toFixed(2)} shulker box)`);
  });

  mc('stacktoitem', 'Hitung Stack ke jumlah item', async (ctx) => {
    const st = Number(ctx.text);
    if (isNaN(st)) return ctx.reply(`Contoh: ${ctx.prefix}stacktoitem 12`);
    return ctx.reply(`📦 *${st} stack* = *${st * 64} item*`);
  });

  mc('mcdist', 'Jarak antara 2 koordinat X1 Z1 X2 Z2', async (ctx) => {
    const [x1, z1, x2, z2] = ctx.args.map(Number);
    if ([x1, z1, x2, z2].some(isNaN)) return ctx.reply(`Contoh: ${ctx.prefix}mcdist 0 0 100 200`);
    const d = Math.hypot(x2 - x1, z2 - z1);
    return ctx.reply(`📏 Jarak lurus: *${d.toFixed(1)} blok* (Nether: ~${(d / 8).toFixed(1)} blok)`);
  });

  mc('mcdaytime', 'Konversi tick waktu ke jam MC', async (ctx) => {
    const t = ((Number(ctx.text) || 0) % 24000 + 24000) % 24000;
    const hour = Math.floor((t / 1000 + 6) % 24);
    const min = Math.floor(((t % 1000) / 1000) * 60);
    return ctx.reply(`☀️ Tick *${t}* = *${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}* (MC Time)`);
  });

  mc('mccircle', 'Hitung estimasi blok bikin lingkaran', async (ctx) => {
    const r = Number(ctx.text);
    if (isNaN(r) || r < 1) return ctx.reply(`Contoh: ${ctx.prefix}mccircle 10`);
    return ctx.reply(`⭕ Lingkaran radius *${r}* butuh sekitar *${Math.round(2 * Math.PI * r)} blok* untuk keliling dan *${Math.round(Math.PI * r * r)} blok* untuk lantai.`);
  });

  mc('mcsphere', 'Hitung estimasi blok bola hollow/solid', async (ctx) => {
    const r = Number(ctx.text);
    if (isNaN(r) || r < 1) return ctx.reply(`Contoh: ${ctx.prefix}mcsphere 8`);
    return ctx.reply(`🌐 Bola radius *${r}*: Solid ~*${Math.round((4 / 3) * Math.PI * r ** 3)} blok*, Hollow ~*${Math.round(4 * Math.PI * r ** 2)} blok*.`);
  });

  mc('mcbeacon', 'Total blok pyramid Beacon (level 1-4)', async (ctx) => {
    const lv = Math.min(4, Math.max(1, Number(ctx.text) || 4));
    const totals = { 1: 9, 2: 34, 3: 83, 4: 164 };
    const ingots = totals[lv] * 9;
    return ctx.reply(`💎 Beacon Level *${lv}*: butuh *${totals[lv]} blok* (*${ingots} ingot/emerald*).`);
  });

  mc('mcxp', 'Hitung total XP menuju level tertentu', async (ctx) => {
    const l = Number(ctx.text);
    if (isNaN(l) || l < 0) return ctx.reply(`Contoh: ${ctx.prefix}mcxp 30`);
    const xp = l <= 16 ? l * l + 6 * l : l <= 31 ? 2.5 * l * l - 40.5 * l + 360 : 4.5 * l * l - 162.5 * l + 2220;
    return ctx.reply(`✨ Untuk mencapai *Level ${l}* butuh *${Math.round(xp)} XP*.`);
  });

  mc('mcportal', 'Hitung blok Obsidian portal Nether', async (ctx) => {
    const [w = 4, h = 5] = ctx.args.map(Number);
    const full = 2 * w + 2 * (h - 2);
    const cheap = full - 4;
    return ctx.reply(`🟣 Portal ukuran *${w}x${h}*: *${full} obsidian* (tanpa sudut: *${cheap} obsidian*).`);
  });

  mc('mcfarmland', 'Jangkauan air ke Farmland', async (ctx) =>
    ctx.reply(`💧 1 blok air menghidrasi farmland *4 blok* ke semua arah (total area *9x9 = 80 blok tanam*!).`)
  );

  // 3. Database Crafting, Enchant, Potion, Biome, Mob & Guide (95 perintah agar total 120!)
  const guideEntries = [
    // Crafting (25)
    ['craft_pickaxe', 'Resep Pickaxe', '3 material (kayu/batu/iron/diamond) di baris atas + 2 stick di tengah ke bawah.'],
    ['craft_sword', 'Resep Sword', '2 material vertikal di atas + 1 stick di bawah.'],
    ['craft_axe', 'Resep Axe', '3 material bentuk L terbalik di kiri/kanan atas + 2 stick di tengah.'],
    ['craft_shovel', 'Resep Shovel', '1 material di atas + 2 stick vertikal di bawahnya.'],
    ['craft_hoe', 'Resep Hoe', '2 material di baris atas + 2 stick vertikal di tengah.'],
    ['craft_helmet', 'Resep Helmet', '5 material membentuk huruf U terbalik (baris atas + kiri/kanan tengah).'],
    ['craft_chestplate', 'Resep Chestplate', '8 material (semua slot kecuali tengah atas).'],
    ['craft_leggings', 'Resep Leggings', '7 material (semua slot kecuali tengah dan tengah bawah).'],
    ['craft_boots', 'Resep Boots', '4 material (2 kiri + 2 kanan bawah).'],
    ['craft_shield', 'Resep Shield', '6 planks (bentuk Y) + 1 iron ingot di tengah atas.'],
    ['craft_bow', 'Resep Bow', '3 stick membentuk lengkung + 3 string vertikal di samping.'],
    ['craft_crossbow', 'Resep Crossbow', '3 stick + 2 string + 1 iron ingot + 1 tripwire hook.'],
    ['craft_furnace', 'Resep Furnace', '8 cobblestone mengelilingi slot tengah kosong.'],
    ['craft_chest', 'Resep Chest', '8 wooden planks mengelilingi slot tengah kosong.'],
    ['craft_bed', 'Resep Bed', '3 wool (baris tengah) + 3 planks (baris bawah).'],
    ['craft_tnt', 'Resep TNT', '5 gunpowder (pola X) + 4 sand (pola +).'],
    ['craft_hopper', 'Resep Hopper', '5 iron ingot (pola V) + 1 chest di tengah.'],
    ['craft_piston', 'Resep Piston', '3 planks atas + 4 cobble samping + 1 iron tengah + 1 redstone bawah.'],
    ['craft_sticky', 'Resep Sticky Piston', '1 piston + 1 slimeball.'],
    ['craft_observer', 'Resep Observer', '6 cobble (atas & bawah) + 2 redstone + 1 nether quartz.'],
    ['craft_enchanttable', 'Resep Enchanting Table', '1 book atas + 2 diamond tengah samping + 4 obsidian bawah.'],
    ['craft_anvil', 'Resep Anvil', '3 iron block (baris atas) + 4 iron ingot (T terbalik).'],
    ['craft_beacon', 'Resep Beacon', '5 glass + 1 nether star di tengah + 3 obsidian di bawah.'],
    ['craft_elytra', 'Info perbaikan Elytra', 'Elytra tidak bisa di-craft; ditemukan di End Ship & diperbaiki pakai Phantom Membrane.'],
    ['craft_brewing', 'Resep Brewing Stand', '1 blaze rod di tengah + 3 cobblestone di baris bawah.'],

    // Enchantments (20)
    ['ench_sharpness', 'Info enchant Sharpness', 'Max Lv.5 — Meningkatkan damage semua serangan melee (pedang/kapak).'],
    ['ench_smite', 'Info enchant Smite', 'Max Lv.5 — Extra damage besar ke undead (Zombie, Skeleton, Wither).'],
    ['ench_boa', 'Info enchant Bane of Arthropods', 'Max Lv.5 — Extra damage + slowness ke laba-laba, silverfish, dll.'],
    ['ench_looting', 'Info enchant Looting', 'Max Lv.3 — Memperbanyak drop item dan peluang drop langka dari mob.'],
    ['ench_unbreaking', 'Info enchant Unbreaking', 'Max Lv.3 — Memperlama daya tahan semua tool, armor, dan elytra.'],
    ['ench_mending', 'Info enchant Mending', 'Max Lv.1 — Memperbaiki item otomatis memakai XP orb (hanya dari loot/villager).'],
    ['ench_efficiency', 'Info enchant Efficiency', 'Max Lv.5 — Mempercepat kecepatan menambang & memotong blok.'],
    ['ench_fortune', 'Info enchant Fortune', 'Max Lv.3 — Memperbanyak drop ore (Diamond, Emerald, Coal, Redstone).'],
    ['ench_silktouch', 'Info enchant Silk Touch', 'Max Lv.1 — Menambang blok persis bentuk aslinya (Grass, Glass, Ore, Ice).'],
    ['ench_protection', 'Info enchant Protection', 'Max Lv.4 — Mengurangi hampir semua jenis damage di armor.'],
    ['ench_feather', 'Info enchant Feather Falling', 'Max Lv.4 — Mengurangi fall damage (wajib di boots!).'],
    ['ench_fireaspect', 'Info enchant Fire Aspect', 'Max Lv.2 — Membakar target & otomatis memasak daging mob.'],
    ['ench_knockback', 'Info enchant Knockback', 'Max Lv.2 — Mendorong musuh lebih jauh saat dipukul.'],
    ['ench_power', 'Info enchant Power', 'Max Lv.5 — Meningkatkan damage panah pada Bow.'],
    ['ench_infinity', 'Info enchant Infinity', 'Max Lv.1 — Panah tidak habis selama punya minimal 1 arrow (tidak gabung Mending).'],
    ['ench_flame', 'Info enchant Flame', 'Max Lv.1 — Panah dari Bow menjadi panah api.'],
    ['ench_riptide', 'Info enchant Riptide', 'Max Lv.3 — Melontarkan pemain dengan Trident saat hujan atau di air.'],
    ['ench_channeling', 'Info enchant Channeling', 'Max Lv.1 — Memanggil petir saat badai menggunakan lemparan Trident.'],
    ['ench_depth', 'Info enchant Depth Strider', 'Max Lv.3 — Mempercepat berenang/berjalan di dalam air (boots).'],
    ['ench_frost', 'Info enchant Frost Walker', 'Max Lv.2 — Mengubah air di bawah kaki menjadi es sementara.'],

    // Potions (12)
    ['pot_speed', 'Resep Potion Swiftness', 'Awkward Potion + Sugar (+Redstone durasi / +Glowstone level II).'],
    ['pot_strength', 'Resep Potion Strength', 'Awkward Potion + Blaze Powder (+Glowstone jadi +260% damage).'],
    ['pot_healing', 'Resep Potion Healing', 'Awkward Potion + Glistering Melon Slice.'],
    ['pot_regen', 'Resep Potion Regeneration', 'Awkward Potion + Ghast Tear.'],
    ['pot_fireres', 'Resep Potion Fire Resistance', 'Awkward Potion + Magma Cream (wajib buat Nether!).'],
    ['pot_night', 'Resep Potion Night Vision', 'Awkward Potion + Golden Carrot.'],
    ['pot_invis', 'Resep Potion Invisibility', 'Night Vision Potion + Fermented Spider Eye.'],
    ['pot_water', 'Resep Potion Water Breathing', 'Awkward Potion + Pufferfish.'],
    ['pot_slowfall', 'Resep Potion Slow Falling', 'Awkward Potion + Phantom Membrane (anti jatuh di The End!).'],
    ['pot_jump', 'Resep Potion Leaping', 'Awkward Potion + Rabbit Foot.'],
    ['pot_weak', 'Resep Potion Weakness', 'Water Bottle + Fermented Spider Eye (untuk sembuhkan Zombie Villager!).'],
    ['pot_poison', 'Resep Potion Poison', 'Awkward Potion + Spider Eye.'],

    // Ore Heights & Biomes (18)
    ['ore_diamond', 'Y-Level terbaik Diamond', 'Optimal di Y = -58 atau -59 (rentang -64 s/d 16).'],
    ['ore_iron', 'Y-Level terbaik Iron', 'Optimal di Y = 16 dan puncak gunung tinggi Y = 232.'],
    ['ore_gold', 'Y-Level terbaik Gold', 'Optimal di Y = -16 (atau biome Badlands/Mesa sampai Y = 256).'],
    ['ore_emerald', 'Y-Level terbaik Emerald', 'Hanya di biome gunung tinggi (optimal Y = 236).'],
    ['ore_netherite', 'Y-Level terbaik Ancient Debris', 'Optimal di Nether Y = 15 (pakai TNT atau Bed mining!).'],
    ['ore_lapis', 'Y-Level terbaik Lapis Lazuli', 'Optimal di Y = 0 (rentang -64 s/d 64).'],
    ['ore_redstone', 'Y-Level terbaik Redstone', 'Optimal di Y = -59.'],
    ['ore_coal', 'Y-Level terbaik Coal', 'Optimal di Y = 96 dan puncak bukit tinggi.'],
    ['ore_copper', 'Y-Level terbaik Copper', 'Optimal di Y = 48 (paling banyak di Dripstone Caves).'],
    ['bio_cherry', 'Info biome Cherry Grove', 'Hutan sakura merah muda di dataran tinggi; banyak lebah & kayu cherry.'],
    ['bio_deepdark', 'Info biome Deep Dark', 'Di bawah Y = 0; berisi Ancient City, Sculk, dan bos Warden.'],
    ['bio_lush', 'Info biome Lush Caves', 'Gua hijau dengan glow berries, axolotl, clay, dan spore blossom.'],
    ['bio_mushroom', 'Info biome Mushroom Fields', 'Pulau jamur langka; tidak ada mob hostile yang spawn di permukaan!'],
    ['bio_badlands', 'Info biome Badlands', 'Gurun terracotta warna-warni; surga Gold Ore dan mineshaft permukaan.'],
    ['bio_bastion', 'Info struktur Bastion', 'Struktur Nether berisi Piglin Brute, emas, dan template Netherite Upgrade.'],
    ['bio_fortress', 'Info Nether Fortress', 'Tempat wajib cari Blaze Rod dan Wither Skeleton Skull.'],
    ['bio_endcity', 'Info End City', 'Kota di Outer End Islands; sumber Shulker Shell & Elytra.'],
    ['bio_trial', 'Info Trial Chambers', 'Struktur bawah tanah berisi Breeze, Trial Spawner, dan Heavy Core (Mace).'],

    // Mobs & Tips (20)
    ['mob_warden', 'Stats & tips Warden', 'HP: 500 (250 hati). Buta tapi peka suara — jongkok & bawa wool!'],
    ['mob_wither', 'Stats & tips Wither Boss', 'HP: 300 Java / 600 Bedrock. Panggil pakai 4 Soul Sand + 3 Wither Skull.'],
    ['mob_dragon', 'Stats & tips Ender Dragon', 'HP: 200. Hancurkan End Crystal dulu sebelum menyerang!'],
    ['mob_creeper', 'Tips lawan Creeper', 'Pukul sambil mundur atau tahan pakai Shield agar 0 damage ledakan.'],
    ['mob_enderman', 'Tips lawan Enderman', 'Jangan tatap matanya; sembunyi di atap setinggi 2 blok untuk aman.'],
    ['mob_villager', 'Tips breeding Villager', 'Siapkan minimal 3 bed, beri 3 roti / 12 wortel / 12 kentang per villager.'],
    ['mob_axolotl', 'Info makanan Axolotl', 'Axolotl hanya bisa di-breed pakai Bucket of Tropical Fish.'],
    ['mob_allay', 'Info duplikasi Allay', 'Beri Amethyst Shard saat Allay menari di dekat Jukebox yang menyala.'],
    ['mob_sniffer', 'Info cara dapat Sniffer', 'Sikat Suspicious Sand di Warm Ocean Ruins untuk dapat Sniffer Egg.'],
    ['mob_shulker', 'Tips farm Shulker', 'Drop Shulker Shell untuk bikin Shulker Box (backpack 27 slot).'],
    ['tip_speedbridge', 'Tips cepat Speedbridge', 'Gunakan ritme sneak-unsneak di tepi blok sambil tahan klik kanan.'],
    ['tip_watermlg', 'Tips Water Bucket MLG', 'Arahkan ke blok tepat di bawah kaki dan klik kanan sesaat sebelum mendarat.'],
    ['tip_trading', 'Tips diskon Villager', 'Sembuhkan Zombie Villager (Splash Weakness + Golden Apple) untuk diskon besar!'],
    ['tip_ironfarm', 'Syarat minimal Iron Farm', '3 villager + 3 bed + 1 zombie penakut + platform spawn air ke lava.'],
    ['tip_food', 'Makanan terbaik MC', 'Golden Carrot (saturasi tertinggi) & Steak / Cooked Porkchop (termudah).'],
    ['cmd_gamemode', 'Perintah MC: Gamemode', '`/gamemode survival` / `creative` / `adventure` / `spectator`'],
    ['cmd_locate', 'Perintah MC: Locate', '`/locate structure minecraft:ancient_city` untuk cari struktur.'],
    ['cmd_give', 'Perintah MC: Give', '`/give @p diamond 64` untuk memberi item.'],
    ['cmd_tp', 'Perintah MC: Teleport', '`/tp @p 0 100 0` untuk teleportasi ke koordinat.'],
    ['cmd_gamerule', 'Perintah MC: KeepInventory', '`/gamerule keepInventory true` agar barang tidak hilang saat mati.'],
  ];

  for (const [name, desc, content] of guideEntries) {
    mc(name, desc, async (ctx) => ctx.reply(`⛏️ *${desc}*\n${content}`));
  }

  // Fitur Minecraft live API dikunci untuk Premium (Rp 30.000)
  for (const n of ['mcstatus', 'mcbedrock', 'mcskin', 'mchead', 'mchead3d', 'mccombo', 'mcuuid', 'mcservericon']) {
    const c = registry.get(n);
    if (c) c.tier = 'premium';
  }

};
