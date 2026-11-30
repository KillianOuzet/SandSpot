using Infrastructure;
using Application.Interfaces;
using Application.Services;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

// Cache en mémoire, utilisé pour ne pas rappeler Open-Meteo à chaque consultation d'un terrain
builder.Services.AddMemoryCache();

// Implémentations techniques (EF Core + PostGIS, repositories, JWT, BCrypt, Open-Meteo),
// enregistrées dans Infrastructure et partagées avec le projet Importer
builder.Services.AddInfrastructure(builder.Configuration.GetConnectionString("DefaultConnection"));

// Services métier de la couche Application
builder.Services.AddScoped<MetierZone>();
builder.Services.AddScoped<MetierWeather>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IAlertService, AlertService>();
builder.Services.AddScoped<IReviewService, ReviewService>();
builder.Services.AddScoped<IUserService, UserService>();

// Vérifie les tokens entrants
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = "SandSpotApi",
            ValidAudience = "SandSpotApp",
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Secret"] 
                                       ?? throw new InvalidOperationException("Secret manquant.")))
        };
    });

builder.Services.AddAuthorization();

// Autoriser Angular à communiquer avec l'API
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularDevClient", b =>
    {
        b.WithOrigins("http://localhost:4200") // L'URL du front
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});



var app = builder.Build();

// L'import des terrains Open Data ne se fait plus au démarrage :
// il est lancé à part avec le projet Importer (dotnet run --project Importer).

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseCors("AllowAngularDevClient");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();