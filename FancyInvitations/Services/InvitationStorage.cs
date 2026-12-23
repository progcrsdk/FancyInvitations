namespace FancyInvitations.Services;

using System.Text.Json;
using FancyInvitations.Models;

/// <summary>
/// Простое JSON-хранилище: дописывает приглашения в data/invitations.json.
/// Потокобезопасно через SemaphoreSlim.
/// </summary>
public class InvitationStorage
{
    private readonly SemaphoreSlim _semaphore = new(1, 1);
    private readonly string _filePath;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public InvitationStorage(IWebHostEnvironment env)
    {
        var dataDir = Path.Combine(env.ContentRootPath, "data");
        Directory.CreateDirectory(dataDir);
        _filePath = Path.Combine(dataDir, "invitations.json");

        if (!File.Exists(_filePath))
            File.WriteAllText(_filePath, "[]");
    }

    public async Task SaveAsync(Invitation invitation)
    {
        await _semaphore.WaitAsync();
        try
        {
            List<Invitation> list;

            if (File.Exists(_filePath))
            {
                var json = await File.ReadAllTextAsync(_filePath);
                list = string.IsNullOrWhiteSpace(json)
                    ? new List<Invitation>()
                    : JsonSerializer.Deserialize<List<Invitation>>(json, _jsonOptions) ?? new List<Invitation>();
            }
            else
            {
                list = new List<Invitation>();
            }

            list.Add(invitation);

            var updated = JsonSerializer.Serialize(list, _jsonOptions);
            await File.WriteAllTextAsync(_filePath, updated);
        }
        finally
        {
            _semaphore.Release();
        }
    }

    public async Task<Invitation?> FindAsync(string code)
    {
        if (code.Length == 0) return null;
        await _semaphore.WaitAsync();
        try
        {
            var json = await File.ReadAllTextAsync(_filePath);
            return JsonSerializer.Deserialize<List<Invitation>>(json, _jsonOptions)?.FirstOrDefault(i => i.Code == code);
        }
        finally { _semaphore.Release(); }
    }

    public async Task<List<Invitation>> GetAllAsync()
    {
        await _semaphore.WaitAsync();
        try { return JsonSerializer.Deserialize<List<Invitation>>(await File.ReadAllTextAsync(_filePath), _jsonOptions) ?? new(); }
        finally { _semaphore.Release(); }
    }

    public async Task UpdateAsync(string code, Action<Invitation> change)
    {
        await _semaphore.WaitAsync();
        try
        {
            var list = JsonSerializer.Deserialize<List<Invitation>>(await File.ReadAllTextAsync(_filePath), _jsonOptions) ?? new();
            var item = list.FirstOrDefault(i => i.Code == code);
            if (item is null) return;
            change(item);
            await File.WriteAllTextAsync(_filePath, JsonSerializer.Serialize(list, _jsonOptions));
        }
        finally { _semaphore.Release(); }
    }
}
