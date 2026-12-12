import fs from 'node:fs';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

// Run in a separate Node process after mastery-demo.cjs. The optional argument
// is the path to a built preview's royale directory. No browser or accounts.
const app = resolve(process.argv[2] || '_preview/public/hero-showdown-test/royale');
const read = (f) => fs.readFileSync(f, 'utf8');
const demo = read(join(app, 'demo.js'));
assert(
  demo.includes('hr25-preview:') && !demo.includes('.supabase.co'),
  'Expected the disconnected mastery demo only.',
);
const tmp = fs.mkdtempSync(join(tmpdir(), 'mastery-coop-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const dir = tmp + '/release/';
fs.cpSync(join(app, 'release'), dir, { recursive: true });
fs.writeFileSync(join(tmp, 'demo.js'), demo);
// Expose the actual bundled multiplayer classes on a temporary copy,
// omitting only the UI startup code and the rendering surface.

const code = read(
  dir +
    fs
      .readdirSync(dir)
      .find(
        (n) =>
          read(dir + n).includes('// royale-v3-staging/gameplay/local-coop-app.mjs') &&
          n.startsWith('shared-'),
      ),
);
const module = code.slice(0, code.indexOf('// royale-v3-staging/gameplay/local-coop-app.mjs'));
fs.writeFileSync(
  dir + 'test-api.mjs',
  module + '\nexport {CloudProfile,LocalInput,LocalSession,PAD,isOffscreen};\n',
);
const storage = new Map();
const url = new URL('https://qa.invalid/hero-showdown-test/royale/local-coop/');
globalThis.localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
  removeItem: (k) => storage.delete(k),
};
globalThis.window = new EventTarget();
globalThis.document = new EventTarget();
document.baseURI = url.href;
globalThis.location = url;
globalThis.addEventListener = (...args) => window.addEventListener(...args);
let external = 0;
window.fetch = globalThis.fetch = () => {
  external++;
  throw Error('External services disabled');
};
globalThis.HTMLImageElement = class {
  get src() {
    return '';
  }
  set src(v) {}
};
const { CloudProfile, LocalInput, LocalSession, PAD, isOffscreen } = await import(
  pathToFileURL(dir + 'test-api.mjs')
);
await import(pathToFileURL(join(tmp, 'demo.js')));
globalThis.fetch = window.fetch;
const build = async (slot1, slot2) => {
  const rows = await Promise.all(
    [slot1, slot2].map(async (slot, i) => {
      const profile = new CloudProfile();
      await profile.login(String(i + 1).repeat(10));
      await profile.prepare(slot);
      return { profile, slot };
    }),
  );
  return new LocalSession(rows);
};
// Press buttons through LocalInput, including a disconnect and a two-player resume.
let pass = 0;
for (const [one, two] of [
  [3, 1],
  [1, 3],
  [2, 3],
  [3, 2],
  [3, 3],
]) {
  storage.clear();
  const pads = [0, 1].map((index) => ({
    index,
    connected: true,
    axes: [0, 0, 0, 0],
    mapping: 'standard',
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  }));
  let room = await build(one, two);
  const [a, b] = room.games;
  console.log('Testing', a.look.name, b.look.name);
  assert.notEqual(room.selections[0].profile.identity, room.selections[1].profile.identity);
  assert.equal(a.enemies, b.enemies);
  const ranks = room.games.map((g) => g.powers.data.levels.steel);
  assert.deepEqual(
    ranks,
    [one, two].map((s) => (s === 3 ? 25 : 20)),
  );
  const disconnects = [],
    pauses = [];
  const input = new LocalInput({
    getPads: () => pads,
    onMenu: (i) => {
      pauses.push(i);
      room.pause();
    },
    onDisconnect: (i) => {
      disconnects.push(i);
      room.pause();
    },
  });
  assert.throws(() => input.configure(['pad:0', 'pad:0']));
  input.configure(['pad:0', 'pad:1']);
  input.enabled = true;
  const step = (count = 1, viewport) => {
    for (let i = 0; i < count; i++) {
      input.poll();
      room.step([input.sample(0), input.sample(1)], viewport);
    }
  };
  const ready = () => {
    assert.equal(room.markReady(0), false);
    assert(room.paused);
    assert.equal(room.markReady(1), true);
    assert(!room.paused);
  };
  ready();
  step();
  const before = [a.hero.x, b.hero.x];
  pads[0].axes[0] = 1;
  pads[1].axes[0] = -1;
  step(10);
  assert(a.hero.x > before[0] && b.hero.x < before[1]);
  pads.forEach((p) => (p.axes[0] = 0));
  pads[0].buttons[PAD.power3].pressed = true;
  step();
  assert(a.powers.active.steel);
  assert(!b.powers.active.steel);
  pads[0].buttons[PAD.power3].pressed = false;
  pads[1].buttons[PAD.power3].pressed = true;
  step();
  pads[1].buttons[PAD.power3].pressed = false;
  assert.deepEqual(
    room.games.map((g) => g.powers.active.steel.duration),
    ranks.map((r) => (r === 25 ? 9 : 8)),
  );
  const pausePlayer = one % 2;
  pads[pausePlayer].buttons[PAD.pause].pressed = true;
  step();
  assert.deepEqual(pauses, [pausePlayer]);
  const times = room.games.map((g) => g.powers.active.steel.age);
  pads[pausePlayer].buttons[PAD.pause].pressed = false;
  step(30);
  assert.deepEqual(
    room.games.map((g) => g.powers.active.steel.age),
    times,
  );
  ready();
  step(2);
  assert(a.powers.active.steel.age > times[0]);
  pads[1].connected = false;
  step();
  assert.deepEqual(disconnects, [1]);
  assert(room.paused);
  pads[1].connected = true;
  step();
  ready();
  step();
  const viewport = { x: Math.max(0, a.hero.x - 460), y: 0, width: 900, height: 720 };
  // Put the follower outside the viewport, but inside the authored level.
  b.hero.x = viewport.x > 450 ? viewport.x - 220 : viewport.x + 1100;
  assert(isOffscreen(b.hero, viewport));
  step(1, viewport);
  assert(!isOffscreen(b.hero, viewport));
  assert(b.teleportEffectUntil > b.time);
  const beforeSave = room.games.map((g) =>
    structuredClone({
      levels: g.powers.data.levels,
      coins: g.hero.coins,
      inventory: g.inventory,
      equipped: g.powers.data.equipped,
    }),
  );
  const states = await room.saveAll();
  assert(
    states.every((s) => s.ok),
    JSON.stringify(states),
  );
  const again = await build(one, two);
  for (const [i, g] of again.games.entries()) {
    assert.deepEqual(
      {
        levels: g.powers.data.levels,
        coins: g.hero.coins,
        inventory: g.inventory,
        equipped: g.powers.data.equipped,
      },
      beforeSave[i],
    );
    assert(g.powers.cooldowns.steel > 15);
  }
  assert((await room.leave(1)).ok);
  assert.equal(room.active.size, 1);
  assert(!room.paused);
  assert((await room.leave(0)).ok);
  assert.equal(room.active.size, 0);
  input.destroy();
  assert([...storage.keys()].every((k) => k.startsWith('hr25-preview:')));
  assert.equal(external, 0);
  pass++;
}
console.log(pass, 'paired simulations passed; external requests', external);
storage.clear();
{
  // Purchase mastery through the shared session and reopen both profiles.
  const room = await build(2, 3);
  const hero = room.games[0];
  assert.equal(hero.powers.data.points, 9);
  assert(room.command(0, 'visitTree'));
  for (let n = 21; n <= 25; n++) {
    const r = room.command(0, 'upgradePower', ['fireball', 1]);
    assert(r.ok, JSON.stringify(r));
    assert.equal(hero.powers.data.points, 29 - n);
    assert.equal(hero.powers.stats('fireball').pierce, n === 25 ? 4 : 3);
  }
  assert(!room.command(0, 'upgradePower', ['fireball', 1]).ok);
  const saves = await room.saveAll();
  assert(
    saves.every((r) => r.ok),
    JSON.stringify(saves),
  );
  const reload = await build(2, 3);
  assert.equal(reload.games[0].powers.data.levels.fireball, 25);
  assert.equal(reload.games[0].powers.data.points, 4);
  assert.equal(reload.games[1].powers.data.points, 0);
  console.log('Nova 20 to 25, rank 26 rejection, reload:', reload.games[0].powers.data.points, 'remaining');
}
storage.clear();
{
  // Test the first shared kill with a level-capped teammate.
  const room = await build(1, 3),
    [a, b] = room.games;
  room.setPaused(false);
  const before = room.games.map((g) => g.hero.coins);
  const pad = [0, 1].map((index) => ({
    index,
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  }));
  const input = new LocalInput({ getPads: () => pad });
  input.configure(['pad:0', 'pad:1']);
  input.enabled = true;
  let rewards = [[], []];
  let f = 0;
  const frames = (count) => {
    for (let i = 0; i < count; i++) {
      input.poll();
      room.step([input.sample(0), input.sample(1)]);
      room.games.forEach((g, idx) => rewards[idx].push(...g.drain().filter((e) => e.type === 'reward')));
      f++;
    }
  };
  frames(1);
  for (let i = 0; i < 320 && !rewards[0].length; i++) {
    for (const [ix, g] of room.games.entries()) {
      const foe = g.enemies
        .filter((e) => e.state !== 'dead' && e.y === 600)
        .sort((x, y) => Math.abs(x.x - g.hero.x) - Math.abs(y.x - g.hero.x))[0];
      const d = foe.x - g.hero.x;
      pad[ix].axes[0] = Math.abs(d) > 50 || g.hero.face !== Math.sign(d) ? Math.sign(d) : 0;
      pad[ix].buttons[PAD.power0].pressed = Math.abs(d) < 510 && i % 2 === 0;
      pad[ix].buttons[PAD.power1].pressed = Math.abs(d) < 240 && i % 2 === 0;
      pad[ix].buttons[PAD.power2].pressed = Math.abs(d) < 170 && i % 2 === 0;
      pad[ix].buttons[PAD.kick].pressed = Math.abs(d) < 65;
    }
    frames(1);
  }
  console.log(
    'First kill',
    f,
    'steps',
    rewards.map((list) => list.map((e) => [e.xp, e.coins])),
    room.games.map((g, i) => [
      g.look.name,
      g.hero.level,
      g.hero.xp,
      g.hero.coins - before[i],
      g.powers.data.points,
    ]),
  );
  assert.equal(rewards[0].length, 1);
  assert.equal(rewards[1].length, 1);
  assert.equal(rewards[1][0].xp, 0);
  assert.equal(rewards[0][0].xp, 1700);
  assert.equal(a.hero.level, 100);
  assert.equal(a.hero.xp, rewards[0][0].xp - 500);
  assert.equal(a.powers.data.points, 1);
  assert.equal(b.hero.level, 120);
  assert.equal(b.hero.xp, 0);
  assert.equal(b.powers.data.points, 0);
  room.games.forEach((g, i) => {
    assert.equal(g.hero.coins - before[i], rewards[i][0].coins);
    assert(rewards[i][0].coins > 0);
  });
  const saves = await room.saveAll();
  assert(
    saves.every((r) => r.ok),
    JSON.stringify(saves),
  );
  const reloaded = await build(1, 3);
  for (const i of [0, 1]) {
    const g = reloaded.games[i],
      orig = room.games[i];
    for (const field of ['coins', 'level', 'xp']) assert.equal(g.hero[field], orig.hero[field]);
    assert.deepEqual(g.powers.data.levels, orig.powers.data.levels);
    assert.equal(g.powers.data.points, orig.powers.data.points);
  }
  input.destroy();
  assert.equal(external, 0);
  console.log('Both saves restored XP, coins and powers, external requests', external);
}
storage.clear();
{
  // Use only gamepad inputs after entering the real Sovereign arena.
  const room = await build(3, 2);
  room.setPaused(false);
  assert(room.command(0, 'enterBoss'));
  const [s, n] = room.games;
  const pads = [0, 1].map((index) => ({
    index,
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  }));
  const input = new LocalInput({ getPads: () => pads });
  input.enabled = true;
  input.configure(['pad:0', 'pad:1']);
  const boss = s.enemies.find((e) => e.boss);
  assert.equal(boss.hp, 126000);
  assert.equal(
    n.enemies.find((e) => e.boss),
    boss,
  );
  const healthStart = boss.hp;
  const tick = () => {
    input.poll();
    room.step([input.sample(0), input.sample(1)]);
  };
  tick();
  let i = 0;
  for (; i < 10800 && s.bossEncounter; i++) {
    for (const [ix, g] of room.games.entries()) {
      const h = g.hero,
        foe = boss.hp > 0 ? boss : g.enemies.find((e) => e.hp > 0) || boss,
        gap = foe.x - h.x,
        d = Math.abs(gap);
      const imminent = boss.state === 'windup' && boss.attack.warning - boss.age < 0.26;
      const pad = pads[ix];
      pad.axes[0] = d > 52 || h.face !== Math.sign(gap) ? Math.sign(gap) : 0;
      pad.buttons[PAD.jump].pressed =
        imminent && h.grounded && ['sweep', 'wave', 'projectile'].includes(boss.attack.shape);
      pad.buttons[PAD.heal].pressed = i % 2 === 0 && h.hp < h.maxHp * 0.63;
      pad.buttons[PAD.kick].pressed = d < 75;
      [h.face === Math.sign(gap) && d < 510, d <= 230, d < 151, imminent].forEach(
        (v, j) => (pad.buttons[PAD['power' + j]].pressed = i % 2 === 0 && v),
      );
    }
    tick();
  }
  console.log(
    'Sovereign',
    healthStart,
    'to',
    boss.hp,
    'in',
    i,
    'frames',
    room.games.map((g) => [
      g.look.name,
      g.hero.level,
      g.hero.xp,
      g.arenaScene?.cleared,
      g.availableChest()?.coins,
      g.hero.hp,
    ]),
  );
  assert.equal(boss.hp, 0);
  assert.equal(s.hero.xp, 0);
  assert.equal(n.hero.xp, 21000);
  assert(room.games.every((g) => g.arenaScene?.cleared && g.availableChest()?.coins === 3500));
  const saves = await room.saveAll();
  assert(
    saves.every((r) => r.ok),
    JSON.stringify(saves),
  );
  const again = await build(3, 2);
  assert.equal(again.games[1].hero.xp, 21000);
  assert.equal(again.games[0].hero.xp, 0);
  for (const game of again.games) {
    assert.equal(game.bossProgress.records[8].wins, 1);
  }
  assert.equal(external, 0);
  console.log('Sovereign rewards saved and reloaded with no external requests.');
  input.destroy();
}
