/**
 * Wisdom drops — daily rotating quotes, yoga sutras, and breathing science facts.
 * One per day, deterministic based on date.
 */

export interface WisdomDrop {
  text: string;
  source: string;
  category: 'sutra' | 'science' | 'teacher' | 'ayurveda';
}

export const DROPS: WisdomDrop[] = [
  // Yoga Sutras
  { text: 'Yogas chitta vritti nirodhah — Yoga is the stilling of the fluctuations of the mind.', source: 'Patanjali, Yoga Sutra 1.2', category: 'sutra' },
  { text: 'Sthira sukham asanam — The posture should be steady and comfortable.', source: 'Patanjali, Yoga Sutra 2.46', category: 'sutra' },
  { text: 'Prayatna shaithilya ananta samapattibhyam — By relaxing effort and meditating on the infinite.', source: 'Patanjali, Yoga Sutra 2.47', category: 'sutra' },
  { text: 'Tasmin sati shvasaprashvasayor gati vichchedah pranayamah — When that is achieved, pranayama follows.', source: 'Patanjali, Yoga Sutra 2.49', category: 'sutra' },
  { text: 'Tatah kshiyate prakasha avaranam — Then the covering of inner light is destroyed.', source: 'Patanjali, Yoga Sutra 2.52', category: 'sutra' },

  // Breathing Science
  { text: 'Slow breathing at 6 breaths per minute activates the vagus nerve, lowering cortisol by up to 30%.', source: 'Journal of Alternative Medicine', category: 'science' },
  { text: 'Alternate nostril breathing balances activity between left and right brain hemispheres within 10 minutes.', source: 'International Journal of Yoga, 2017', category: 'science' },
  { text: 'Nasal breathing produces nitric oxide, which dilates blood vessels and improves oxygen absorption by 15%.', source: 'Karolinska Institute', category: 'science' },
  { text: 'Regular pranayama practitioners show 4x higher heart rate variability — a key marker of resilience.', source: 'Frontiers in Psychiatry, 2020', category: 'science' },
  { text: 'Extended exhales activate the parasympathetic nervous system. A 4-8 ratio is clinically effective for anxiety.', source: 'Harvard Medical Review', category: 'science' },
  { text: 'Kapalabhati increases alpha brain wave activity — the same waves present during deep meditation.', source: 'Neuroimaging Studies, 2019', category: 'science' },
  { text: '90% of your body\'s energy comes from breathing. Only 10% comes from food and water.', source: 'Nobel Prize Research, Otto Warburg', category: 'science' },

  // Teachers & Wisdom
  { text: 'When the breath wanders, the mind is unsteady. When the breath is calmed, the mind too will be still.', source: 'Hatha Yoga Pradipika', category: 'teacher' },
  { text: 'The quality of our breath expresses our inner feelings.', source: 'T.K.V. Desikachar', category: 'teacher' },
  { text: 'Breath is the bridge which connects life to consciousness, which unites your body to your thoughts.', source: 'Thich Nhat Hanh', category: 'teacher' },
  { text: 'Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.', source: 'Thich Nhat Hanh', category: 'teacher' },
  { text: 'Pranayama is the conscious awareness of breath: the life force that both energizes and relaxes the body.', source: 'B.K.S. Iyengar', category: 'teacher' },
  { text: 'The rhythm of the body, the melody of the mind, and the harmony of the soul create the symphony of life.', source: 'B.K.S. Iyengar', category: 'teacher' },
  { text: 'Do not look for a sanctuary in anyone except yourself.', source: 'The Buddha', category: 'teacher' },
  { text: 'You are not a drop in the ocean. You are the entire ocean in a drop.', source: 'Rumi', category: 'teacher' },
  { text: 'The pose begins when you want to leave it.', source: 'B.K.S. Iyengar', category: 'teacher' },

  // Ayurveda
  { text: 'Morning practice before sunrise aligns your rhythm with the Brahma Muhurta — the most sattvic time.', source: 'Ayurvedic Tradition', category: 'ayurveda' },
  { text: 'The left nostril is cooling (Ida/moon). The right nostril is warming (Pingala/sun). Balance both for harmony.', source: 'Swara Yoga', category: 'ayurveda' },
  { text: 'Prana flows through 72,000 nadis. Pranayama clears the three main channels: Ida, Pingala, and Sushumna.', source: 'Hatha Yoga Pradipika', category: 'ayurveda' },
  { text: 'Eat your largest meal at noon when Agni (digestive fire) is strongest. Practice pranayama on a light stomach.', source: 'Charaka Samhita', category: 'ayurveda' },
  { text: 'Oil your nostrils with sesame oil before practice. It lubricates the nasal passages and enhances prana flow.', source: 'Nasya Practice, Ayurveda', category: 'ayurveda' },
  { text: 'Warm water with lemon before morning practice kindles Agni and prepares the body for conscious breathing.', source: 'Ayurvedic Tradition', category: 'ayurveda' },
  { text: 'Tongue scraping before pranayama removes ama (toxins) and heightens the sense of taste for the breath.', source: 'Dinacharya, Ayurveda', category: 'ayurveda' },
];

