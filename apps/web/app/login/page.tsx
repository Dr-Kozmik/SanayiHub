import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';
export const metadata: Metadata = { title: 'Giriş yap' };
export default function Page() { return <AuthForm initial="login" />; }
