# Zingo PC с именами ZNS

**На подготовленном компьютере** откройте [start-testnet.cmd](start-testnet.cmd) двойным щелчком. Если открыта старая версия Zingo ZNS, закройте её перед повторным запуском. Для демонстрации используйте только тестовую сеть и TAZ.

## Установка на другом компьютере

1. На Windows x64 установите Node.js 22 или 24 с npm. Распакуйте весь архив в короткий путь, например `C:\dev\zingo-pc`.
2. Откройте [setup-testnet.cmd](setup-testnet.cmd). Нужен интернет для загрузки зависимостей и официального [релиза Zingo 3.1.1-210](https://github.com/zingolabs/zingo-pc/releases/tag/zingo-pc-3.1.1-210). Скрипт сверяет SHA-256 архива и извлекает три нативных компонента под Windows x64. Исходники Rust в этой ветке не менялись. Для локального ZIP релиза можно выполнить `setup-testnet.cmd "C:\dev\Zingo.PC-3.1.1-210-x64.zip"`.
3. После сообщения о готовности запустите `start-testnet.cmd`. В новой установке создайте свой тестовый кошелёк. При необходимости используйте [Fauzec](https://fauzec.com/) или [Valar](https://zakura.com/bonsai-testnet/). Дождитесь синхронизации и проверяйте зачисление в самом приложении.
4. Данные локального профиля Windows находятся в `%APPDATA%\Zingo ZNS Testnet\Zingo PC`. Никому не передавайте этот каталог, файлы кошельков или фразу восстановления. Для совместной разработки достаточно исходников.

В Linux и macOS нужны инструменты исходного [Zingo](README.md). После установки зависимостей и сборки через `yarn setup` и `yarn build` используйте `npm run start:testnet`. Ускоренная установка и подготовленные двоичные файлы предназначены только для Windows x64.

## Демонстрация без отправки средств

- **Профиль получателя**. Откройте тестовый кошелёк и введите `almatymeetup.zcash`. В момент проверки это имя было в реестре testnet. Если запись изменится, используйте другое зарегистрированное имя. Zcash.me получает имя при явной проверке профиля. Ссылки и отметка верификации появляются только при точном совпадении имени и адреса. Отсутствие записи не подтверждает личность владельца.
- **Платёж**. Введите это же имя в поле получателя, подождите около секунды и выберите результат. Перед подтверждением Zingo заново сверяет адрес. При изменении адреса или ошибке сверки отправка блокируется. В окне подтверждения можно запросить профиль. Для демонстрации закройте окно без отправки.
- **Моё имя**. Проверьте доступность имени, выберите свой отдельный тестовый адрес Orchard и введите актуальную сумму за год с [сайта ZNS testnet](https://testnet.zcashnames.com/). Проверьте созданный черновик в Zingo. Заявка содержит публичную привязку имени к адресу. Поддерживаются обычные имена без кода доступа. Кнопка подготовки не отправляет транзакцию. Регистрацию принимает реестр после подтверждения и обработки платежа.
- **Петиции**. Для создания и подписи нужно зарегистрированное имя, адрес которого принадлежит открытому кошельку. В локальном режиме петиции хранятся на устройстве с шифрованием Electron `safeStorage`. Для общего борда в testnet запустите `start-board-testnet.cmd` (или `npm run start:board`): владение подтверждается одноразовым кодом в защищённом memo, квитанции подписываются отдельным ключом устройства (Ed25519), а экспортированный снимок проверяется офлайн командой `npm run verify:demo` (без кошелька и ключей).

## Контракт и точки интеграции

[Типы](zns-kit/index.d.ts) и [реализация](zns-kit/index.js) содержат семь согласованных асинхронных операций. Не меняйте контракт без обсуждения.

```text
resolveName(name) → address
getProfile(name) → { name, address, socials[], verified }
isNameAvailable(name)
registerName(name, address)
createPetition(name, text)
signPetition(id, name)
getSignatures(id)
```

| Участок | Файлы |
| --- | --- |
| Ввод и выбор имени | [NameResult](src/components/send/components/NameResult.tsx), [клиент](src/utils/zns.ts) |
| Вызов zns-kit | [Electron](public/electron.js), [адаптер IPC](public/znsBridge.js), [реестр](zns-kit/registry.js) |
| Проверка и подтверждение | [recheckZnsContacts](src/components/send/recheckZnsContacts.ts), [SendConfirmModal](src/components/send/components/SendConfirmModal.tsx) |
| Навигация и экраны | [Sidebar](src/components/sideBar/Sidebar.tsx), [Routes](src/root/Routes.tsx), [ZnsScreen](src/components/zns/ZnsScreen.tsx) |
| Профили и петиции | [Zcash.me](zns-kit/profiles.js), [локальное хранилище](zns-kit/petitions.js) |

## Проверка и Git

Команды выполняются в корне проекта. Перед пересборкой закройте приложение. Первые пять проверок локальные. Последняя обращается к публичному реестру и передаёт указанное имя Zcash.me. Без флага `--directory` запрос в каталог не отправляется.

```powershell
npm.cmd run test:kit
npm.cmd run test:zns
npm.cmd run test:desktop
npm.cmd run verify:demo
npm.cmd run script:build
node scripts/check-zns-testnet.js almatymeetup --directory
```

База проекта — `zingo-pc-3.1.1-210` (`f41bb77c`). Интеграция и обновлённый интерфейс (`DESIGN.md`) объединяются в `main` (рабочие ветки: `feat/dima`, `feat/registration-docs`, `feat/dima-visual`). В ZIP лежит чистый снимок репозитория без истории Git. Ссылка `upstream` ведёт к оригинальному Zingo.

На GitHub включите защиту `main` и обязательные PR. Каждый участник работает в `feat/<имя>`. Сверяйте изменения и объединяйте через PR каждые 2–3 часа. Каждый из трёх участников проверяет сборку, отклик на ввод имени и окно подтверждения на своей машине.

Спецификации для команды — [ZNS SDK](https://github.com/zcashme/zns-resolver/tree/master/sdk/typescript), [ZNS Mint](https://github.com/zcashme/zns-mint) и [Zcash.me Wallet API](https://github.com/zcashme/directory/blob/main/docs/wallet-api.md).