const CATEGORY_ICONS: Record<WisdomDrop['category'], string> = {
  sutra: '📿',
  science: '🔬',
  teacher: '🙏',
  ayurveda: '🌿',
};

const CATEGORY_LABELS: Record<WisdomDrop['category'], string> = {
  sutra: 'Yoga Sutra',
  science: 'Breathing Science',
  teacher: 'Wisdom',
  ayurveda: 'Ayurveda',
};

/** Get today's wisdom drop (deterministic by date) */
export function getTodayWisdom(): WisdomDrop & { icon: string; label: string } {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
  );
  const index = dayOfYear % DROPS.length;
  const drop = DROPS[index];
  return {
    ...drop,
    icon: CATEGORY_ICONS[drop.category],
    label: CATEGORY_LABELS[drop.category],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Meditation quotes — for the stillness of a sitting, not the mechanics of
// breathing. DROPS mixes in clinical citations ("...within 10 minutes,
// International Journal of Yoga, 2017") which read wrong on a dark, quiet
// screen. These are about attention, presence and stillness instead.
// ─────────────────────────────────────────────────────────────────────────────

export const MEDITATION_QUOTES: WisdomDrop[] = [
  { text: 'You cannot stop the waves, but you can learn to surf.', source: 'Jon Kabat-Zinn', category: 'teacher' },
  { text: 'The quieter you become, the more you can hear.', source: 'Ram Dass', category: 'teacher' },
  { text: 'Meditation is not evasion; it is a serene encounter with reality.', source: 'Thich Nhat Hanh', category: 'teacher' },
  { text: 'Be where you are; otherwise you will miss your life.', source: 'Buddha', category: 'teacher' },
  { text: 'Silence is not the absence of something, but the presence of everything.', source: 'Anonymous', category: 'teacher' },
  { text: 'Do not dwell in the past, do not dream of the future. Concentrate the mind on the present moment.', source: 'Buddha', category: 'teacher' },
  { text: 'Yoga is the stilling of the fluctuations of the mind.', source: 'Patanjali, Yoga Sutra 1.2', category: 'sutra' },
  { text: 'Then the seer abides in its own true nature.', source: 'Patanjali, Yoga Sutra 1.3', category: 'sutra' },
  { text: 'Nothing can bring you peace but yourself.', source: 'Ralph Waldo Emerson', category: 'teacher' },
  { text: 'The thing about meditation is: you become more and more you.', source: 'David Lynch', category: 'teacher' },
  { text: 'Feelings come and go like clouds in a windy sky.', source: 'Thich Nhat Hanh', category: 'teacher' },
  { text: 'Within you there is a stillness to which you can retreat at any time.', source: 'Hermann Hesse', category: 'teacher' },
  { text: 'Let go. Let be. See through everything and be free.', source: 'Ram Dass', category: 'teacher' },
  { text: 'Wherever you are, be there totally.', source: 'Eckhart Tolle', category: 'teacher' },
  { text: 'The mind is everything. What you think, you become.', source: 'Buddha', category: 'teacher' },
];

/** A meditation quote short enough to read comfortably on a dark screen. */
export function getMeditationQuote(maxLength = 110): WisdomDrop {
  const pool = MEDITATION_QUOTES.filter(q => q.text.length <= maxLength);
  const list = pool.length ? pool : MEDITATION_QUOTES;
  return list[Math.floor(Math.random() * list.length)];
}
