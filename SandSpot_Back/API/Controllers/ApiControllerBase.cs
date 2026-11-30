using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Application.DTOs;
using Application.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// Outils partagés par les controllers : lecture de l'utilisateur dans le JWT
/// et traduction des exceptions métier en codes HTTP.
/// </summary>
public abstract class ApiControllerBase : ControllerBase
{
    /// <summary>
    /// Lit l'utilisateur dans le JWT. Renvoie null pour un visiteur non connecté.
    /// Le claim « sub » est renommé en NameIdentifier par le middleware JWT : on accepte les deux.
    /// </summary>
    protected Requester? GetRequester()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!int.TryParse(id, out var userId)) return null;

        return new Requester(userId, User.IsInRole("Admin"));
    }

    protected Task<IActionResult> HandleAuthenticated(Func<Requester, Task<IActionResult>> action)
    {
        var requester = GetRequester();
        if (requester == null) return Task.FromResult<IActionResult>(Unauthorized());

        return Handle(() => action(requester));
    }

    /// <summary>Traduit les exceptions métier en codes HTTP, avec le même format que AuthController.</summary>
    protected async Task<IActionResult> Handle(Func<Task<IActionResult>> action)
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
