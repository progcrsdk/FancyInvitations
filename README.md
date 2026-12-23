# Fancy Invitation 💜

Интерактивная открытка-приглашение в фиолетово-розово-чёрных тонах с Telegram-ботом.

**Стек:** ASP.NET Core (.NET 10), HTML, CSS, JavaScript, Docker.

## Возможности

- Сердце, которое заполняется при удержании.
- Убегающая кнопка «Нет».
- Выбор даты и занятий, таймер до 00:00 выбранного дня.
- Уведомление в Telegram владельцу и, по кнопке на сайте, гостю.
- Живой отсчёт в сообщении и кнопка «Сколько осталось?».
- Напоминания за 24 часа, 12 часов и полчаса.

## Локальный запуск

```bash
dotnet run
```

Адрес сайта появится в консоли.

Через Docker (сайт на http://localhost:8080):

```bash
cp .env.example .env   # впишите свои значения
docker compose up --build
```

## Настройка бота

| Переменная | Назначение |
|---|---|
| `Telegram__BotToken` | токен бота |
| `Telegram__OwnerChatId` | chat id владельца |
| `Telegram__TimeZone` | часовой пояс, по умолчанию `Europe/Moscow` |

Без Docker переменные задаются в терминале: файл `.env` читает только Docker Compose.

Тексты и сроки напоминаний находятся в `appsettings.json`, в списке `Telegram:Reminders`.

## Структура

```
├── Program.cs
├── Models/                 # Invitation, TelegramChat
├── Services/               # InvitationStorage, TelegramService
├── wwwroot/                # index.html, css, js
├── appsettings.json
├── Dockerfile
└── docker-compose.yml
```

## API

`POST /api/invitation`

```json
{ "date": "2027-01-15", "activities": ["act1", "act2"] }
```

Данные сохраняются в `data/invitations.json`.

## Гифки

Загружаются по ссылкам с Tenor и принадлежат их правообладателям.
