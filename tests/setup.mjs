// Lets Node run the shop's TypeScript files as they are: "@/..." paths, no file endings, no build.
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const EMPTY = 'data:text/javascript,export default {}';
const CACHE = 'data:text/javascript,export const unstable_cache = (work) => work; export const revalidateTag = () => {}';

registerHooks({
  resolve(name, context, next) {
    if (name === 'server-only') return { url: EMPTY, shortCircuit: true };
    if (name === 'next/cache') return { url: CACHE, shortCircuit: true };
    if (name === 'next/server') return next('next/server.js', context);
    const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : name.startsWith('.') && context.parentURL?.startsWith('file:') ? path.resolve(path.dirname(fileURLToPath(context.parentURL)), name) : '';
    const file = base && !path.extname(base) && [`${base}.ts`, path.join(base, 'index.ts')].find((one) => existsSync(one));
    if (file) return next(pathToFileURL(file).href, context);
    return next(name, context);
  },
});
