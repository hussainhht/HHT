/** Facts and words of the PureCut page. Numbers come from the project's docs/RESEARCH.md at f9dae00; the reel is PureCut's own output. */
import reel from './reel.json';

export const REPO = 'https://github.com/hussainhht/PureCut';
export const LINKS = [
  { label: 'GitHub repository', href: REPO },
  { label: 'How it is built', href: `${REPO}/blob/main/docs/ARCHITECTURE.md` },
  { label: 'All measurements', href: `${REPO}/blob/main/docs/RESEARCH.md` },
  { label: 'The content policy', href: `${REPO}/blob/main/src/purecut/policies/POLICY.md` },
] as const;

export const REEL = { ...reel, file: '/worlds/purecut/reel', width: 800, height: 450 };

export interface Edit {
  id: string;
  start: number;
  end: number;
  what: string;
  how: string;
  /** Marks on the timeline take the Review Studio's own colours. */
  kind: 'intimacy' | 'profanity';
}

/** The edits of the finished copy, one entry for each thing it dealt with: a word is beeped in the sound and starred in the subtitle. */
export const EDITS: Edit[] = reel.edits
  .filter((e) => e.status !== 'rejected' && e.does.some((does) => does === 'mute_audio'))
  .map((e) =>
    e.category === 'intimate_scene'
      ? { id: e.id, start: e.start, end: e.end, what: 'A kiss', how: 'Hidden, and muted', kind: 'intimacy' }
      : { id: e.id, start: e.start, end: e.end, what: 'A swear word', how: 'Beeped, and starred in the subtitle', kind: 'profanity' },
  );

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export const DECISIONS = [
  {
    title: 'Look twice, but only where it matters',
    body: 'Three fast models see two pictures of every second. Where one of them is suspicious, slower models look again at five pictures a second and at each person on their own. No model decides alone.',
  },
  {
    title: 'Models suggest, a written policy decides',
    body: 'A detector only writes down what it saw, when, and how sure it is. A planner compares that with the content policy and makes an edit list. So I can swap a model without changing what the program is allowed to do.',
  },
  {
    title: 'When in doubt, hide more',
    body: 'If it loses track of someone, it blurs the whole picture. If it only knows roughly where a word is, it silences a wider stretch and says so in the report.',
  },
  {
    title: 'Then watch the copy',
    body: 'The finished file goes through the same models again. PureCut also checks that the picture outside each edit still matches the original.',
  },
] as const;

export const FLOW = [
  { id: 'film', name: 'Your film', role: 'Only read, never changed' },
  { id: 'analyse', name: 'Analyse', role: 'Shots, pictures, speech and subtitles', tech: 'ONNX Runtime, OpenCV, faster-whisper' },
  { id: 'signals', name: 'Signals', role: 'What was seen, when, and how sure', tech: 'JSON' },
  { id: 'plan', name: 'Plan', role: 'Applies the content policy', tech: 'Python' },
  { id: 'edits', name: 'Edit list', role: 'Every cut, blur and silence, with its reason', tech: 'JSON' },
  { id: 'render', name: 'Render', role: 'Changes what is on the list', tech: 'FFmpeg' },
  { id: 'check', name: 'Check', role: 'Looks at the copy and writes the report', tech: 'The same models' },
] as const;

export const STACK = [
  { job: 'Engine', items: 'Python and FFmpeg' },
  { job: 'Seeing', items: 'CLIP, SigLIP 2, D-FINE and two nudity classifiers on ONNX Runtime, with OpenCV' },
  { job: 'Listening', items: 'faster-whisper for English, OmniASR for Arabic and Hindi' },
  { job: 'Story cards', items: 'a small Qwen model on llama.cpp, checked by mDeBERTa' },
  { job: 'Review Studio', items: 'JavaScript, HTML and CSS without a framework, served by Python on your own computer' },
] as const;

export const RESULTS = [
  { value: '5 ms', what: 'is the furthest the sound drifted from the picture after a cut.', where: 'Measured on generated test videos.' },
  { value: '6.5%', what: 'of the words in clear English speech came out wrong. Arabic was 16% and Hindi 27%, so it can miss a swear word.', where: 'Twenty read clips for each language, from FLEURS.' },
  { value: '8 to 0', what: 'false alarms for gore in Tears of Steel, after I gave the models harmless look-alikes to choose from.', where: 'I tuned it on that film, so another film can still fool it.' },
  { value: '1 h 50', what: 'to clean a one-hour episode.', where: 'On a Ryzen 7 5700U laptop, without using its graphics chip.' },
] as const;

export const SHOTS = [
  { id: 'side-by-side', title: 'Side by side.', caption: 'Both versions play on one clock, with every edit on the timeline below.', alt: 'PureCut Review Studio with The Kiss (1896) twice, untouched on the left and hidden behind large grey squares on the right, above a timeline of every edit' },
  { id: 'word', title: 'One word.', caption: 'A swear word, starred everywhere the Studio shows it, with the half second that is beeped.', alt: 'The Studio zoomed in to eight seconds: a short mark on the profanity track, a longer one on the subtitles, and the inspector describing the word' },
  { id: 'list', title: 'The edit list.', caption: 'The same edits as rows, for going through a whole film with the keyboard.', alt: 'The Studio’s list view: each edit with its time, category, what was done and how sure the program is' },
  { id: 'light', title: 'In daylight.', caption: 'The second copy in the light theme. The false alarm has left the violence track.', alt: 'The Review Studio in its light theme with the second copy selected, showing a robot from Tears of Steel in both versions' },
] as const;
