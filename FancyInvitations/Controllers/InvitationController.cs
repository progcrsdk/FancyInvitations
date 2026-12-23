using Microsoft.AspNetCore.Mvc;

namespace FancyInvitations.Controllers;

[ApiController]
[Route("api/[controller]")]
public class InvitationController : ControllerBase
{
    private static readonly List<Invitation> Invitations = new();

    [HttpPost]
    public IActionResult Save([FromBody] Invitation dto)
    {
        if (dto is null) return BadRequest("Empty payload");
        dto.Id = Guid.NewGuid();
        dto.CreatedAt = DateTime.UtcNow;
        Invitations.Add(dto);
        return Ok(new { ok = true, id = dto.Id });
    }

    [HttpGet]
    public IActionResult GetAll() => Ok(Invitations);
}

public class Invitation
{
    public Guid Id { get; set; }
    public string Date { get; set; } = "";
    public List<string> Activities { get; set; } = new();
    public DateTime CreatedAt { get; set; }
}