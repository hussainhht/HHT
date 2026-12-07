export const actors = ['outsider', 'owner', 'member'] as const;
export type Actor = (typeof actors)[number];
export type Privacy = 'public' | 'private';
export type MembershipState = 'none' | 'requested' | 'invited' | 'member' | 'declined' | 'removed';

export const membershipEvents = {
  request: 'Request to join',
  approve: 'Approve request',
  reject: 'Reject request',
  invite: 'Send invitation',
  accept: 'Accept invitation',
  decline: 'Decline invitation',
  withdraw: 'Withdraw request',
  remove: 'Remove member',
} as const;
export type MembershipEvent = keyof typeof membershipEvents;
type ResponseEvent = 'approve' | 'reject' | 'accept' | 'decline';
type Attempt = 'none' | 'pending' | 'declined';

export interface Membership {
  membership: 'none' | 'member' | 'removed';
  request: Attempt;
  invitation: Attempt;
}

export const initialMembership: Membership = { membership: 'none', request: 'none', invitation: 'none' };

export function displayState(record: Membership): MembershipState {
  if (record.membership === 'member') return 'member';
  if (record.invitation === 'pending') return 'invited';
  if (record.request === 'pending') return 'requested';
  if (record.request === 'declined' || record.invitation === 'declined') return 'declined';
  return record.membership;
}

interface Result {
  record: Membership;
  outcome: 'allowed' | 'blocked' | 'conflict';
  rule: string;
  log: readonly string[];
}

const responseRules = {
  approve: { target: 'request', actor: 'owner', decision: 'accepted' },
  reject: { target: 'request', actor: 'owner', decision: 'declined' },
  accept: { target: 'invitation', actor: 'outsider', decision: 'accepted' },
  decline: { target: 'invitation', actor: 'outsider', decision: 'declined' },
} as const;

function response(
  record: Membership, actor: Actor, privacy: Privacy, event: ResponseEvent, race: boolean,
): Result {
  const { target, actor: authorizedActor, decision } = responseRules[event];
  const isRequest = target === 'request';
  const rule = isRequest
    ? 'actor_id = creator_id and group.privacy = public'
    : 'actor_id = invited_user_id';
  if (actor !== authorizedActor || (isRequest && privacy === 'private')) {
    return { record, outcome: 'blocked', rule, log: ['BEGIN', 'Authorization failed · ROLLBACK'] };
  }

  const table = isRequest ? 'group_join_requests' : 'group_invitations';
  const read = `SELECT status FROM ${table}`;
  if (record[target] !== 'pending') {
    return { record, outcome: 'conflict', rule: `${rule}. A pending response is required.`, log: ['BEGIN', read, 'State is no longer pending · CONFLICT · ROLLBACK'] };
  }

  const update = `UPDATE ${table}\nSET status = '${decision}'\nWHERE id = :id AND status='pending'`;
  const log = [race ? 'Client A · BEGIN' : 'BEGIN', read + ' → pending'];
  if (race) log.push('Client B · BEGIN · reads pending');
  log.push(update, 'rows=1');
  const accepted = decision === 'accepted';
  const next: Membership = accepted
    ? { membership: 'member', request: 'none', invitation: 'none' }
    : { ...record, [target]: 'declined' };
  if (accepted) {
    log.push('INSERT group_members … ON CONFLICT DO NOTHING', 'Resolve overlapping pending requests and invitations');
  }
  log.push(race ? 'Client A · COMMIT' : 'COMMIT');
  if (race) log.push('Client B · guarded UPDATE · rows=0', 'Client B · CONFLICT · ROLLBACK');
  return {
    record: next,
    outcome: race ? 'conflict' : 'allowed',
    rule: `${rule}. The guarded update must change exactly one row.`,
    log,
  };
}

export function transitionMembership(record: Membership, actor: Actor, privacy: Privacy, event: MembershipEvent): Result {
  const deny = (rule: string): Result => ({ record, outcome: 'blocked', rule, log: ['Authorization or state guard failed · no write'] });
  const allow = (next: Membership, rule: string, write: string): Result => ({
    record: next, outcome: 'allowed', rule, log: [write],
  });

  switch (event) {
    case 'request': {
      const rule = 'Public group, actor is the applicant, and the applicant has no membership or pending request.';
      if (actor !== 'outsider' || privacy !== 'public' || record.membership === 'member' || record.request === 'pending') return deny(rule);
      return allow({ ...record, request: 'pending' }, rule, "INSERT group_join_requests(status = 'pending')");
    }
    case 'invite': {
      const rule = 'actor_id = creator_id. The invitee must be a different user with no membership or pending invitation.';
      if (actor !== 'owner' || record.membership === 'member' || record.invitation === 'pending') return deny(rule);
      return allow({ ...record, invitation: 'pending' }, rule, "INSERT group_invitations(status = 'pending')");
    }
    case 'withdraw': {
      const rule = 'Only the applicant may withdraw their own pending request from a public group.';
      if (actor !== 'outsider' || privacy !== 'public' || record.request !== 'pending') return deny(rule);
      return allow({ ...record, request: 'none' }, rule, "UPDATE group_join_requests SET status = 'cancelled' WHERE status='pending'");
    }
    case 'remove': {
      const rule = 'actor_id = creator_id. The target must be a current member other than the creator.';
      if (actor !== 'owner' || record.membership !== 'member') return deny(rule);
      return allow({ ...record, membership: 'removed' }, rule, 'DELETE FROM group_members WHERE user_id = :member');
    }
    default:
      return response(record, actor, privacy, event, false);
  }
}

export function raceMembershipResponse(record: Membership, actor: Actor, privacy: Privacy): Result {
  return response(record, actor, privacy, actor === 'owner' ? 'approve' : 'accept', true);
}
