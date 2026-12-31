const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('fs');
const path = require('path');
const store = new Map();
const storage = {
  getItem: async key => store.get(key) ?? null,
  setItem: async (key, value) => store.set(key, value),
  removeItem: async key => store.delete(key),
  multiRemove: async keys => keys.forEach(key => store.delete(key)),
  getAllKeys: async () => [...store.keys()],
};
const cache = new Map();
function load(file) {
  file = path.resolve(__dirname, '..', file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const localRequire = name => name === '@react-native-async-storage/async-storage' ? storage
    : name.startsWith('.') ? load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(file), name + '.ts'))) : require(name);
  new Function('require', 'module', 'exports', js)(localRequire, module, module.exports);
  return module.exports;
}
const { generatePlan } = load('utils/planGenerator.ts');
const { safePranayamas } = load('utils/feelings.ts');
const plans = load('utils/planStorage.ts');
const journal = load('utils/journalStorage.ts');
const streak = load('utils/streakManager.ts');

test('30-day plans contain valid exercises and honor configured exclusions', () => {
  for (const condition of ['none', 'high_bp', 'pregnancy', 'heart', 'respiratory']) {
    for (const experience of ['none', 'some', 'regular']) {
      const profile = { feelings: [], severities: {}, goals: [], healthConditions: [condition], dailyMinutes: 10, experience, preferredTime: 'morning' };
      const plan = generatePlan(profile);
      assert.equal(plan.days.length, 30);
      plan.days.forEach((day, i) => {
        assert.equal(day.dayNumber, i + 1);
        assert.ok(day.exercises.length > 0);
        day.exercises.forEach(exercise => {
          assert.ok(exercise.pranayamaId === 'meditation' || safePranayamas([condition]).includes(exercise.pranayamaId));
          assert.ok(exercise.rounds > 0 && exercise.minutes > 0);
        });
      });
    }
  }
});

test('profile and plan persist, and assessment reset preserves journal', async () => {
  const profile = { feelings: ['stress'] };
  await plans.saveProfile(profile);
  assert.deepEqual(await plans.getProfile(), profile);
  const plan = { startDate: new Date().toISOString(), days: [] };
  await plans.savePlan(plan);
  assert.deepEqual(await plans.getPlan(), plan);
  await journal.saveEntry({ id: 'one', date: '2026-12-29', mood: 'still', text: 'First', tags: [] });
  await journal.saveEntry({ id: 'one', date: '2026-12-29', mood: 'light', text: 'Updated', tags: [] });
  assert.equal((await journal.getEntries()).length, 1);
  await plans.clearProfile();
  assert.equal(await plans.getProfile(), null);
  assert.equal((await journal.getEntries())[0].text, 'Updated');
});

test('multiple sessions on one day count once toward streak', async () => {
  const first = await streak.recordPractice();
  const second = await streak.recordPractice();
  assert.equal(first.streak.currentStreak, 1);
  assert.equal(second.streak.currentStreak, 1);
  assert.equal(second.milestone, null);
});

test('meditation appends its reflection to the existing daily entry', async () => {
  store.clear();
  const date = new Date().toISOString();
  await journal.saveEntry({ id: 'daily', date, mood: 'still', text: 'My earlier note', prompt: 'Today', tags: ['personal'] });
  await journal.saveMeditationReflection({ date, note: 'I feel calmer', mood: 'light', checkIn: 4, durationSeconds: 300 });
  const entries = await journal.getEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].id, 'daily');
  assert.equal(entries[0].text, 'My earlier note\n\nAfter meditation\nI feel calmer');
  assert.equal(entries[0].checkIn, 4);
  assert.deepEqual(entries[0].tags, ['personal', 'meditation']);
  assert.equal(entries[0].linkedPractice.durationSeconds, 300);
});

test('meditation creates a daily entry when needed and a second sitting appends', async () => {
  store.clear();
  await journal.saveMeditationReflection({ note: 'First sitting', mood: 'still', checkIn: 3, durationSeconds: 300 });
  await journal.saveMeditationReflection({ note: 'Second sitting', mood: 'light', checkIn: 4, durationSeconds: 600 });
  const entries = await journal.getEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, 'After meditation\nFirst sitting\n\nAfter meditation\nSecond sitting');
});

test('every generated plan day includes meditation', () => {
  for (const dailyMinutes of [5, 10, 15, 20]) {
    const plan = generatePlan({ feelings: [], severities: {}, goals: [], healthConditions: ['none'], experience: 'none', dailyMinutes });
    for (const day of plan.days) {
      const meditation = day.exercises.filter(ex => ex.pranayamaId === 'meditation');
      assert.equal(meditation.length, 1);
      assert.ok(meditation[0].minutes >= 2 && meditation[0].minutes <= 5);
      assert.equal(day.totalMinutes, Math.round(day.exercises.reduce((sum, ex) => sum + ex.minutes, 0)));
    }
  }
});

test('existing plans gain meditation without losing breathing progress', async () => {
  store.clear();
  await plans.savePlan({ startDate: new Date().toISOString(), days: [{ dayNumber: 1, exercises: [{ pranayamaId: 'anulom', pranayamaName: 'Anulom Vilom', minutes: 5, rounds: 3 }], totalMinutes: 5 }] });
  await plans.markExerciseCompleted(1, 'anulom', 300, 1, 5);
  const migrated = await plans.getPlan();
  assert.equal(migrated.days[0].exercises.length, 2);
  assert.equal(migrated.days[0].exercises[0].minutes, 5);
  assert.equal((await plans.getProgress()).completedDays[0].completionPct, 50);
  await plans.markExerciseCompleted(1, 'meditation', 120, 2, 2);
  assert.equal((await plans.getProgress()).completedDays[0].completionPct, 100);
  assert.equal((await plans.getPlan()).days[0].exercises.length, 2);
});

const { summarizePlanDay } = load('utils/planSummary.ts');
test('home plan recommends the next unfinished practice and counts remaining time', () => {
  const day = { exercises: [
    { pranayamaId: 'anulom', minutes: 5 },
    { pranayamaId: 'meditation', minutes: 2 },
  ] };
  const initial = summarizePlanDay(day);
  assert.equal(initial.next.exercise.pranayamaId, 'anulom');
  assert.equal(initial.remainingMinutes, 7);
  const partial = summarizePlanDay(day, { exercises: [{ pranayamaId: 'anulom', actualDurationSeconds: 120, completed: false }] });
  assert.equal(partial.started, true);
  assert.equal(partial.remainingMinutes, 5);
  const breathingDone = summarizePlanDay(day, { exercises: [{ pranayamaId: 'anulom', actualDurationSeconds: 300, completed: true }] });
  assert.equal(breathingDone.next.exercise.pranayamaId, 'meditation');
  assert.equal(breathingDone.completed, 1);
  const finished = summarizePlanDay(day, { exercises: day.exercises.map(exercise => ({ pranayamaId: exercise.pranayamaId, actualDurationSeconds: exercise.minutes * 60, completed: true })) });
  assert.equal(finished.allDone, true);
  assert.equal(finished.next, undefined);
  assert.equal(finished.remainingMinutes, 0);
});
