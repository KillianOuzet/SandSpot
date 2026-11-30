using System.Net.Mail;
using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;

namespace Application.Services;

/// <summary>
/// Gestion du compte de l'utilisateur connecté : profil, modification, suppression.
/// L'utilisateur est toujours celui du JWT (Requester) : on ne peut jamais agir
/// sur le compte de quelqu'un d'autre en changeant un id dans l'URL.
/// </summary>
public class UserService : IUserService
{
    // Mêmes limites que les colonnes de la table "user" et que le formulaire d'inscription
    public const int UsernameMinLength = 2;
    public const int UsernameMaxLength = 50;
    public const int EmailMaxLength = 150;
    public const int PasswordMinLength = 6;

    private readonly IUserRepository _userRepository;
    private readonly IAlertRepository _alertRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtProvider _jwtProvider;

    public UserService(IUserRepository userRepository, IAlertRepository alertRepository,
        IPasswordHasher passwordHasher, IJwtProvider jwtProvider)
    {
        _userRepository = userRepository;
        _alertRepository = alertRepository;
        _passwordHasher = passwordHasher;
        _jwtProvider = jwtProvider;
    }

    public async Task<UserProfileDto> GetProfileAsync(Requester requester, CancellationToken cancellationToken = default)
    {
        return await _userRepository.GetProfileAsync(requester.UserId, cancellationToken)
               ?? throw new NotFoundException("Compte introuvable.");
    }

    public async Task<UpdateProfileResult> UpdateProfileAsync(UpdateProfileRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(requester.UserId, cancellationToken)
                   ?? throw new NotFoundException("Compte introuvable.");

        var username = (request.Username ?? string.Empty).Trim();
        if (username.Length < UsernameMinLength || username.Length > UsernameMaxLength)
            throw new BusinessRuleException($"Le pseudo doit contenir entre {UsernameMinLength} et {UsernameMaxLength} caractères.");

        var email = (request.Email ?? string.Empty).Trim();
        if (email.Length > EmailMaxLength || !MailAddress.TryCreate(email, out _))
            throw new BusinessRuleException("Le format de l'email n'est pas valide.");

        var newPassword = string.IsNullOrEmpty(request.NewPassword) ? null : request.NewPassword;
        if (newPassword is { Length: < PasswordMinLength })
            throw new BusinessRuleException($"Le mot de passe doit contenir au moins {PasswordMinLength} caractères.");

        // Changement sensible : on redemande le mot de passe actuel
        var emailChanged = email != user.Email;
        if (emailChanged || newPassword != null)
        {
            if (string.IsNullOrEmpty(request.CurrentPassword) || !_passwordHasher.Verify(request.CurrentPassword, user.Password))
                throw new BusinessRuleException("Le mot de passe actuel est incorrect.");
        }

        if (emailChanged && await _userRepository.EmailTakenAsync(email, user.Id, cancellationToken))
            throw new BusinessRuleException("Cet email est déjà utilisé.");

        user.Username = username;
        user.Email = email;
        if (newPassword != null)
            user.Password = _passwordHasher.Hash(newPassword);

        await _userRepository.SaveChangesAsync(cancellationToken);

        // Nouveau token : l'ancien contient encore l'ancien email et l'ancien pseudo
        var profile = await GetProfileAsync(requester, cancellationToken);
        return new UpdateProfileResult(_jwtProvider.Generate(user), profile);
    }

    public async Task DeleteAccountAsync(DeleteAccountRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetByIdAsync(requester.UserId, cancellationToken)
                   ?? throw new NotFoundException("Compte introuvable.");

        if (string.IsNullOrEmpty(request.Password) || !_passwordHasher.Verify(request.Password, user.Password))
            throw new BusinessRuleException("Le mot de passe est incorrect.");

        // Deux requêtes dans une même transaction : soit tout est supprimé, soit rien.
        await using var transaction = await _alertRepository.BeginTransactionAsync(cancellationToken);

        // 1. Alertes à venir où l'organisateur est seul inscrit : sans lui, elles n'ont plus
        //    d'organisateur ni de joueur. On les supprime au lieu de laisser des alertes fantômes sur la carte.
        await _alertRepository.DeleteUpcomingWithoutOtherPlayersAsync(user.Id, DateTime.UtcNow, cancellationToken);

        // 2. Le compte. La base fait le reste (contraintes de create.sql) :
        //    - inscriptions, messages et avis : supprimés (ON DELETE CASCADE) ;
        //    - autres alertes organisées : conservées pour les joueurs inscrits, creator_id passe à NULL
        //      (ON DELETE SET NULL). Il ne reste aucune donnée personnelle de l'utilisateur (RGPD, art. 17).
        _userRepository.Remove(user);
        await _userRepository.SaveChangesAsync(cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }
}
