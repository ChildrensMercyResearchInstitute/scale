using System.Security.Claims;

namespace SCALE.Models.Services
{
    public interface ITokenManagementService
    {
        Task<string?> GetAccessToken(HttpContext context);

        /// <summary>
        /// Get Logged In User Name / Email from ASP.NET IDENTITY User Principle Object. 
        /// </summary>
        /// <returns></returns>
        public string GetLoggedInUserName(ClaimsPrincipal user);

        /// <summary>
        /// Get Logged In User Name Identifier / GUID from ASP.NET IDENTITY User Principle Object. 
        /// </summary>
        /// <returns></returns>
        public string GetLoggedInUserGuid(ClaimsPrincipal user);
    }
}