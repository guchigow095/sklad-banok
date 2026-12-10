# Склад банок (React + Node.js)

3 склада, товары с отдельным списком на каждом складе (банки, специи и другие позиции),
приход и расход по датам, остатки и история, вход по логину и паролю, роль админа.

Сотрудник видит остатки, форму записи и только собственные исходящие записи. Администратор
видит общую сводку и полную историю. Во вкладке «Все склады» одноимённые товары объединяются,
показывая общий остаток и количество на каждом складе. Записи можно редактировать; к вывозу
можно добавить комментарий, например кому передали товар или почему его списали.

## Структура
    client/index.html          страница и входная точка React
    client/src/                компоненты и стили фронтенда
    client/vite.config.js      конфигурация Vite
    client/dist/               production-сборка
    server/server.js           сервер (логины, API и раздача сборки)
    server/data.json           данные приложения
    client/package.json        зависимости фронтенда и команды Vite
    server/package.json        команда запуска сервера

Стили у каждого компонента свои (CSS Modules): правите <Имя>.module.css, и это не ломает
другие компоненты. Общие цвета меняются в client/src/styles/theme.css.

## Запуск для разработки (ноутбук)
Нужен Node.js 18+ (nodejs.org). Установите зависимости в обеих папках из корня проекта:
    npm --prefix client install
    npm --prefix server install

Запустите сервер в одном окне терминала:
    npm --prefix server start
В другом окне запустите фронтенд:
    npm --prefix client run dev
Откройте http://localhost:5173. При первом запуске сервер напечатает пароль админа (логин admin).
Свой пароль админа заранее: ADMIN_PASSWORD=МойПароль123 npm --prefix server start

## Публикация на сервере
    npm --prefix client install
    npm --prefix server install
    npm --prefix client run build   (создаёт папку client/dist)
    PORT=3000 COOKIE_SECURE=1 npm --prefix server start
Дальше: pm2 для постоянной работы (`npm i -g pm2 && pm2 start server/server.js --name sklad`),
перед ним HTTPS через Caddy или nginx (прокси на порт 3000). Без HTTPS пароли идут открытым текстом.
Пример Caddyfile:
    sklad.вашдомен.ру {
      reverse_proxy localhost:3000
    }

## Как добавить своё
- Новое поле в записи (например, «номер машины»): добавьте в компоненте формы в client/src,
  в server/server.js (POST /api/moves) и покажите в компоненте истории.
- Новый фильтр: поле в Filters.jsx, условие в filterMoves (utils.js), значение в EMPTY_FILTERS.
- Новый компонент: папка в client/src/components, файлы Имя.jsx и Имя.module.css,
  подключить в client/src/App.jsx.

## Данные
Всё в файле server/data.json. Копируйте его каждый день:
cp server/data.json server/backup-$(date +%F).json
