using System.Linq.Expressions;
using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Infrastructure.Repositories;

public class ReviewRepository : IReviewRepository
{
    private readonly ApplicationDbContext _context;

    public ReviewRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    /// <summary>Projection SQL d'un avis vers son DTO (une jointure sur user, pas d'entité chargée).</summary>
    private static Expression<Func<Review, ReviewDto>> ToDto(int? viewerId) => r => new ReviewDto
    {
        Id = r.Id,
        ZoneId = r.ZoneId,
        Rating = r.Rating,
        Comment = r.Comment,
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt,
        AuthorUsername = r.Author.Username,
        IsMine = viewerId != null && r.AuthorId == viewerId,
    };

    public async Task<List<ReviewDto>> GetForZoneAsync(int zoneId, int? viewerId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Reviews.AsNoTracking()
            .Where(r => r.ZoneId == zoneId)
            .OrderByDescending(r => r.UpdatedAt ?? r.CreatedAt)
            .Select(ToDto(viewerId))
            .ToListAsync(cancellationToken);
    }

    public async Task<ReviewDto?> GetDtoByIdAsync(int id, int? viewerId, CancellationToken cancellationToken = default)
    {
        return await _context.Reviews.AsNoTracking()
            .Where(r => r.Id == id)
            .Select(ToDto(viewerId))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<Review?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        return await _context.Reviews.FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
    }

    public async Task<bool> ExistsForAuthorAsync(int zoneId, int authorId, CancellationToken cancellationToken = default)
    {
        return await _context.Reviews.AnyAsync(r => r.ZoneId == zoneId && r.AuthorId == authorId, cancellationToken);
    }

    public async Task<bool> ZoneExistsAsync(int zoneId, CancellationToken cancellationToken = default)
    {
        return await _context.Zones.AnyAsync(z => z.Id == zoneId, cancellationToken);
    }

    public void Add(Review review) => _context.Reviews.Add(review);

    public void Remove(Review review) => _context.Reviews.Remove(review);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Deux envois simultanés du même avis : la contrainte UNIQUE (author_id, zone_id) a bloqué le second
            throw new BusinessRuleException("Tu as déjà donné ton avis sur ce terrain : tu peux le modifier.");
        }
    }
}
