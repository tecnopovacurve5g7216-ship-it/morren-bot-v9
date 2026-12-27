class CommandRegistry {
  constructor() {
    this.commands = new Map();
    this.aliases = new Map();
    this.ordered = [];
  }

  register({ name, category, desc, aliases = [], tier = null, ownerOnly = false, groupOnly = false, adminOnly = false, botAdminOnly = false, run }) {
    const key = name.toLowerCase();
    if (this.commands.has(key)) {
      throw new Error(`Duplicate command name detected: ${key}`);
    }
    const entry = {
      name: key,
      category,
      desc,
      aliases: aliases.map((a) => a.toLowerCase()),
      ownerOnly: ownerOnly || tier === 'owner',
      tier: tier || (ownerOnly ? 'owner' : 'free'),
      groupOnly,
      adminOnly,
      botAdminOnly,
      run,
    };
    this.commands.set(key, entry);
    this.ordered.push(entry);
    for (const alias of entry.aliases) {
      this.aliases.set(alias, key);
    }
  }

  get(name) {
    const key = name.toLowerCase();
    return this.commands.get(key) || this.commands.get(this.aliases.get(key)) || null;
  }

  getAll() {
    return this.ordered;
  }

  getByCategory(category) {
    return this.ordered.filter((c) => c.category === category);
  }

  search(query) {
    const q = query.toLowerCase().trim();
    if (!q) return [];
    return this.ordered.filter(
      (c) =>
        c.name.includes(q) ||
        c.desc.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.includes(q))
    );
  }

  countByCategory() {
    const counts = {};
    for (const c of this.ordered) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return counts;
  }
}

const registry = new CommandRegistry();

// Muat semua modul kategori (total tepat 700 perintah aktif)
require('./commands/main')(registry);
require('./commands/minecraft')(registry);
require('./commands/sticker_fun')(registry);
require('./commands/game')(registry);
require('./commands/tools')(registry);
require('./commands/group')(registry);
require('./commands/owner')(registry);
require('./commands/music')(registry);

module.exports = registry;
