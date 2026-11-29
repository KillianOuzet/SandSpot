namespace Application.DTOs;

/// <summary>
/// Prévisions météo d'un terrain sur les prochains jours (aujourd'hui compris), renvoyées au front.
/// Les heures sont en heure locale du terrain (sans décalage dans la chaîne) : c'est l'heure
/// que les joueurs auront sur place, la même référence que pour les alertes de ce terrain.
/// </summary>
public class WeatherForecastDto
{
    /// <summary>Fuseau du terrain, ex. "Europe/Paris" ou "America/Guadeloupe".</summary>
    public string TimeZone { get; set; } = string.Empty;

    /// <summary>Décalage actuel du fuseau par rapport à UTC, en secondes (ex. -14400 pour UTC−4).</summary>
    public int UtcOffsetSeconds { get; set; }

    /// <summary>Un élément par jour, en commençant par aujourd'hui (heure du terrain).</summary>
    public List<DailyWeatherDto> Days { get; set; } = new();

    // Moment où la donnée a été récupérée auprès du fournisseur (utile pour savoir si elle vient du cache)
    public DateTimeOffset FetchedAt { get; set; }

    // Attribution obligatoire (licence CC BY 4.0), à afficher dans l'interface
    public string Source { get; set; } = string.Empty;
}

public class DailyWeatherDto
{
    public DateOnly Date { get; set; }
    public DateTime? Sunrise { get; set; }

    // Utile au beach-volley : la plupart des terrains ne sont pas éclairés
    public DateTime? Sunset { get; set; }

    public double? TemperatureMin { get; set; }
    public double? TemperatureMax { get; set; }

    /// <summary>Code météo WMO le plus marquant de la journée, pour l'icône du résumé.</summary>
    public int? WeatherCode { get; set; }

    /// <summary>Les 24 heures de la journée.</summary>
    public List<HourlyWeatherDto> Hours { get; set; } = new();
}

public class HourlyWeatherDto
{
    public DateTime Time { get; set; }

    /// <summary>Température à 2 m, en °C.</summary>
    public double? Temperature { get; set; }

    /// <summary>Probabilité de précipitations, en %.</summary>
    public int? PrecipitationProbability { get; set; }

    /// <summary>Cumul de précipitations sur l'heure, en mm.</summary>
    public double? Precipitation { get; set; }

    /// <summary>Code météo WMO (0 = ciel clair, 61 = pluie faible…), à traduire en icône côté front.</summary>
    public int? WeatherCode { get; set; }

    /// <summary>Vent moyen à 10 m, en km/h.</summary>
    public double? WindSpeed { get; set; }

    /// <summary>Rafales à 10 m, en km/h.</summary>
    public double? WindGusts { get; set; }

    public double? UvIndex { get; set; }
}
