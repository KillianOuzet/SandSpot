using Application.Services;
using Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

// Programme d'import des terrains de beach-volley depuis l'Open Data (equipements.sports.gouv.fr).
// Il fait l'import puis s'arrête, avec un code de sortie (0 = succès, 1 = échec) :
// c'est ce qu'attend un planificateur (cron, Planificateur de tâches, CronJob…) pour en faire une routine.
//
// Lancement (depuis SandSpot_Back) : dotnet run --project Importer

var builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings
{
    Args = args,
    // appsettings.json est lu à côté de l'exécutable, quel que soit le dossier d'où on le lance
    ContentRootPath = AppContext.BaseDirectory
});

// Mêmes user-secrets que l'API (même UserSecretsId). En production, la chaîne de connexion
// peut aussi venir de la variable d'environnement ConnectionStrings__DefaultConnection.
builder.Configuration.AddUserSecrets<Program>(optional: true);

builder.Services.AddInfrastructure(builder.Configuration.GetConnectionString("DefaultConnection"));
builder.Services.AddHttpClient<ZoneImportService>();

using var host = builder.Build();
var logger = host.Services.GetRequiredService<ILogger<Program>>();

// Ctrl+C arrête proprement l'import en cours
using var cts = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    cts.Cancel();
};

try
{
    using var scope = host.Services.CreateScope();
    var importService = scope.ServiceProvider.GetRequiredService<ZoneImportService>();

    logger.LogInformation("Lancement de l'import des terrains de beach-volley...");
    int count = await importService.ImportZonesFromOpenDataAsync(cts.Token);
    logger.LogInformation("Import terminé : {Count} terrains ajoutés en base.", count);
    return 0;
}
catch (OperationCanceledException)
{
    logger.LogWarning("Import interrompu. Les lots déjà enregistrés sont conservés.");
    return 1;
}
catch (Exception ex)
{
    logger.LogError(ex, "Échec de l'import Open Data.");
    return 1;
}
