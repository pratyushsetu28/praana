import type { PlanDay, CompletedDay } from './planStorage';

export function summarizePlanDay(day: PlanDay, progress?: CompletedDay) {
  const items = day.exercises.map(exercise => {
    const record = progress?.exercises.find(item => item.pranayamaId === exercise.pranayamaId);
    return { exercise, done: record?.completed === true, actualSeconds: record?.actualDurationSeconds ?? 0 };
  });
  const completed = items.filter(item => item.done).length;
  const remainingMinutes = Math.ceil(items.reduce((seconds, item) => seconds + (item.done ? 0 : Math.max(0, item.exercise.minutes * 60 - item.actualSeconds)), 0) / 60);
  return { items, completed, remainingMinutes, next: items.find(item => !item.done), started: items.some(item => item.actualSeconds > 0), allDone: completed === items.length };
}
