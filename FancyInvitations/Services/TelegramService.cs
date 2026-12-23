namespace FancyInvitations.Services;

using System.Globalization;
using System.Net;
using System.Text.Json.Nodes;
using FancyInvitations.Models;

/// <summary>Шлёт уведомления владельцу и отвечает гостю, открывшему бота по ссылке.</summary>
public class TelegramService(IConfiguration config, InvitationStorage storage, ILogger<TelegramService> log) : BackgroundService
{
    private readonly HttpClient _http = new();
    private string Token => config["Telegram:BotToken"] ?? "";

    private async Task<JsonNode?> CallAsync(string method, object body, CancellationToken ct = default)
    {
        var res = await _http.PostAsJsonAsync($"{config["Telegram:ApiUrl"] ?? "https://api.telegram.org"}/bot{Token}/{method}", body, ct);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<JsonNode>(ct))?["result"];
    }

    private static string Describe(Invitation i) =>
        $"<blockquote>📅 <b>Когда:</b> {i.Date.ToString("d MMMM yyyy", CultureInfo.GetCultureInfo("ru-RU"))}\n✨ <b>Что:</b> {WebUtility.HtmlEncode(string.Join(", ", i.Activities))}</blockquote>";

    /// <summary>Уведомляет владельца и возвращает ссылку на бота для гостя. Ошибки Telegram не ломают сохранение.</summary>
    public async Task<string?> NotifyAsync(Invitation invitation)
    {
        if (Token == "") return null;
        var owner = config["Telegram:OwnerChatId"];
        try
        {
            if (!string.IsNullOrEmpty(owner))
                await SubscribeAsync(invitation, long.Parse(owner), "💌 <b>Тебе сказали «да»!</b>");
        }
        catch (Exception e) { log.LogWarning("Telegram, уведомление владельцу: {Error}", e.Message); }

        try
        {
            var me = await CallAsync("getMe", new { });
            return $"https://t.me/{me?["username"]}?start={invitation.Code}";
        }
        catch (Exception e) { log.LogWarning("Telegram, getMe: {Error}", e.Message); return null; }
    }

    // Бот может писать только тем, кто сам нажал «Старт», поэтому слушаем сообщения
    protected override Task ExecuteAsync(CancellationToken ct) =>
        Token == "" ? Task.CompletedTask : Task.WhenAll(PollAsync(ct), CountdownAsync(ct));

    private async Task PollAsync(CancellationToken ct)
    {
        long offset = 0;
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var updates = await CallAsync("getUpdates", new { offset, timeout = 30, allowed_updates = new[] { "message", "callback_query" } }, ct);
                foreach (var u in updates!.AsArray())
                {
                    offset = (long)u!["update_id"]! + 1;
                    if (u["callback_query"] is { } query) { await StatusAsync(query, ct); continue; }
                    var chat = (long?)u["message"]?["chat"]?["id"];
                    var text = (string?)u["message"]?["text"];
                    if (chat is null || text is null || !text.StartsWith("/start")) continue;

                    var found = await storage.FindAsync(text[6..].Trim());
                    if (found is null)
                        await CallAsync("sendMessage", new { chat_id = chat, text = $"Привет! Твой chat id: {chat}" }, ct);
                    else
                        await SubscribeAsync(found, chat.Value, "🎀 <b>Договорились!</b>");
                }
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { break; }
            catch (Exception e)
            {
                log.LogWarning("Telegram: {Error}", e.Message);
                await Task.Delay(5000, ct);
            }
        }
    }

    // ---------- отсчёт и напоминание (настройки в appsettings.json) ----------

    public class Reminder
    {
        public double Hours { get; set; }
        public string Text { get; set; } = "";
    }

    private List<Reminder> Reminders => config.GetSection("Telegram:Reminders").Get<List<Reminder>>() ??
    [
        new() { Hours = 24, Text = "Ура! До вашей встречи осталось 24 часа 💜" },
        new() { Hours = 12, Text = "Всего 12 часов до вашей встречи 🌙" },
        new() { Hours = 0.5, Text = "Осталось полчаса! Совсем скоро увидитесь 💗" }
    ];

    // Округляем вверх до минуты, как таймер Telegram
    private static TimeSpan RoundUp(TimeSpan t) => TimeSpan.FromMinutes(Math.Ceiling(t.TotalMinutes));

