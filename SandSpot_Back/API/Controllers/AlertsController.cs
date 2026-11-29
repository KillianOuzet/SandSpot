using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// CRUD des alertes.
/// - Lecture : ouverte à tous (un visiteur peut consulter les alertes).
/// - Création, inscription (join) et désinscription : utilisateur connecté.
/// - Modification / suppression : organisateur de l'alerte ou admin (vérifié dans AlertService).
/// </summary>
[ApiController]
[Route("api/[controller]")]
public class AlertsController : ControllerBase
{
    private readonly IAlertService _alertService;

    public AlertsController(IAlertService alertService)
    {
        _alertService = alertService;
    }

    /// <summary>
    /// Alertes des 7 prochains jours. Ex : GET /api/alerts ou GET /api/alerts?zoneId=12
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<AlertDto>>> GetUpcoming([FromQuery] int? zoneId, CancellationToken ct)
    {
        return Ok(await _alertService.GetUpcomingAsync(zoneId, GetRequester(), ct));
    }

    /// <summary>Alertes créées ou rejointes par l'utilisateur connecté.</summary>
    [HttpGet("mine")]
    [Authorize]
    public async Task<ActionResult<List<AlertDto>>> GetMine(CancellationToken ct)
    {
        var requester = GetRequester();
        if (requester == null) return Unauthorized();

        return Ok(await _alertService.GetMineAsync(requester, ct));
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public Task<IActionResult> GetById(int id, CancellationToken ct) =>
        Handle(async () => Ok(await _alertService.GetByIdAsync(id, GetRequester(), ct)));

    [HttpPost]
    [Authorize]
    public Task<IActionResult> Create([FromBody] CreateAlertRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            var alert = await _alertService.CreateAsync(request, requester, ct);
            return CreatedAtAction(nameof(GetById), new { id = alert.Id }, alert);
        });

    [HttpPut("{id:int}")]
    [Authorize]
    public Task<IActionResult> Update(int id, [FromBody] UpdateAlertRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _alertService.UpdateAsync(id, request, requester, ct)));

    /// <summary>Rejoindre une alerte. Renvoie l'alerte à jour (joueurs inscrits compris).</summary>
    [HttpPost("{id:int}/join")]
    [Authorize]
    public Task<IActionResult> Join(int id, CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _alertService.JoinAsync(id, requester, ct)));

    /// <summary>Quitter une alerte rejointe.</summary>
    [HttpDelete("{id:int}/join")]
    [Authorize]
    public Task<IActionResult> Leave(int id, CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _alertService.LeaveAsync(id, requester, ct)));

    [HttpDelete("{id:int}")]
    [Authorize]
    public Task<IActionResult> Delete(int id, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            await _alertService.DeleteAsync(id, requester, ct);
            return NoContent();
        });

    // --- Outils ---

    /// <summary>
    /// Lit l'utilisateur dans le JWT. Renvoie null pour un visiteur non connecté.
    /// Le claim « sub » est renommé en NameIdentifier par le middleware JWT : on accepte les deux.
    /// </summary>
    private Requester? GetRequester()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!int.TryParse(id, out var userId)) return null;

        return new Requester(userId, User.IsInRole("Admin"));
    }

    private Task<IActionResult> HandleAuthenticated(Func<Requester, Task<IActionResult>> action)
    {
        var requester = GetRequester();
        if (requester == null) return Task.FromResult<IActionResult>(Unauthorized());

        return Handle(() => action(requester));
    }

    /// <summary>Traduit les exceptions métier en codes HTTP, avec le même format que AuthController.</summary>
    private async Task<IActionResult> Handle(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { Error = ex.Message });
        }
        catch (ForbiddenException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { Error = ex.Message });
        }
        catch (BusinessRuleException ex)
        {
            return BadRequest(new { Error = ex.Message });
        }
    }
}
