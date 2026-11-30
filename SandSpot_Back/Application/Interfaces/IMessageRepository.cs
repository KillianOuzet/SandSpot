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

    /// <summary>
    /// Alertes rejointes par l'utilisateur qui ont des messages non lus : messages d'autres joueurs
    /// plus récents que son repère <c>join.last_read_message_id</c>. Les plus récentes d'abord.
    /// </summary>
    Task<List<UnreadAlertDto>> GetUnreadAsync(int userId, CancellationToken cancellationToken = default);

    /// <summary>Inscription de l'utilisateur à l'alerte (null s'il n'en fait pas partie).</summary>
    Task<Join?> GetJoinAsync(int alertId, int userId, CancellationToken cancellationToken = default);

    /// <summary>Id du dernier message de l'alerte (null s'il n'y en a pas).</summary>
    Task<int?> GetLastMessageIdAsync(int alertId, CancellationToken cancellationToken = default);

    void Add(Message message);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
