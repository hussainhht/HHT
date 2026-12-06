/**
 * Browser TypeScript port of the GridDominion Rust bot by Hussain Ali Hassan — semantics mirror src/strategy.rs
 *
 * Pure, dependency-free and DOM-free. Modules map to the original crate:
 *   parse.ts     ↔ src/parser.rs (+ main.rs turn loop, visualizer/source.rs transcript reader)
 *   legal.ts     ↔ src/game.rs   (is_valid_placement, find_valid_moves)
 *   distance.ts  ↔ src/strategy.rs find_enemy_positions, manhattan_distances
 *   territory.ts ↔ src/strategy.rs Territory (shared multi-source BFS)
 *   strategy.ts  ↔ src/strategy.rs choose_move / find_best_move, main.rs output
 *   simulate.ts  — portfolio-only seeded match SIMULATION (not the official engine)
 */

export * from './types';
export * from './parse';
export * from './legal';
export * from './distance';
export * from './territory';
export * from './strategy';
export * from './simulate';
