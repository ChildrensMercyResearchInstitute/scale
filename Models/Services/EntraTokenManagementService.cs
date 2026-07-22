
using SCALE.Models.Claims;
using System.Security.Claims;

namespace SCALE.Models.Services
{
    public class EntraTokenManagementService : ITokenManagementService
    {
        private readonly ILogger<EntraTokenManagementService> _logger;

        public EntraTokenManagementService(ILogger<EntraTokenManagementService> logger)
        {
            _logger = logger;
        }

        public async Task<string?> GetAccessToken(HttpContext context)
        {
            try
            {
                _logger.LogInformation("Direct EntraID access to Geomarker is not yet supported.");

                return string.Empty;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Unable to refresh access token.");
                throw;
            }
        }

        public string GetLoggedInUserName(ClaimsPrincipal user)
        {
            return user.Identity != null && user.Identity.IsAuthenticated ? user.Claims.First(x => x.Type == EntraClaims.PreferredUsername).Value : string.Empty;
        }

        public string GetLoggedInUserGuid(ClaimsPrincipal user)
        {
            return user.Identity != null && user.Identity.IsAuthenticated ? user.Claims.First(x => x.Type == EntraClaims.ObjectIdentifier).Value : string.Empty;
        }
    }
}
