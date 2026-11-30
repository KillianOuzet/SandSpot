using Application.DTOs;
using Domain.Entities;

namespace Application.Interfaces
{
    public interface IUserRepository
    {
        // Chercher un utilisateur par son email (retourne null s'il n'existe pas)
        Task<User?> GetByEmailAsync(string email);
        
        // Chercher un rôle (pour attribuer le rôle "Joueur" par défaut)
        Task<Role?> GetRoleByNameAsync(string roleName);
        
        // Ajouter un nouvel utilisateur en base
        Task AddAsync(User user);

        // Charger un utilisateur (avec son rôle, nécessaire pour générer le JWT)
        Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

        // Profil et statistiques, calculés en une seule requête SQL
        Task<UserProfileDto?> GetProfileAsync(int id, CancellationToken cancellationToken = default);

        // Email déjà pris par un AUTRE utilisateur ?
        Task<bool> EmailTakenAsync(string email, int exceptUserId, CancellationToken cancellationToken = default);

        void Remove(User user);

        Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    }
}
