import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }] } },
  { ignores: ['node_modules/**', '.next/**', 'next-env.d.ts', 'public/**', 'play-store/**', 'scripts/**'] },
];

export default eslintConfig;
