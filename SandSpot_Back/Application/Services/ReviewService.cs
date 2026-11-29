using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

/// <summary>
/// Avis sur les terrains : ils enrichissent la donnée Open Data (qui ne dit rien de l'état
/// d'un terrain) avec l'expérience des joueurs.
/// </summary>
public class ReviewService : IReviewService
{
    public const int MinRating = 1;
    public const int MaxRating = 5;
    public const int CommentMaxLength = 1000;

    private readonly IReviewRepository _reviewRepository;

    public ReviewService(IReviewRepository reviewRepository)
    {
        _reviewRepository = reviewRepository;
    }

    public async Task<ZoneReviewsDto> GetForZoneAsync(int zoneId, Requester? requester,
        CancellationToken cancellationToken = default)
    {
        if (!await _reviewRepository.ZoneExistsAsync(zoneId, cancellationToken))
            throw new NotFoundException("Terrain introuvable.");

        var reviews = await _reviewRepository.GetForZoneAsync(zoneId, requester?.UserId, cancellationToken);
        reviews.ForEach(r => FillRights(r, requester));

        // La synthèse est calculée sur la liste déjà chargée : une seule requête pour tout le détail.
        // Un terrain compte au plus quelques dizaines d'avis, le calcul en mémoire reste négligeable.
        var distribution = new int[MaxRating];
        foreach (var r in reviews) distribution[r.Rating - 1]++;

        return new ZoneReviewsDto
        {
            ZoneId = zoneId,
            ReviewCount = reviews.Count,
            AverageRating = reviews.Count == 0 ? null : Math.Round(reviews.Average(r => r.Rating), 1),
            Distribution = distribution,
            MyReview = reviews.FirstOrDefault(r => r.IsMine),
            Reviews = reviews,
        };
    }

    public async Task<ReviewDto> CreateAsync(int zoneId, ReviewRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        Validate(request);

        if (!await _reviewRepository.ZoneExistsAsync(zoneId, cancellationToken))
            throw new NotFoundException("Terrain introuvable.");

        // Un seul avis par personne et par terrain, comme sur Google Maps : sinon un utilisateur
        // pourrait faire monter ou baisser la moyenne à lui seul. La base le garantit aussi
        // (contrainte UNIQUE), ce test sert à renvoyer un message clair.
        if (await _reviewRepository.ExistsForAuthorAsync(zoneId, requester.UserId, cancellationToken))
            throw new BusinessRuleException("Tu as déjà donné ton avis sur ce terrain : tu peux le modifier.");

        var review = new Review
        {
            ZoneId = zoneId,
            AuthorId = requester.UserId,
            Rating = request.Rating,
            Comment = Clean(request.Comment),
            CreatedAt = DateTime.UtcNow,
        };

        _reviewRepository.Add(review);
        await _reviewRepository.SaveChangesAsync(cancellationToken);

        return await GetDtoAsync(review.Id, requester, cancellationToken);
    }

    public async Task<ReviewDto> UpdateAsync(int id, ReviewRequest request, Requester requester,
        CancellationToken cancellationToken = default)
    {
        Validate(request);
        var review = await GetEditableAsync(id, requester, cancellationToken);

        review.Rating = request.Rating;
        review.Comment = Clean(request.Comment);
        review.UpdatedAt = DateTime.UtcNow;
        await _reviewRepository.SaveChangesAsync(cancellationToken);

        return await GetDtoAsync(id, requester, cancellationToken);
    }

    public async Task DeleteAsync(int id, Requester requester, CancellationToken cancellationToken = default)
    {
        var review = await GetEditableAsync(id, requester, cancellationToken);
        _reviewRepository.Remove(review);
        await _reviewRepository.SaveChangesAsync(cancellationToken);
    }

    // --- Outils ---

    private async Task<Review> GetEditableAsync(int id, Requester requester, CancellationToken cancellationToken)
    {
        var review = await _reviewRepository.GetByIdAsync(id, cancellationToken)
                     ?? throw new NotFoundException("Avis introuvable.");

        if (review.AuthorId != requester.UserId && !requester.IsAdmin)
            throw new ForbiddenException("Seul l'auteur de l'avis ou un administrateur peut le modifier.");

        return review;
    }

    private async Task<ReviewDto> GetDtoAsync(int id, Requester requester, CancellationToken cancellationToken)
    {
        var dto = await _reviewRepository.GetDtoByIdAsync(id, requester.UserId, cancellationToken)
                  ?? throw new NotFoundException("Avis introuvable.");
        FillRights(dto, requester);
        return dto;
    }

    private static void Validate(ReviewRequest request)
    {
        if (request.Rating < MinRating || request.Rating > MaxRating)
            throw new BusinessRuleException($"La note doit être comprise entre {MinRating} et {MaxRating}.");

        if (request.Comment is { Length: > CommentMaxLength })
            throw new BusinessRuleException($"Le commentaire ne doit pas dépasser {CommentMaxLength} caractères.");
    }

    private static void FillRights(ReviewDto review, Requester? requester)
    {
        review.CanEdit = requester != null && (review.IsMine || requester.IsAdmin);
    }

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
}
