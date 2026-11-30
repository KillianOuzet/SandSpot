using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces;

public interface IReviewRepository
{
    /// <summary>Avis d'un terrain, du plus récent au plus ancien. <paramref name="viewerId"/> remplit IsMine.</summary>
    Task<List<ReviewDto>> GetForZoneAsync(int zoneId, int? viewerId, CancellationToken cancellationToken = default);

    Task<ReviewDto?> GetDtoByIdAsync(int id, int? viewerId, CancellationToken cancellationToken = default);

    /// <summary>Entité suivie par EF, pour la modifier ou la supprimer.</summary>
    Task<Review?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    Task<bool> ExistsForAuthorAsync(int zoneId, int authorId, CancellationToken cancellationToken = default);
    Task<bool> ZoneExistsAsync(int zoneId, CancellationToken cancellationToken = default);

    void Add(Review review);
    void Remove(Review review);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
