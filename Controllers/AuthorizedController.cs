using Microsoft.AspNetCore.Mvc;
using SCALE.Models.Services;
using System.Security.Claims;

namespace CohortTool.Controllers
{
    public class AuthorizedController : Controller
    {
        private ILogger<AuthorizedController> _logger;
        private readonly ITokenManagementService _tokenManagementService;
        public AuthorizedController(ILogger<AuthorizedController> logger, ITokenManagementService tokenManagementService)
        {
            _logger = logger;
            _tokenManagementService = tokenManagementService;
        }

        /// <summary>
        /// Get Logged In User Name / Email from ASP.NET IDENTITY User Principle Object. 
        /// </summary>
        /// <returns></returns>
        protected string GetLoggedInUserName()
        {
            return _tokenManagementService.GetLoggedInUserName(User);
        }

        /// <summary>
        /// Get Logged In User Name Identifier / GUID from ASP.NET IDENTITY User Principle Object. 
        /// </summary>
        /// <returns></returns>
        protected string GetLoggedInUserGuid()
        {
            return _tokenManagementService.GetLoggedInUserGuid(User);
        }

        /// <summary>
        /// Checks if the logged in user has a specific role
        /// </summary>
        /// <returns></returns>
        protected bool UserInRole(string role)
        {
            if (User.Identity != null && User.Identity.IsAuthenticated)
            {
                var roles = User.Claims.Where(x => x.Type == ClaimTypes.Role).ToList();
                return roles.Select(r => r.Value).Contains(role, StringComparer.OrdinalIgnoreCase);
            }
            return false;
        }

        /// <summary>
        /// GET Access Token from Cookie
        /// </summary>
        /// <returns></returns>
        protected async Task<string> GetAccessToken()
        {
            try
            {
                var accessToken = await _tokenManagementService.GetAccessToken(HttpContext);
                if (!string.IsNullOrEmpty(accessToken))
                    return accessToken;
                else
                    return string.Empty;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, ex.Message);
                throw;
            }
        }
    }
}
