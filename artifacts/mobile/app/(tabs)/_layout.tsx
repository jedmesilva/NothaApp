import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import BottomNav from '@/components/BottomNav';
import GlobalHeader from '@/components/GlobalHeader';
import { palette as C } from '@/constants/theme';

export default function TabLayout() {
  return (
    <View style={s.root}>
      <GlobalHeader />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: C.bg },
        }}
        tabBar={(props) => <BottomNav {...props} />}
      >
        <Tabs.Screen name="index" options={{ title: 'Início' }} />
        <Tabs.Screen name="ofertas" options={{ title: 'Ofertas' }} />
        <Tabs.Screen name="carteira" options={{ title: 'Carteira' }} />
      </Tabs>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
    overflow: 'hidden',
  },
});
