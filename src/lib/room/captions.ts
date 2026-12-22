import type { InteractionId } from './manifest';

export interface Caption { title: string; text: string }

/** Objects that are only there to be looked at, or that do one physical thing. */
export const captions: Partial<Record<InteractionId, Caption>> = {
  artwork: { title: 'Portgas D. Ace', text: 'A canvas of Ace from One Piece. It hangs on the wall above the desk.' },
  collectibles: { title: 'Figures and trophy', text: 'Luffy, Kakashi, a pink-haired figure, a Minecraft Creeper and skeleton, and a golden football trophy.' },
  musashi: { title: 'Musashi', text: 'Seven volumes in Arabic. They sit together on the second shelf.' },
  calligraphy: { title: 'Framed calligraphy', text: 'The name of God, Allah, written in Arabic.' },
  camera: { title: 'Camera', text: 'My camera, kept on the third shelf.' },
  chair: { title: 'DEVO gaming chair', text: 'Burgundy quilting, red piping and a scarf over the back.' },
  desk: { title: 'Standing desk', text: 'The panel under the front edge raises and lowers the desk.' },
  lamp: { title: 'Bedside lamp', text: 'A pleated lamp on the round side table.' },
};

export interface TourStop extends Caption { camera: string; open?: { id: InteractionId; label: string } }

export const tour: readonly TourStop[] = [
  { camera: 'cam_hero', title: 'My room', text: 'This is my real room, rebuilt in Blender from photographs.' },
  { camera: 'cam_desk', title: 'The desk', text: 'The laptop opens this portfolio and the monitor shows selected projects.', open: { id: 'laptop', label: 'Open the laptop' } },
  { camera: 'cam_reboot', title: 'Reboot01', text: 'The sticker on my PS5 comes from Reboot01, where I train as a developer.', open: { id: 'reboot', label: 'About Reboot01' } },
  { camera: 'cam_tablet', title: 'The tablet', text: 'It shows my Computer Organization notes.', open: { id: 'tablet', label: 'See education' } },
  { camera: 'cam_chair', title: 'The chair', text: 'A burgundy DEVO chair with a scarf over the back.' },
  { camera: 'cam_bookshelf', title: 'The bookshelf', text: 'Books, notebooks and collectibles, shelf by shelf as they stand at home.', open: { id: 'bookshelf', label: 'See skills' } },
  { camera: 'cam_artwork', title: 'Portgas D. Ace', text: 'The canvas above the desk. That is the end of the tour.' },
];
