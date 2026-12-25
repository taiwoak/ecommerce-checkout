import js from '@eslint/js';
import ts from 'typescript-eslint';
export default ts.config(
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['backend/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression[property.name=/^(\\$queryRawUnsafe|\\$executeRawUnsafe|\\$runCommandRaw)$/]',
          message: 'Use Prisma model methods or tagged templates with bound values.',
        },
        {
          selector: 'MemberExpression[object.name="Prisma"][property.name="raw"]',
          message:
            'Keep SQL structure static. Bind parameters instead of interpolating raw fragments.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^(\\$queryRaw|\\$executeRaw)$/]',
          message: 'Use a tagged template for raw SQL.',
        },
      ],
    },
  },
);
