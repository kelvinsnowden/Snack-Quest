import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A server component that imports a plain value (a constant or a helper)
 * from a 'use client' module does not get the value: it gets a client
 * reference. Handed straight to a client component as a prop, React
 * resolves it in the browser and all is well. Read, called or built into
 * a string on the server, it silently becomes something else: the Secret
 * Santa box buttons shipped with an error message for a link because
 * `${CHECKOUT_PATH}?box=…` ran on the server.
 *
 * So server files may import only components from client modules. Shared
 * values belong in a module without 'use client' (see
 * lib/campaigns/secretSanta.ts).
 */

const ROOT = path.resolve(__dirname, '../..');
const SCANNED = ['app', 'components', 'lib', 'services'];

/** Existing imports that only pass the value through as a prop, checked by hand. */
const PASSED_THROUGH_AS_A_PROP = new Set([
  'app/admin/(protected)/vending/locations/new/page.tsx EMPTY_LOCATION',
  'app/admin/(protected)/settings/page.tsx DEFAULT_LOYALTY_CONFIG',
  'components/marketing/home/HomeHero.tsx BOX_HERO_SRC',
]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return entry === 'node_modules' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry) && !entry.endsWith('.d.ts') ? [full] : [];
  });
}

const clientCache = new Map<string, boolean>();
function isClientModule(file: string): boolean {
  if (!clientCache.has(file)) {
    const head = readFileSync(file, 'utf8')
      .slice(0, 600)
      .replace(/^(\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/))*/, '');
    clientCache.set(file, /^\s*['"]use client['"]/.test(head));
  }
  return clientCache.get(file)!;
}

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith('@/')) base = path.join(ROOT, specifier.slice(2));
  else if (specifier.startsWith('.')) base = path.resolve(path.dirname(from), specifier);
  else return null;
  const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')];
  return candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile()) ?? null;
}

/** A component name: PascalCase with at least one lower-case letter (so not SCREAMING_CASE). */
const isComponentName = (name: string) => /^[A-Z][A-Za-z0-9]*$/.test(name) && /[a-z]/.test(name);

function plainValuesImportedFromClientModules(): string[] {
  const importPattern = /import\s+(type\s+)?(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
  const found: string[] = [];
  for (const file of SCANNED.flatMap((dir) => sourceFiles(path.join(ROOT, dir)))) {
    if (isClientModule(file)) continue;
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(importPattern)) {
      if (match[1]) continue; // import type { … }
      const target = resolveImport(file, match[3]);
      if (!target || !isClientModule(target)) continue;
      for (const specifier of match[2].split(',')) {
        const trimmed = specifier.trim();
        if (!trimmed || trimmed.startsWith('type ')) continue;
        const name = trimmed.split(/\s+as\s+/)[0].trim();
        if (!isComponentName(name)) found.push(`${path.relative(ROOT, file)} ${name}`);
      }
    }
  }
  return found;
}

describe('server files and client modules', () => {
  it('import only components from a client module, never a plain value', () => {
    const offending = plainValuesImportedFromClientModules().filter((entry) => !PASSED_THROUGH_AS_A_PROP.has(entry));
    expect(offending).toEqual([]);
  });

  it('would have caught the Secret Santa checkout link', () => {
    expect(isComponentName('CHECKOUT_PATH')).toBe(false);
    expect(isComponentName('formatKsh')).toBe(false);
    expect(isComponentName('BoxCtaLink')).toBe(true);
  });
});
