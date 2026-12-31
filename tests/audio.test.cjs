const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('fs');
function manager(createSound) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(require.resolve('../models/AmbientMusic.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'expo-av') return { Audio: { setAudioModeAsync: async () => {}, Sound: { createAsync: createSound } } };
    if (name === 'expo-file-system/legacy') return { cacheDirectory: null, documentDirectory: null };
    throw Error(name);
  }, module, module.exports);
  return module.exports.ambientMusic;
}
function fakeSound(events) {
  return {
    playAsync: async () => events.push('play'),
    pauseAsync: async () => events.push('pause'),
    unloadAsync: async () => events.push('unload'),
  };
}

test('preload followed immediately by play starts the requested track', async () => {
  const events = [];
  const music = manager(async () => ({ sound: fakeSound(events) }));
  await Promise.all([music.preload('bansuri'), music.play('bansuri')]);
  assert.equal(music.isPlaying, true);
  assert.deepEqual(events, ['play']);
  await music.pause();
  await music.play('bansuri');
  assert.deepEqual(events, ['play', 'pause', 'play']);
});

test('pause while loading cancels pending playback, then resume works', async () => {
  const events = [];
  let complete;
  let started;
  const loading = new Promise(resolve => { started = resolve; });
  let first = true;
  const music = manager(async () => {
    if (first) {
      first = false;
      started();
      return new Promise(resolve => { complete = () => resolve({ sound: fakeSound(events) }); });
    }
    return { sound: fakeSound(events) };
  });
  const playing = music.play('bansuri');
  await loading;
  const pausing = music.pause();
  complete();
  await Promise.all([playing, pausing]);
  assert.equal(music.isPlaying, false);
  assert.deepEqual(events, ['unload']);
  await music.play('bansuri');
  assert.equal(music.isPlaying, true);
});

test('switching tracks unloads the old sound and stop permits a fresh start', async () => {
  const events = [];
  const music = manager(async () => ({ sound: fakeSound(events) }));
  await music.play('bansuri');
  await music.play('bamboo');
  assert.equal(music.trackId, 'bamboo');
  await music.stop();
  assert.equal(music.isPlaying, false);
  assert.equal(music.trackId, null);
  await music.play('bansuri');
  assert.equal(events.filter(event => event === 'play').length, 3);
});
