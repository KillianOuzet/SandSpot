using API.Security;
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
    /// <summary>Utilisateur lu dans le JWT, ou null pour un visiteur non connecté.</summary>
    protected Requester? GetRequester() => User.ToRequester();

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
