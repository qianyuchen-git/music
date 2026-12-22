import type { TrackId } from './models';

// Display labels only: serialized track IDs and note values stay language-neutral.
export const TRACK_LABELS: Record<TrackId, string> = {
  kick: '底鼓', clap: '拍手', closedHat: '闭合踩镲', openHat: '开放踩镲',
};
