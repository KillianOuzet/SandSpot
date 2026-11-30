using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Application.DTOs;

namespace API.Security;

public static class ClaimsPrincipalExtensions
{
    /// <summary>
    /// Lit l'utilisateur dans le JWT (controllers et hub SignalR). Renvoie null pour un visiteur.
    /// Le claim « sub » est renommé en NameIdentifier par le middleware JWT : on accepte les deux.
    /// </summary>
    public static Requester? ToRequester(this ClaimsPrincipal? user)
    {
        if (user == null) return null;
        var id = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!int.TryParse(id, out var userId)) return null;

        return new Requester(userId, user.IsInRole("Admin"));
    }
}
