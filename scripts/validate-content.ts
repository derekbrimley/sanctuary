/** `npm run validate-content` — validates every YAML file in /content. */
import { loadContent } from '../lib/content/load';

try {
  const bundle = loadContent();
  console.log(
    `✓ content OK — ${bundle.figures.length} figures, ${bundle.creatures.length} creatures, ${bundle.quests.length} quests`
  );
  const placeholders = [
    ...bundle.figures,
    ...bundle.creatures,
    ...bundle.quests,
  ].filter((e) => e.placeholder).length;
  if (placeholders) console.log(`  (${placeholders} entries still marked placeholder)`);
} catch (err) {
  console.error(String(err));
  process.exit(1);
}
