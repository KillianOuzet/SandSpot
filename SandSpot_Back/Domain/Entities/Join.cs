namespace Domain.Entities;

public class Join
{
    public int UserId { get; set; }
    public int AlertId { get; set; }

    // Dernier message du chat lu par ce joueur (null = aucun) : messages non lus = id plus grand
    public int? LastReadMessageId { get; set; }
    
    public User User { get; set; } = null!;
    public Alert Alert { get; set; } = null!;
}