    // 00:00 выбранного дня в нужном часовом поясе
    private DateTime Target(Invitation i)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(config["Telegram:TimeZone"] ?? "Europe/Prague");
        return TimeZoneInfo.ConvertTimeToUtc(i.Date.ToDateTime(TimeOnly.MinValue), zone);
    }

    private TimeSpan Left(Invitation i) => Target(i) - DateTime.UtcNow;

    private string Message(string title, Invitation i)
    {
        var left = RoundUp(Left(i));
        var countdown = "🎉 <b>Этот день настал!</b> 💜";
        if (left > TimeSpan.Zero)
        {
            // tg-time с format="r" клиент Telegram обновляет сам; текст внутри видят старые клиенты
            var unix = new DateTimeOffset(Target(i)).ToUnixTimeSeconds();
            countdown = $"💫 <b>Встреча</b> <tg-time unix=\"{unix}\" format=\"r\">скоро</tg-time>\n"
                      + $"⏳ <code>{left.Days} дн. {left.Hours:00} ч. {left.Minutes:00} мин.</code>";
        }
        return $"{title}\n\n{Describe(i)}\n\n{countdown}";
    }

    private static object Keyboard(Invitation i) => new
    {
        inline_keyboard = new[] { new[] { new { text = "⏳ Сколько осталось?", callback_data = "st:" + i.Code } } }
    };

    // Нажатие кнопки: всплывающее окно с точным временем
    private async Task StatusAsync(JsonNode query, CancellationToken ct)
    {
        var data = (string?)query["data"] ?? "";
        var found = data.StartsWith("st:") ? await storage.FindAsync(data[3..]) : null;
        var text = "Приглашение не найдено 🥲";
        if (found is not null)
        {
            var left = Left(found);
            var mood = left.TotalHours <= 0.5 ? "Пора наряжаться! 🎀"
                : left.TotalHours <= 24 ? "Уже совсем скоро 💗"
                : "Жду с нетерпением 🖤";
            var date = found.Date.ToString("d MMMM", CultureInfo.GetCultureInfo("ru-RU"));
            text = left <= TimeSpan.Zero
                ? "🎉 Этот день настал! 💜"
                : $"💜 ДО ВСТРЕЧИ 💜\n━━━━━━━━━━\n🌙 Дни: {left.Days}\n🕰 Часы: {left.Hours:00}\n⏳ Минуты: {left.Minutes:00}\n✨ Секунды: {left.Seconds:00}\n━━━━━━━━━━\n📅 {date}\n{mood}";
        }
        await CallAsync("answerCallbackQuery", new { callback_query_id = (string?)query["id"], text, show_alert = true }, ct);
    }

    private async Task SubscribeAsync(Invitation i, long chatId, string title)
    {
        var sent = await CallAsync("sendMessage", new { chat_id = chatId, text = Message(title, i), parse_mode = "HTML", reply_markup = Keyboard(i) });
        var chat = new TelegramChat
        {
            ChatId = chatId,
            MessageId = (long)sent!["message_id"]!,
            // напоминания, время которых уже прошло, не присылаем
            Sent = Reminders.Where(r => Left(i).TotalHours <= r.Hours).Select(r => r.Hours).ToList()
        };
        await storage.UpdateAsync(i.Code, x =>
        {
            x.Chats.RemoveAll(c => c.ChatId == chatId);
            x.Chats.Add(chat);
        });
    }

    // Раз в минуту переписывает сообщения с отсчётом и отправляет напоминания
    private async Task CountdownAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                foreach (var i in await storage.GetAllAsync())
                    foreach (var c in i.Chats)
                        await TickAsync(i, c, ct);
            }
            catch (Exception e) when (!ct.IsCancellationRequested) { log.LogWarning("Отсчёт: {Error}", e.Message); }
            await Task.Delay(60_500 - (int)(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() % 60_000), ct);
        }
    }

    private async Task TickAsync(Invitation i, TelegramChat c, CancellationToken ct)
    {
        var left = Left(i);
        try
        {
            var due = Reminders.Where(r => !c.Sent.Contains(r.Hours) && left.TotalHours <= r.Hours).ToList();
            if (due.Count > 0)
            {
                // после простоя сервера не шлём устаревший текст: допуск 10 минут
                var fresh = due.MinBy(r => r.Hours)!;
                if (left > TimeSpan.Zero && fresh.Hours - left.TotalHours < 1.0 / 6)
                    await CallAsync("sendMessage", new { chat_id = c.ChatId, text = $"🌙 <b>{WebUtility.HtmlEncode(fresh.Text)}</b>", parse_mode = "HTML" }, ct);
                await storage.UpdateAsync(i.Code, x => x.Chats.Where(y => y.ChatId == c.ChatId).ToList()
                    .ForEach(y => y.Sent.AddRange(due.Select(r => r.Hours))));
            }
            var title = "💜 <b>Наша встреча</b> 🖤";
            await CallAsync("editMessageText", new { chat_id = c.ChatId, message_id = c.MessageId, text = Message(title, i), parse_mode = "HTML", reply_markup = Keyboard(i) }, ct);
            // день настал: финальный текст отправлен, больше не обновляем
            if (left <= TimeSpan.Zero)
                await storage.UpdateAsync(i.Code, x => x.Chats.RemoveAll(y => y.ChatId == c.ChatId));
        }
        catch (Exception e) when (!ct.IsCancellationRequested) { log.LogWarning("Telegram, отсчёт: {Error}", e.Message); }
    }
}
