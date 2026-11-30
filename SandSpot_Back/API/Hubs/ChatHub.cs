using API.Security;
using Application.Exceptions;
using Application.Interfaces;
using Application.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace API.Hubs;

/// <summary>
/// Chat temps réel des alertes (SignalR, WebSocket).
/// Le serveur pousse chaque message aux membres connectés : le navigateur n'interroge pas
/// le serveur en boucle (pas de polling), ce qui évite des milliers de requêtes inutiles.
///
/// Diffusion : à chaque message, on relit les inscrits de l'alerte (table join) et on l'envoie
/// à ces utilisateurs. Un joueur qui quitte l'alerte (ou une alerte supprimée) ne reçoit donc
/// plus rien dès le message suivant, sans état à garder en mémoire côté serveur. C'est le rôle
/// d'un « groupe par alerte », mais calculé depuis la base, qui reste la seule source de vérité.
/// </summary>
[Authorize]
public class ChatHub : Hub
{
    public const string Path = "/hubs/chat";
    public const string ReceiveMessage = "ReceiveMessage";

    private readonly IChatService _chatService;

    public ChatHub(IChatService chatService)
    {
        _chatService = chatService;
    }

    /// <summary>Envoie un message dans le chat d'une alerte et renvoie le message enregistré.</summary>
    public async Task<MessageDto> SendMessage(int alertId, string content)
    {
        var requester = Context.User.ToRequester() ?? throw new HubException("Connecte-toi pour écrire.");

        SentMessage sent;
        try
        {
            sent = await _chatService.SendAsync(alertId, content, requester, Context.ConnectionAborted);
        }
        catch (Exception ex) when (ex is NotFoundException or ForbiddenException or BusinessRuleException)
        {
            // Seul le message d'une HubException est transmis au navigateur
            throw new HubException(ex.Message);
        }

        // Les autres membres reçoivent le message ; l'auteur aussi, pour ses autres onglets
        var others = sent.MemberIds
            .Where(id => id != requester.UserId)
            .Select(id => id.ToString())
            .ToList();

        await Clients.Users(others).SendAsync(ReceiveMessage, sent.Message.For(isMine: false));
        await Clients.User(requester.UserId.ToString()).SendAsync(ReceiveMessage, sent.Message.For(isMine: true));

        return sent.Message.For(isMine: true);
    }
}
