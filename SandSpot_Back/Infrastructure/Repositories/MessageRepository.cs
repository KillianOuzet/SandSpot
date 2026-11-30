using System.Linq.Expressions;
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class MessageRepository : IMessageRepository
{
    private readonly ApplicationDbContext _context;

    public MessageRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    private static Expression<Func<Message, MessageDto>> ToDto(int viewerId) => m => new MessageDto
    {
        Id = m.Id,
        AlertId = m.AlertId,
        Content = m.Content,
        SentAt = m.SentAt,
        SenderUsername = m.Sender.Username,
        IsMine = m.SenderId == viewerId,
    };

    public async Task<List<MessageDto>> GetLatestAsync(int alertId, int viewerId, int count, int? beforeId,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Messages.AsNoTracking().Where(m => m.AlertId == alertId);
        if (beforeId.HasValue)
            query = query.Where(m => m.Id < beforeId.Value);

        // Les plus récents d'abord pour prendre les N derniers (index idx_message_alert),
        // puis remis dans l'ordre chronologique pour l'affichage
        var latest = await query
            .OrderByDescending(m => m.Id)
            .Take(count)
            .Select(ToDto(viewerId))
            .ToListAsync(cancellationToken);

        latest.Reverse();
        return latest;
    }

    public async Task<MessageDto?> GetDtoByIdAsync(int id, int viewerId, CancellationToken cancellationToken = default)
    {
        return await _context.Messages.AsNoTracking()
            .Where(m => m.Id == id)
            .Select(ToDto(viewerId))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> AlertExistsAsync(int alertId, CancellationToken cancellationToken = default)
    {
        return await _context.Alerts.AnyAsync(a => a.Id == alertId, cancellationToken);
    }

    public async Task<List<int>> GetMemberIdsAsync(int alertId, CancellationToken cancellationToken = default)
    {
        return await _context.Joins
            .Where(j => j.AlertId == alertId)
            .Select(j => j.UserId)
            .ToListAsync(cancellationToken);
    }

    public async Task<List<UnreadAlertDto>> GetUnreadAsync(int userId, CancellationToken cancellationToken = default)
    {
        // Une seule requête : les inscriptions du joueur (clé primaire user_id, alert_id), puis pour
        // chacune un COUNT et un MAX sur les messages plus récents que son repère
        // (index idx_message_alert). Aucun message n'est chargé en mémoire.
        return await _context.Joins.AsNoTracking()
            .Where(j => j.UserId == userId)
            .Select(j => new
            {
                Join = j,
                Unread = j.Alert.Messages.Where(m => m.Id > (j.LastReadMessageId ?? 0) && m.SenderId != userId),
            })
            .Where(x => x.Unread.Any())
            .Select(x => new UnreadAlertDto
            {
                AlertId = x.Join.AlertId,
                ZoneName = x.Join.Alert.Zone.Name,
                AlertDateTime = x.Join.Alert.DateTime,
                UnreadCount = x.Unread.Count(),
                LastMessageAt = x.Unread.Max(m => m.SentAt),
            })
            .OrderByDescending(u => u.LastMessageAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<Join?> GetJoinAsync(int alertId, int userId, CancellationToken cancellationToken = default)
    {
        return await _context.Joins.FirstOrDefaultAsync(j => j.AlertId == alertId && j.UserId == userId, cancellationToken);
    }

    public async Task<int?> GetLastMessageIdAsync(int alertId, CancellationToken cancellationToken = default)
    {
        return await _context.Messages
            .Where(m => m.AlertId == alertId)
            .MaxAsync(m => (int?)m.Id, cancellationToken);
    }

    public void Add(Message message) => _context.Messages.Add(message);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }
}
