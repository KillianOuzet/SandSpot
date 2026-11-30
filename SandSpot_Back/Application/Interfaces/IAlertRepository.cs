using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces;

public interface IAlertRepository
{
    /// <summary>
    /// Alertes dont la date est comprise entre <paramref name="fromUtc"/> et <paramref name="toUtc"/>,
    /// éventuellement limitées à une zone. <paramref name="viewerId"/> sert à remplir IsCreator / HasJoined.
    /// </summary>
    Task<List<AlertDto>> GetBetweenAsync(DateTime fromUtc, DateTime toUtc, int? zoneId, int? viewerId,
        CancellationToken cancellationToken = default);

    Task<AlertDto?> GetDtoByIdAsync(int id, int? viewerId, CancellationToken cancellationToken = default);

    /// <summary>Alertes créées ou rejointes par l'utilisateur, passées comprises.</summary>
    Task<List<AlertDto>> GetForUserAsync(int userId, CancellationToken cancellationToken = default);

    /// <summary>Entité suivie par EF, pour la modifier ou la supprimer.</summary>
    Task<Alert?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    Task<int> CountPlayersAsync(int alertId, CancellationToken cancellationToken = default);
    Task<bool> ZoneExistsAsync(int zoneId, CancellationToken cancellationToken = default);
    Task<bool> LevelExistsAsync(int levelId, CancellationToken cancellationToken = default);

    /// <summary>Inscrits d'une alerte, l'organisateur en premier.</summary>
    Task<List<AlertPlayerDto>> GetParticipantsAsync(int alertId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Charge l'alerte en verrouillant sa ligne (SELECT … FOR UPDATE) jusqu'à la fin de la transaction.
    /// À appeler dans une transaction ouverte avec <see cref="BeginTransactionAsync"/>.
    /// </summary>
    Task<Alert?> GetByIdForUpdateAsync(int id, CancellationToken cancellationToken = default);

    /// <summary>Id du dernier message du chat de l'alerte (null s'il n'y en a pas).</summary>
    Task<int?> GetLastMessageIdAsync(int alertId, CancellationToken cancellationToken = default);

    Task<Join?> GetJoinAsync(int alertId, int userId, CancellationToken cancellationToken = default);
    void AddJoin(Join join);
    void RemoveJoin(Join join);

    /// <summary>
    /// Supprime les alertes à venir de cet organisateur auxquelles personne d'autre n'est inscrit
    /// (utilisé à la suppression de son compte). Renvoie le nombre d'alertes supprimées.
    /// </summary>
    Task<int> DeleteUpcomingWithoutOtherPlayersAsync(int creatorId, DateTime nowUtc,
        CancellationToken cancellationToken = default);

    Task<ITransaction> BeginTransactionAsync(CancellationToken cancellationToken = default);

    void Add(Alert alert);
    void Remove(Alert alert);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
