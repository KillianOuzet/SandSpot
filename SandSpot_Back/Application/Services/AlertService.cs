using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

/// <summary>
/// Règles métier des alertes (CRUD).
/// Les droits sont vérifiés ici, et non dans le controller ou le front :
/// c'est la seule couche par laquelle passent toutes les modifications.
/// </summary>
public class AlertService : IAlertService
{
    // Du 1 contre 1 au 6 contre 6
    public const int MinPlayers = 2;
    public const int MaxPlayersLimit = 12;
    public const int DescriptionMaxLength = 500;

    // Fenêtre de la carte : une partie de beach se prévoit rarement plus d'une semaine à l'avance.
    // Ne renvoyer que ces alertes limite la taille de la réponse (éco-conception).
    public const int UpcomingDays = 7;

    private readonly IAlertRepository _alertRepository;

    public AlertService(IAlertRepository alertRepository)
    {
        _alertRepository = alertRepository;
    }

    public async Task<List<AlertDto>> GetUpcomingAsync(int? zoneId, Requester? requester,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var alerts = await _alertRepository.GetBetweenAsync(
            now, now.AddDays(UpcomingDays), zoneId, requester?.UserId, cancellationToken);

        alerts.ForEach(a => FillRights(a, requester));
        return alerts;
    }

    public async Task<AlertDto> GetByIdAsync(int id, Requester? requester, CancellationToken cancellationToken = default)
    {
        var alert = await _alertRepository.GetDtoByIdAsync(id, requester?.UserId, cancellationToken)
                    ?? throw new NotFoundException("Alerte introuvable.");

        FillRights(alert, requester);
        alert.Participants = await _alertRepository.GetParticipantsAsync(id, cancellationToken);
        return alert;
    }

    public async Task<List<AlertDto>> GetMineAsync(Requester requester, CancellationToken cancellationToken = default)
    {
        var alerts = await _alertRepository.GetForUserAsync(requester.UserId, cancellationToken);
        alerts.ForEach(a => FillRights(a, requester));
        return alerts;
    }

    public async Task<AlertDto> CreateAsync(CreateAlertRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        var dateUtc = request.DateTime.UtcDateTime;
        if (dateUtc <= DateTime.UtcNow)
            throw new BusinessRuleException("La date de l'alerte doit être dans le futur.");

        await ValidateCommonAsync(request.LevelId, request.MaxPlayers, request.Description, cancellationToken);

        if (!await _alertRepository.ZoneExistsAsync(request.ZoneId, cancellationToken))
            throw new BusinessRuleException("Ce terrain n'existe pas.");

        var alert = new Alert
        {
            ZoneId = request.ZoneId,
            DateTime = dateUtc,
            LevelId = request.LevelId,
            MaxPlayers = request.MaxPlayers,
            Ball = request.Ball,
            Net = request.Net,
            Description = Clean(request.Description),
            CreatorId = requester.UserId,
        };

        // L'organisateur est le premier inscrit : la table join reste la seule source
        // pour compter les joueurs (et, plus tard, pour savoir qui a accès au chat).
        alert.Participants.Add(new Join { UserId = requester.UserId });

        _alertRepository.Add(alert);
        await _alertRepository.SaveChangesAsync(cancellationToken);

        return await GetByIdAsync(alert.Id, requester, cancellationToken);
    }

    public async Task<AlertDto> UpdateAsync(int id, UpdateAlertRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        var alert = await GetEditableAsync(id, requester, cancellationToken);

        if (alert.DateTime <= DateTime.UtcNow)
            throw new BusinessRuleException("Une alerte terminée ne peut plus être modifiée.");

        await ValidateCommonAsync(request.LevelId, request.MaxPlayers, request.Description, cancellationToken);

        // On ne peut pas descendre sous le nombre de joueurs déjà inscrits
        var players = await _alertRepository.CountPlayersAsync(id, cancellationToken);
        if (request.MaxPlayers < players)
            throw new BusinessRuleException($"{players} joueurs sont déjà inscrits : le nombre de places ne peut pas être inférieur.");

        alert.LevelId = request.LevelId;
        alert.MaxPlayers = request.MaxPlayers;
        alert.Ball = request.Ball;
        alert.Net = request.Net;
        alert.Description = Clean(request.Description);

        await _alertRepository.SaveChangesAsync(cancellationToken);

        return await GetByIdAsync(id, requester, cancellationToken);
    }

