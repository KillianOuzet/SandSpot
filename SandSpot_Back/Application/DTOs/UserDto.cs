namespace Application.DTOs;

/// <summary>
/// Profil de l'utilisateur connecté. Il n'est renvoyé qu'à lui-même (GET /api/users/me) :
/// aucun autre utilisateur ne voit son email.
/// </summary>
public class UserProfileDto
{
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } // UTC, « Membre depuis … »

    // Statistiques du profil, comptées par la base (COUNT) plutôt que de charger les alertes
    public int AlertsCreated { get; set; }
    public int AlertsJoined { get; set; } // alertes rejointes, hors celles qu'il organise
}

/// <summary>
/// Modification du profil. Le mot de passe actuel n'est demandé que pour les changements
/// sensibles (email ou mot de passe) : avec un token volé, on ne peut pas prendre le compte.
/// </summary>
public record UpdateProfileRequest(string Username, string Email, string? NewPassword, string? CurrentPassword);

/// <summary>Le nouveau JWT est renvoyé, car il contient l'email et le pseudo, qui ont pu changer.</summary>
public record UpdateProfileResult(string Token, UserProfileDto Profile);

/// <summary>Confirmation de la suppression du compte par le mot de passe.</summary>
public record DeleteAccountRequest(string Password);
