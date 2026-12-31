/**
 * AmbientMusic — plays looping ambient yoga music using expo-av
 * Supports multiple tracks selectable from the chat coach
 */
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';

// cacheDirectory is `string | null`. If it's null, a template string silently
// produces "null/ambient-music/" and every download fails — so guard it.
const CACHE_ROOT = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? null;
const MUSIC_DIR = CACHE_ROOT ? `${CACHE_ROOT}ambient-music/` : null;

export interface MusicTrack {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: 'meditation' | 'sleep';
  uri: string;
}

export const MUSIC_TRACKS: MusicTrack[] = [
  // Meditation tracks
  {
    id: 'bansuri',
    name: 'Raga Keeravani',
    icon: '♪',
    description: 'Classical bansuri flute — soothing Indian raga for deep meditation',
    category: 'meditation',
    uri: 'https://ia600805.us.archive.org/26/items/MusicForMeditationRagaKeeravaniIndianBansuriFluteIndianMusic/Music%20For%20Meditation%20-%20Raga%20Keeravani%20-%20Indian%20bansuri%20-%20Flute%20-%20Indian%20Music.mp3',
  },
  {
    id: 'bamboo',
    name: 'Bamboo Flute',
    icon: '♫',
    description: 'Gentle bamboo flute — light and calming for relaxation',
    category: 'meditation',
    uri: 'https://archive.org/download/bamboo-flute-music-for-relaxing-meditation-and-healing/Bamboo%20Flute%20Meditation%20%26%20Relaxation%20Music%20-.mp3',
  },
  {
    id: 'bapu',
    name: 'Bapu Bansuri',
    icon: '♩',
    description: 'Meditative bansuri — warm, slow tones for inner stillness',
    category: 'meditation',
    uri: 'https://archive.org/download/BapuFluteMeditationWithBansuri/BapuFlute-Meditate2.mp3',
  },
  // Sleep tracks — slow tempo (60 BPM or less), proven to reduce sleep onset latency
  {
    id: 'delta',
    name: 'Delta Waves',
    icon: '~',
    description: 'Deep sleep frequencies (1-4 Hz) — scientifically shown to promote slow-wave sleep',
    category: 'sleep',
    uri: 'https://archive.org/download/SleepMusicDeltaWavesRelaxingMusicToHelpYouSleepDeepSleepInnerPeace/Sleep%20Music%20Delta%20Waves%20%20Relaxing%20Music%20to%20Help%20you%20Sleep%2C%20Deep%20Sleep%2C%20Inner%20Peace.mp3',
  },
  {
    id: 'bowls',
    name: 'Singing Bowls',
    icon: 'o',
    description: 'Tibetan bowls — resonant tones that slow breathing and ease you into sleep',
    category: 'sleep',
    uri: 'https://archive.org/download/singingbowlmeditation/Singing%20Bowl%20Meditation.mp3',
  },
  {
    id: 'yaman',
    name: 'Raag Yaman',
    icon: '♪',
    description: 'Evening raga by Rakesh Chaurasia — serene bansuri known for its calming quality',
    category: 'sleep',
    uri: 'https://archive.org/download/RaagYaman_201707/Happiness%20%5BRaag%20Yaman%20Kalyan%5D%20-%20Inner%20Feelings%20%28Rakesh%20Chaurasia%29.mp3',
  },
];

export function getTracksByCategory(category: 'meditation' | 'sleep'): MusicTrack[] {
  return MUSIC_TRACKS.filter(t => t.category === category);
}

class AmbientMusicManager {
  private sound: Audio.Sound | null = null;
  private playing = false;
  private currentTrackId: string | null = null;
  private generation = 0;
  private operation: Promise<void> = Promise.resolve();
  private caching = new Set<string>();
  /** Track ids whose cached file has been confirmed complete this session. */
  private verified = new Set<string>();

  /**
   * Load (but don't start) a track so playback can begin instantly later.
   * These are remote MP3s — createAsync waits on the network, which is why
   * music used to start several seconds after a session began.
   */
  /**
   * Return a local file URI for a track, downloading it on first use.
   * After the first play a track is on-device, so playback is instant and
   * works with no network at all. Falls back to the remote URL on failure.
   */
  private async localUri(track: MusicTrack): Promise<string> {
    // No writable cache dir — stream from the network instead of failing.
    if (!MUSIC_DIR) return track.uri;
    const dest = `${MUSIC_DIR}${track.id}.mp3`;
    try {
      const info = await FileSystem.getInfoAsync(dest);
      if (info.exists) {
        const localSize = (info as any).size ?? 0;
        const expected = await this.remoteSize(track.uri);
        // A download interrupted part-way leaves a valid-looking MP3 that is
        // silently unplayable. Only trust the cache when the whole file is
        // there; if the server won't say, fall back to a sanity threshold.
        const complete = expected > 0
          ? localSize >= expected * 0.98
          : localSize > 200000;
        if (complete) return dest;
        console.warn('[AmbientMusic] partial cache for', track.name,
                     `(${localSize}/${expected}) — re-downloading`);
        await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
      }

      const dir = await FileSystem.getInfoAsync(MUSIC_DIR);
      if (!dir.exists) {
        await FileSystem.makeDirectoryAsync(MUSIC_DIR, { intermediates: true }).catch(() => {});
      }
      const res = await FileSystem.downloadAsync(track.uri, dest);
      if (res?.uri) {
        // Verify what actually landed — downloadAsync resolves even when the
        // connection drops mid-stream.
        const got = await FileSystem.getInfoAsync(res.uri);
        const gotSize = (got as any).size ?? 0;
        if (gotSize < 200000) {
          console.warn('[AmbientMusic] download too small, streaming instead:', gotSize);
          await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
          return track.uri;
        }
        console.log('[AmbientMusic] cached', track.name, gotSize, 'bytes');
        return res.uri;
      }
    } catch (e: any) {
      console.warn('[AmbientMusic] cache failed, streaming instead:', e?.message);
      await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
    }
    return track.uri;
  }

