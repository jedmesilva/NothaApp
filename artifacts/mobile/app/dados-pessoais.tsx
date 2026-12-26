import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { spacing } from '@/constants/theme';
import {
  CollapsingScreen,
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
    <CollapsingScreen
      title="Editar dados"
      subtitle="Atualize seu cadastro, endereço e segurança"
      onBack={() => router.back()}
      scrollContentStyle={{ paddingBottom: Math.max(insets.bottom, 20) + spacing[6] }}
    >
      <View style={s.body}>
        <MenuGroupCard title="Cadastro" items={cadastroItems} style={s.firstGroup} />
        <MenuGroupCard title="Acesso" items={acessoItems} />
      </View>
    </CollapsingScreen>
  );
}

const s = StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
  },
  firstGroup: {
    marginTop: spacing[2],
  },
});
