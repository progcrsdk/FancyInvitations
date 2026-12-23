namespace FancyInvitations.Models;

/// <summary>
/// Модель приглашения, которую присылает фронтенд.
/// </summary>

public class Invitation
{
    public DateOnly Date { get; set; }
    public List<TelegramChat> Chats { get; set; } = new();
    public string Code { get; set; } = "";
    public List<string> Activities { get; set; } = new();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