  /**
   * A URI to play RIGHT NOW: the cached file if it is already complete,
   * otherwise the remote URL so playback starts immediately while the file
   * downloads in the background for next time.
   */
  private async playableUri(track: MusicTrack): Promise<string> {
    if (!MUSIC_DIR) return track.uri;
    const dest = `${MUSIC_DIR}${track.id}.mp3`;
    try {
      const info = await FileSystem.getInfoAsync(dest);
      // No HEAD request here — this is the hot path, and a network round-trip
      // before the first note is exactly the delay we're removing. A file that
      // was verified complete when cached is recorded in `verified`.
      if (info.exists && this.verified.has(track.id)) return dest;
      if (info.exists && ((info as any).size ?? 0) > 200000) {
        // Plausible but unverified: play it, and check it in the background.
        this.verifyInBackground(track, (info as any).size ?? 0);
        return dest;
      }
    } catch {}
    // Not cached: stream now, fetch in the background for next time.
    this.cacheInBackground(track);
    return track.uri;
  }

  /** Confirm a cached file is whole; re-fetch it quietly if it is truncated. */
  private verifyInBackground(track: MusicTrack, localSize: number) {
    if (this.caching.has(track.id)) return;
    this.caching.add(track.id);
    (async () => {
      try {
        const expected = await this.remoteSize(track.uri);
        if (expected === 0 || localSize >= expected * 0.98) {
          this.verified.add(track.id);
        } else {
          console.warn('[AmbientMusic] truncated cache for', track.name,
                       `(${localSize}/${expected}) — re-downloading`);
          await this.localUri(track);
          this.verified.add(track.id);
        }
      } catch {}
      this.caching.delete(track.id);
    })();
  }

  /** Download for next time without blocking playback. */
  private cacheInBackground(track: MusicTrack) {
    if (this.caching.has(track.id)) return;
    this.caching.add(track.id);
    this.localUri(track)
      .then(() => { this.verified.add(track.id); })
      .catch(() => {})
      .finally(() => { this.caching.delete(track.id); });
  }

  /** Content-Length from the server, or 0 when it can't be determined. */
  private async remoteSize(url: string): Promise<number> {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const len = res.headers.get('content-length');
      return len ? parseInt(len, 10) : 0;
    } catch {
      return 0;
    }
  }

  /** True once the track is on disk and will play without network. */
  async isCached(trackId?: string): Promise<boolean> {
    if (!MUSIC_DIR) return false;
    const track = MUSIC_TRACKS.find(t => t.id === trackId) ?? MUSIC_TRACKS[0];
    try {
      const info = await FileSystem.getInfoAsync(`${MUSIC_DIR}${track.id}.mp3`);
      return info.exists && ((info as any).size ?? 0) > 200000;
    } catch { return false; }
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const next = this.operation.then(task);
    this.operation = next.catch(() => {});
    return next;
  }

  private async load(track: MusicTrack, generation: number): Promise<void> {
    if (this.sound && this.currentTrackId === track.id) return;
    if (this.sound) {
      await this.sound.unloadAsync();
      this.sound = null;
      this.currentTrackId = null;
      this.playing = false;
    }
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: false,
    });
    const uri = await this.playableUri(track);
    if (generation !== this.generation) return;
    const { sound } = await Audio.Sound.createAsync(
      { uri }, { shouldPlay: false, isLooping: true, volume: 0.4 },
    );
    if (generation !== this.generation) {
      await sound.unloadAsync();
      return;
    }
    this.sound = sound;
    this.currentTrackId = track.id;
  }

  async preload(trackId?: string): Promise<void> {
    const track = MUSIC_TRACKS.find(t => t.id === trackId) ?? MUSIC_TRACKS[0];
    if (this.sound && this.currentTrackId === track.id) return;
    const generation = ++this.generation;
    return this.enqueue(async () => {
      if (generation !== this.generation) return;
      await this.load(track, generation);
    }).catch(error => console.warn('[AmbientMusic] preload failed:', error?.message));
  }

  async play(trackId?: string): Promise<void> {
    const track = MUSIC_TRACKS.find(t => t.id === trackId) ?? MUSIC_TRACKS[0];
    const generation = ++this.generation;
    return this.enqueue(async () => {
      if (generation !== this.generation) return;
      await this.load(track, generation);
      if (generation !== this.generation || !this.sound) return;
      await this.sound.playAsync();
      this.playing = true;
    });
  }

  async pause(): Promise<void> {
    ++this.generation; // also cancel a play waiting for its network load
    return this.enqueue(async () => {
      if (this.sound) await this.sound.pauseAsync();
      this.playing = false;
    });
  }

  async stop(): Promise<void> {
    ++this.generation;
    return this.enqueue(async () => {
      if (this.sound) await this.sound.unloadAsync();
      this.sound = null;
      this.playing = false;
      this.currentTrackId = null;
    });
  }

  get isPlaying() { return this.playing; }
  get trackId() { return this.currentTrackId; }
}

export const ambientMusic = new AmbientMusicManager();
