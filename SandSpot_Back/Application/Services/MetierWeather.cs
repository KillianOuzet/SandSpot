using Application.DTOs;
using Application.Exceptions;
using Application.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Application.Services;

public class MetierWeather
{
    // Open-Meteo met à jour ses prévisions environ toutes les heures : inutile de redemander plus souvent
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(1);

    // Au-delà de 4 à 5 jours, les prévisions heure par heure de vent et de pluie sont trop incertaines
    // pour décider d'une partie : on n'affiche que ce qui aide vraiment à choisir
    private const int ForecastDays = 5;

    private readonly IZoneRepository _zoneRepository;
    private readonly IWeatherProvider _weatherProvider;
    private readonly IMemoryCache _cache;
    private readonly ILogger<MetierWeather> _logger;

    public MetierWeather(IZoneRepository zoneRepository, IWeatherProvider weatherProvider, IMemoryCache cache,
        ILogger<MetierWeather> logger)
    {
        _zoneRepository = zoneRepository;
        _weatherProvider = weatherProvider;
        _cache = cache;
        _logger = logger;
    }

    /// <summary>
    /// Météo d'un terrain sur les prochains jours. Renvoie null si le terrain n'existe pas.
    /// Le résultat est mis en cache 1 h par terrain : tous les utilisateurs qui consultent le même terrain
    /// partagent un seul appel à Open-Meteo.
    /// </summary>
    /// <exception cref="WeatherUnavailableException">Le fournisseur météo n'a pas pu répondre.</exception>
    public async Task<WeatherForecastDto?> GetForecastAsync(int zoneId, CancellationToken cancellationToken = default)
    {
        var cacheKey = $"weather:{zoneId}";

        // On ne sert le cache que s'il porte sur la journée en cours sur le terrain : après minuit
        // (heure du terrain, pas de Paris), on redemande les prévisions du nouveau jour
        if (_cache.TryGetValue(cacheKey, out WeatherForecastDto? cached) && cached != null
            && cached.Days.FirstOrDefault()?.Date == LocalToday(cached))
            return cached;

        // On n'envoie à Open-Meteo que la position du terrain (donnée publique),
        // jamais celle de l'utilisateur
        var location = await _zoneRepository.GetLocationAsync(zoneId, cancellationToken);
        if (location == null)
            return null;

        WeatherForecastDto forecast;
        try
        {
            forecast = await _weatherProvider.GetForecastAsync(location.Y, location.X, ForecastDays,
                cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
        {
            // Erreur HTTP, timeout ou réponse invalide. Si c'est le client qui a annulé, on laisse passer.
            _logger.LogWarning(ex, "Météo indisponible pour le terrain {ZoneId}", zoneId);
            throw new WeatherUnavailableException("Le service météo est momentanément indisponible.", ex);
        }

        // Pas de limite de taille : au plus une entrée par terrain (environ un millier), quelques Ko chacune
        _cache.Set(cacheKey, forecast, CacheDuration);
        return forecast;
    }

    // Date du jour dans le fuseau du terrain, à partir du décalage UTC renvoyé par le fournisseur
    private static DateOnly LocalToday(WeatherForecastDto forecast) =>
        DateOnly.FromDateTime(DateTime.UtcNow.AddSeconds(forecast.UtcOffsetSeconds));
}
