import { useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Share, StyleSheet, Text, View } from "react-native";

import {
  Card,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  StatusBadge,
  TextInput,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import type { TripRole } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";
import {
  createTripInvitation,
  fetchPendingTripInvitations,
  fetchTripCollaborationPermissions,
  fetchTripMembers,
  leaveTrip,
  removeTripMember,
  revokeTripInvitation,
} from "@/services/collaborationService";
import type {
  CreatedTripInvitation,
  PendingTripInvitation,
  TripCollaborationPermissions,
  TripMember,
} from "@/services/collaborationService";

type Theme = ReturnType<typeof useTheme>;

type Confirmation =
  | { kind: "remove"; member: TripMember }
  | { kind: "revoke"; invitation: PendingTripInvitation }
  | { kind: "replace"; invitation: PendingTripInvitation }
  | { kind: "leave" };

function createStyles(theme: Theme) {
  return StyleSheet.create({
    content: {
      gap: Spacing.three,
    },
    sectionCard: {
      gap: Spacing.three,
      padding: Spacing.three,
    },
    memberList: {
      gap: Spacing.two,
    },
    inviteMemberButton: {
      alignSelf: "flex-end",
      borderColor: theme.borderStrong,
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 44,
      width: 44,
    },
    memberPreview: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    memberAvatars: {
      flexDirection: "row",
      gap: Spacing.one,
    },
    memberAvatar: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    memberAvatarInitials: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "700",
    },
    memberPreviewCopy: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      flex: 1,
    },
    memberRow: {
      alignItems: "center",
      borderBottomColor: theme.divider,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "space-between",
      paddingBottom: Spacing.two,
    },
    memberCopy: {
      flex: 1,
      gap: Spacing.one,
      minWidth: 0,
    },
    memberName: {
      ...Typography.label,
      color: theme.text,
    },
    badges: {
      alignItems: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.one,
    },
    smallButton: {
      minHeight: 44,
      paddingHorizontal: Spacing.two,
    },
    invitationForm: {
      gap: Spacing.two,
    },
    invitationRow: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    invitationActions: {
      gap: Spacing.two,
    },
    invitationMetaList: {
      gap: Spacing.one,
    },
    invitationStatus: {
      ...Typography.label,
      color: theme.text,
    },
    invitationExpired: {
      ...Typography.label,
      color: theme.danger,
    },
    invitationText: {
      ...Typography.bodySmall,
      color: theme.text,
    },
    invitationMeta: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    inviteCodeBox: {
      backgroundColor: theme.backgroundSelected,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    inviteCodeLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    inviteCode: {
      ...Typography.title,
      color: theme.primary,
      letterSpacing: 1.5,
    },
    helper: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    message: {
      ...Typography.bodySmall,
      color: theme.success,
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    actions: {
      gap: Spacing.two,
    },
  });
}

function formatRole(role: TripRole): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function memberInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase() ?? "")
      .join("") || "T"
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

