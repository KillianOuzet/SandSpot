using Application.DTOs;

namespace Application.Interfaces;

/// <summary>Gestion du compte de l'utilisateur connecté (page Profil).</summary>
public interface IUserService
{
    Task<UserProfileDto> GetProfileAsync(Requester requester, CancellationToken cancellationToken = default);

    Task<UpdateProfileResult> UpdateProfileAsync(UpdateProfileRequest request, Requester requester,
        CancellationToken cancellationToken = default);

    Task DeleteAccountAsync(DeleteAccountRequest request, Requester requester,
        CancellationToken cancellationToken = default);
}
