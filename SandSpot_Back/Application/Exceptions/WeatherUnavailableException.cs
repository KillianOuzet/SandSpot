namespace Application.Exceptions;

/// <summary>
/// Le fournisseur météo est injoignable ou a renvoyé une réponse invalide.
/// Le controller la traduit en 503 : la fiche du terrain reste utilisable, sans la météo.
/// </summary>
public class WeatherUnavailableException : Exception
{
    public WeatherUnavailableException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
