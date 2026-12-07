# КодоПригода

Гейміфікований вебзастосунок для розвитку алгоритмічного мислення учнів 5–12 класів.
Учень складає програму з блоків (Blockly) і керує роботом на полі; вчитель бачить прогрес класу.

**Стек:** React + TypeScript + Blockly (клієнт), Node.js + Express (сервер), PostgreSQL (БД).

## Запуск на Mac (локально)

1. **Node.js** 20+ (`node -v`).
2. **PostgreSQL** — найпростіше [Postgres.app](https://postgresapp.com): встановити, натиснути *Initialize*.
   Потім створити базу (у терміналі Postgres.app або через `psql`):
   ```
   createdb kodopryhoda
   ```
3. Налаштування:
   ```
   cp server/.env.example server/.env
   ```
   Для Postgres.app `DATABASE_URL=postgres://localhost:5432/kodopryhoda` уже підходить.
4. Встановлення і збирання:
   ```
   npm run build
   ```
5. Запуск:
   ```
   npm start
   ```
   Відкрити http://localhost:3001

Таблиці створюються, а рівні завантажуються автоматично під час старту сервера.

### Режим розробки (з автоперезавантаженням)
Два термінали:
```
npm run dev:server     # API на :3001
npm run dev:client     # http://localhost:5173
```

## Як користуватися

1. **Вчитель:** «Я вчитель» → «Зареєструватися» → створити клас (напр. «6-А», 6 клас) → отримати **код класу**.
2. **Учень:** «Я учень» → код класу, ім’я та прізвище, PIN із 4 цифр (вперше — придумує, далі — вводить той самий).
3. Учень проходить рівні; вчитель у кабінеті бачить зірки, спроби, хто де зупинився і типові помилки.

## Рівні

Рівні лежать у `levels/*.json`: по 2 на кожен клас 5–9 і 1 для 10 класу (блоки), по 1 для 11 та 12 класів (текстовий Python, `"mode": "python"`). Генеруються скриптом `tools/gen-levels.mjs`:
```
node tools/gen-levels.mjs   # перегенерувати JSON
npm run verify              # перевірити, що кожен рівень проходиться еталонним розв’язком
```
Формат поля (`rows`): `#` стіна, `.` порожньо, `*` кристал, `F` прапорець, `R` робот, `Q` робот на кристалі.
`optimal` — кількість блоків для трьох зірок (2 зірки: до optimal+2, 1 зірка: будь-який правильний розв’язок).
Після зміни JSON достатньо перезапустити сервер.

## Розгортання в інтернеті (Fly.io + Neon)

1. **База (Neon):** `npx neon@latest login`, потім `npx neon@latest deploy` — створює базу й записує `DATABASE_URL` / `DATABASE_URL_UNPOOLED` у `.env.local`. Перевірка: `npm start`, а в іншому терміналі `node tools/smoke-db.mjs`.
2. **Застосунок:** встановити `flyctl` (`brew install flyctl`), увійти `fly auth login`, потім у корені проєкту:
   ```
   fly launch --no-deploy
   fly secrets set DATABASE_URL="<DATABASE_URL з .env.local>" DATABASE_URL_UNPOOLED="<DATABASE_URL_UNPOOLED з .env.local>" JWT_SECRET="$(openssl rand -hex 32)"
   fly deploy
   ```
3. Сервер засинає без відвідувачів і прокидається на перший запит за кілька секунд.

## Структура

```
client/   React-застосунок
  src/game/sim.ts      модель світу (поле, робот, перевірка мети)
  src/game/engine.ts   покрокове виконання програми учня (JS-Interpreter)
  src/game/blocks.ts   блоки Blockly, генератори JavaScript і Python, панель блоків
  src/game/py2js.ts    перекладач Python-підмножини (11–12 кл.) у JavaScript
  src/pages/           вхід, карта рівнів, рівень, кабінет вчителя
server/   Express API + PostgreSQL
levels/   описи рівнів (JSON)
tools/    генерація і перевірка рівнів
```

## Автор

Oleksandr Zahorodnyk (Загородник Олександр Вадимович)
