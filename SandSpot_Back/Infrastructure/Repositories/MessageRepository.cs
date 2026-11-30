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

    public void Add(Message message) => _context.Messages.Add(message);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }
}
