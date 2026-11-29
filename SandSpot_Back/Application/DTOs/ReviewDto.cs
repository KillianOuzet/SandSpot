namespace Application.DTOs;

/// <summary>Avis d'un utilisateur sur un terrain.</summary>
public class ReviewDto
{
    public int Id { get; set; }
    public int ZoneId { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    // Auteur : seulement son pseudo
    public string AuthorUsername { get; set; } = string.Empty;

    // Relatif à l'utilisateur qui fait la demande (false pour un visiteur)
    public bool IsMine { get; set; }
    public bool CanEdit { get; set; } // auteur ou admin : calculé côté serveur
}

/// <summary>
/// Avis d'un terrain et leur synthèse (note moyenne, nombre d'avis, répartition par étoile),
/// renvoyés en une seule réponse quand on ouvre le détail du terrain.
/// </summary>
public class ZoneReviewsDto
{
    public int ZoneId { get; set; }
    public double? AverageRating { get; set; } // null s'il n'y a encore aucun avis
    public int ReviewCount { get; set; }

    /// <summary>Nombre d'avis par note : index 0 = 1 étoile … index 4 = 5 étoiles.</summary>
    public int[] Distribution { get; set; } = new int[5];

    /// <summary>Avis de l'utilisateur connecté sur ce terrain (null s'il n'en a pas laissé).</summary>
    public ReviewDto? MyReview { get; set; }

    public List<ReviewDto> Reviews { get; set; } = new();
}

/// <summary>Corps de création et de modification d'un avis.</summary>
public record ReviewRequest(int Rating, string? Comment);
