import { View, TouchableOpacity, Alert, StyleSheet, Linking, Text as RNText } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import Text from '../../components/Text';
import DapLogo from '../../components/DapLogo';
import AppleSignInButton from '../../components/AppleSignInButton';
import { colors, spacing } from '../../lib/designSystem';

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const signInWithEmail = async () => {
    Alert.prompt(
      'Sign in with Email',
      'Enter your email address',
      async (email) => {
        if (!email) return;
        
        try {
          setLoading(true);
          const { error } = await supabase.auth.signInWithOtp({
            email: email.toLowerCase().trim(),
            options: {
              emailRedirectTo: 'dap://',
            },
          });

          if (error) throw error;
          
          Alert.alert('Success', 'Check your email for the login link!');
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally {
          setLoading(false);
        }
      },
      'plain-text',
      '',
      'email-address'
    );
  };

  const signInWithPassword = async () => {
    Alert.prompt(
      'Email',
      'Enter your email',
      async (email) => {
        if (!email) return;
        
        Alert.prompt(
          'Password',
          'Enter your password',
          async (password) => {
            if (!password) return;
            
            try {
              setLoading(true);
              const { error, data } = await supabase.auth.signInWithPassword({
                email: email.toLowerCase().trim(),
                password: password,
              });

              if (error) throw error;
              
              // Manually navigate to home after successful login
              setTimeout(() => {
                router.replace('/(tabs)');
              }, 100);
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setLoading(false);
            }
          },
          'secure-text'
        );
      },
      'plain-text',
      '',
      'email-address'
    );
  };

  return (
    <View style={styles.container}>
      {/* Logo/Title section */}
      <View style={styles.header}>
        <DapLogo size="large" />
        <RNText style={styles.subtitle}>Challenge friends. Build habits. Dap up.</RNText>
      </View>

      {/* Spacer to push buttons down */}
      <View style={{ flex: 1 }} />
      
      {/* Buttons section */}
      <View style={styles.buttonsContainer}>
        {/* Apple Sign In Button */}
        <AppleSignInButton />

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <RNText style={styles.dividerText}>or</RNText>
          <View style={styles.dividerLine} />
        </View>

        {/* Email/Password Options */}
        <TouchableOpacity
          onPress={signInWithEmail}
          disabled={loading}
          style={styles.button}
          activeOpacity={0.8}
        >
          <RNText style={styles.buttonText}>Continue with Email</RNText>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={signInWithPassword}
          disabled={loading}
          style={[styles.button, styles.buttonSecondary]}
          activeOpacity={0.8}
        >
          <RNText style={styles.buttonText}>Sign In with Password</RNText>
        </TouchableOpacity>
      </View>

      {/* Legal Links */}
      <LegalLinks />
    </View>
  );
}

function LegalLinks() {
  const openPrivacy = () => {
    Linking.openURL('https://getdap.app/privacy');
  };

  const openTerms = () => {
    Linking.openURL('https://getdap.app/terms');
  };

  return (
    <View style={styles.legalContainer}>
      <Text variant="caption" color="secondary" style={styles.legalText}>
        By signing up, you agree to our{' '}
        <Text 
          variant="caption"
          style={styles.legalLink}
          onPress={openTerms}
        >
          Terms of Service
        </Text>
        {' '}and{' '}
        <Text 
          variant="caption"
          style={styles.legalLink}
          onPress={openPrivacy}
        >
          Privacy Policy
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
    paddingTop: 140,
  },
  header: {
    paddingHorizontal: spacing['3xl'],
    alignItems: 'center',
    marginTop: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    letterSpacing: -1.5,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 17,
    color: '#A3A3A3',
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    letterSpacing: -0.3,
    lineHeight: 24,
  },
  buttonsContainer: {
    paddingHorizontal: spacing['3xl'],
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  button: {
    width: '100%',
    backgroundColor: '#BE5103',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonSecondary: {
    backgroundColor: colors.background.secondary,
  },
  buttonText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.2,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#2C2C2E',
  },
  dividerText: {
    color: '#666',
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  legalContainer: {
    paddingHorizontal: spacing['3xl'],
    paddingBottom: 40,
  },
  legalText: {
    textAlign: 'center',
    lineHeight: 20,
  },
  legalLink: {
    color: '#BE5103',
    textDecorationLine: 'underline',
  },
});