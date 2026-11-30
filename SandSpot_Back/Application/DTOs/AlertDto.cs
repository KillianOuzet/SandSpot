namespace Application.DTOs;

/// <summary>
/// Alerte envoyée au front. Elle porte la position de la ZONE (donnée publique Open Data),
/// jamais celle de son créateur : c'est ce qui permet d'afficher l'alerte sur la carte
/// sans exposer la position d'un utilisateur.
/// </summary>
public class AlertDto
{
    public int Id { get; set; }
    public DateTime DateTime { get; set; } // UTC, sérialisé en ISO 8601 avec « Z »
    public string? Description { get; set; }
    public int MaxPlayers { get; set; }
    public bool Ball { get; set; }
    public bool Net { get; set; }

    // Terrain
    public int ZoneId { get; set; }
    public string ZoneName { get; set; } = string.Empty;
    public string ZoneAddress { get; set; } = string.Empty;
    public string ZoneCity { get; set; } = string.Empty;
    public string ZonePostalCode { get; set; } = string.Empty;
    public double Latitude { get; set; }
    public double Longitude { get; set; }

    // Niveau
    public int LevelId { get; set; }
    public string LevelName { get; set; } = string.Empty;

    // Organisateur : on n'expose que son pseudo, pas son email ni son id.
    // null si son compte a été supprimé (le front affiche « Utilisateur supprimé »)
    public string? CreatorUsername { get; set; }

    // Nombre d'inscrits (table join, organisateur compris)
    public int Players { get; set; }

    // Champs relatifs à l'utilisateur qui fait la demande (false pour un visiteur)
    public bool IsCreator { get; set; }
    public bool HasJoined { get; set; }
    public bool CanEdit { get; set; } // organisateur ou admin : calculé côté serveur, seule source de vérité

    // Liste des inscrits, remplie seulement pour le détail d'une alerte (null dans les listes,
    // pour garder des réponses légères)
    public List<AlertPlayerDto>? Participants { get; set; }
}

/// <summary>Joueur inscrit à une alerte : seulement son pseudo, jamais son email ni sa position.</summary>
public record AlertPlayerDto(string Username, bool IsCreator);

/// <summary>Données nécessaires pour créer une alerte.</summary>
public record CreateAlertRequest(
    int ZoneId,
    DateTimeOffset DateTime, // avec fuseau : évite toute ambiguïté heure locale / UTC
    int LevelId,
    int MaxPlayers,
    bool Ball,
    bool Net,
    string? Description);

/// <summary>
/// Données modifiables d'une alerte. Le lieu et la date ne le sont pas (cf. maquette) :
/// les joueurs inscrits se sont engagés sur ce créneau à cet endroit.
/// </summary>
public record UpdateAlertRequest(
    int LevelId,
    int MaxPlayers,
    bool Ball,
    bool Net,
    string? Description);

/// <summary>Utilisateur à l'origine de la requête, lu dans le JWT par le controller.</summary>
public record Requester(int UserId, bool IsAdmin);
