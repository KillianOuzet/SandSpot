namespace Domain.Entities;

public class Review
{
    public int Id { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; } // null tant que l'avis n'a pas été modifié

    public int AuthorId { get; set; }
    public int ZoneId { get; set; }
    
    public User Author { get; set; } = null!;
    public Zone Zone { get; set; } = null!;
}