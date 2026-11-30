namespace Application.DTOs;

/// <summary>Message du chat d'une alerte.</summary>
public class MessageDto
{
    public int Id { get; set; }
    public int AlertId { get; set; }
    public string Content { get; set; } = string.Empty;
    public DateTime SentAt { get; set; } // UTC

    // Auteur : seulement son pseudo (ni email, ni position)
    public string SenderUsername { get; set; } = string.Empty;

    /// <summary>Vrai si le destinataire est l'auteur (affichage à droite, comme dans une messagerie).</summary>
    public bool IsMine { get; set; }

    /// <summary>Copie du message pour un destinataire donné.</summary>
    public MessageDto For(bool isMine) => new()
    {
        Id = Id, AlertId = AlertId, Content = Content, SentAt = SentAt,
        SenderUsername = SenderUsername, IsMine = isMine,
    };
}

/// <summary>Message envoyé et liste des membres à prévenir (id utilisateur).</summary>
public record SentMessage(MessageDto Message, List<int> MemberIds);


/// <summary>
/// Alerte où l'utilisateur a des messages non lus (cloche de la navbar).
/// Seulement des informations publiques de l'alerte : terrain, date, nombre de messages.
/// </summary>
public class UnreadAlertDto
{
    public int AlertId { get; set; }
    public string ZoneName { get; set; } = string.Empty;
    public DateTime AlertDateTime { get; set; } // UTC
    public int UnreadCount { get; set; }
    public DateTime LastMessageAt { get; set; } // UTC, pour trier du plus récent au plus ancien
}
