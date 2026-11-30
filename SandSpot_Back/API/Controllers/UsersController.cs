using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// Compte de l'utilisateur connecté (page Profil). Toutes les routes portent sur « me » :
/// l'id vient du JWT, jamais de l'URL, donc personne ne peut lire ou modifier le compte d'un autre.
/// </summary>
[ApiController]
[Route("api/users/me")]
[Authorize]
public class UsersController : ApiControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    public Task<IActionResult> GetProfile(CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _userService.GetProfileAsync(requester, ct)));

    [HttpPut]
    public Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _userService.UpdateProfileAsync(request, requester, ct)));

    /// <summary>Suppression définitive du compte, confirmée par le mot de passe (envoyé dans le corps).</summary>
    [HttpDelete]
    public Task<IActionResult> DeleteAccount([FromBody] DeleteAccountRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            await _userService.DeleteAccountAsync(request, requester, ct);
            return NoContent();
        });
}
