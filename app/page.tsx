import { loadContent } from '@/lib/content/load';
import SanctuaryApp from '@/components/SanctuaryApp';

export default function Page() {
  // Content is config-driven and validated server-side, then handed to the client shell.
  const content = loadContent();
  return <SanctuaryApp content={content} />;
}
