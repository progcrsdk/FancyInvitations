using FancyInvitations.Models;
using FancyInvitations.Services;

var builder = WebApplication.CreateBuilder(args);

// Сервисы
builder.Services.AddSingleton<InvitationStorage>();
builder.Services.AddSingleton<TelegramService>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<TelegramService>());

var app = builder.Build();

// Статика из wwwroot
app.UseDefaultFiles();
app.UseStaticFiles();

// POST /api/invitation — сохраняет приглашение
app.MapPost("/api/invitation", async (Invitation input, InvitationStorage storage, TelegramService telegram) =>
{
    if (input.Date == default)
        return Results.BadRequest(new { error = "Дата обязательна" });

    if (input.Activities == null || input.Activities.Count == 0)
        return Results.BadRequest(new { error = "Выберите хотя бы одну активность" });

    var cleaned = input.Activities
        .Where(a => !string.IsNullOrWhiteSpace(a))
        .Select(a => a.Trim())
        .Distinct()
        .ToList();

    if (cleaned.Count is 0 or > 5 || cleaned.Any(a => a.Length > 30))
        return Results.BadRequest(new { error = "Выберите хотя бы одну активность" });

    var saved = new Invitation
    {
        Date = input.Date,
        Code = Guid.NewGuid().ToString("N"),
        Activities = cleaned,
        CreatedAt = DateTime.UtcNow
    };

    await storage.SaveAsync(saved);
    var telegramUrl = await telegram.NotifyAsync(saved);

    return Results.Ok(new
    {
        ok = true,
        message = "Приглашение сохранено 💜",
        data = saved,
        telegramUrl
    });
});

// SPA fallback — любые другие GET-запросы возвращают index.html
app.MapFallbackToFile("index.html");

app.Run();
