
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, KeyRound, Users } from 'lucide-react-native';
import Screen from '@/components/screen';
import { supabase } from '@/lib/supabase';
import { useBusiness } from '@/lib/business-context';
import { useAuth } from '@/lib/auth-context';

export default function AcceptInvitationScreen() {
  const { user } = useAuth();
  const { refreshBusinesses } = useBusiness();

  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAcceptInvitation = async () => {
    const invitationToken = token.trim();

    if (!invitationToken) {
      Alert.alert('Invitation code required', 'Enter your invitation code.');
      return;
    }

    if (!user) {
      Alert.alert(
        'Sign in required',
        'Please sign in to your account before accepting an invitation.'
      );
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.rpc(
        'accept_business_invitation',
        {
          p_token: invitationToken,
        }
      );

      if (error) throw error;

      const result = Array.isArray(data) ? data[0] : data;
      const businessId =
        typeof result === 'string'
          ? result
          : result?.business_id ?? null;

      await refreshBusinesses(businessId ?? undefined);

      Alert.alert(
        "You're in!",
        'You have successfully joined the business.',
        [
          {
            text: 'Continue',
            onPress: () => router.replace('/(tabs)'),
          },
        ]
      );
    } catch (error: any) {
      Alert.alert(
        'Unable to accept invitation',
        error.message || 'Check the invitation code and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <ArrowLeft size={21} color="#172033" />
        </Pressable>

        <View style={styles.main}>
          <View style={styles.iconContainer}>
            <Users size={34} color="#2563EB" />
          </View>

          <Text style={styles.title}>Join a business</Text>

          <Text style={styles.description}>
            Enter the invitation code shared with you by the business owner
            or manager.
          </Text>

          <View style={styles.form}>
            <Text style={styles.label}>Invitation code</Text>

            <View style={styles.inputContainer}>
              <KeyRound size={19} color="#94A3B8" />

              <TextInput
                style={styles.input}
                placeholder="Enter invitation code"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                value={token}
                onChangeText={setToken}
              />
            </View>

            <Pressable
              style={[
                styles.submitButton,
                loading && styles.disabledButton,
              ]}
              onPress={handleAcceptInvitation}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitButtonText}>
                  Accept invitation
                </Text>
              )}
            </Pressable>
          </View>

          <Text style={styles.note}>
            Make sure you're signed in with the email address the invitation
            was sent to.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  main: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 60,
  },
  iconContainer: {
    width: 70,
    height: 70,
    borderRadius: 22,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    color: '#172033',
  },
  description: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 22,
    marginTop: 10,
    marginBottom: 32,
  },
  form: {
    gap: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  inputContainer: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 15,
    gap: 12,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#172033',
  },
  submitButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  disabledButton: {
    opacity: 0.65,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  note: {
    fontSize: 12,
    lineHeight: 19,
    color: '#94A3B8',
    marginTop: 22,
  },
});
