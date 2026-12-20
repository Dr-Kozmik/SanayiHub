import type { Metadata } from 'next';
import { AuthForm } from '@/components/auth-form';
export const metadata: Metadata = { title: 'Firma kaydı' };
export default function Page() { return <AuthForm initial="register" />; }
