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

    private static readonly TimeZoneInfo ParisTimeZone = TimeZoneInfo.FindSystemTimeZoneById("Europe/Paris");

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
    /// Météo de la journée sur un terrain. Renvoie null si le terrain n'existe pas.
    /// Le résultat est mis en cache 1 h par terrain : tous les utilisateurs qui consultent le même terrain
    /// partagent un seul appel à Open-Meteo.
    /// </summary>
    /// <exception cref="WeatherUnavailableException">Le fournisseur météo n'a pas pu répondre.</exception>
    public async Task<WeatherForecastDto?> GetTodayForecastAsync(int zoneId, CancellationToken cancellationToken = default)
    {
        // La date fait partie de la clé : après minuit, on ne sert plus les prévisions de la veille
        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, ParisTimeZone));
        var cacheKey = $"weather:{zoneId}:{today:yyyy-MM-dd}";

        if (_cache.TryGetValue(cacheKey, out WeatherForecastDto? cached))
            return cached;

        // On n'envoie à Open-Meteo que la position du terrain (donnée publique),
        // jamais celle de l'utilisateur
        var location = await _zoneRepository.GetLocationAsync(zoneId, cancellationToken);
        if (location == null)
            return null;

        WeatherForecastDto forecast;
        try
        {
            forecast = await _weatherProvider.GetTodayForecastAsync(location.Y, location.X, cancellationToken);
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
}
