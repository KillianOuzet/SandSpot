using Application.DTOs;
using Application.Interfaces;
using NetTopologySuite.Geometries;

namespace Application.Services;

public class MetierZone
{
    private IZoneRepository _zoneRepository;

    public MetierZone(IZoneRepository zoneRepository)
    {
        _zoneRepository = zoneRepository;
    }

    public async Task<List<ZoneDto>> GetAllZonesAsync(double? latitude, double? longitude)
    {
        Point? userPoint = null;
    
        if (latitude.HasValue && longitude.HasValue)
        {
            userPoint = new Point(longitude.Value, latitude.Value) { SRID = 4326 };
        }
    
        return await _zoneRepository.GetAll(userPoint);
    }

    public async Task<List<ZoneDto>> GetZonesNearbyAsync(double latitude, double longitude, double radiusInKm, CancellationToken cancellationToken = default)
    {
        // Point recherché (Longitude X, Latitude Y)
        var userPoint = new Point(longitude, latitude) { SRID = 4326 };

        // Le rayon est passé en mètres : la distance est calculée sur l'ellipsoïde WGS 84
        // (PostGIS, type geography), pas en degrés (cf. adr/0006-calcul-des-distances.md)
        return await _zoneRepository.GetNearbyZones(userPoint, radiusInKm * 1000, cancellationToken);
    }
}