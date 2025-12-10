import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Text from './Text';
import { haptics } from '../lib/haptics';
import { useVibe } from '../lib/VibeContext';

type TabBarProps = {
  onCreateDuel?: () => void;
};

const tabs = [
  { name: 'Social', icon: 'people', path: '/feed' },
  { name: 'Home', icon: 'home', path: '/', isCenter: true },
  { name: 'Profile', icon: 'person', path: '/profile' },
];

export default function TabBar({ onCreateDuel }: TabBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { accentColor } = useVibe();

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/' || pathname === '/index';
    return pathname.startsWith(path);
  };

  const isHomePage = pathname === '/' || pathname === '/index';

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const active = isActive(tab.path);
          const isCenterTab = tab.isCenter;
          
          // On home page, center tab becomes + button
          const showPlusButton = isCenterTab && isHomePage;
          
          // Icon names
          let iconName: string;
          if (showPlusButton) {
            iconName = 'add';
          } else {
            iconName = active ? tab.icon : `${tab.icon}-outline`;
          }
          
          const handlePress = () => {
            if (showPlusButton) {
              haptics.medium();
              router.push('/create-duel');
            } else {
              haptics.light();
              router.push(tab.path as any);
            }
          };
          
          return (
            <TouchableOpacity
              key={tab.path}
              onPress={handlePress}
              style={styles.tab}
              activeOpacity={0.7}
            >
              <View style={[
                styles.iconContainer, 
                (active || showPlusButton) && styles.activeIconContainer,
                (active || showPlusButton) && isCenterTab && { backgroundColor: accentColor }
              ]}>
                <Ionicons
                  name={iconName as any}
                  size={showPlusButton ? 28 : 24}
                  color={(active || showPlusButton) ? 'white' : '#6B6B6B'}
                />
              </View>
              <Text
                variant="caption"
                weight={(active || showPlusButton) ? 'semibold' : 'normal'}
                style={{ color: (active || showPlusButton) ? 'white' : '#6B6B6B', marginTop: 4 }}
              >
                {showPlusButton ? 'Create' : tab.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0F0F0F',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 4,
    paddingBottom: 2,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 24,
  },
  iconContainer: {
    width: 44,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  activeIconContainer: {
    backgroundColor: '#F97316',
  },
});