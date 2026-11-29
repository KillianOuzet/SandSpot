using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Application.DTOs;
using Application.Interfaces;

namespace Infrastructure.Weather;

/// <summary>
/// Prévisions météo via Open-Meteo (https://open-meteo.com) : gratuit sans clé pour un usage
/// non commercial, données sous licence CC BY 4.0.
/// Pas de paramètre "models" : le mode par défaut ("best match") combine les meilleurs modèles
/// disponibles pour le lieu, dont ceux de Météo-France, et fournit aussi la probabilité de pluie
/// et l'indice UV, que les modèles Météo-France seuls ne donnent pas.
/// </summary>
public class OpenMeteoWeatherProvider : IWeatherProvider
{
    public const string BaseUrl = "https://api.open-meteo.com/";
    private const string Attribution = "Météo : Open-Meteo.com (CC BY 4.0)";

    private const string HourlyVariables =
        "temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index";
    private const string DailyVariables = "sunrise,sunset,temperature_2m_min,temperature_2m_max";

    private readonly HttpClient _httpClient;

    public OpenMeteoWeatherProvider(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<WeatherForecastDto> GetTodayForecastAsync(double latitude, double longitude,
        CancellationToken cancellationToken = default)
    {
        // Culture invariante obligatoire : en culture française, 43.3 s'écrirait "43,3" dans l'URL
        var lat = latitude.ToString("F4", CultureInfo.InvariantCulture);
        var lng = longitude.ToString("F4", CultureInfo.InvariantCulture);

        // forecast_days=1 : uniquement la journée en cours, pour ne transférer que ce qui est affiché
        var url = $"v1/forecast?latitude={lat}&longitude={lng}" +
                  $"&hourly={HourlyVariables}&daily={DailyVariables}" +
                  "&timezone=Europe%2FParis&forecast_days=1";

        var response = await _httpClient.GetFromJsonAsync<OpenMeteoResponse>(url, cancellationToken)
                       ?? throw new InvalidOperationException("Réponse vide d'Open-Meteo.");

        return ToDto(response);
    }

    private static WeatherForecastDto ToDto(OpenMeteoResponse response)
    {
        var hourly = response.Hourly
                     ?? throw new InvalidOperationException("Réponse Open-Meteo sans données horaires.");
        var daily = response.Daily;

        // Open-Meteo renvoie une colonne (un tableau) par variable : on les recompose heure par heure
        var hours = hourly.Time.Select((time, i) => new HourlyWeatherDto
        {
            Time = ParseLocal(time),
            Temperature = At(hourly.Temperature, i),
            PrecipitationProbability = At(hourly.PrecipitationProbability, i),
            Precipitation = At(hourly.Precipitation, i),
            WeatherCode = At(hourly.WeatherCode, i),
            WindSpeed = At(hourly.WindSpeed, i),
            WindGusts = At(hourly.WindGusts, i),
            UvIndex = At(hourly.UvIndex, i)
        }).ToList();

        var firstDay = daily?.Time.FirstOrDefault();

        return new WeatherForecastDto
        {
            Date = firstDay != null
                ? DateOnly.ParseExact(firstDay, "yyyy-MM-dd", CultureInfo.InvariantCulture)
                : DateOnly.FromDateTime(hours.FirstOrDefault()?.Time ?? DateTime.Today),
            Sunrise = daily?.Sunrise.FirstOrDefault() is { } sunrise ? ParseLocal(sunrise) : null,
            Sunset = daily?.Sunset.FirstOrDefault() is { } sunset ? ParseLocal(sunset) : null,
            TemperatureMin = At(daily?.TemperatureMin, 0),
            TemperatureMax = At(daily?.TemperatureMax, 0),
            Hours = hours,
            FetchedAt = DateTimeOffset.UtcNow,
            Source = Attribution
        };
    }

    // Les dates d'Open-Meteo sont en heure locale, sans décalage : "2026-11-29T07:00"
    private static DateTime ParseLocal(string value) =>
        DateTime.ParseExact(value, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None);

    // Lecture protégée : une variable peut manquer ou être plus courte que la liste des heures
    private static T? At<T>(List<T?>? values, int index) where T : struct =>
        values != null && index < values.Count ? values[index] : null;

    // --- Format de la réponse Open-Meteo (reste interne à Infrastructure) ---

    private class OpenMeteoResponse
    {
        [JsonPropertyName("hourly")] public HourlyBlock? Hourly { get; set; }
        [JsonPropertyName("daily")] public DailyBlock? Daily { get; set; }
    }

    private class HourlyBlock
    {
        [JsonPropertyName("time")] public List<string> Time { get; set; } = new();
        [JsonPropertyName("temperature_2m")] public List<double?>? Temperature { get; set; }
        [JsonPropertyName("precipitation_probability")] public List<int?>? PrecipitationProbability { get; set; }
        [JsonPropertyName("precipitation")] public List<double?>? Precipitation { get; set; }
        [JsonPropertyName("weather_code")] public List<int?>? WeatherCode { get; set; }
        [JsonPropertyName("wind_speed_10m")] public List<double?>? WindSpeed { get; set; }
        [JsonPropertyName("wind_gusts_10m")] public List<double?>? WindGusts { get; set; }
        [JsonPropertyName("uv_index")] public List<double?>? UvIndex { get; set; }
    }

    private class DailyBlock
    {
        [JsonPropertyName("time")] public List<string> Time { get; set; } = new();
        [JsonPropertyName("sunrise")] public List<string> Sunrise { get; set; } = new();
        [JsonPropertyName("sunset")] public List<string> Sunset { get; set; } = new();
        [JsonPropertyName("temperature_2m_min")] public List<double?>? TemperatureMin { get; set; }
        [JsonPropertyName("temperature_2m_max")] public List<double?>? TemperatureMax { get; set; }
    }
}
