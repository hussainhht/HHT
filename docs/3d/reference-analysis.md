# Reference analysis

The room was modelled from 16 photographs (p01 to p16) and 4 AI-tidied pictures (ai1 to ai4). They are private and git-ignored under `3d-source/references/private/real-room/`. This file records what was read from them. It contains no photographs.

## Which source decides what

| Question | Source |
| --- | --- |
| Shape, colour, material, logo, sticker, text, book order | Photographs |
| Where things stand once the desk is tidy | AI pictures |
| Anything the two disagree on | Photographs |

## Photographs

| File | Shows | Used for |
| --- | --- | --- |
| p01 | Shelf top, shelves 1 and 2 | Trophy, painting, figure, bag, watch box, red card, containers |
| p02 | Chair front, wall art, PS5 | Chair shape, quilting, logo, scarf, Ace canvas, wall and chair colour |
| p03 | Monitor from behind, light bars | Column, arm, V foot, bars, wall glow |
| p04 | Microphone, PS5 right side, laptop edge | Microphone, carbon desk, desk mat, keyboard legends |
| p05 | PS5 left side | Reboot01 and UP stickers, strap, headset A |
| p06, p08, p11, p12 | Headset B | Headband, cups, ring mark, stand with «حسين» |
| p07, p13 | Bookshelf middle and whole | Book order, lean, spines, LED tape |
| p09 | Tablet, remote | Case, pen, notes page, 21-key remote |
| p10 | Side table | Lamp, blue lace cloth, jar. Personal items in this photo were left out |
| p14, p15, p16 | PS5 opposite side, medallion, strap text | Medallion «مع الحسين أبداً», strap «حسين أميري ونعم الأمير» |

## What the AI pictures get wrong

These were seen in the AI pictures, checked against the photographs, and not modelled:

- A "DEVO" mark on the headset stand. The photograph shows «حسين».
- A "G" logo on the mouse.
- A tissue box on the desk.
- A second monitor column. The dark post is a light bar.
- Desk panel keys "S 2 3 4". The photograph is closer to "S 1 2 3 ∧ ∨".

## Colour under purple light

Purple light was divided out with the wall as a neutral reference. The same surface was then measured in the finished render.

| Surface | Photo (sRGB) | Reading |
| --- | --- | --- |
| Wall, away from the LEDs | 125, 121, 180 | White paint in bluish room light |
| Wall, near the LEDs | 123, 52, 192 | Deep violet, turning magenta only where it clips |
| Chair, lit edge | about 150, 65, 85 | Burgundy velour |
| Chair, shaded centre | 40, 12, 60 | The pile picks up blue room light, so the web material has a small sheen term |

The LED colour used is linear (0.36, 0.01, 1.0).
