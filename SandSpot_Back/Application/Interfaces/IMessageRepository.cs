using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces;

public interface IMessageRepository
{
    /// <summary>
    /// Derniers messages d'une alerte, du plus ancien au plus récent. Avec <paramref name="beforeId"/>,
    /// renvoie les messages plus anciens que celui-ci (« Voir les messages précédents »).
    /// </summary>
    Task<List<MessageDto>> GetLatestAsync(int alertId, int viewerId, int count, int? beforeId,
        CancellationToken cancellationToken = default);

    Task<MessageDto?> GetDtoByIdAsync(int id, int viewerId, CancellationToken cancellationToken = default);

    /// <summary>L'alerte existe-t-elle ?</summary>
    Task<bool> AlertExistsAsync(int alertId, CancellationToken cancellationToken = default);

    /// <summary>Id des utilisateurs inscrits à l'alerte (table join, organisateur compris).</summary>
    Task<List<int>> GetMemberIdsAsync(int alertId, CancellationToken cancellationToken = default);

    void Add(Message message);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
