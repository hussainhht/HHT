/**
 * ATM Management System unit tests.
 *
 * The canonical suite lives next to the code it exercises
 * (src/worlds/atm-management-system/atm.test.ts) because vitest.config.ts
 * includes only test files under src/. This file re-registers that suite so the
 * task-specified path also resolves to the same tests when run explicitly.
 * Expected values are verified against atm-system/src/system.c and
 * register.c at commit 132f65c — see the suite for the line-level mapping.
 * All fixtures are synthetic; no real users, phones or credentials.
 */
import '../../src/worlds/atm-management-system/atm.test';
