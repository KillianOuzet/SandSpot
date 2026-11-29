namespace Application.Interfaces;

/// <summary>
/// Transaction de base de données, vue depuis la couche Application.
/// Elle évite que Application dépende d'Entity Framework : Infrastructure fournit l'implémentation.
/// Sans appel à <see cref="CommitAsync"/>, la transaction est annulée à la libération.
/// </summary>
public interface ITransaction : IAsyncDisposable
{
    Task CommitAsync(CancellationToken cancellationToken = default);
}
