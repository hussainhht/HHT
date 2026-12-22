# Real room: progress

Branch `feature/real-room`, local only. The previous room is intact on `master`.

| Phase | State |
| --- | --- |
| 1 Audit, 2 reference analysis, 3 Blender workflow | Done |
| 4-8 Blockout and models | Done |
| 9 Materials, 10 lighting | Done |
| 11 Renders and comparison | Four passes done, see `comparison-report.md` |
| 12 Optimise and export | Done |
| 13 Integration, 14 interactions | Done, covered by tests |
| 15 Performance, desktop and mobile | Done, see `performance.md`. Pictures in `after/`. A real phone was not available |
| 16 Independent reviews, delivery | Done, see `contributions.md` and `.project-memory/HANDOFFS/REAL-ROOM.md` |

## Rebuild from source

```
bash 3d-source/real-room/build_web.sh 16 1024 1024     # quick look, about 3 minutes
bash 3d-source/real-room/build_web.sh 40 2048 2048     # final quality, about 15 minutes
node 3d-source/real-room/shots.mjs http://localhost:4391 <out> high hero,reboot purple,day   # needs `astro dev`
```

## Found and fixed in comparison pass 1

- About 60 closed parts and the PS5 side panels had inside-out normals. They looked right in Blender and baked black. `assemble.py` now corrects this on every build.
- The lamp had two thin legs. The photo shows one broad neck that splits above a ring foot. Rebuilt.
- The chair was too saturated. Its colour is now measured from the photo against the wall behind it.
- Chair and side table light moved from textures to vertices, because their many small UV islands baked as dirt.
- Black surfaces were crushed. A small minimum albedo and more exposure bring back the carbon weave.
