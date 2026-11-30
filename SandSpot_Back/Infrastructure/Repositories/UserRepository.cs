using Microsoft.EntityFrameworkCore;
using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Data;

namespace Infrastructure.Repositories
{
    public class UserRepository : IUserRepository
    {
        private readonly ApplicationDbContext _context;

        // On injecte le DbContext d'Entity Framework
        public UserRepository(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<User?> GetByEmailAsync(string email)
        {
            return await _context.Users
                .Include(u => u.Role) 
                .FirstOrDefaultAsync(u => u.Email == email);
        }

        public async Task<Role?> GetRoleByNameAsync(string roleName)
        {
            return await _context.Roles
                .FirstOrDefaultAsync(r => r.Name == roleName);
        }

        public async Task AddAsync(User user)
        {
            await _context.Users.AddAsync(user);
            await _context.SaveChangesAsync();
        }

        public async Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        }

        public async Task<UserProfileDto?> GetProfileAsync(int id, CancellationToken cancellationToken = default)
        {
            // Projection : EF génère une requête avec deux COUNT en sous-requêtes,
            // sans charger les alertes ni les inscriptions en mémoire
            return await _context.Users.AsNoTracking()
                .Where(u => u.Id == id)
                .Select(u => new UserProfileDto
                {
                    Username = u.Username,
                    Email = u.Email,
                    Role = u.Role.Name,
                    CreatedAt = u.CreatedAt,
                    AlertsCreated = u.CreatedAlerts.Count,
                    // L'organisateur est inscrit à sa propre alerte : on ne compte pas ces inscriptions
                    AlertsJoined = u.JoinedAlerts.Count(j => j.Alert.CreatorId != u.Id),
                })
                .FirstOrDefaultAsync(cancellationToken);
        }

        public async Task<bool> EmailTakenAsync(string email, int exceptUserId, CancellationToken cancellationToken = default)
        {
            return await _context.Users.AnyAsync(u => u.Email == email && u.Id != exceptUserId, cancellationToken);
        }

        public void Remove(User user) => _context.Users.Remove(user);

        public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            return await _context.SaveChangesAsync(cancellationToken);
        }
    }
}
