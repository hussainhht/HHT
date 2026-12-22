# Object inventory

Every object was modelled for this project with Python scripts in Blender. No downloaded models are used. "Module" is the file in `3d-source/real-room/` that builds it.

## Hero objects

| Object | Module | From | Notes |
| --- | --- | --- | --- |
| DEVO chair | `chair.py` | p02, ai1 to ai4 | Quilted relief, piping, raised stitching, embroidered logo, two pillows with straps, scarf, arms, five-star base. Turns |
| PS5 Digital Edition | `ps5.py` | p02, p04, p05, p14 | Both panels, fins, ports, amber rest light, stand, strap |
| PS5 stickers | `ps5.py` | p05, p14 to p16 | Reboot01 and UP on the left panel, medallion on the right |
| Headset A, HyperX | `ps5.py` | p02, p05 | Red forks, braided cord, hangs on the PS5 |
| Headset B and stand | `gear.py` | p06, p08, p11, p12 | Stand base reads «حسين» |
| Electric desk | `desk.py` | p04, p09, p13, ai1 | Carbon weave, telescopic legs, key panel, moves up and down |
| Monitor and light bars | `screens.py` | p02, p03 | DEVO mark, column, V foot |
| Lenovo laptop | `screens.py` | p04, p05 | Arabic and English keys, stickers, live portfolio |
| Galaxy tablet | `screens.py` | p09 | Case, pen, Computer Organization title page |
| Microphone, mouse | `gear.py` | p04 to p06 | Microphone lies on the desk without a stand |
| Controllers | `ps5.py` | p13, ai1 | White DualSense and camouflage |

## Bookshelf and collectibles

See `scene-layout.md` for the order. Books, boxes and cards are in `shelf.py`. The Creeper, skeleton, Luffy, Kakashi, pink-haired figure, trophy and camera are in `figures.py`.

## Room

`arch.py` holds walls, tiles with grout, skirting, wardrobe, curtain and the Ace canvas. `side.py` holds the table, lace cloth, lamp, jar, hole punch and prayer items. `lights.py` holds every light.

## Licensing

The models and most textures are original work for this portfolio. They show real products and characters that belong to others. No permission was requested as part of this work. This is a personal, non-commercial portfolio, but that does not replace permission, so the owner of the site should decide what to keep in public.

| Shown | Belongs to | What is in the site |
| --- | --- | --- |
| PS5, DualSense | Sony Interactive Entertainment | Modelled shape |
| HyperX logo | HP | Logo on the ear cups |
| DEVO wordmark | DEVO | Chair, monitor, desk mat |
| Lenovo, AMD, Samsung marks | Their owners | Small marks and stickers |
| Portgas D. Ace canvas | One Piece, Eiichiro Oda / Shueisha / Toei Animation, and the unknown artist of the print | Texture taken from the photograph of the canvas. **Highest risk item** |
| Luffy figure | One Piece, as above | Modelled |
| Kakashi figure | Naruto, Masashi Kishimoto / Shueisha | Modelled |
| Pink-haired figure | Appears to be from Jujutsu Kaisen, Gege Akutami / Shueisha | Modelled |
| Creeper, skeleton | Minecraft, Mojang / Microsoft | Modelled |
| Musashi spines | Vagabond, Takehiko Inoue / Kodansha, Arabic publisher not identified | Redrawn spines |
| Reading Explorer cover | National Geographic Learning / Cengage | Redrawn cover |
| Reboot01 and UP stickers | Reboot Coding Institute and UP | Redrawn |
| Daniya bag | Daniya | Redrawn |

Fonts and libraries already in the project are listed in `.project-memory/ASSET_REGISTRY.md`.
