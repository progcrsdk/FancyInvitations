namespace FancyInvitations.Models;

public class TelegramChat
{
    public long ChatId { get; set; }
    public long MessageId { get; set; }   // сообщение, в котором обновляется отсчёт
    public List<double> Sent { get; set; } = new();   // какие напоминания уже отработали
}
