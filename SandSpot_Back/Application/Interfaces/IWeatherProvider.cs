using Application.DTOs;

namespace Application.Interfaces;

/// <summary>
/// Fournisseur de prévisions météo. L'implémentation (Open-Meteo aujourd'hui) est dans Infrastructure :
/// changer de fournisseur ne touche ni la couche Application ni le front.
/// </summary>
public interface IWeatherProvider
{
    /// <summary>
    /// Prévisions heure par heure sur <paramref name="days"/> jours (aujourd'hui compris) au point donné,
    /// en heure locale de ce point.
    /// Lève une exception si le fournisseur est injoignable ou renvoie une réponse invalide.
    /// </summary>
    Task<WeatherForecastDto> GetForecastAsync(double latitude, double longitude, int days,
        CancellationToken cancellationToken = default);
}
