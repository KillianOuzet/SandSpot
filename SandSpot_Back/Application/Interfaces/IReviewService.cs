using Application.DTOs;

namespace Application.Interfaces;

public interface IReviewService
{
    /// <summary>Avis d'un terrain avec sa note moyenne (consultable par tout le monde).</summary>
    Task<ZoneReviewsDto> GetForZoneAsync(int zoneId, Requester? requester, CancellationToken cancellationToken = default);

    /// <summary>Un utilisateur connecté laisse un avis (un seul par terrain).</summary>
    Task<ReviewDto> CreateAsync(int zoneId, ReviewRequest request, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Réservé à l'auteur ou à un admin.</summary>
    Task<ReviewDto> UpdateAsync(int id, ReviewRequest request, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Réservé à l'auteur ou à un admin.</summary>
    Task DeleteAsync(int id, Requester requester, CancellationToken cancellationToken = default);
}