export function TripCollaborationPanel({
  tripId,
  tripTitle,
  membershipRole,
  onTripLeft,
  hideMembersHeading = false,
  compactMembers = false,
  showAllMembers = true,
}: {
  tripId: string;
  tripTitle: string;
  membershipRole: TripRole | null;
  onTripLeft: () => void;
  hideMembersHeading?: boolean;
  compactMembers?: boolean;
  showAllMembers?: boolean;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { refreshTrips } = useTravel();
  const [members, setMembers] = useState<TripMember[]>([]);
  const [permissions, setPermissions] =
    useState<TripCollaborationPermissions | null>(null);
  const [invitations, setInvitations] = useState<PendingTripInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [createdInvitation, setCreatedInvitation] =
    useState<CreatedTripInvitation | null>(null);
  const [createdInvitationTripId, setCreatedInvitationTripId] = useState<
    string | null
  >(null);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [creating, setCreating] = useState(false);
  const [copying, setCopying] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [loadedTripId, setLoadedTripId] = useState<string | null>(null);
  const requestId = useRef(0);
  const creatingRef = useRef(false);
  const confirmingRef = useRef(false);

  const loadCollaboration = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    try {
      const [loadedMembers, loadedPermissions] = await Promise.all([
        fetchTripMembers(tripId),
        fetchTripCollaborationPermissions(tripId),
      ]);
      const loadedInvitations = loadedPermissions.canInviteMembers
        ? await fetchPendingTripInvitations(tripId)
        : [];
      if (currentRequestId !== requestId.current) return;
      if (!loadedPermissions.canInviteMembers) {
        setCreatedInvitation(null);
        setCreatedInvitationTripId(null);
      }
      setMembers(loadedMembers);
      setPermissions(loadedPermissions);
      setInvitations(loadedInvitations);
      setLoadedTripId(tripId);
      setLoadError(null);
      setCurrentTime(Date.now());
    } catch (error) {
      if (currentRequestId === requestId.current)
        setLoadError(errorText(error));
    } finally {
      if (currentRequestId === requestId.current) setLoading(false);
    }
  }, [tripId]);

  const refreshCollaboration = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLoadedTripId(null);
    setMembers([]);
    setPermissions(null);
    setInvitations([]);
    await loadCollaboration();
  }, [loadCollaboration]);

  useFocusEffect(
    useCallback(() => {
      void refreshCollaboration();
      return () => {
        requestId.current += 1;
      };
    }, [refreshCollaboration]),
  );

  useEffect(() => {
    const nextExpiration = invitations.reduce((earliest, invitation) => {
      const expiresAt = new Date(invitation.expiresAt).getTime();
      return expiresAt > Date.now() ? Math.min(earliest, expiresAt) : earliest;
    }, Number.POSITIVE_INFINITY);
    if (!Number.isFinite(nextExpiration)) return undefined;

    const expirationTimer = setTimeout(
      () => setCurrentTime(Date.now()),
      Math.max(0, nextExpiration - Date.now() + 1),
    );
    return () => clearTimeout(expirationTimer);
  }, [invitations, currentTime]);

  const canInvite =
    loadedTripId === tripId && permissions?.canInviteMembers === true;
  const canRemove =
    loadedTripId === tripId && permissions?.canRemoveMembers === true;
  const canLeave = membershipRole !== null && membershipRole !== "owner";
  const hasCreatedInvitation =
    createdInvitation !== null && createdInvitationTripId === tripId;

  const handleCreateInvitation = async () => {
    if (creatingRef.current || confirmingRef.current) return;
    setActionError(null);
    setNotice(null);
    setCopyNotice(null);
    const normalizedEmail = email.trim();
    if (
      normalizedEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      setActionError(
        "Enter a valid email address, or leave the field blank for a code anyone can use.",
      );
      return;
    }

    creatingRef.current = true;
    setCreating(true);
    try {
      const created = await createTripInvitation(
        tripId,
        normalizedEmail || undefined,
      );
      setCreatedInvitation(created);
      setCreatedInvitationTripId(tripId);
      setEmail("");
      setNotice(
        "Invitation code created. Copy or share it now; it cannot be retrieved after leaving this screen.",
      );
      await refreshCollaboration();
    } catch (error) {
      await refreshCollaboration();
      setActionError(errorText(error));
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const handleCopyInvitation = async () => {
    if (!createdInvitation || createdInvitationTripId !== tripId) return;
    setCopying(true);
    setCopyNotice(null);
    setActionError(null);
    try {
      await Clipboard.setStringAsync(createdInvitation.code, {
        android: { isSensitive: true },
      });
      setCopyNotice(
        "Invitation code copied. Share it before leaving this screen.",
      );
    } catch (error) {
      setActionError(`Could not copy the invitation code: ${errorText(error)}`);
    } finally {
      setCopying(false);
    }
  };

  const handleShareInvitation = async () => {
    if (!createdInvitation || createdInvitationTripId !== tripId) return;
    const details = [
      `TravelMate invitation for ${tripTitle}`,
      `Invitation code: ${createdInvitation.code}`,
      `Expires: ${formatDate(createdInvitation.expiresAt)}`,
      "Enter this code in TravelMate to join the trip.",
    ].join("\n");

    setSharing(true);
    setCopyNotice(null);
    setActionError(null);
    try {
      if (Platform.OS === "web") {
        const webNavigator = navigator as Navigator & {
          share?: (data: { title: string; text: string }) => Promise<void>;
        };
        if (typeof webNavigator.share !== "function") {
          throw new Error(
            "Sharing is unavailable in this browser. Use Copy code instead.",
          );
        }
        await webNavigator.share({ title: "Trip invitation", text: details });
        setCopyNotice("Invitation shared.");
      } else {
        const result = await Share.share({
          message: details,
          title: "Trip invitation",
        });
        setCopyNotice(
          result.action === Share.dismissedAction
            ? "Share sheet closed. You can still copy the code above."
            : "Invitation shared.",
        );
      }
    } catch (error) {
      setActionError(`Could not share the invitation: ${errorText(error)}`);
    } finally {
      setSharing(false);
    }
  };

  const handleConfirmation = async () => {
    if (!confirmation || confirmingRef.current || creatingRef.current) return;
    const selectedConfirmation = confirmation;
    confirmingRef.current = true;
    setConfirming(true);
    setActionError(null);
    setNotice(null);
    try {
      if (selectedConfirmation.kind === "remove") {
        await removeTripMember(selectedConfirmation.member.id);
        setNotice(
          `${selectedConfirmation.member.name} was removed from the trip.`,
        );
        setConfirmation(null);
        await refreshCollaboration();
        try {
          await refreshTrips();
        } catch (error) {
          setActionError(
            `Member removed, but trip summaries could not be refreshed: ${errorText(error)}`,
          );
        }
      } else if (selectedConfirmation.kind === "revoke") {
        try {
          await revokeTripInvitation(selectedConfirmation.invitation.id);
        } catch (error) {
          setConfirmation(null);
          await refreshCollaboration();
          setActionError(
            `Could not confirm that the invitation was revoked. Refresh the list before trying again. ${errorText(error)}`,
          );
          return;
        }
        if (
          createdInvitation?.invitationId === selectedConfirmation.invitation.id
        ) {
          setCreatedInvitation(null);
          setCreatedInvitationTripId(null);
        }
        setNotice("Invitation revoked.");
        setConfirmation(null);
        await refreshCollaboration();
      } else if (selectedConfirmation.kind === "replace") {
        const oldInvitation = selectedConfirmation.invitation;
        try {
          await revokeTripInvitation(oldInvitation.id);
        } catch (error) {
          setConfirmation(null);
          await refreshCollaboration();
          setActionError(
            `Could not confirm revocation of the existing invitation, so no replacement was attempted. Refresh the list before trying again. ${errorText(error)}`,
          );
          return;
        }

        setConfirmation(null);
        if (createdInvitation?.invitationId === oldInvitation.id) {
          setCreatedInvitation(null);
          setCreatedInvitationTripId(null);
        }

        let replacement: CreatedTripInvitation;
        try {
          replacement = await createTripInvitation(
            tripId,
            oldInvitation.email ?? undefined,
            oldInvitation.offeredRole,
          );
        } catch (error) {
          await refreshCollaboration();
          setActionError(
            `The old invitation was revoked, but a replacement could not be created. Create a new invitation. ${errorText(error)}`,
          );
          return;
        }

        setCreatedInvitation(replacement);
        setCreatedInvitationTripId(tripId);
        setCopyNotice(null);
        setNotice(
          "Invitation replaced. Copy or share the new code now; it cannot be retrieved after leaving this screen.",
        );
        await refreshCollaboration();
      } else {
        await leaveTrip(tripId);
        setConfirmation(null);
        try {
          await refreshTrips();
        } catch (error) {
          setActionError(
            `You left the trip, but your trip list could not be refreshed: ${errorText(error)}`,
          );
        }
        onTripLeft();
      }
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      confirmingRef.current = false;
      setConfirming(false);
    }
  };

  const confirmationCopy =
    confirmation?.kind === "remove"
      ? {
          title: "Remove this member?",
          message: `Remove ${confirmation.member.name} from ${tripTitle}?`,
          confirmLabel: "Remove member",
        }
      : confirmation?.kind === "revoke"
        ? {
            title: "Revoke this invitation?",
            message:
              "Anyone using this pending invitation code will no longer be able to join.",
            confirmLabel: "Revoke invitation",
          }
        : confirmation?.kind === "replace"
          ? {
              title: "Replace this invitation?",
              message:
                "The current code will be revoked first. A new code will be created for the same invitee and role. You must copy or share the new code before leaving this screen.",
              confirmLabel: "Replace invitation",
            }
          : {
              title: "Leave this trip?",
              message: `You will lose access to ${tripTitle} and its shared planning details.`,
              confirmLabel: "Leave trip",
            };

  return (
    <View style={styles.content}>
      <Card style={styles.sectionCard}>
        {!hideMembersHeading ? (
          <SectionHeading
            title="Members"
            subtitle="People with access to this trip"
          />
        ) : null}
        {loading ? <LoadingState label="Loading members…" /> : null}
        {!loading && loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => void refreshCollaboration()}
            retryLabel="Try again"
          />
        ) : null}
        {!loading && !loadError && members.length === 0 ? (
          <EmptyState
            title="No active members"
            message="Trip members will appear here."
          />
        ) : null}
        {!loading &&
        !loadError &&
        members.length > 0 &&
        compactMembers &&
        !showAllMembers ? (
          <View style={styles.memberPreview}>
            <View
              accessibilityLabel={`${members.length} trip members`}
              style={styles.memberAvatars}
            >
              {members.slice(0, 4).map((member) => (
                <View
                  accessibilityLabel={member.name}
                  key={member.id}
                  style={styles.memberAvatar}
                >
                  <Text style={styles.memberAvatarInitials}>
                    {memberInitials(member.name)}
                  </Text>
                </View>
              ))}
            </View>
            <Text numberOfLines={2} style={styles.memberPreviewCopy}>
              {members.length} {members.length === 1 ? "member" : "members"}
              {members.length > 0
                ? ` · ${members
                    .slice(0, 2)
                    .map((member) => member.name)
                    .join(", ")}`
                : ""}
            </Text>
          </View>
        ) : null}
        {!loading &&
        !loadError &&
        members.length > 0 &&
        (!compactMembers || showAllMembers) ? (
          <View style={styles.memberList}>
            {members.map((member) => {
              const canRemoveMember =
                canRemove &&
                member.role !== "owner" &&
                !member.isCurrentUser &&
                (member.role !== "admin" || membershipRole === "owner");
              return (
                <View key={member.id} style={styles.memberRow}>
                  <View style={styles.memberCopy}>
                    <Text numberOfLines={1} style={styles.memberName}>
                      {member.name}
                      {member.isCurrentUser ? " (You)" : ""}
                    </Text>
                    <View style={styles.badges}>
                      <StatusBadge
                        label={formatRole(member.role)}
                        tone="brand"
                      />
                      <StatusBadge label="Active" tone="success" />
                    </View>
                  </View>
                  {canRemoveMember ? (
                    <SecondaryButton
                      onPress={() =>
                        setConfirmation({ kind: "remove", member })
                      }
                      style={styles.smallButton}
                      textStyle={{ color: theme.danger }}
                      title="Remove"
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
        {canInvite && (!compactMembers || showAllMembers) ? (
          <IconButton
            accessibilityLabel={
              showInviteForm ? "Hide invite member form" : "Invite a member"
            }
            icon={
              <SymbolView
                name={
                  showInviteForm
                    ? { ios: "xmark", android: "close", web: "close" }
                    : { ios: "plus", android: "add", web: "add" }
                }
                size={20}
                tintColor={theme.primary}
              />
            }
            onPress={() => setShowInviteForm((current) => !current)}
            style={styles.inviteMemberButton}
            variant="ghost"
          />
        ) : null}
        {canLeave && (!compactMembers || showAllMembers) ? (
          <SecondaryButton
            onPress={() => setConfirmation({ kind: "leave" })}
            style={styles.actions}
            textStyle={{ color: theme.danger }}
            title="Leave trip"
          />
        ) : null}
      </Card>

      {(!compactMembers || showAllMembers) &&
      ((canInvite && showInviteForm) || hasCreatedInvitation) ? (
        <Card style={styles.sectionCard}>
          {canInvite && showInviteForm ? (
            <>
              <SectionHeading
                title="Invite someone"
                subtitle="Codes expire after seven days."
              />
              <Text style={styles.helper}>
                Share the code yourself. TravelMate does not email invitations
                automatically. Copy or share a new code before leaving this
                screen; it cannot be retrieved later.
              </Text>
              <View style={styles.invitationForm}>
                <TextInput
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  label="Email (optional)"
                  onChangeText={setEmail}
                  placeholder="name@example.com"
                  value={email}
                />
                <PrimaryButton
                  accessibilityLabel="Create a trip invitation code"
                  disabled={creating || confirming}
                  loading={creating}
                  onPress={() => void handleCreateInvitation()}
                  title={creating ? "Creating code…" : "Create invitation code"}
                />
              </View>
            </>
          ) : null}

          {hasCreatedInvitation && createdInvitation ? (
            <View style={styles.inviteCodeBox}>
              <Text style={styles.inviteCodeLabel}>
                Invitation code · expires{" "}
                {formatDate(createdInvitation.expiresAt)}
              </Text>
              <Text selectable style={styles.inviteCode}>
                {createdInvitation.code}
              </Text>
              <SecondaryButton
                accessibilityLabel="Copy invitation code"
                disabled={copying || sharing || confirming}
                loading={copying}
                onPress={() => void handleCopyInvitation()}
                title="Copy code"
              />
              <SecondaryButton
                accessibilityLabel="Share invitation code"
                disabled={copying || sharing || confirming}
                loading={sharing}
                onPress={() => void handleShareInvitation()}
                title="Share invitation"
              />
              {copyNotice ? (
                <Text style={styles.message}>{copyNotice}</Text>
              ) : null}
            </View>
          ) : null}

          {canInvite && showInviteForm ? (
            <>
              <SectionHeading title="Pending invitations" />
              {loading ? <LoadingState label="Loading invitations…" /> : null}
              {!loading && !loadError && invitations.length === 0 ? (
                <Text style={styles.helper}>
                  There are no pending invitations.
                </Text>
              ) : null}
              {!loading && !loadError && invitations.length > 0 ? (
                <View style={styles.memberList}>
                  {invitations.map((invitation) => {
                    const isExpired =
                      new Date(invitation.expiresAt).getTime() <= currentTime;
                    return (
                      <View key={invitation.id} style={styles.invitationRow}>
                        <View style={styles.invitationMetaList}>
                          <Text style={styles.invitationText}>
                            {invitation.email
                              ? `To: ${invitation.email}`
                              : "For: Anyone with the code"}
                          </Text>
                          <Text style={styles.invitationMeta}>
                            Offered role: {formatRole(invitation.offeredRole)}
                          </Text>
                          <Text
                            style={
                              isExpired
                                ? styles.invitationExpired
                                : styles.invitationStatus
                            }
                          >
                            Status: {isExpired ? "Expired" : "Pending"}
                          </Text>
                          <Text style={styles.invitationMeta}>
                            Created: {formatDate(invitation.createdAt)}
                          </Text>
                          <Text style={styles.invitationMeta}>
                            Expires: {formatDate(invitation.expiresAt)}
                          </Text>
                        </View>
                        {!isExpired ? (
                          <View style={styles.invitationActions}>
                            {invitation.offeredRole !== "admin" ||
                            membershipRole === "owner" ? (
                              <SecondaryButton
                                accessibilityLabel={`Replace invitation for ${invitation.email || "any invitee"}`}
                                disabled={confirming || creating}
                                onPress={() =>
                                  setConfirmation({
                                    kind: "replace",
                                    invitation,
                                  })
                                }
                                style={styles.smallButton}
                                title="Replace invitation"
                              />
                            ) : null}
                            <SecondaryButton
                              accessibilityLabel={`Revoke invitation for ${invitation.email || "any invitee"}`}
                              disabled={confirming || creating}
                              onPress={() =>
                                setConfirmation({ kind: "revoke", invitation })
                              }
                              style={styles.smallButton}
                              textStyle={{ color: theme.danger }}
                              title="Revoke invitation"
                            />
                          </View>
                        ) : (
                          <Text style={styles.invitationMeta}>
                            This invitation has expired and cannot be used.
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </>
          ) : null}
        </Card>
      ) : null}

      {notice ? <Text style={styles.message}>{notice}</Text> : null}
      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {actionError}
        </Text>
      ) : null}

      <ConfirmationDialog
        busy={confirming}
        cancelLabel="Cancel"
        confirmLabel={
          confirming ? "Please wait…" : confirmationCopy.confirmLabel
        }
        destructive
        message={confirmationCopy.message}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => void handleConfirmation()}
        title={confirmationCopy.title}
        visible={confirmation !== null}
      />
    </View>
  );
}
