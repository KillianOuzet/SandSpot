using Application.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Application.DTOs;
using Application.Services;
using Application.Exceptions;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ZonesController : ControllerBase
{
    private readonly MetierZone _metierZone;
    private readonly MetierWeather _metierWeather;

    public ZonesController(MetierZone metierZone, MetierWeather metierWeather)
    {
        _metierZone = metierZone;
        _metierWeather = metierWeather;
    }
    
    public async Task<ActionResult<List<ZoneDto>>> GetAllZones(
        [FromQuery] double? latitude,
        [FromQuery] double? longitude)
    {
        var zones = await _metierZone.GetAllZonesAsync(latitude, longitude);
        return Ok(zones);
    }
    
    /// <summary>
    /// Récupère les terrains de beach-volley situés dans un rayon géometrique autour d'un point GPS.
    /// Ex: GET /api/zones/nearby?latitude=46.1591&longitude=-1.1517&radiusInKm=20
    /// </summary>
    [HttpGet("nearby")]
    public async Task<ActionResult<List<ZoneDto>>> GetNearbyZones(
        [FromQuery] double latitude,
        [FromQuery] double longitude,
        [FromQuery] double radiusInKm = 10.0) // 10 km par défaut si non spécifié
    {
        if (radiusInKm <= 0 || radiusInKm > 500)
        {
            return BadRequest("Le rayon doit être compris entre 0 et 500 km.");
        }

        var zones = await _metierZone.GetZonesNearbyAsync(latitude, longitude, radiusInKm);
        return Ok(zones);
    }

    /// <summary>
    /// Prévisions météo heure par heure sur 5 jours (aujourd'hui compris) pour un terrain, via Open-Meteo.
    /// Ex: GET /api/zones/42/weather
    /// Route publique : la météo fait partie de ce qu'un visiteur peut consulter.
    /// </summary>
    [HttpGet("{id:int}/weather")]
    // Le navigateur peut réutiliser la réponse 15 min sans rappeler l'API
    [ResponseCache(Duration = 900, Location = ResponseCacheLocation.Any)]
    public async Task<ActionResult<WeatherForecastDto>> GetZoneWeather(int id, CancellationToken cancellationToken)
    {
        try
        {
            var forecast = await _metierWeather.GetForecastAsync(id, cancellationToken);
            if (forecast == null)
            {
                return NotFound($"Aucun terrain avec l'identifiant {id}.");
            }

            return Ok(forecast);
        }
        catch (WeatherUnavailableException ex)
        {
            // 503 : le front affiche « météo indisponible » sans casser la fiche du terrain
            return Problem(ex.Message, statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }
}
