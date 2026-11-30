using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// Historique du chat d'une alerte, réservé aux joueurs inscrits.
/// Les nouveaux messages, eux, arrivent en temps réel par le hub SignalR (ChatHub).
/// </summary>
[ApiController]
[Authorize]
[Route("api/alerts/{alertId:int}/messages")]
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
    [HttpGet]
    public Task<IActionResult> Get(int alertId, [FromQuery] int? beforeId, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
            Ok(await _chatService.GetMessagesAsync(alertId, beforeId, requester, ct)));
}
