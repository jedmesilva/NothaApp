import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { spacing, layout } from '@/constants/theme';
import {
  ScreenContainer,
  ScreenTopBar,
  MenuGroupCard,
  type MenuListItem,
} from '@/components/ds';

export default function DadosPessoaisHubScreen() {
  const insets = useSafeAreaInsets();

  const cadastroItems: MenuListItem[] = [
    {
      id: 'dados-pessoais',
      label: 'Dados pessoais',
      icon: 'user',
      onPress: () => router.push('/editar-dados-pessoais' as any),
    },
    {
      id: 'endereco',
      label: 'Endereço',
      icon: 'map-pin',
      onPress: () => router.push('/endereco' as any),
    },
  ];

  const acessoItems: MenuListItem[] = [
    {
      id: 'seguranca',
      label: 'Segurança e acesso',
      icon: 'shield',
      onPress: () => router.push('/seguranca' as any),
    },
  ];

  return (
    <ScreenContainer>
      <ScreenTopBar title="Editar dados" onBack={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + spacing[6] },
        ]}
      >
        <View style={s.inner}>
          <MenuGroupCard title="Cadastro" items={cadastroItems} style={s.firstGroup} />
          <MenuGroupCard title="Acesso" items={acessoItems} />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  firstGroup: {
    marginTop: spacing[2],
  },
});
