import { requireAdminPage } from '@/lib/auth/requireAdminSection';

export default async function SecretSantaAdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage('marketing', 'marketing.campaigns.manage');
  return children;
}
