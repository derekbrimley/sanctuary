import ParentFeed from '@/components/ParentFeed';
import { loadContent } from '@/lib/content/load';

export const metadata = { title: 'The Treasury — Family Archive' };

export default function ParentPage() {
  const content = loadContent();
  return <ParentFeed content={content} />;
}
