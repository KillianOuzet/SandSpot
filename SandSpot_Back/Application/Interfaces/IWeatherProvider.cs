using Application.DTOs;

namespace Application.Interfaces;

/// <summary>
/// Fournisseur de prévisions météo. L'implémentation (Open-Meteo aujourd'hui) est dans Infrastructure :
/// changer de fournisseur ne touche ni la couche Application ni le front.
/// </summary>
public interface IWeatherProvider
{
    /// <summary>
    /// Prévisions heure par heure de la journée en cours (heure de Paris) au point donné.
    /// Lève une exception si le fournisseur est injoignable ou renvoie une réponse invalide.
    /// </summary>
    Task<WeatherForecastDto> GetTodayForecastAsync(double latitude, double longitude,
        CancellationToken cancellationToken = default);
}
