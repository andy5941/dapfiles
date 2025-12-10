import React from 'react';
import { debugLog, debugError } from '../lib/debug';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../lib/supabase';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../lib/constants';

export default function AppleSignInButton() {
  const [loading, setLoading] = React.useState(false);

  const handleAppleSignIn = async () => {
    try {
      setLoading(true);

      // Get Apple credential
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      debugLog('Apple credential received');

      // Sign in with Supabase using Apple token
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken!,
      });

      if (error) {
        throw error;
      }

      debugLog('Supabase auth successful, user:', data.user?.id);

      // Check if user has a profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user?.id)
        .single();

      if (profileError || !profile) {
        debugLog('No profile found, creating one...');
        
        // Create profile with Apple info
        const firstName = credential.fullName?.givenName || '';
        const lastName = credential.fullName?.familyName || '';
        const email = credential.email || data.user?.email || '';
        
        // Generate username from name or email
        let baseUsername = firstName && lastName 
          ? `${firstName}${lastName}`.toLowerCase().replace(/\s+/g, '')
          : email.split('@')[0] || `user${Date.now()}`;
        
        // Ensure username is unique by adding random suffix if needed
        let username = baseUsername.substring(0, 20);
        let attempts = 0;
        let insertError = null;
        
        while (attempts < 5) {
          const { error: insertErr } = await supabase.from('profiles').insert({
            id: data.user?.id,
            username: attempts === 0 ? username : `${username}${Math.floor(Math.random() * 1000)}`,
            display_name: firstName && lastName ? `${firstName} ${lastName}` : baseUsername,
            email: email,
          });
          
          if (!insertErr) {
            debugLog('Profile created successfully');
            break;
          }
          
          // If duplicate username, try again with random suffix
          if (insertErr.code === '23505') {
            debugLog('Username taken, trying again...');
            attempts++;
            insertError = insertErr;
          } else {
            throw insertErr;
          }
        }
        
        if (attempts >= 5) {
          throw new Error('Could not create unique username');
        }

        // Mark that we need onboarding
        await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING_COMPLETE);
        
        // Navigate to onboarding for new users
        debugLog('Navigating to onboarding');
        router.replace('/onboarding');
      } else {
        debugLog('Profile exists, navigating to tabs');
        // Existing user - go to main app
        router.replace('/(tabs)');
      }
    } catch (error: any) {
      if (error.code === 'ERR_REQUEST_CANCELED') {
        // User canceled - do nothing
        return;
      }
      debugError('Apple sign in error:', error);
      Alert.alert('Error', 'Failed to sign in with Apple. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <TouchableOpacity
      style={styles.button}
      onPress={handleAppleSignIn}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color="#000" />
      ) : (
        <>
          <Ionicons name="logo-apple" size={20} color="#000" />
          <Text style={styles.buttonText}>Continue with Apple</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  buttonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});