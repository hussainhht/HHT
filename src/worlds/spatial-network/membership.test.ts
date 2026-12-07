import { describe, expect, it } from 'vitest';
import { displayState, initialMembership, raceMembershipResponse, transitionMembership } from './membership';

const requested = transitionMembership(initialMembership, 'outsider', 'public', 'request').record;
const invited = transitionMembership(initialMembership, 'owner', 'private', 'invite').record;

describe('Spatial Network membership simulation', () => {
  it('allows a public application and requires owner review', () => {
    expect(displayState(requested)).toBe('requested');
    expect(transitionMembership(requested, 'member', 'public', 'approve')).toMatchObject({ outcome: 'blocked', record: requested });
    const accepted = transitionMembership(requested, 'owner', 'public', 'approve');
    expect(displayState(accepted.record)).toBe('member');
    expect(accepted.log.join('\n')).toContain("WHERE id = :id AND status='pending'\nrows=1");
    expect(accepted.log.at(-1)).toBe('COMMIT');
  });

  it('blocks private requests and restricts invitation responses to the invitee', () => {
    expect(transitionMembership(initialMembership, 'outsider', 'private', 'request').outcome).toBe('blocked');
    expect(displayState(invited)).toBe('invited');
    expect(transitionMembership(invited, 'owner', 'private', 'accept').outcome).toBe('blocked');
    expect(displayState(transitionMembership(invited, 'outsider', 'private', 'accept').record)).toBe('member');
  });

  it('covers decline, reapplication, withdrawal, and creator-only removal', () => {
    for (const declined of [
      transitionMembership(invited, 'outsider', 'private', 'decline').record,
      transitionMembership(requested, 'owner', 'public', 'reject').record,
    ]) {
      expect(displayState(declined)).toBe('declined');
      expect(displayState(transitionMembership(declined, 'outsider', 'public', 'request').record)).toBe('requested');
    }
    expect(displayState(transitionMembership(requested, 'outsider', 'public', 'withdraw').record)).toBe('none');
    const member = transitionMembership(requested, 'owner', 'public', 'approve').record;
    expect(transitionMembership(member, 'member', 'public', 'remove').outcome).toBe('blocked');
    expect(displayState(transitionMembership(member, 'owner', 'public', 'remove').record)).toBe('removed');
  });

  it('blocks duplicate pending attempts and resolves overlap when one response wins', () => {
    const overlap = transitionMembership(requested, 'owner', 'public', 'invite').record;
    expect(transitionMembership(overlap, 'owner', 'public', 'invite').outcome).toBe('blocked');
    expect(transitionMembership(overlap, 'outsider', 'public', 'request').outcome).toBe('blocked');
    const accepted = transitionMembership(overlap, 'outsider', 'public', 'accept');
    expect(accepted.record).toEqual({ membership: 'member', request: 'none', invitation: 'none' });
    expect(transitionMembership(accepted.record, 'owner', 'public', 'approve').outcome).toBe('conflict');
  });

  it('models two clients reading pending before a single guarded update wins', () => {
    const race = raceMembershipResponse(requested, 'owner', 'public');
    expect(race.outcome).toBe('conflict');
    expect(displayState(race.record)).toBe('member');
    expect(race.log).toContain('Client A · COMMIT');
    expect(race.log).toContain('Client B · guarded UPDATE · rows=0');
    expect(race.log).toContain('Client B · CONFLICT · ROLLBACK');
  });
});
