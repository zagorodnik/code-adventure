// Завантаження змінних середовища.
// Пріоритет: змінні процесу (Fly secrets) > .env.local у корені (Neon: `neon deploy` / `neon env pull`) > server/.env.
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({
  path: [path.resolve(here, '../../.env.local'), path.resolve(here, '../.env')],
  quiet: true,
});
