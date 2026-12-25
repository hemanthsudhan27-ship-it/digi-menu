// Server Component — passes storeSlug and tableId to the interactive customer menu
import CustomerMenuClient from '@/components/customer/CustomerMenuClient';

export const instant = false;

interface PageProps {
  params: Promise<{ storeSlug: string; tableId: string }>;
}

export default async function StoreCustomerMenuPage({ params }: PageProps) {
  const { storeSlug, tableId } = await params;
  return <CustomerMenuClient tableId={tableId} storeSlug={storeSlug} />;
}
