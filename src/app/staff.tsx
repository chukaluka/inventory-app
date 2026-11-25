
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ChevronDown,
  Mail,
  MoreVertical,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
  X,
} from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';

type Member = {
  id: string;
  user_id: string;
  role: 'owner' | 'manager' | 'staff';
  created_at: string;
  full_name: string | null;
  phone: string | null;
};

type Invitation = {
  id: string;
  email: string;
  role: 'manager' | 'staff';
  expires_at: string;
  created_at: string;
};

type NewInvitation = {
  invitation_token: string;
  expires_at: string;
} | null;

export default function StaffScreen() {
  const { activeBusiness, role } = useBusiness();

  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [inviteVisible, setInviteVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'manager' | 'staff'>('staff');
  const [inviting, setInviting] = useState(false);
  const [newInvitation, setNewInvitation] =
    useState<NewInvitation>(null);

  const canInvite = role === 'owner' || role === 'manager';

  const loadStaff = useCallback(async () => {
    if (!activeBusiness?.id) {
      setMembers([]);
      setInvitations([]);
      setLoading(false);
      return;
    }

    try {
      const { data: membershipData, error: membershipError } =
        await supabase
          .from('business_members')
          .select('id, user_id, role, created_at')
          .eq('business_id', activeBusiness.id)
          .order('created_at', { ascending: true });

      if (membershipError) throw membershipError;

      const userIds = (membershipData ?? []).map(
        (member) => member.user_id
      );

      let profiles: {
        id: string;
        full_name: string | null;
        phone: string | null;
      }[] = [];

      if (userIds.length > 0) {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', userIds);

        if (error) throw error;
        profiles = data ?? [];
      }

      const formattedMembers: Member[] = (membershipData ?? []).map(
        (member) => {
          const profile = profiles.find(
            (item) => item.id === member.user_id
          );

          return {
            ...member,
            role: member.role as Member['role'],
            full_name: profile?.full_name ?? null,
            phone: profile?.phone ?? null,
          };
        }
      );

      setMembers(formattedMembers);

      if (canInvite) {
        const { data: invitationData, error: invitationError } =
          await supabase
            .from('invitations')
            .select('id, email, role, expires_at, created_at')
            .eq('business_id', activeBusiness.id)
            .is('accepted_at', null)
            .gt('expires_at', new Date().toISOString())
            .order('created_at', { ascending: false });

        if (invitationError) throw invitationError;

        setInvitations(
          (invitationData ?? []) as Invitation[]
        );
      } else {
        setInvitations([]);
      }
    } catch (error: any) {
      Alert.alert(
        'Unable to load staff',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeBusiness?.id, canInvite]);

  useEffect(() => {
    setLoading(true);
    loadStaff();
  }, [loadStaff]);

  const handleInvite = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      Alert.alert('Invalid email', 'Enter a valid email address.');
      return;
    }

    if (!activeBusiness?.id) return;

    setInviting(true);

    try {
      const { data, error } = await supabase.rpc(
        'create_business_invitation',
        {
          p_business_id: activeBusiness.id,
          p_email: normalizedEmail,
          p_role: inviteRole,
        }
      );

      if (error) throw error;

      const invitation = Array.isArray(data) ? data[0] : data;

      if (!invitation?.invitation_token) {
        throw new Error('The invitation token was not returned.');
      }

      setNewInvitation({
        invitation_token: invitation.invitation_token,
        expires_at: invitation.expires_at,
      });

      setEmail('');
      setInviteVisible(false);
      await loadStaff();
    } catch (error: any) {
      Alert.alert(
        'Invitation failed',
        error.message || 'Please try again.'
      );
    } finally {
      setInviting(false);
    }
  };

  const shareInvitation = async () => {
    if (!newInvitation) return;

    try {
      await Share.share({
        message:
          `You've been invited to join ${activeBusiness?.name} on Inventory App.\n\n` +
          `Invitation code: ${newInvitation.invitation_token}\n\n` +
          `Please open the app and enter this invitation code to join.`,
      });
    } catch {
      Alert.alert('Unable to share', 'Please try again.');
    }
  };

  const handleChangeRole = (member: Member) => {
    if (role !== 'owner' || member.role === 'owner') return;

    const nextRole = member.role === 'staff' ? 'manager' : 'staff';

    Alert.alert(
      'Change member role',
      `Change ${member.full_name || 'this member'} from ${member.role} to ${nextRole}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Make ${nextRole}`,
          onPress: async () => {
            try {
              const { error } = await supabase.rpc(
                'change_business_member_role',
                {
                  p_business_id: activeBusiness?.id,
                  p_user_id: member.user_id,
                  p_new_role: nextRole,
                }
              );

              if (error) throw error;
              await loadStaff();
            } catch (error: any) {
              Alert.alert(
                'Unable to change role',
                error.message || 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const handleRemoveMember = (member: Member) => {
    if (member.role === 'owner') return;

    Alert.alert(
      'Remove team member',
      `Remove ${member.full_name || 'this member'} from ${activeBusiness?.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.rpc(
                'remove_business_member',
                {
                  p_business_id: activeBusiness?.id,
                  p_user_id: member.user_id,
                }
              );

              if (error) throw error;
              await loadStaff();
            } catch (error: any) {
              Alert.alert(
                'Unable to remove member',
                error.message || 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading your team...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft size={21} color="#172033" />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.title}>Staff</Text>
          <Text style={styles.subtitle}>
            {activeBusiness?.name ?? 'Your business'}
          </Text>
        </View>

        {canInvite && (
          <Pressable
            style={styles.addButton}
            onPress={() => setInviteVisible(true)}
          >
            <Plus size={19} color="#FFFFFF" />
          </Pressable>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadStaff();
            }}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Users size={23} color="#2563EB" />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.summaryNumber}>{members.length}</Text>
            <Text style={styles.summaryLabel}>Team members</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={{ flex: 1 }}>
            <Text style={styles.summaryNumber}>
              {invitations.length}
            </Text>
            <Text style={styles.summaryLabel}>Pending invites</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Your team</Text>
          <Text style={styles.sectionCount}>{members.length} members</Text>
        </View>

        {members.length === 0 ? (
          <View style={styles.emptyCard}>
            <Users size={30} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No team members yet</Text>
            <Text style={styles.emptyText}>
              Invite people to help manage this business.
            </Text>
          </View>
        ) : (
          members.map((member) => (
            <View key={member.id} style={styles.memberCard}>
              <View style={styles.avatar}>
                <UserRound size={21} color="#475569" />
              </View>

              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>
                  {member.full_name || 'Team member'}
                </Text>
                <Text style={styles.memberDetail}>
                  {member.phone || 'Business team'}
                </Text>
                <View
                  style={[
                    styles.roleBadge,
                    member.role === 'owner' && styles.ownerBadge,
                    member.role === 'manager' && styles.managerBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleText,
                      member.role === 'owner' && styles.ownerText,
                      member.role === 'manager' && styles.managerText,
                    ]}
                  >
                    {member.role.toUpperCase()}
                  </Text>
                </View>
              </View>

              {member.role !== 'owner' &&
                ((role === 'owner') ||
                  (role === 'manager' && member.role === 'staff')) && (
                  <View style={styles.memberActions}>
                    {role === 'owner' && (
                      <Pressable
                        style={styles.actionButton}
                        onPress={() => handleChangeRole(member)}
                      >
                        <ShieldCheck size={18} color="#475569" />
                      </Pressable>
                    )}

                    <Pressable
                      style={styles.actionButton}
                      onPress={() => handleRemoveMember(member)}
                    >
                      <Trash2 size={18} color="#DC2626" />
                    </Pressable>
                  </View>
                )}
            </View>
          ))
        )}

        {canInvite && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pending invitations</Text>
              <Text style={styles.sectionCount}>
                {invitations.length} pending
              </Text>
            </View>

            {invitations.length === 0 ? (
              <View style={styles.emptyCard}>
                <Mail size={28} color="#94A3B8" />
                <Text style={styles.emptyTitle}>No pending invitations</Text>
                <Text style={styles.emptyText}>
                  Invitations you create will appear here.
                </Text>
              </View>
            ) : (
              invitations.map((invitation) => (
                <View key={invitation.id} style={styles.invitationCard}>
                  <View style={styles.invitationIcon}>
                    <Mail size={19} color="#64748B" />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                      {invitation.email}
                    </Text>
                    <Text style={styles.memberDetail}>
                      {invitation.role} · Expires {formatDate(invitation.expires_at)}
                    </Text>
                  </View>

                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingText}>PENDING</Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      <Modal
        visible={inviteVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setInviteVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Invite a team member</Text>
                <Text style={styles.modalSubtitle}>
                  Give someone access to this business.
                </Text>
              </View>

              <Pressable onPress={() => setInviteVisible(false)}>
                <X size={22} color="#64748B" />
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>Email address</Text>
            <TextInput
              style={styles.input}
              placeholder="person@example.com"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.inputLabel}>Assign role</Text>

            <View style={styles.roleOptions}>
              {(['staff', 'manager'] as const).map((item) => {
                const disabled = role === 'manager' && item === 'manager';

                return (
                  <Pressable
                    key={item}
                    disabled={disabled}
                    style={[
                      styles.roleOption,
                      inviteRole === item && styles.roleOptionActive,
                      disabled && styles.roleOptionDisabled,
                    ]}
                    onPress={() => setInviteRole(item)}
                  >
                    <Text
                      style={[
                        styles.roleOptionText,
                        inviteRole === item && styles.roleOptionTextActive,
                      ]}
                    >
                      {item === 'staff' ? 'Staff' : 'Manager'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {role === 'manager' && (
              <Text style={styles.permissionNote}>
                Managers can invite staff members only.
              </Text>
            )}

            <Pressable
              style={[
                styles.primaryButton,
                inviting && styles.disabledButton,
              ]}
              onPress={handleInvite}
              disabled={inviting}
            >
              {inviting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Create invitation
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!newInvitation}
        transparent
        animationType="fade"
        onRequestClose={() => setNewInvitation(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.successIcon}>
              <Mail size={25} color="#2563EB" />
            </View>

            <Text style={styles.modalTitle}>Invitation created</Text>
            <Text style={styles.modalSubtitle}>
              Share this invitation code with the person you invited.
            </Text>

            <View style={styles.tokenBox}>
              <Text selectable style={styles.tokenText}>
                {newInvitation?.invitation_token}
              </Text>
            </View>

            <Text style={styles.permissionNote}>
              Expires {newInvitation && formatDate(newInvitation.expires_at)}.
              The recipient will need to enter this code in the app.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={shareInvitation}
            >
              <Text style={styles.primaryButtonText}>Share invitation</Text>
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setNewInvitation(null)}
            >
              <Text style={styles.cancelButtonText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    marginLeft: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: '#172033',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 28,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  summaryNumber: {
    fontSize: 23,
    fontWeight: '700',
    color: '#172033',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  summaryDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#172033',
  },
  sectionCount: {
    fontSize: 12,
    color: '#64748B',
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#172033',
  },
  memberDetail: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    marginTop: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  ownerBadge: {
    backgroundColor: '#EFF6FF',
  },
  managerBadge: {
    backgroundColor: '#F5F3FF',
  },
  roleText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#475569',
  },
  ownerText: {
    color: '#2563EB',
  },
  managerText: {
    color: '#7C3AED',
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionButton: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 28,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 25,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 6,
    textAlign: 'center',
  },
  invitationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  invitationIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pendingBadge: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  pendingText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#C2410C',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#172033',
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 7,
    marginBottom: 22,
    lineHeight: 19,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 9,
  },
  input: {
    height: 52,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 15,
    fontSize: 14,
    color: '#172033',
    marginBottom: 21,
  },
  roleOptions: {
    flexDirection: 'row',
    gap: 10,
  },
  roleOption: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  roleOptionActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  roleOptionDisabled: {
    opacity: 0.45,
  },
  roleOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  roleOptionTextActive: {
    color: '#2563EB',
  },
  permissionNote: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginTop: 12,
    marginBottom: 16,
    textAlign: 'center',
  },
  primaryButton: {
    height: 52,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.65,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 17,
  },
  tokenBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
  },
  tokenText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#172033',
    textAlign: 'center',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 14,
    marginTop: 8,
  },
  cancelButtonText: {
    color: '#64748B',
    fontWeight: '600',
  },
});
