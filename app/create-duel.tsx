import { View, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, Keyboard, Image, KeyboardAvoidingView, Platform } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect, useRef } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../lib/supabase';
import Text from '../components/Text';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../lib/haptics';
import { HABIT_TEMPLATES } from '../lib/habitTemplates';
import { notifyDuelInvite, notifyBattleInvite } from '../lib/notificationService';

type Friend = {
  id: string;
  username: string;
  avatar_url: string | null;
};

type ChallengeType = 'duel' | 'solo' | 'triple';

function CreateDuelScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const customInputRef = useRef<TextInput>(null);
  
  // Wizard state
  const [currentStep, setCurrentStep] = useState(1);
  const [challengeType, setChallengeType] = useState<ChallengeType | null>(null);
  const [habitName, setHabitName] = useState('');
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [selectedFriends, setSelectedFriends] = useState<Friend[]>([]); // For triple threat
  const [duration, setDuration] = useState(7);
  const [customDuration, setCustomDuration] = useState('');
  const [isCustomSelected, setIsCustomSelected] = useState(false);
  const [startDate, setStartDate] = useState<'today' | 'tomorrow'>('today');
  const [wager, setWager] = useState('');
  const [verification, setVerification] = useState('');
  const [requireLivePhoto, setRequireLivePhoto] = useState(false);
  
  // Data
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('');

  // Total steps depends on challenge type
  // Solo: 1 (type) -> 2 (habit) -> 3 (stakes) -> 4 (review) - NO duration, streaks are infinite
  // Duel: 1 (type) -> 2 (habit) -> 3 (opponent) -> 4 (duration) -> 5 (stakes) -> 6 (verification) -> 7 (review)
  // Triple: 1 (type) -> 2 (habit) -> 3 (opponents) -> 4 (duration) -> 5 (stakes) -> 6 (verification) -> 7 (review)
  const totalSteps = challengeType === 'solo' ? 4 : 7;

  // Track if we've already applied template params
  const templateAppliedRef = useRef(false);

  // Pre-fill from template if coming from Quick Start (only once)
  useEffect(() => {
    if (templateAppliedRef.current) return;
    
    if (params.habitName || params.duration || params.wager || params.templateId || params.type) {
      templateAppliedRef.current = true;
    }
    
    if (params.habitName) {
      setHabitName(params.habitName as string);
    }
    if (params.duration) {
      setDuration(parseInt(params.duration as string));
    }
    if (params.wager) {
      setWager(params.wager as string);
    }
    // Pre-fill verification tip from template
    if (params.templateId) {
      const template = HABIT_TEMPLATES.find(t => t.id === params.templateId);
      if (template?.verificationTip) {
        setVerification(template.verificationTip);
      }
    }
    // Pre-select challenge type if passed
    if (params.type === 'solo') {
      setChallengeType('solo');
      setCurrentStep(2);
    } else if (params.type === 'duel') {
      setChallengeType('duel');
      setCurrentStep(2);
    }
  }, []);

  // Get current user and friends
  useEffect(() => {
    loadUserAndFriends();
  }, []);

  const loadUserAndFriends = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      setUserId(user.id);

      // Get current user's profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .single();
      
      if (profile?.username) {
        setUsername(profile.username);
      }

      // Get friends
      const { data: friendsData, error } = await supabase
        .from('friendships')
        .select(`
          friend:profiles!friendships_friend_id_fkey(
            id,
            username,
            avatar_url
          )
        `)
        .eq('user_id', user.id)
        .eq('status', 'accepted');

      if (error) throw error;

      const formattedFriends: Friend[] = (friendsData || [])
        .filter((f: any) => f.friend)
        .map((f: any) => ({
          id: f.friend.id,
          username: f.friend.username,
          avatar_url: f.friend.avatar_url,
        }));

      setFriends(formattedFriends);
    } catch (error) {
      debugError('Error loading friends:', error);
    }
  };

  // Get the actual step content to display based on step number and type
  const getStepContent = () => {
    if (currentStep === 1) return 'type';
    if (currentStep === 2) return 'habit';
    
    if (challengeType === 'solo') {
      // Solo: no duration step, streaks are infinite
      if (currentStep === 3) return 'stakes';
      if (currentStep === 4) return 'review';
    } else if (challengeType === 'duel') {
      if (currentStep === 3) return 'opponent';
      if (currentStep === 4) return 'duration';
      if (currentStep === 5) return 'stakes';
      if (currentStep === 6) return 'verification';
      if (currentStep === 7) return 'review';
    } else if (challengeType === 'triple') {
      if (currentStep === 3) return 'opponents'; // Select 2 friends
      if (currentStep === 4) return 'duration';
      if (currentStep === 5) return 'stakes';
      if (currentStep === 6) return 'verification';
      if (currentStep === 7) return 'review';
    }
    return 'type';
  };

  const stepContent = getStepContent();

  const handleNext = () => {
    haptics.light();

    // Step 1: Validate challenge type
    if (stepContent === 'type') {
      if (!challengeType) {
        Alert.alert('Selection Required', 'Please choose a challenge type');
        return;
      }
      setCurrentStep(2);
    }
    
    // Step 2: Validate habit name
    else if (stepContent === 'habit') {
      if (!habitName.trim()) {
        Alert.alert('Habit Required', 'Please enter a habit name');
        return;
      }
      setCurrentStep(3);
    }
    
    // Step 3 (duel only): Validate opponent selection
    else if (stepContent === 'opponent') {
      if (!selectedFriend) {
        Alert.alert('Opponent Required', 'Please select an opponent');
        return;
      }
      setCurrentStep(4);
    }
    
    // Step 3 (triple only): Validate opponents selection
    else if (stepContent === 'opponents') {
      if (selectedFriends.length !== 2) {
        Alert.alert('Two Opponents Required', 'Please select exactly 2 opponents for a Triple Threat');
        return;
      }
      setCurrentStep(4);
    }
    
    // Duration validation
    else if (stepContent === 'duration') {
      if (duration < 1 || duration > 365) {
        Alert.alert('Invalid Duration', 'Duration must be between 1 and 365 days');
        return;
      }
      setCurrentStep(currentStep + 1);
    }
    
    // Stakes (optional, skip to next)
    else if (stepContent === 'stakes') {
      setCurrentStep(currentStep + 1);
    }
    
    // Verification (optional, skip to review)
    else if (stepContent === 'verification') {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    haptics.light();
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleClose = () => {
    haptics.light();
    router.back();
  };

  const handleCreateDuel = async () => {
    if (!userId || !selectedFriend) return;

    setLoading(true);
    haptics.medium();

    try {
      // Duels always start today (use local time)
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const { data: newDuel, error } = await supabase
        .from('duels')
        .insert({
          creator_id: userId,
          opponent_id: selectedFriend.id,
          habit_name: habitName.trim(),
          duration_days: duration,
          wager: wager.trim() || null,
          verification_rules: verification.trim() || null,
          require_live_photo: requireLivePhoto,
          status: 'pending',
          scheduled_start_date: todayStr,
        })
        .select('id')
        .single();

      if (error) throw error;

      // Send push notification to opponent
      if (newDuel?.id) {
        await notifyDuelInvite(newDuel.id, selectedFriend.id, userId, username, habitName.trim());
      }

      haptics.success();
      Alert.alert('Challenge Sent! 🎯', `Your duel has been sent to ${selectedFriend.username}.`);
      router.back();
    } catch (error) {
      debugError('Error creating duel:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to create duel. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateChallenge = async () => {
    if (!userId) return;

    setLoading(true);
    haptics.medium();

    try {
      // Calculate start date based on user selection (use local time)
      const now = new Date();
      const calculatedStartDate = startDate === 'tomorrow' 
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      // Format as local YYYY-MM-DD (not UTC)
      const formatLocalDate = (d: Date) => 
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

      const { error } = await supabase
        .from('challenges')
        .insert({
          user_id: userId,
          habit_name: habitName.trim(),
          stakes: wager.trim() || null,
          is_featured: true, // First challenge is auto-featured
          is_active: true,
          start_date: formatLocalDate(calculatedStartDate),
        });

      if (error) throw error;

      haptics.success();
      const startMessage = startDate === 'tomorrow' ? 'Starting tomorrow!' : 'Starting now!';
      Alert.alert('Challenge Started! 🔥', `Your ${habitName} streak begins. ${startMessage}`);
      router.back();
    } catch (error) {
      debugError('Error creating challenge:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to create challenge. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTripleThreat = async () => {
    if (!userId || selectedFriends.length !== 2) return;

    setLoading(true);
    haptics.medium();

    try {
      // Triple Threats always start today (use local time)
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      // Calculate end date
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() + duration);
      const endDateStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;

      // Create the battle
      const { data: newBattle, error: battleError } = await supabase
        .from('battles')
        .insert({
          creator_id: userId,
          habit_name: habitName.trim(),
          duration_days: duration,
          wager: wager.trim() || null,
          verification_rules: verification.trim() || null,
          require_live_photo: requireLivePhoto,
          status: 'pending',
          start_date: todayStr,
          end_date: endDateStr,
          battle_type: 'triple_threat',
        })
        .select('id')
        .single();

      if (battleError) throw battleError;

      // Add all participants (creator + 2 friends)
      const participants = [
        { battle_id: newBattle.id, user_id: userId, status: 'accepted' },
        { battle_id: newBattle.id, user_id: selectedFriends[0].id, status: 'pending' },
        { battle_id: newBattle.id, user_id: selectedFriends[1].id, status: 'pending' },
      ];

      const { error: participantsError } = await supabase
        .from('battle_participants')
        .insert(participants);

      if (participantsError) throw participantsError;

      // Send push notifications to both opponents
      await Promise.all([
        notifyBattleInvite(newBattle.id, selectedFriends[0].id, userId, username, habitName.trim()),
        notifyBattleInvite(newBattle.id, selectedFriends[1].id, userId, username, habitName.trim()),
      ]);

      haptics.success();
      Alert.alert('Triple Threat Created! ⚔️', `Invites sent to ${selectedFriends[0].username} and ${selectedFriends[1].username}.`);
      router.back();
    } catch (error) {
      debugError('Error creating triple threat:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to create Triple Threat. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    if (challengeType === 'solo') {
      handleCreateChallenge();
    } else if (challengeType === 'triple') {
      handleCreateTripleThreat();
    } else {
      handleCreateDuel();
    }
  };

  const handleCustomDurationPress = () => {
    haptics.light();
    setIsCustomSelected(true);
    setTimeout(() => customInputRef.current?.focus(), 100);
  };

  const handleCustomDurationChange = (text: string) => {
    setCustomDuration(text);
    const days = parseInt(text);
    if (days > 0 && days <= 365) {
      setDuration(days);
    }
  };

  const selectChallengeType = (type: ChallengeType) => {
    haptics.medium();
    setChallengeType(type);
  };

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={[
          styles.header, 
          { borderBottomColor: challengeType === 'solo' 
            ? 'rgba(139, 92, 246, 0.3)' 
            : challengeType === 'duel' 
              ? 'rgba(249, 115, 22, 0.3)' 
              : 'rgba(255,255,255,0.06)' 
          }
        ]}>
          {currentStep > 1 ? (
            <TouchableOpacity onPress={handleBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={handleClose} style={styles.backButton}>
              <Ionicons name="close" size={24} color="white" />
            </TouchableOpacity>
          )}
          
          {/* Progress Dots */}
          <View style={styles.progressDots}>
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.dot,
                  currentStep >= idx + 1 && (challengeType === 'solo' ? styles.dotActiveSolo : styles.dotActive),
                ]}
              />
            ))}
          </View>

          <View style={{ width: 24 }} />
        </View>

        {/* Content */}
        <ScrollView 
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Step 1: Challenge Type */}
          {stepContent === 'type' && (
            <View style={styles.stepContainer}>
              <View style={[styles.iconContainerSmall, { backgroundColor: 'transparent' }]}>
                <Image 
                  source={challengeType === 'solo' 
                    ? require('../assets/dap-icon-purple.png')
                    : require('../assets/dap-icon.png')
                  } 
                  style={{ width: 56, height: 56 }}
                  resizeMode="contain"
                />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                What kind of challenge?
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescriptionCompact}>
                Go solo or compete with friends
              </Text>

              <View style={styles.typeCards}>
                <TouchableOpacity
                  style={[
                    styles.typeCardCompact,
                    challengeType === 'solo' && styles.typeCardSelectedSolo,
                  ]}
                  onPress={() => selectChallengeType('solo')}
                >
                  <View style={styles.typeCardIconSmall}>
                    <Ionicons name="person" size={22} color={challengeType === 'solo' ? '#A855F7' : '#666'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="body" weight="bold" style={styles.typeCardTitle}>
                      Challenge Yourself
                    </Text>
                    <Text variant="caption" color="secondary" style={styles.typeCardDesc}>
                      Build an infinite streak with photo proof
                    </Text>
                  </View>
                  {challengeType === 'solo' && (
                    <Ionicons name="checkmark-circle" size={22} color="#A855F7" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeCardCompact,
                    challengeType === 'duel' && styles.typeCardSelected,
                  ]}
                  onPress={() => selectChallengeType('duel')}
                >
                  <View style={styles.typeCardIconSmall}>
                    <Ionicons name="people" size={22} color={challengeType === 'duel' ? '#F97316' : '#666'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="body" weight="bold" style={styles.typeCardTitle}>
                      Challenge a Friend
                    </Text>
                    <Text variant="caption" color="secondary" style={styles.typeCardDesc}>
                      1v1 duel with accountability
                    </Text>
                  </View>
                  {challengeType === 'duel' && (
                    <Ionicons name="checkmark-circle" size={22} color="#F97316" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeCardCompact,
                    challengeType === 'triple' && styles.typeCardSelected,
                  ]}
                  onPress={() => selectChallengeType('triple')}
                >
                  <View style={styles.typeCardIconSmall}>
                    <Ionicons name="podium" size={22} color={challengeType === 'triple' ? '#F97316' : '#666'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text variant="body" weight="bold" style={styles.typeCardTitle}>
                      Triple Threat
                    </Text>
                    <Text variant="caption" color="secondary" style={styles.typeCardDesc}>
                      3-way battle with podium rankings
                    </Text>
                  </View>
                  {challengeType === 'triple' && (
                    <Ionicons name="checkmark-circle" size={22} color="#F97316" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Step 2: Habit */}
          {stepContent === 'habit' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="flame" size={32} color={challengeType === 'solo' ? '#A855F7' : '#F97316'} />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                What's the habit?
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                Something you can prove with a daily photo
              </Text>

              <TextInput
                style={styles.input}
                placeholder="e.g., Go to the gym, Read 20 pages..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={habitName}
                onChangeText={setHabitName}
                autoFocus
                maxLength={50}
              />
            </View>
          )}

          {/* Step 3 (duel only): Opponent */}
          {stepContent === 'opponent' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="people" size={32} color="#F97316" />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                Choose your opponent
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                Who are you challenging?
              </Text>

              <View style={styles.friendsList}>
                {friends.length === 0 ? (
                  <View style={styles.emptyStateCompact}>
                    <Ionicons name="people-outline" size={32} color="rgba(255,255,255,0.3)" />
                    <Text variant="body" color="secondary" style={{ textAlign: 'center', marginTop: 8 }}>
                      No friends yet. Add some friends to start dueling!
                    </Text>
                  </View>
                ) : (
                  friends.map((friend) => (
                    <TouchableOpacity
                      key={friend.id}
                      style={[
                        styles.friendCardCompact,
                        selectedFriend?.id === friend.id && styles.friendCardSelected,
                      ]}
                      onPress={() => {
                        haptics.light();
                        setSelectedFriend(friend);
                      }}
                    >
                      <View style={styles.avatarSmall}>
                        {friend.avatar_url ? (
                          <Image source={{ uri: friend.avatar_url }} style={styles.avatarImageSmall} />
                        ) : (
                          <Ionicons name="person" size={18} color="#666" />
                        )}
                      </View>
                      <Text variant="body" weight="semibold">
                        {friend.username}
                      </Text>
                      {selectedFriend?.id === friend.id && (
                        <Ionicons name="checkmark-circle" size={20} color="#F97316" style={{ marginLeft: 'auto' }} />
                      )}
                    </TouchableOpacity>
                  ))
                )}
              </View>
            </View>
          )}

          {/* Step 3 (triple only): Select 2 Opponents */}
          {stepContent === 'opponents' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="podium" size={32} color="#F97316" />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                Choose your opponents
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                Select 2 friends ({selectedFriends.length}/2)
              </Text>

              <View style={styles.friendsList}>
                {friends.length < 2 ? (
                  <View style={styles.emptyStateCompact}>
                    <Ionicons name="people-outline" size={32} color="rgba(255,255,255,0.3)" />
                    <Text variant="body" color="secondary" style={{ textAlign: 'center', marginTop: 8 }}>
                      You need at least 2 friends for a Triple Threat.
                    </Text>
                  </View>
                ) : (
                  friends.map((friend) => {
                    const isSelected = selectedFriends.some(f => f.id === friend.id);
                    return (
                      <TouchableOpacity
                        key={friend.id}
                        style={[
                          styles.friendCardCompact,
                          isSelected && styles.friendCardSelected,
                        ]}
                        onPress={() => {
                          haptics.light();
                          if (isSelected) {
                            setSelectedFriends(selectedFriends.filter(f => f.id !== friend.id));
                          } else if (selectedFriends.length < 2) {
                            setSelectedFriends([...selectedFriends, friend]);
                          }
                        }}
                      >
                        <View style={styles.avatarSmall}>
                          {friend.avatar_url ? (
                            <Image source={{ uri: friend.avatar_url }} style={styles.avatarImageSmall} />
                          ) : (
                            <Ionicons name="person" size={18} color="#666" />
                          )}
                        </View>
                        <Text variant="body" weight="semibold">
                          {friend.username}
                        </Text>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={20} color="#F97316" style={{ marginLeft: 'auto' }} />
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            </View>
          )}

          {/* Duration Step */}
          {stepContent === 'duration' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="time" size={32} color="#F97316" />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                {challengeType === 'solo' ? 'Goal duration?' : 'How long?'}
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                {challengeType === 'solo' 
                  ? 'Set a streak goal to work towards'
                  : 'Choose your challenge length'
                }
              </Text>

              <View style={styles.durationGrid}>
                {[
                  { days: 7, label: '1 Week' },
                  { days: 14, label: '2 Weeks' },
                  { days: 30, label: '1 Month' },
                  { days: 90, label: '3 Months' },
                ].map(({ days, label }) => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.durationGridCard,
                      duration === days && !isCustomSelected && styles.durationGridCardSelected,
                    ]}
                    onPress={() => {
                      haptics.light();
                      setDuration(days);
                      setIsCustomSelected(false);
                      setCustomDuration('');
                    }}
                  >
                    <Text weight="bold" style={{ 
                      fontSize: 24,
                      lineHeight: 28,
                      color: duration === days && !isCustomSelected ? '#F97316' : '#666' 
                    }}>
                      {days}
                    </Text>
                    <Text variant="caption" color="secondary" style={{ marginTop: 2 }}>{label}</Text>
                    {duration === days && !isCustomSelected && (
                      <Ionicons name="checkmark-circle" size={16} color="#F97316" style={{ position: 'absolute', top: 6, right: 6 }} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
              
              {/* More options row */}
              <View style={styles.durationExtras}>
                <TouchableOpacity
                  style={[
                    styles.durationExtraCard,
                    duration === 365 && !isCustomSelected && styles.durationExtraCardSelected,
                  ]}
                  onPress={() => {
                    haptics.light();
                    setDuration(365);
                    setIsCustomSelected(false);
                    setCustomDuration('');
                  }}
                >
                  <Text weight="semibold" style={{ color: duration === 365 && !isCustomSelected ? '#F97316' : '#999' }}>
                    1 Year
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.durationExtraCard,
                    isCustomSelected && styles.durationExtraCardSelected,
                  ]}
                  onPress={handleCustomDurationPress}
                >
                  {isCustomSelected ? (
                    <TextInput
                      ref={customInputRef}
                      style={styles.customInlineInput}
                      value={customDuration}
                      onChangeText={handleCustomDurationChange}
                      keyboardType="number-pad"
                      maxLength={3}
                      placeholder="# days"
                      placeholderTextColor="rgba(249, 115, 22, 0.5)"
                    />
                  ) : (
                    <Text weight="semibold" style={{ color: '#999' }}>Custom</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Stakes Step */}
          {stepContent === 'stakes' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="flag" size={32} color={challengeType === 'solo' ? '#A855F7' : '#F97316'} />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                {challengeType === 'solo' ? 'Set Your Stakes' : "What's at stake?"}
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                {challengeType === 'solo'
                  ? 'Optional: Personal commitment if you break streak'
                  : 'Optional: What does the loser do?'
                }
              </Text>

              <TextInput
                style={[styles.input, styles.wagerInputCompact]}
                placeholder={challengeType === 'solo' 
                  ? "e.g., Donate $20 to charity"
                  : "e.g., Loser buys coffee"
                }
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={wager}
                onChangeText={setWager}
                multiline
                maxLength={100}
              />

              {/* Live Photo Toggle for Duels */}
              {challengeType === 'duel' && (
                <TouchableOpacity
                  style={styles.livePhotoToggle}
                  onPress={() => {
                    haptics.light();
                    setRequireLivePhoto(!requireLivePhoto);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.livePhotoToggleLeft}>
                    <Ionicons name="camera" size={24} color={requireLivePhoto ? '#F97316' : '#666'} />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text variant="body" weight="semibold">
                        Require Live Photos
                      </Text>
                      <Text variant="caption" color="secondary">
                        No camera roll uploads allowed
                      </Text>
                    </View>
                  </View>
                  <View style={[
                    styles.toggleSwitch,
                    requireLivePhoto && styles.toggleSwitchOn
                  ]}>
                    <View style={[
                      styles.toggleKnob,
                      requireLivePhoto && styles.toggleKnobOn
                    ]} />
                  </View>
                </TouchableOpacity>
              )}

              {/* Start Date Toggle for Solo Challenges */}
              {challengeType === 'solo' && (
                <View style={styles.startDateSection}>
                  <Text variant="body" weight="semibold" style={{ marginBottom: 12 }}>
                    When to start?
                  </Text>
                  <View style={styles.startDateToggle}>
                    <TouchableOpacity
                      style={[
                        styles.startDateOption,
                        styles.startDateOptionSolo,
                        startDate === 'today' && styles.startDateOptionSelectedSolo,
                      ]}
                      onPress={() => {
                        haptics.light();
                        setStartDate('today');
                      }}
                    >
                      <Ionicons 
                        name="sunny" 
                        size={20} 
                        color={startDate === 'today' ? '#8B5CF6' : '#666'} 
                      />
                      <Text 
                        variant="body" 
                        weight={startDate === 'today' ? 'semibold' : 'regular'}
                        style={{ color: startDate === 'today' ? '#8B5CF6' : '#999', marginLeft: 8 }}
                      >
                        Today
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.startDateOption,
                        styles.startDateOptionSolo,
                        startDate === 'tomorrow' && styles.startDateOptionSelectedSolo,
                      ]}
                      onPress={() => {
                        haptics.light();
                        setStartDate('tomorrow');
                      }}
                    >
                      <Ionicons 
                        name="moon" 
                        size={20} 
                        color={startDate === 'tomorrow' ? '#8B5CF6' : '#666'} 
                      />
                      <Text 
                        variant="body" 
                        weight={startDate === 'tomorrow' ? 'semibold' : 'regular'}
                        style={{ color: startDate === 'tomorrow' ? '#8B5CF6' : '#999', marginLeft: 8 }}
                      >
                        Tomorrow
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text variant="caption" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
                    {startDate === 'today' 
                      ? 'First check-in due by midnight tonight'
                      : 'First check-in due tomorrow by midnight'
                    }
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Verification Step - Duels only */}
          {stepContent === 'verification' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="checkmark-shield" size={32} color="#F97316" />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                Verification Rules
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                What counts as valid proof?
              </Text>

              <TextInput
                style={[styles.input, styles.verificationInput]}
                placeholder="e.g., Selfie at gym equipment, Screenshot of running app, Photo of completed meal..."
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={verification}
                onChangeText={setVerification}
                multiline
                maxLength={200}
              />

              <View style={styles.verificationTips}>
                <Text variant="caption" weight="semibold" style={{ color: '#F97316', marginBottom: 8 }}>
                  💡 Good verification rules are:
                </Text>
                <Text variant="caption" color="secondary" style={styles.tipItem}>
                  • Specific - "Photo of gym equipment" not just "gym photo"
                </Text>
                <Text variant="caption" color="secondary" style={styles.tipItem}>
                  • Verifiable - Something clearly visible in the photo
                </Text>
                <Text variant="caption" color="secondary" style={styles.tipItem}>
                  • Fair - Achievable for both participants
                </Text>
              </View>

              <TouchableOpacity 
                style={styles.skipButton}
                onPress={() => setCurrentStep(currentStep + 1)}
              >
                <Text variant="caption" color="secondary">
                  Skip - I'll trust my opponent
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Review Step */}
          {stepContent === 'review' && (
            <View style={styles.stepContainer}>
              <View style={styles.iconContainer}>
                <Ionicons name="checkmark-circle" size={32} color={challengeType === 'solo' ? '#A855F7' : '#F97316'} />
              </View>
              
              <Text variant="title" weight="bold" style={styles.stepTitle}>
                {challengeType === 'solo' ? 'Ready to Start?' : 'Review & Send'}
              </Text>
              
              <Text variant="body" color="secondary" style={styles.stepDescription}>
                {challengeType === 'solo' 
                  ? (startDate === 'tomorrow' ? 'Your streak begins tomorrow!' : 'Your streak begins today!')
                  : 'Check the details before sending'
                }
              </Text>

              {/* Summary Card */}
              <View style={[styles.summaryCard, challengeType === 'solo' && styles.summaryCardSolo]}>
                <View style={styles.summaryRow}>
                  <Ionicons name="flame" size={20} color={challengeType === 'solo' ? '#A855F7' : '#F97316'} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text variant="caption" color="secondary">Habit</Text>
                    <Text variant="body" weight="semibold">{habitName}</Text>
                  </View>
                </View>

                {challengeType === 'duel' && selectedFriend && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="person" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Opponent</Text>
                        <Text variant="body" weight="semibold">{selectedFriend.username}</Text>
                      </View>
                    </View>
                  </>
                )}

                {challengeType === 'triple' && selectedFriends.length === 2 && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="podium" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Opponents</Text>
                        <Text variant="body" weight="semibold">
                          {selectedFriends[0].username} & {selectedFriends[1].username}
                        </Text>
                      </View>
                    </View>
                  </>
                )}

                {challengeType === 'solo' && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="infinite" size={20} color="#8B5CF6" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Type</Text>
                        <Text variant="body" weight="semibold">Infinite Streak Challenge</Text>
                      </View>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="calendar" size={20} color="#8B5CF6" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Starts</Text>
                        <Text variant="body" weight="semibold">
                          {startDate === 'tomorrow' ? 'Tomorrow' : 'Today'}
                        </Text>
                      </View>
                    </View>
                  </>
                )}

                {(challengeType === 'duel' || challengeType === 'triple') && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="time" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Duration</Text>
                        <Text variant="body" weight="semibold">{duration} days</Text>
                      </View>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="calendar" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Starts</Text>
                        <Text variant="body" weight="semibold">
                          {startDate === 'tomorrow' ? 'Tomorrow' : 'Today'}
                        </Text>
                      </View>
                    </View>
                  </>
                )}

                {wager && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="trophy" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Stakes</Text>
                        <Text variant="body" weight="semibold">{wager}</Text>
                      </View>
                    </View>
                  </>
                )}

                {(challengeType === 'duel' || challengeType === 'triple') && requireLivePhoto && (
                  <>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryRow}>
                      <Ionicons name="camera" size={20} color="#F97316" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Photo Rules</Text>
                        <Text variant="body" weight="semibold">Live photos only</Text>
                      </View>
                    </View>
                  </>
                )}
              </View>

              {/* Show verification rules if set */}
              {(challengeType === 'duel' || challengeType === 'triple') && verification.trim() && (
                <>
                  <View style={styles.summaryDivider} />
                  <View style={[styles.summaryCard, { marginTop: 0 }]}>
                    <View style={styles.summaryRow}>
                      <Ionicons name="checkmark-shield" size={20} color="#22C55E" />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text variant="caption" color="secondary">Verification Rules</Text>
                        <Text variant="body" weight="semibold">{verification}</Text>
                      </View>
                    </View>
                  </View>
                </>
              )}

              {/* Solo challenge tips */}
              {challengeType === 'solo' && (
                <View style={styles.soloTips}>
                  <Ionicons name="bulb-outline" size={20} color="#8B5CF6" />
                  <Text variant="caption" color="secondary" style={{ flex: 1, marginLeft: 8 }}>
                    Take a photo each day to build your streak. Miss a day and your streak resets! How far can you go?
                  </Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Footer Button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          {stepContent !== 'review' ? (
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleNext}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={challengeType === 'solo' ? ['#8B5CF6', '#7C3AED'] : ['#F97316', '#EA580C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradient}
              >
                <Text variant="body" weight="bold" style={{ color: 'white' }}>
                  Continue
                </Text>
                <Ionicons name="arrow-forward" size={20} color="white" />
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={challengeType === 'solo' ? ['#8B5CF6', '#7C3AED'] : ['#F97316', '#EA580C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradient}
              >
                <Text variant="body" weight="bold" style={{ color: 'white' }}>
                  {loading 
                    ? (challengeType === 'solo' ? 'Starting...' : 'Sending...') 
                    : (challengeType === 'solo' 
                        ? 'Start Streak 🔥' 
                        : challengeType === 'triple' 
                          ? 'Start Triple Threat ⚔️' 
                          : 'Send Challenge')
                  }
                </Text>
                <Ionicons name={challengeType === 'solo' ? 'infinite' : 'send'} size={20} color="white" />
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  backButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressDots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  dotActive: {
    backgroundColor: '#F97316',
  },
  dotActiveSolo: {
    backgroundColor: '#A855F7',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingVertical: 12,
  },
  stepContainer: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconContainerSmall: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepTitle: {
    fontSize: 24,
    marginBottom: 6,
    textAlign: 'center',
  },
  stepDescription: {
    textAlign: 'center',
    marginBottom: 20,
  },
  stepDescriptionCompact: {
    textAlign: 'center',
    marginBottom: 16,
  },
  // Type selection cards
  typeCards: {
    width: '100%',
    gap: 8,
  },
  typeCard: {
    width: '100%',
    padding: 24,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    alignItems: 'center',
    position: 'relative',
  },
  typeCardCompact: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    position: 'relative',
  },
  typeCardSelected: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderColor: '#F97316',
  },
  typeCardSelectedSolo: {
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderColor: '#A855F7',
  },
  typeCardIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  typeCardIconSmall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  typeCardTitle: {
    fontSize: 16,
    marginBottom: 2,
  },
  typeCardDesc: {
    textAlign: 'left',
    fontSize: 12,
  },
  typeCardCheck: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  input: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 18,
    color: 'white',
    fontFamily: 'InterSemiBold',
  },
  wagerInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  wagerInputCompact: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  verificationInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  verificationTips: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
  },
  tipItem: {
    marginBottom: 4,
  },
  skipButton: {
    alignItems: 'center',
    padding: 16,
    marginTop: 16,
  },
  livePhotoToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },
  livePhotoToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toggleSwitch: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#333',
    padding: 2,
    justifyContent: 'center',
  },
  toggleSwitchOn: {
    backgroundColor: '#F97316',
  },
  toggleKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#666',
  },
  toggleKnobOn: {
    backgroundColor: '#fff',
    alignSelf: 'flex-end',
  },
  friendsList: {
    width: '100%',
    gap: 8,
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    gap: 12,
  },
  friendCardCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    gap: 10,
  },
  friendCardSelected: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderColor: '#F97316',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImageSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyStateCompact: {
    alignItems: 'center',
    padding: 24,
  },
  durationGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  durationGridCard: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingTop: 20,
    paddingBottom: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  durationGridCardSelected: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderColor: '#F97316',
  },
  durationExtras: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  durationExtraCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  durationExtraCardSelected: {
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    borderColor: 'rgba(249, 115, 22, 0.5)',
  },
  customInlineInput: {
    fontSize: 14,
    fontFamily: 'InterSemiBold',
    color: '#F97316',
    textAlign: 'center',
    padding: 0,
    minWidth: 60,
  },
  durationCardsList: {
    width: '100%',
    gap: 10,
    marginBottom: 24,
  },
  durationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    gap: 16,
  },
  durationCardSelected: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderColor: '#F97316',
  },
  durationCardCustom: {
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.2)',
  },
  durationCardNumber: {
    width: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationCardContent: {
    flex: 1,
    gap: 2,
  },
  customCardInput: {
    fontSize: 32,
    fontFamily: 'InterBold',
    color: '#F97316',
    textAlign: 'center',
    width: 70,
    padding: 0,
  },
  startDateSection: {
    width: '100%',
    marginTop: 24,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  startDateToggle: {
    flexDirection: 'row',
    gap: 12,
  },
  startDateOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  startDateOptionSelected: {
    borderColor: 'rgba(249, 115, 22, 0.5)',
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
  },
  startDateOptionSolo: {
    borderColor: 'rgba(255,255,255,0.1)',
  },
  startDateOptionSelectedSolo: {
    borderColor: 'rgba(139, 92, 246, 0.5)',
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
  },
  summaryCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 20,
  },
  summaryCardSolo: {
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 16,
  },
  soloTips: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 24,
    padding: 16,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 12,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  continueButton: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
});

export default function CreateDuelScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <CreateDuelScreen />
    </ScreenErrorBoundary>
  );
}