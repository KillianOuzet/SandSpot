using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// Historique du chat d'une alerte, réservé aux joueurs inscrits, et suivi des messages non lus.
/// Les nouveaux messages, eux, arrivent en temps réel par le hub SignalR (ChatHub).
/// </summary>
[ApiController]
[Authorize]
public class MessagesController : ApiControllerBase
{
    private readonly IChatService _chatService;

    public MessagesController(IChatService chatService)
    {
        _chatService = chatService;
    }

    /// <summary>
    /// 50 derniers messages, ou les 50 précédant <paramref name="beforeId"/>.
    /// Ex : GET /api/alerts/3/messages?beforeId=120
    /// </summary>
    [HttpGet("api/alerts/{alertId:int}/messages")]
    public Task<IActionResult> Get(int alertId, [FromQuery] int? beforeId, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
            Ok(await _chatService.GetMessagesAsync(alertId, beforeId, requester, ct)));

    /// <summary>Alertes rejointes avec des messages non lus (cloche de la navbar).</summary>
    [HttpGet("api/alerts/unread")]
    public Task<IActionResult> GetUnread(CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _chatService.GetUnreadAsync(requester, ct)));

    /// <summary>Marque le chat de l'alerte comme lu (à l'ouverture du chat et quand un message y arrive).</summary>
    [HttpPut("api/alerts/{alertId:int}/read")]
    public Task<IActionResult> MarkRead(int alertId, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            await _chatService.MarkReadAsync(alertId, requester, ct);
            return NoContent();
        });
}
