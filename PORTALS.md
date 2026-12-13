# Публикация NEON WAVE DUEL на Яндекс Играх и CrazyGames

Клиент уже готов к сборке отдельным ZIP-архивом с относительными путями (`base: './'`), переключением языков (`RU / EN`), обучением новичка и адаптером SDK (`apps/web/src/platform.ts`).

## 1. Сборка клиента для портала (с подключением к твоему серверу)

В PowerShell из корня репозитория укажи адрес своего WebSocket-сервера (сейчас Render, позже VPS) и собери клиент:

```powershell
$env:VITE_WS_URL="wss://dual-tetris.onrender.com/ws"
npm --workspace=@dual-tetris/web run build
```

После этого вся готовая игра для загрузки на портал лежит в папке `apps/web/dist/`.

## 2. Подключение SDK перед упаковкой в ZIP

- **Для Яндекс Игр:** добавь в `<head>` файла `apps/web/dist/index.html` строку:
  ```html
  <script src="/sdk.js"></script>
  ```
  `platform.ts` автоматически определит `window.YaGames`, вызовет `LoadingAPI.ready()`, `GameplayAPI.start()/stop()` и реальный `adv.showRewardedVideo()` для рекламы.

- **Для CrazyGames:** добавь в `<head>` файла `apps/web/dist/index.html` строку:
  ```html
  <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
  ```
  `platform.ts` автоматически определит `window.CrazyGames.SDK`, переключит язык по умолчанию на `EN`, подключит `gameplayStart()/gameplayStop()` и `ad.requestAd('rewarded')`.

## 3. Упаковка в ZIP

Заархивируй содержимое папки `apps/web/dist/` (чтобы `index.html` был в корне ZIP-архива) и загрузи в консоль Яндекс Игр или CrazyGames Developer Portal.
