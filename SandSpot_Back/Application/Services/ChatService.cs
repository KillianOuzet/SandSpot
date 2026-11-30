using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

/// <summary>
/// Règles du chat d'une alerte : seuls les joueurs inscrits (table join) lisent et écrivent.
/// L'appartenance est vérifiée à chaque lecture et à chaque envoi, pas seulement à la connexion :
/// un joueur qui quitte l'alerte perd l'accès immédiatement.
/// </summary>
public class ChatService : IChatService
{
    public const int ContentMaxLength = 1000;

    // Taille d'une page d'historique : assez pour suivre la discussion d'une partie,
    // sans renvoyer tout le fil à chaque ouverture (éco-conception)
    public const int PageSize = 50;

    private readonly IMessageRepository _messageRepository;

    public ChatService(IMessageRepository messageRepository)
    {
        _messageRepository = messageRepository;
    }

    public async Task<List<MessageDto>> GetMessagesAsync(int alertId, int? beforeId, Requester requester,
        CancellationToken cancellationToken = default)
    {
        await EnsureMemberAsync(alertId, requester, cancellationToken);
        return await _messageRepository.GetLatestAsync(alertId, requester.UserId, PageSize, beforeId, cancellationToken);
    }

    public async Task<List<UnreadAlertDto>> GetUnreadAsync(Requester requester,
        CancellationToken cancellationToken = default)
    {
        return await _messageRepository.GetUnreadAsync(requester.UserId, cancellationToken);
    }

    public async Task MarkReadAsync(int alertId, Requester requester, CancellationToken cancellationToken = default)
    {
        var join = await _messageRepository.GetJoinAsync(alertId, requester.UserId, cancellationToken)
                   ?? throw new ForbiddenException("Rejoins l'alerte pour accéder à son chat.");

        // Le repère est fixé par le serveur (dernier message en base), pas par le front :
        // on ne peut pas marquer comme lu un message qui n'existe pas encore
        var lastMessageId = await _messageRepository.GetLastMessageIdAsync(alertId, cancellationToken);
        if (lastMessageId == null || lastMessageId <= join.LastReadMessageId) return;

        join.LastReadMessageId = lastMessageId;
        await _messageRepository.SaveChangesAsync(cancellationToken);
    }

    public async Task EnsureMemberAsync(int alertId, Requester requester, CancellationToken cancellationToken = default)
    {
        await GetMembersAsync(alertId, requester, cancellationToken);
    }

    public async Task<SentMessage> SendAsync(int alertId, string content, Requester requester,
        CancellationToken cancellationToken = default)
    {
        var text = content?.Trim() ?? string.Empty;
        if (text.Length == 0)
            throw new BusinessRuleException("Le message est vide.");
        if (text.Length > ContentMaxLength)
            throw new BusinessRuleException($"Le message ne doit pas dépasser {ContentMaxLength} caractères.");

        var members = await GetMembersAsync(alertId, requester, cancellationToken);

        var message = new Message
        {
            AlertId = alertId,
            SenderId = requester.UserId,
            Content = text,
            SentAt = DateTime.UtcNow,
        };
        _messageRepository.Add(message);
        await _messageRepository.SaveChangesAsync(cancellationToken);

        var dto = await _messageRepository.GetDtoByIdAsync(message.Id, requester.UserId, cancellationToken)
                  ?? throw new NotFoundException("Message introuvable.");

        return new SentMessage(dto, members);
    }

    /// <summary>Membres de l'alerte, après avoir vérifié que le demandeur en fait partie.</summary>
    private async Task<List<int>> GetMembersAsync(int alertId, Requester requester, CancellationToken cancellationToken)
    {
        if (!await _messageRepository.AlertExistsAsync(alertId, cancellationToken))
            throw new NotFoundException("Alerte introuvable.");

        var members = await _messageRepository.GetMemberIdsAsync(alertId, cancellationToken);
        if (!members.Contains(requester.UserId))
            throw new ForbiddenException("Rejoins l'alerte pour accéder à son chat.");

        return members;
    }
}
