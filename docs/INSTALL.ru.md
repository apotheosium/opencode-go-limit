# Установка opencode-go-limit

Плагин показывает в правом сайдбаре OpenCode три круглые шкалы расхода
OpenCode Go: `Rolling`, `Weekly`, `Monthly`. Внутри шкалы — процент, снизу —
время сброса. Цвет меняется с зелёного на жёлтый и красный по мере приближения
к лимиту.

## Требования

- OpenCode **2.4.3** или новее.
- Аккаунт OpenCode Go, выполненный вход (`/connect`).
- Доступ в интернет и установленный `git` (для Git-установки).
- Терминал с поддержкой Unicode/braille. Подходит любой современный терминал.

## Быстрая установка из GitHub

Одна команда на любом компьютере:

```sh
opencode plugin add github:apotheosium/opencode-go-limit
```

Если нужна конкретная версия:

```sh
opencode plugin add github:apotheosium/opencode-go-limit#v1.0.0
```

После установки перезапусти TUI, если блок не появился сразу. Плагин
регистрируется в глобальном `opencode.json(c)`, отдельная правка конфига не
нужна.

## Проверка

1. Убедись, что пакет записан в глобальный конфиг:

   ```sh
   grep opencode-go-limit ~/.config/opencode/opencode.json
   ```

2. Открой сессию OpenCode. В правом сайдбаре, под блоком `Context`, появится
   блок `Go`.

3. Сверь цифры с API:

   ```sh
   opencode api get /api/experimental/usage/limits
   ```

   В ответе `data.go.rolling`, `data.go.weekly`, `data.go.monthly` содержат
   `percent`, `limited` и `resetsAt` — именно они отображаются на шкалах.

4. Если блока нет, проверь лог. Успешная загрузка TUI-части выглядит так:

   ```sh
   grep 'plugin=opencode-go-limit' ~/.local/share/opencode/log/opencode.log
   ```

Команда `opencode plugin list` показывает локальные плагины и npm-пакеты, но
Git-спецификаторы может не отображать — это нормально, плагин всё равно
загружается из конфига.

## Обновление

Для установки без закреплённой версии:

```sh
opencode plugin update github:apotheosium/opencode-go-limit
```

Если установлена закреплённая версия (`#v1.0.0`), удали и добавь плагин с новым
тегом:

```sh
opencode plugin remove github:apotheosium/opencode-go-limit
opencode plugin add github:apotheosium/opencode-go-limit#v1.1.0
```

## Удаление

```sh
opencode plugin remove github:apotheosium/opencode-go-limit
```

Если плагин ставился из npm:

```sh
opencode plugin remove opencode-go-limit
```

## Установка из npm

Если пакет опубликован в npm:

```sh
opencode plugin add opencode-go-limit
```

## Локальная разработка

Плагин не требует сборки: OpenCode исполняет TypeScript напрямую.

```sh
git clone https://github.com/apotheosium/opencode-go-limit.git
cd opencode-go-limit
npm install
npm run typecheck

mkdir -p ~/.config/opencode/plugins/go-limit
ln -sf "$PWD/src/tui.tsx" ~/.config/opencode/plugins/go-limit/tui.tsx
```

После перезапуска TUI изменения в `src/tui.tsx` подхватываются при перезагрузке
плагинов.

## Как это устроено

- `src/index.ts` — минимальная server-часть. Она ничего не делает, но позволяет
  `opencode plugin add` зарегистрировать пакет в `opencode.json(c)`.
- `src/tui.tsx` — TUI-часть: добавляет JSX в слот `sidebar.content`, запрашивает
  `context.client.experimental.usage.limits()` и обновляется после каждого хода
  и при смене credentials.
- `package.json` объявляет точки входа `.` и `./tui`; сборка не требуется.

Плагин работает и с удалённым сервером OpenCode: CLI получает список плагинов от
сервера и загружает TUI-часть локально.

## Если блок не появился

1. Убедись, что OpenCode обновлён до 2.4.3+:

   ```sh
   opencode --version
   ```

2. Проверь запись в конфиге и лог:

   ```sh
   grep opencode-go-limit ~/.config/opencode/opencode.json
   grep 'plugin=opencode-go-limit' ~/.local/share/opencode/log/opencode.log
   ```

   `opencode plugin list` для Git-спецификаторов может показать «No plugins
   found» — ориентируйся на конфиг, сайдбар и лог.

3. Перезапусти TUI полностью, а не только сессию.

4. Проверь вход в OpenCode Go и ответ API:

   ```sh
   opencode api get /api/experimental/usage/limits
   ```

   Если `data.go` отсутствует, аккаунт не подключён к Go или у workspace нет
   лимитов Go.

5. Посмотри логи:

   ```sh
   tail -n 100 ~/.local/share/opencode/log/opencode.log
   ```

   Для подробностей запусти с `OPENCODE_LOG_LEVEL=debug`.

## Публикация своей копии

Репозиторий уже инициализирован, содержит коммит и тег `v1.0.0`. Remote
`origin` указывает на `git@github.com:apotheosium/opencode-go-limit.git`.

1. Создай на GitHub **пустой** публичный репозиторий `opencode-go-limit`. Не
   добавляй README, лицензию или `.gitignore` — они уже есть локально.
2. Отправь код и тег:

   ```sh
   cd /home/ilyashkin/projects/opencode_limits
   git push -u origin main
   git push origin v1.0.0
   ```

3. Устанавливай со своего репозитория:

   ```sh
   opencode plugin add github:apotheosium/opencode-go-limit
   ```

   Если GitHub-логин другой, поменяй remote и команду установки:

   ```sh
   git remote set-url origin git@github.com:<твой-логин>/opencode-go-limit.git
   opencode plugin add github:<твой-логин>/opencode-go-limit
   ```

4. Для npm-варианта:

   ```sh
   npm login
   npm publish
   ```

## Безопасность

Git-плагин — это исполняемый код в твоём TUI. Ставь плагины из репозиториев,
которым доверяешь. Для стабильности закрепляй тег (`#v1.0.0`), а не следуй
всегда за `main`.
