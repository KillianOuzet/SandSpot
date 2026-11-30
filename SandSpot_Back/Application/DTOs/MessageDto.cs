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
