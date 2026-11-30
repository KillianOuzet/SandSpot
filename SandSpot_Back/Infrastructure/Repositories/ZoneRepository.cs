using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;

namespace Infrastructure.Repositories;

public class ZoneRepository : IZoneRepository
{
    private readonly ApplicationDbContext _context;

    public ZoneRepository(ApplicationDbContext context)
    {
        _context = context;
    }
    
    // Distances (cf. adr/0006-calcul-des-distances.md) : la colonne est en geometry (degrés),
    // mais EF.Functions.Distance / IsWithinDistance avec useSpheroid = true sont traduits en
    // ST_Distance / ST_DWithin sur le type geography. PostGIS mesure alors sur l'ellipsoïde WGS 84
    // et renvoie des mètres, justes à toutes les latitudes (métropole comme outre-mer).
    // L'ancien calcul (degrés × 111,32) surestimait les distances est-ouest d'environ 40 % en France.
    // L'index idx_zone_location_geography (create.sql) sert ces recherches.

    public async Task<List<ZoneDto>> GetAll(Point? point = null)
    {
        IQueryable<ZoneDto> query;

        if (point != null)
        {
            query = _context.Zones.Select(z => new ZoneDto
            {
                Id = z.Id,
                Name = z.Name,
                Latitude = z.Location.Y,
                Longitude = z.Location.X,
                Address = z.Address,
                City = z.City,
                PostalCode = z.PostalCode,
                // Math.Round et EF.Functions.Distance sont traduits en SQL par EF Core
                DistanceInKm = Math.Round(EF.Functions.Distance(z.Location, point, true) / 1000, 2)
            });
        }
        else
        {
            query = _context.Zones.Select(z => new ZoneDto
            {
                Id = z.Id,
                Name = z.Name,
                Latitude = z.Location.Y,
                Longitude = z.Location.X,
                Address = z.Address,
                City = z.City,
                PostalCode = z.PostalCode,
                DistanceInKm = 0
            });
        }
        
        return await query.ToListAsync();
    }

    public async Task<List<ZoneDto>> GetNearbyZones(Point point, double radiusInMeters,
        CancellationToken cancellationToken = default)
    {
        // Filtre et tri faits par PostGIS sur la distance brute (en mètres). L'arrondi se fait
        // ensuite en C# : PostgreSQL n'a pas de round(double precision, int).
        var rawZones = await _context.Zones
            .Where(z => EF.Functions.IsWithinDistance(z.Location, point, radiusInMeters, true))
            .Select(z => new
            {
                Zone = new ZoneDto
                {
                    Id = z.Id,
                    Name = z.Name,
                    Latitude = z.Location.Y,
                    Longitude = z.Location.X,
                    Address = z.Address,
                    City = z.City,
                    PostalCode = z.PostalCode,
                },
                DistanceInMeters = EF.Functions.Distance(z.Location, point, true),
            })
            .OrderBy(z => z.DistanceInMeters)
            .ToListAsync(cancellationToken);

        foreach (var z in rawZones)
            z.Zone.DistanceInKm = Math.Round(z.DistanceInMeters / 1000, 2);

        return rawZones.Select(z => z.Zone).ToList();
    }

    public async Task<Point?> GetLocationAsync(int zoneId, CancellationToken cancellationToken = default)
    {
        // On ne lit que la colonne de position, pas toute la ligne
        return await _context.Zones
            .Where(z => z.Id == zoneId)
            .Select(z => z.Location)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> ExistsAsync(Point location, CancellationToken cancellationToken = default)
    {
        return await _context.Zones.AnyAsync(z => z.Location.IsWithinDistance(location, 0.0001), cancellationToken);
    }

    public void AddZone(Zone zone)
    {
        _context.Zones.Add(zone);
    }

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }
}