import saved from './designNumbers.json' with { type: 'json' };

/**
 * Every design has a number of its own, for the owner only. Designs of before 2027 have theirs in
 * the list beside this file (oldest first); a new product gets the next one when it is saved and
 * keeps it, so a number never moves to another design when something is deleted.
 */
export const STATIC_NUMBERS: Record<string, number> = saved;
const LAST = Math.max(...Object.values(saved));

export const nextNumber = (rows: Array<{ no: unknown }>) => Math.max(LAST, ...rows.map((row) => Number(row.no) || 0)) + 1;
export const numberOf = (id: string, no: unknown) => STATIC_NUMBERS[id] ?? (Number(no) || 0);
