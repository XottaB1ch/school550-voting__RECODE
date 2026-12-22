// eslint.config.js
//
// Конфиг ESLint для backend (Hono + Prisma 7 + TypeScript).
// Flat config (ESLint >= 9.5, используется ESLint 10).
//
// Что включено:
//   - js.configs.recommended        — базовые JS-правила
//   - tseslint.recommendedTypeChecked — TS-правила + type-aware (нужен tsconfig)
//   - @stylistic/*                  — форматирование (вместо Prettier)
//   - node globals                  — process, __dirname и т.п.
//
// Что НЕ линтуется:
//   - dist/                         — собранный JS
//   - src/generated/prisma/         — сгенерированный Prisma-клиент

import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import stylistic from '@stylistic/eslint-plugin'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  //==========================================
  // Игнорируемые пути (глобально, для всех блоков)
  //==========================================
  globalIgnores([
    'dist',                    // результат `npm run build`
    'src/generated/prisma',    // результат `prisma generate` — не наш код
  ]),

  //==========================================
  // Основной блок — все .ts файлы проекта
  //==========================================
  {
    files: ['**/*.ts'],

    // extends разворачивает массивы конфигов.
    // recommendedTypeChecked — это recommended + правила,
    // которым нужна информация о типах (Promise, any и т.п.).
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
    ],

    // Плагины, которые не подключаются через extends.
    // @stylistic подключаем вручную — он не входит в recommended.
    plugins: {
      '@stylistic': stylistic,
    },

    //==========================================
    // Окружение и парсер
    //==========================================
    languageOptions: {
      // Глобальные переменные Node.js: process, Buffer, __dirname и т.п.
      globals: globals.node,

      // projectService автоматически находит tsconfig.json для каждого файла
      // и даёт type-aware правилам доступ к типам.
      // Без этого recommendedTypeChecked не работает.
      parserOptions: {
        projectService: {
          allowDefaultProject: ['prisma.config.ts'],
        },

        // Корень, от которого ищется tsconfig.json.
        // import.meta.dirname — папка, где лежит этот eslint.config.js.
        // Если конфиг в корне монорепо, а tsconfig в backend/ —
        // укажите путь: import.meta.dirname + '/backend'
        tsconfigRootDir: import.meta.dirname,
      },
    },

    //==========================================
    // Правила
    //==========================================
    rules: {
      // -----------------------------------------
      // TypeScript
      // -----------------------------------------

      // Неиспользуемые переменные/импорты/параметры.
      // Префикс `_` — «осознанно не используется»
      // (например, `(result, _c) => ...` в zValidator-колбэке).
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      // Забытый await у Promise.
      // Главное правило проекта — ловит баг «prisma.updateMany(...) без await».
      '@typescript-eslint/no-floating-promises': 'error',

      // async-функция передана туда, где ждут sync-функцию.
      // Например, async-колбэк в onError или в обработчике события.
      '@typescript-eslint/no-misused-promises': 'error',

      // await на не-Promise — бесполезный await.
      '@typescript-eslint/await-thenable': 'error',

      // any допустим, но заметен в выводе линтера.
      // warn, а не error — чтобы не блокировать сборку.
      '@typescript-eslint/no-explicit-any': 'warn',

      // `import type { Foo }` вместо `import { Foo }`,
      // если Foo используется только как тип.
      // fixStyle: 'inline-type-imports' → `import { type Foo, bar }`.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],

      // Запрещает `import { type Foo } from './x'` (побочный эффект
      // type-only импорта без рантайм-значений).
      '@typescript-eslint/no-import-type-side-effects': 'error',

      // -----------------------------------------
      // Stylistic (форматирование)
      // -----------------------------------------

      // Без точек с запятой в конце выражений.
      '@stylistic/semi': ['error', 'never'],

      // Лишняя `;` — ошибка (дублирует semi: never, но ловит
      // случаи вроде `;;` и `; ;`).
      '@stylistic/no-extra-semi': 'error',

      // Защита от ASI-ловушек: строка, начинающаяся с `(`, `[`, `` ` ``,
      // может склеиться с предыдущей при semi: never.
      'no-unexpected-multiline': 'error',

      // Двойные кавычки; одинарные — только если внутри есть `"`.
      '@stylistic/quotes': ['error', 'double', { avoidEscape: true }],

      // Без висячих запятых в массивах/объектах/аргументах.
      '@stylistic/comma-dangle': ['error', 'never'],

      // Отступ 4 пробела. SwitchCase: 1 — case с отступом от switch.
      // Если у вас 2 пробела — поменяйте на 2 или временно отключите.
      '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],

      // Стиль скобок 1tbs: `} else {` в одной строке.
      // allowSingleLine: true — `if (x) { return }` в одну строку допустимо.
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: true }],

      // Разделители в типах/интерфейсах:
      //   multiline  → без разделителя, без запятой в конце
      //   singleline → `;` между членами, без `;` в конце
      '@stylistic/member-delimiter-style': [
        'error',
        {
          multiline: { delimiter: 'none', requireLast: false },
          singleline: { delimiter: 'semi', requireLast: false },
        },
      ],

      // -----------------------------------------
      // JS
      // -----------------------------------------

      // Пустой блок — ошибка. Пустой catch тоже ошибка
      // (молча проглоченная ошибка — почти всегда баг).
      'no-empty': ['error', { allowEmptyCatch: false }],

      // Только `===` и `!==`. `==` и `!=` запрещены.
      'eqeqeq': ['error', 'always'],

      // console.log разрешён (в backend логирование — норма).
      // Если хотите запретить — 'warn' или 'error'.
      'no-console': 'off',
    },
  },
])