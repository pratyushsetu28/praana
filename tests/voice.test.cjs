const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('fs');
async function chosenVoice(voices) {
  let spoken;
  const module = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(require.resolve('../models/StudentModel.ts'), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const speech = {
    getAvailableVoicesAsync: async () => voices,
    speak: (_text, options) => { spoken = options.voice; options.onDone(); },
    stop: async () => {},
  };
  new Function('require', 'module', 'exports', 'setTimeout', js)(() => speech, module, module.exports, fn => { fn(); return 0; });
  await module.exports.voice.say('Test coaching cue');
  return spoken;
}
test('coach prefers the male Android Indian-English voice', async () => {
  assert.equal(await chosenVoice([
    { identifier: 'en-in-x-enf-network', name: 'Female', language: 'en-IN' },
    { identifier: 'en-in-x-end-network', name: 'Male', language: 'en-IN' },
  ]), 'en-in-x-end-network');
});
test('coach chooses Rishi on iOS when available', async () => {
  assert.equal(await chosenVoice([
    { identifier: 'com.apple.voice.compact.en-IN.Veena', name: 'Veena', language: 'en-IN' },
    { identifier: 'com.apple.voice.compact.en-IN.Rishi', name: 'Rishi', language: 'en-IN' },
  ]), 'com.apple.voice.compact.en-IN.Rishi');
});