    public async Task<AlertDto> JoinAsync(int id, Requester requester, CancellationToken cancellationToken = default)
    {
        // Transaction + verrou sur la ligne de l'alerte : si deux joueurs rejoignent en même temps
        // la dernière place, le second attend le premier puis voit l'alerte complète.
        // Sans verrou, les deux pourraient compter « 3/4 » et s'inscrire tous les deux (5/4).
        await using (var transaction = await _alertRepository.BeginTransactionAsync(cancellationToken))
        {
            var alert = await _alertRepository.GetByIdForUpdateAsync(id, cancellationToken)
                        ?? throw new NotFoundException("Alerte introuvable.");

            if (alert.DateTime <= DateTime.UtcNow)
                throw new BusinessRuleException("Cette alerte est terminée.");

            if (await _alertRepository.GetJoinAsync(id, requester.UserId, cancellationToken) != null)
                throw new BusinessRuleException("Tu as déjà rejoint cette alerte.");

            var players = await _alertRepository.CountPlayersAsync(id, cancellationToken);
            if (players >= alert.MaxPlayers)
                throw new BusinessRuleException("Cette alerte est complète.");

            // Le nouveau joueur voit tout l'historique dans le chat, mais il n'est pas
            // « notifié » des messages écrits avant son arrivée
            var lastMessageId = await _alertRepository.GetLastMessageIdAsync(id, cancellationToken);
            _alertRepository.AddJoin(new Join { AlertId = id, UserId = requester.UserId, LastReadMessageId = lastMessageId });
            await _alertRepository.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        return await GetByIdAsync(id, requester, cancellationToken);
    }

    public async Task<AlertDto> LeaveAsync(int id, Requester requester, CancellationToken cancellationToken = default)
    {
        var alert = await _alertRepository.GetByIdAsync(id, cancellationToken)
                    ?? throw new NotFoundException("Alerte introuvable.");

        if (alert.CreatorId == requester.UserId)
            throw new BusinessRuleException("L'organisateur ne peut pas quitter son alerte : il peut l'annuler.");

        if (alert.DateTime <= DateTime.UtcNow)
            throw new BusinessRuleException("Cette alerte est terminée.");

        var join = await _alertRepository.GetJoinAsync(id, requester.UserId, cancellationToken)
                   ?? throw new BusinessRuleException("Tu n'as pas rejoint cette alerte.");

        _alertRepository.RemoveJoin(join);
        await _alertRepository.SaveChangesAsync(cancellationToken);

        return await GetByIdAsync(id, requester, cancellationToken);
    }

    public async Task DeleteAsync(int id, Requester requester, CancellationToken cancellationToken = default)
    {
        var alert = await GetEditableAsync(id, requester, cancellationToken);

        // Les inscriptions et les messages sont supprimés par la base (ON DELETE CASCADE)
        _alertRepository.Remove(alert);
        await _alertRepository.SaveChangesAsync(cancellationToken);
    }

    // --- Outils ---

    /// <summary>Charge l'alerte et vérifie que le demandeur en est l'organisateur ou un admin.</summary>
    private async Task<Alert> GetEditableAsync(int id, Requester requester, CancellationToken cancellationToken)
    {
        var alert = await _alertRepository.GetByIdAsync(id, cancellationToken)
                    ?? throw new NotFoundException("Alerte introuvable.");

        if (alert.CreatorId != requester.UserId && !requester.IsAdmin)
            throw new ForbiddenException("Seul l'organisateur ou un administrateur peut modifier cette alerte.");

        return alert;
    }

    private async Task ValidateCommonAsync(int levelId, int maxPlayers, string? description,
        CancellationToken cancellationToken)
    {
        if (maxPlayers < MinPlayers || maxPlayers > MaxPlayersLimit)
            throw new BusinessRuleException($"Le nombre de places doit être compris entre {MinPlayers} et {MaxPlayersLimit}.");

        if (description is { Length: > DescriptionMaxLength })
            throw new BusinessRuleException($"La note ne doit pas dépasser {DescriptionMaxLength} caractères.");

        if (!await _alertRepository.LevelExistsAsync(levelId, cancellationToken))
            throw new BusinessRuleException("Ce niveau n'existe pas.");
    }

    private static void FillRights(AlertDto alert, Requester? requester)
    {
        alert.CanEdit = requester != null && (alert.IsCreator || requester.IsAdmin);
    }

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
