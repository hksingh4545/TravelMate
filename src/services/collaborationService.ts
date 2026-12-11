import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';
import type { TripRole } from '@/data/travelData';

export type TripMemberStatus = 'active' | 'removed';

export type TripMember = {
  id: string;
  userId: string;
  name: string;
  role: TripRole;
  status: TripMemberStatus;
  joinedAt: string;
  isCurrentUser: boolean;
};

export type PendingTripInvitation = {
  id: string;
  email: string | null;
  offeredRole: Exclude<TripRole, 'owner'>;
  status: 'pending';
  expiresAt: string;
  createdAt: string;
};

export type TripCollaborationPermissions = {
  canInviteMembers: boolean;
  canRemoveMembers: boolean;
};

export type CreatedTripInvitation = {
  invitationId: string;
  code: string;
  expiresAt: string;
};

export type InvitationOutcome =
  | 'accepted'
  | 'already_member'
  | 'invalid_or_expired'
  | 'rate_limited';

export type InvitationAcceptance = {
  accepted: boolean;
  outcome: InvitationOutcome;
  tripId: string | null;
};

type TripMemberRow = {
  id: string;
  user_id: string;
  role: TripRole;
  status: TripMemberStatus;
  joined_at: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type InvitationRow = {
  id: string;
  email: string | null;
  offered_role: Exclude<TripRole, 'owner'>;
  status: 'pending';
  expires_at: string;
  created_at: string;
};

type CreatedInvitationRow = {
  invitation_id: string;
  invite_code: string;
  expires_at: string;
};

type InvitationAcceptanceRow = {
  accepted: boolean;
  outcome: InvitationOutcome;
  trip_id: string | null;
};

async function hasTripPermission(tripId: string, permissionKey: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_trip_permission', {
    p_trip_id: tripId,
    p_permission_key: permissionKey,
  });

  if (error) throw error;
  return data === true;
}

export async function fetchTripMembers(tripId: string): Promise<TripMember[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trip_members')
    .select('id, user_id, role, status, joined_at')
    .eq('trip_id', tripId)
    .eq('status', 'active')
    .order('joined_at', { ascending: true });

  if (error) throw error;
  const memberRows = (data ?? []) as TripMemberRow[];
  if (memberRows.length === 0) return [];

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', memberRows.map((member) => member.user_id));

  if (profileError) throw profileError;
  const profileNames = new Map(
    ((profiles ?? []) as ProfileRow[]).map((profile) => [profile.id, profile.full_name?.trim() || null]),
  );

  return memberRows.map((member) => ({
    id: member.id,
    userId: member.user_id,
    name: profileNames.get(member.user_id) || `Traveler ${member.user_id.slice(0, 8)}`,
    role: member.role,
    status: member.status,
    joinedAt: member.joined_at,
    isCurrentUser: member.user_id === userId,
  }));
}

export async function fetchTripCollaborationPermissions(
  tripId: string,
): Promise<TripCollaborationPermissions> {
  await getAuthenticatedUserId();
  const [canInviteMembers, canRemoveMembers] = await Promise.all([
    hasTripPermission(tripId, 'invite_members'),
    hasTripPermission(tripId, 'remove_members'),
  ]);
  return { canInviteMembers, canRemoveMembers };
}

export async function fetchPendingTripInvitations(
  tripId: string,
): Promise<PendingTripInvitation[]> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('trip_invitations')
    .select('id, email, offered_role, status, expires_at, created_at')
    .eq('trip_id', tripId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as InvitationRow[]).map((invitation) => ({
    id: invitation.id,
    email: invitation.email,
    offeredRole: invitation.offered_role,
    status: invitation.status,
    expiresAt: invitation.expires_at,
    createdAt: invitation.created_at,
  }));
}

export async function createTripInvitation(
  tripId: string,
  email?: string,
  offeredRole: Exclude<TripRole, 'owner'> = 'member',
): Promise<CreatedTripInvitation> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .rpc('create_trip_invitation', {
      p_trip_id: tripId,
      p_email: email?.trim() || null,
      p_offered_role: offeredRole,
      p_expires_in_days: 7,
    })
    .single();

  if (error) throw error;
  const invitation = data as CreatedInvitationRow;
  return {
    invitationId: invitation.invitation_id,
    code: invitation.invite_code,
    expiresAt: invitation.expires_at,
  };
}

export async function acceptTripInvitation(tokenOrCode: string): Promise<InvitationAcceptance> {
  await getAuthenticatedUserId();
  const { data, error } = await supabase
    .rpc('accept_trip_invitation', { p_token_or_code: tokenOrCode.trim() })
    .single();

  if (error) throw error;
  const result = data as InvitationAcceptanceRow;
  return {
    accepted: result.accepted,
    outcome: result.outcome,
    tripId: result.trip_id,
  };
}

export async function revokeTripInvitation(invitationId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('revoke_trip_invitation', {
    p_invitation_id: invitationId,
  });

  if (error) throw error;
}

export async function removeTripMember(tripMemberId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('remove_trip_member', {
    p_trip_member_id: tripMemberId,
  });

  if (error) throw error;
}

export async function leaveTrip(tripId: string): Promise<void> {
  await getAuthenticatedUserId();
  const { error } = await supabase.rpc('leave_trip', { p_trip_id: tripId });

  if (error) throw error;
}
