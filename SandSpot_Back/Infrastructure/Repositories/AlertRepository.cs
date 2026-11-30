using System.Linq.Expressions;
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class AlertRepository : IAlertRepository
{
    private readonly ApplicationDbContext _context;

    public AlertRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Projection SQL d'une alerte vers son DTO. EF la traduit en une seule requête
    /// (jointures sur zone, level, user et COUNT sur join) : pas de chargement d'entités
    /// complètes ni de requête par alerte (problème N+1).
    /// </summary>
    private static Expression<Func<Alert, AlertDto>> ToDto(int? viewerId) => a => new AlertDto
    {
        Id = a.Id,
        DateTime = a.DateTime,
        Description = a.Description,
        MaxPlayers = a.MaxPlayers,
        Ball = a.Ball,
        Net = a.Net,
        ZoneId = a.ZoneId,
        ZoneName = a.Zone.Name,
        ZoneAddress = a.Zone.Address,
        ZoneCity = a.Zone.City,
        ZonePostalCode = a.Zone.PostalCode,
        Latitude = a.Zone.Location.Y,
        Longitude = a.Zone.Location.X,
        LevelId = a.LevelId,
        LevelName = a.Level.Name,
        CreatorUsername = a.Creator != null ? a.Creator.Username : null,
        Players = a.Participants.Count,
        IsCreator = viewerId != null && a.CreatorId == viewerId,
        HasJoined = viewerId != null && a.Participants.Any(p => p.UserId == viewerId),
    };

    public async Task<List<AlertDto>> GetBetweenAsync(DateTime fromUtc, DateTime toUtc, int? zoneId, int? viewerId,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Alerts.AsNoTracking()
            .Where(a => a.DateTime >= fromUtc && a.DateTime <= toUtc);

        if (zoneId.HasValue)
            query = query.Where(a => a.ZoneId == zoneId.Value);

        return await query
            .OrderBy(a => a.DateTime)
            .Select(ToDto(viewerId))
            .ToListAsync(cancellationToken);
    }

    public async Task<AlertDto?> GetDtoByIdAsync(int id, int? viewerId, CancellationToken cancellationToken = default)
    {
        return await _context.Alerts.AsNoTracking()
            .Where(a => a.Id == id)
            .Select(ToDto(viewerId))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<List<AlertDto>> GetForUserAsync(int userId, CancellationToken cancellationToken = default)
    {
        return await _context.Alerts.AsNoTracking()
            .Where(a => a.CreatorId == userId || a.Participants.Any(p => p.UserId == userId))
            .OrderByDescending(a => a.DateTime)
            .Select(ToDto(userId))
            .ToListAsync(cancellationToken);
    }

    public async Task<Alert?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        return await _context.Alerts.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
    }

    public async Task<int> CountPlayersAsync(int alertId, CancellationToken cancellationToken = default)
    {
        return await _context.Joins.CountAsync(j => j.AlertId == alertId, cancellationToken);
    }

    public async Task<bool> ZoneExistsAsync(int zoneId, CancellationToken cancellationToken = default)
    {
        return await _context.Zones.AnyAsync(z => z.Id == zoneId, cancellationToken);
    }

    public async Task<bool> LevelExistsAsync(int levelId, CancellationToken cancellationToken = default)
    {
        return await _context.Levels.AnyAsync(l => l.Id == levelId, cancellationToken);
    }

    public async Task<List<AlertPlayerDto>> GetParticipantsAsync(int alertId, CancellationToken cancellationToken = default)
    {
        return await _context.Joins.AsNoTracking()
            .Where(j => j.AlertId == alertId)
            // Le tri se fait avant la projection : EF ne sait pas traduire un tri sur les champs d'un record
            .OrderByDescending(j => j.UserId == j.Alert.CreatorId)
            .ThenBy(j => j.User.Username)
            .Select(j => new AlertPlayerDto(j.User.Username, j.UserId == j.Alert.CreatorId))
            .ToListAsync(cancellationToken);
    }

    public async Task<Alert?> GetByIdForUpdateAsync(int id, CancellationToken cancellationToken = default)
    {
        // Verrou de ligne PostgreSQL, gardé jusqu'au commit ou à l'annulation de la transaction
        return await _context.Alerts
            .FromSql($"SELECT * FROM alert WHERE id = {id} FOR UPDATE")
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<int?> GetLastMessageIdAsync(int alertId, CancellationToken cancellationToken = default)
    {
        // MAX(id) sur l'index idx_message_alert (alert_id, id) : lecture directe, sans parcourir le chat
        return await _context.Messages
            .Where(m => m.AlertId == alertId)
            .MaxAsync(m => (int?)m.Id, cancellationToken);
    }

    public async Task<Join?> GetJoinAsync(int alertId, int userId, CancellationToken cancellationToken = default)
    {
        return await _context.Joins.FirstOrDefaultAsync(j => j.AlertId == alertId && j.UserId == userId, cancellationToken);
    }

    public void AddJoin(Join join) => _context.Joins.Add(join);

    public void RemoveJoin(Join join) => _context.Joins.Remove(join);

    public async Task<int> DeleteUpcomingWithoutOtherPlayersAsync(int creatorId, DateTime nowUtc,
        CancellationToken cancellationToken = default)
    {
        // Un seul DELETE … WHERE NOT EXISTS côté SQL, sans charger les alertes en mémoire.
        // L'inscription de l'organisateur et les messages suivent par ON DELETE CASCADE.
        return await _context.Alerts
            .Where(a => a.CreatorId == creatorId
                        && a.DateTime > nowUtc
                        && !a.Participants.Any(p => p.UserId != creatorId))
            .ExecuteDeleteAsync(cancellationToken);
    }

    public async Task<ITransaction> BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        return new EfTransaction(await _context.Database.BeginTransactionAsync(cancellationToken));
    }

    public void Add(Alert alert) => _context.Alerts.Add(alert);

    public void Remove(Alert alert) => _context.Alerts.Remove(alert);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }
}
