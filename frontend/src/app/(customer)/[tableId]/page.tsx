// Server Component — passes tableId to the interactive client component
import CustomerMenuClient from '@/components/customer/CustomerMenuClient';

// Allow blocking prerender for dynamic params
export const instant = false;

interface PageProps {
  params: Promise<{ tableId: string }>;
}

export default async function CustomerMenuPage({ params }: PageProps) {
  const { tableId } = await params;
  return <CustomerMenuClient tableId={tableId} />;
}
