import { z } from 'zod';

/**
 * All mythology content lives in /content as YAML, validated here.
 * No myths in code: code only knows about these shapes.
 */

export const ZoneSchema = z.enum(['olympus', 'sanctuary', 'underworld']);
export type Zone = z.infer<typeof ZoneSchema>;

export const FigureSchema = z.object({
  id: z.string().regex(/^figure\.[a-z0-9-]+$/),
  name: z.string(),
  pronunciation: z.string(),
  zone: ZoneSchema,
  audio: z.string().optional(),
  story: z.string(),
  summary: z.string(), // one line, used for Oracle context
  related: z.array(z.string()).default([]),
  placeholder: z.boolean().default(false),
});
export type Figure = z.infer<typeof FigureSchema>;

export const UnlockMethodSchema = z.enum(['retelling', 'drawing', 'quest', 'found_in_world']);

export const CreatureSchema = z.object({
  id: z.string().regex(/^creature\.[a-z0-9-]+$/),
  name: z.string(),
  pronunciation: z.string(),
  zone: ZoneSchema.default('sanctuary'),
  silhouette: z.string().optional(),
  art: z.string().optional(),
  audio: z.string().optional(),
  story: z.string(),
  summary: z.string(),
  discover_hint: z.string(),
  unlock_methods: z.array(UnlockMethodSchema).min(1),
  related: z.array(z.string()).default([]),
  placeholder: z.boolean().default(false),
});
export type Creature = z.infer<typeof CreatureSchema>;

export const QuestSchema = z.object({
  id: z.string().regex(/^quest\.[a-z0-9-]+$/),
  title: z.string(),
  offered_by: z.literal('oracle').default('oracle'),
  prompt_for_oracle: z.string(),
  summary: z.string(),
  completion: z.enum(['photo', 'recording', 'photo_or_recording', 'retelling']),
  unlocks: z.string().optional(),
  real_world: z.boolean().default(false),
  placeholder: z.boolean().default(false),
});
export type Quest = z.infer<typeof QuestSchema>;

export type Entity = Figure | Creature;

export interface ContentBundle {
  figures: Figure[];
  creatures: Creature[];
  quests: Quest[];
}

/** Cross-reference validation: every `related`/`unlocks` id must exist. */
export function validateReferences(bundle: ContentBundle): string[] {
  const ids = new Set<string>([
    ...bundle.figures.map((f) => f.id),
    ...bundle.creatures.map((c) => c.id),
    ...bundle.quests.map((q) => q.id),
  ]);
  const errors: string[] = [];
  const check = (owner: string, ref: string) => {
    if (!ids.has(ref)) errors.push(`${owner} references unknown id "${ref}"`);
  };
  for (const f of bundle.figures) f.related.forEach((r) => check(f.id, r));
  for (const c of bundle.creatures) c.related.forEach((r) => check(c.id, r));
  for (const q of bundle.quests) if (q.unlocks) check(q.id, q.unlocks);
  return errors;
}
