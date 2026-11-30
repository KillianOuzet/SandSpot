using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

/// <summary>
/// Avis sur les terrains.
/// - Lecture : ouverte à tous (un visiteur peut consulter les avis).
/// - Création : utilisateur connecté, un avis par terrain.
/// - Modification / suppression : auteur de l'avis ou admin (vérifié dans ReviewService).
/// </summary>
[ApiController]
public class ReviewsController : ApiControllerBase
{
    private readonly IReviewService _reviewService;

    public ReviewsController(IReviewService reviewService)
    {
        _reviewService = reviewService;
    }

    /// <summary>Avis d'un terrain avec sa note moyenne. Ex : GET /api/zones/12/reviews</summary>
    [HttpGet("api/zones/{zoneId:int}/reviews")]
    [AllowAnonymous]
    public Task<IActionResult> GetForZone(int zoneId, CancellationToken ct) =>
        Handle(async () => Ok(await _reviewService.GetForZoneAsync(zoneId, GetRequester(), ct)));

    [HttpPost("api/zones/{zoneId:int}/reviews")]
    [Authorize]
    public Task<IActionResult> Create(int zoneId, [FromBody] ReviewRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            var review = await _reviewService.CreateAsync(zoneId, request, requester, ct);
            return StatusCode(StatusCodes.Status201Created, review);
        });

    [HttpPut("api/reviews/{id:int}")]
    [Authorize]
    public Task<IActionResult> Update(int id, [FromBody] ReviewRequest request, CancellationToken ct) =>
        HandleAuthenticated(async requester => Ok(await _reviewService.UpdateAsync(id, request, requester, ct)));

    [HttpDelete("api/reviews/{id:int}")]
    [Authorize]
    public Task<IActionResult> Delete(int id, CancellationToken ct) =>
        HandleAuthenticated(async requester =>
        {
            await _reviewService.DeleteAsync(id, requester, ct);
            return NoContent();
        });
}
