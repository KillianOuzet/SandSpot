using Application.DTOs;

namespace Application.Interfaces;

public interface IChatService
{
    /// <summary>Historique du chat, réservé aux joueurs inscrits à l'alerte.</summary>
    Task<List<MessageDto>> GetMessagesAsync(int alertId, int? beforeId, Requester requester,
        CancellationToken cancellationToken = default);

    /// <summary>Vérifie que le demandeur est inscrit à l'alerte (sinon ForbiddenException).</summary>
    /// <summary>Alertes rejointes avec des messages non lus (cloche de la navbar).</summary>
    Task<List<UnreadAlertDto>> GetUnreadAsync(Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Marque le chat de l'alerte comme lu jusqu'à son dernier message.</summary>
    Task MarkReadAsync(int alertId, Requester requester, CancellationToken cancellationToken = default);

    Task EnsureMemberAsync(int alertId, Requester requester, CancellationToken cancellationToken = default);

    /// <summary>Enregistre un message et renvoie la liste des membres à qui le diffuser.</summary>
    Task<SentMessage> SendAsync(int alertId, string content, Requester requester,
        CancellationToken cancellationToken = default);
}
