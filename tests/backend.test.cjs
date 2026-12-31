const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const ts = require('typescript');

test('a fresh checkout can load a guest session with no backend or network', async () => {
  const savedURL = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const savedKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  try {
    const module = { exports: {} };
    const source = fs.readFileSync(require.resolve('../utils/supabase.ts'), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
    new Function('require', 'module', 'exports', code)(name => {
      if (name === '@supabase/supabase-js') return require(name);
      if (name === '@react-native-async-storage/async-storage') return { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
      return {};
    }, module, module.exports);
    assert.equal(module.exports.supabaseConfigured, false);
    const { data, error } = await module.exports.supabase.auth.getSession();
    assert.equal(error, null);
    assert.equal(data.session, null);
  } finally {
    if (savedURL === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL; else process.env.EXPO_PUBLIC_SUPABASE_URL = savedURL;
    if (savedKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY; else process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = savedKey;
  }
});
