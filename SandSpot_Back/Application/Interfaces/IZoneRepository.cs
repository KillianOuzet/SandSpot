using Application.DTOs;
using NetTopologySuite.Geometries;
using Domain.Entities;

namespace Application.Interfaces;

public interface IZoneRepository
{

    Task<List<ZoneDto>> GetAll(Point? point = null);
    
    /// <summary>
    /// Renvoie les terrains situés à moins de <paramref name="radiusInMeters"/> du point,
    /// du plus proche au plus éloigné. Distance mesurée sur l'ellipsoïde WGS 84 (en mètres).
    /// </summary>
    Task<List<ZoneDto>> GetNearbyZones(Point point, double radiusInMeters, CancellationToken cancellationToken = default);
    
    /// <summary>
    /// Renvoie la position d'un terrain, ou null si le terrain n'existe pas
    /// </summary>
    Task<Point?> GetLocationAsync(int zoneId, CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(Point location, CancellationToken cancellationToken = default);
    void AddZone(Zone zone);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}