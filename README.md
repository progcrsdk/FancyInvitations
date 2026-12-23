# Fancy Invitation 💜

Интерактивная открытка-приглашение в фиолетово-розово-чёрных тонах. Адаптирована под мобильные устройства.

**Стек:** C# / ASP.NET Core (.NET 10), HTML, CSS и JavaScript без фреймворков.

## Запуск

Нужен [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
dotnet run
```

Откройте адрес из консоли (обычно http://localhost:5000).

## Структура

```
├── Program.cs                 # настройка приложения и API
├── Models/Invitation.cs       # модель ответа
├── Services/InvitationStorage.cs  # сохранение в JSON
└── wwwroot/
    ├── index.html
    ├── css/styles.css
    └── js/app.js
```

## API

`POST /api/invitation`

```json
{ "date": "2027-01-15", "activities": ["Кино", "Чай"] }
```

Ответы сохраняются в `data/invitations.json`.

## Настройка

- Тексты и ссылки на гифки меняются в `wwwroot/index.html`. Варианты занятий там же (кнопки с атрибутом `data-activity`).
- Цвета задаются переменными в начале `wwwroot/css/styles.css`.
- Чтобы пройти сценарий заново, очистите данные сайта в браузере.
