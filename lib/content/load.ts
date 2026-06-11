import fs from 'fs';
import path from 'path';
import { parse } from 'yaml';
import {
  ContentBundle,
  CreatureSchema,
  FigureSchema,
  QuestSchema,
  validateReferences,
} from './schema';

const CONTENT_DIR = path.join(process.cwd(), 'content');

function loadDir<T>(dir: string, schema: { parse: (v: unknown) => T }): T[] {
  const full = path.join(CONTENT_DIR, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => f.endsWith('.yaml') || f.endsWith('.yml'))
    .sort()
    .map((file) => {
      const raw = parse(fs.readFileSync(path.join(full, file), 'utf8'));
      try {
        return schema.parse(raw);
      } catch (err) {
        throw new Error(`Invalid content in ${dir}/${file}: ${err}`);
      }
    });
}

let cache: ContentBundle | null = null;

/** Server-side only. Loads, validates and caches all content config. */
export function loadContent(): ContentBundle {
  if (cache && process.env.NODE_ENV === 'production') return cache;
  const bundle: ContentBundle = {
    figures: loadDir('figures', FigureSchema),
    creatures: loadDir('creatures', CreatureSchema),
    quests: loadDir('quests', QuestSchema),
  };
  const refErrors = validateReferences(bundle);
  if (refErrors.length) {
    throw new Error(`Content cross-reference errors:\n${refErrors.join('\n')}`);
  }
  cache = bundle;
  return bundle;
}
