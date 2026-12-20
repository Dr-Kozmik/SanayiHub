import React from 'react';
import {
  Image,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import I from '@expo/vector-icons/Ionicons';
import Svg, {
  Defs,
  RadialGradient,
  Stop,
  Circle,
  Ellipse,
} from 'react-native-svg';
import { router } from 'expo-router';
export const primary = '#0F766E',
  ink = '#173B32',
  muted = '#52665E',
  ice = '#D9F0E5',
  canvas = '#F3F6F2',
  line = '#DCE5DD';
export const blue = primary;
export const S = StyleSheet.create({
  fill: { flex: 1, backgroundColor: canvas },
  page: {
    padding: 18,
    gap: 14,
    maxWidth: 650,
    width: '100%',
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hero: { fontSize: 27, fontWeight: '800', color: ink, letterSpacing: -0.7 },
  h: { fontSize: 18, fontWeight: '700', color: ink },
  sub: { fontSize: 14, lineHeight: 21, color: muted },
  card: {
    borderRadius: 18,
    backgroundColor: 'white',
    borderColor: line,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  field: {
    borderWidth: 1,
    borderColor: line,
    borderRadius: 22,
    paddingHorizontal: 15,
    minHeight: 48,
    color: ink,
    fontSize: 16,
  },
});
export type Icon = React.ComponentProps<typeof I>['name'];
export function go(screen: string, id = '') {
  router.push({ pathname: '/[screen]', params: { screen, id } });
}
export function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
export function B({
  label,
  icon,
  on,
  primary = false,
  compact = false,
  flex = false,
  disabled = false,
}: {
  label: string;
  icon?: Icon;
  on: () => void;
  primary?: boolean;
  compact?: boolean;
  flex?: boolean;
  disabled?: boolean;
}) {
  const color = primary ? 'white' : blue;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        S.row,
        {
          justifyContent: 'center',
          minHeight: 46,
          minWidth: 46,
          borderRadius: compact ? 26 : 16,
          paddingHorizontal: compact ? 6 : 10,
          backgroundColor: primary ? blue : compact ? 'transparent' : ice,
          opacity: pressed || disabled ? 0.55 : 1,
        },
        flex && { flex: 1 },
      ]}
    >
      {icon && <I name={icon} size={compact ? 24 : 20} color={color} />}
      {!compact && (
        <Text
          style={{
            color,
            fontWeight: '600',
            flexShrink: 1,
            textAlign: 'center',
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
export function Orb() {
  return (
    <Svg
      width={116}
      height={106}
      viewBox="0 0 116 116"
      style={{ alignSelf: 'center' }}
    >
      <Defs>
        <RadialGradient id="glow" cx=".55" cy=".45" r=".55">
          <Stop stopColor={primary} />
          <Stop offset=".58" stopColor="#83C8AC" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={58} cy={58} r={58} fill="url(#glow)" />
      {[22, 84, 145].map((a) => (
        <Ellipse
          key={a}
          cx={58}
          cy={58}
          rx={46}
          ry={23}
          rotation={a}
          origin="58,58"
          stroke="white"
          strokeOpacity={0.7}
          fill="none"
        />
      ))}
      {[
        [55, 32],
        [86, 41],
        [53, 83],
        [28, 63],
      ].map(([x, y]) => (
        <Circle key={x} cx={x} cy={y} r={3.4} fill="white" />
      ))}
    </Svg>
  );
}
export function Logo({ width = 94 }: { width?: number }) {
  return (
    <Image
      accessibilityLabel="SİMBİO₂"
      accessible
      source={require('../assets/simbio2.png')}
      resizeMode="contain"
      style={{ width, height: Math.round(width * 380 / 1282), maxWidth: '100%', alignSelf: 'center' }}
    />
  );
}

export function Page({
  title,
  children,
  tabs = false,
  demo = true,
  footer,
  scrollRef,
}: {
  title: string;
  children: React.ReactNode;
  tabs?: boolean;
  demo?: boolean;
  footer?: React.ReactNode;
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
}) {
  return (
    <SafeAreaView style={S.fill}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[S.row, { paddingHorizontal: 12 }]}>
          {title ? (
            <B compact icon="chevron-back" label="Geri" on={back} />
          ) : (
            <View style={{ flex: 1, alignItems: 'flex-start', minHeight: 48, justifyContent: 'center' }}>
              <View style={{ maxWidth: '100%' }}><Logo /></View>
            </View>
          )}
          {!!title && <Text style={[S.h, { flex: 1 }]}>{title}</Text>}
          {demo && <Text style={{ color: blue, fontWeight: '600' }}>Demo</Text>}
          <B
            compact
            label="Bildirimler"
            icon="notifications-outline"
            on={() => go('alerts')}
          />
        </View>
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() =>
            scrollRef?.current?.scrollToEnd({ animated: false })
          }
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={S.page}
        >
          {children}
        </ScrollView>
        {footer}
        {tabs && (
          <View
            style={[
              S.row,
              { borderTopWidth: 1, borderColor: ice, paddingTop: 6, gap: 0 },
            ]}
          >
            {(
              [
                ['', 'Ana Sayfa', 'home'],
                ['network', 'Keşfet', 'search'],
                ['voice', 'Ses', 'mic'],
                ['offers', 'Mesajlar', 'chatbox-ellipses-outline'],
                ['profile', 'Profil', 'person-outline'],
              ] as const
            ).map(([path, label, icon]) =>
              path === 'voice' ? (
                <B
                  key={path}
                  compact
                  primary
                  icon={icon}
                  label={label}
                  on={() => go(path)}
                />
              ) : (
                <Pressable
                  accessibilityRole="tab"
                  key={path}
                  onPress={() => (path ? go(path) : router.dismissTo('/'))}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    gap: 4,
                    minHeight: 48,
                  }}
                >
                  <I
                    name={icon}
                    size={21}
                    color={title === label || (!title && !path) ? blue : ink}
                  />
                  <Text style={{ fontSize: 11, color: ink }}>{label}</Text>
                </Pressable>
              ),
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
