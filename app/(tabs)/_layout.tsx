import { Tabs } from 'expo-router';
import TabBar from '../../components/TabBar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: false,
        unmountOnBlur: false,
      }}
    >
      <Tabs.Screen 
        name="feed"
        options={{ 
          href: '/feed',
        }} 
      />
      <Tabs.Screen 
        name="index"
        options={{ 
          href: '/',
        }} 
      />
      <Tabs.Screen 
        name="profile"
        options={{ 
          href: '/profile',
        }} 
      />
    </Tabs>
  );
}