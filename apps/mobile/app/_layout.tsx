import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { Gate } from '../src/session';
export default function Layout() {
  return (
    <Gate>
      <StatusBar barStyle="dark-content" />
      <Stack screenOptions={{ headerShown: false }} />
    </Gate>
  );
}
