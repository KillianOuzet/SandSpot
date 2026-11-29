using Application.DTOs;

namespace Application.Interfaces;

public interface IAlertService
{
    /// <summary>Alertes à venir sur les prochains jours (toutes zones, ou une seule zone).</summary>
    Task<List<AlertDto>> GetUpcomingAsync(int? zoneId, Requester? requester, CancellationToken cancellationToken = default);

    Task<AlertDto> GetByIdAsync(int id, Requester? requester, CancellationToken cancellationToken = default);

    /// <summary>Page « Mes alertes » : créées et rejointes.</summary>
    Task<List<AlertDto>> GetMineAsync(Requester requester, CancellationToken cancellationToken = default);

    Task<AlertDto> CreateAsync(CreateAlertRequest request, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Réservé à l'organisateur ou à un admin.</summary>
    Task<AlertDto> UpdateAsync(int id, UpdateAlertRequest request, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Inscrit le demandeur à l'alerte, s'il reste de la place.</summary>
    Task<AlertDto> JoinAsync(int id, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Désinscrit le demandeur (l'organisateur, lui, annule l'alerte).</summary>
    Task<AlertDto> LeaveAsync(int id, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Réservé à l'organisateur ou à un admin.</summary>
    Task DeleteAsync(int id, Requester requester, CancellationToken cancellationToken = default);
}
