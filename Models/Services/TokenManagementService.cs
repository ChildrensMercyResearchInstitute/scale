using CohortTool.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Newtonsoft.Json;
using OpenIddict.Client.AspNetCore;
using System.Security.Claims;

namespace SCALE.Models.Services
{
    public class TokenManagementService : ITokenManagementService
    {
        private readonly ApplicationRegistration _registration;
        private readonly ILogger<TokenManagementService> _logger;
        public TokenManagementService(ApplicationRegistration registration, ILogger<TokenManagementService> logger)
        {
            _registration = registration;
            _logger = logger;
        }
        /// <summary>
        /// Retrieve the access token from the user's request. If the access token has expired, obtain a new one using the refresh token and update the cookies accordingly
        /// </summary>
        /// <param name="context"></param>
        /// <returns></returns>
        public async Task<string?> GetAccessToken(HttpContext context)
        {
            try
            {

                var authenticateResult = await context.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                if (authenticateResult?.Succeeded == true)
                {

                    var expiresAt = await context.GetTokenAsync(CookieAuthenticationDefaults.AuthenticationScheme, OpenIddictClientAspNetCoreConstants.Tokens.BackchannelAccessTokenExpirationDate);

                    if (DateTimeOffset.TryParse(expiresAt, out var expiration) && expiration <= DateTimeOffset.UtcNow.AddMinutes(1))
                    {
                        var refreshToken = await context.GetTokenAsync(CookieAuthenticationDefaults.AuthenticationScheme, OpenIddictClientAspNetCoreConstants.Tokens.RefreshToken);

                        if (!string.IsNullOrWhiteSpace(refreshToken))
                        {
                            using var client = new HttpClient();
                            var tokenEndpoint = _registration.TokenEndpoint;
                            var tokenRequest = new FormUrlEncodedContent(new Dictionary<string, string>
                            {
                                ["client_id"] = _registration.ClientId,
                                ["client_secret"] = _registration.ClientSecret,
                                ["grant_type"] = "refresh_token",
                                ["refresh_token"] = refreshToken
                            });
                            var response = await client.PostAsync(tokenEndpoint, tokenRequest);

                            if (response.IsSuccessStatusCode)
                            {
                                var responseJson = await response.Content.ReadAsStringAsync();
                                var tokenData = JsonConvert.DeserializeObject<RefreshTokenResponse>(responseJson);

                                if (tokenData != null && !string.IsNullOrEmpty(tokenData.AccessToken))
                                {
                                    authenticateResult.Properties.UpdateTokenValue(OpenIddictClientAspNetCoreConstants.Tokens.BackchannelAccessToken, tokenData.AccessToken);
                                    authenticateResult.Properties.UpdateTokenValue(OpenIddictClientAspNetCoreConstants.Tokens.BackchannelAccessTokenExpirationDate,
                                                                                   DateTimeOffset.UtcNow.AddSeconds(tokenData.ExpiresIn).ToString());

                                }
                                if (tokenData != null && !string.IsNullOrEmpty(tokenData.RefreshToken))
                                {
                                    authenticateResult.Properties.UpdateTokenValue(OpenIddictClientAspNetCoreConstants.Tokens.RefreshToken, tokenData.RefreshToken);
                                }
                                await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, authenticateResult.Principal!, authenticateResult.Properties);
                            }

                        }
                    }
                    return await context.GetTokenAsync(CookieAuthenticationDefaults.AuthenticationScheme, OpenIddictClientAspNetCoreConstants.Tokens.BackchannelAccessToken);
                }
                return null;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, $"Unable to refresh access token.");
                throw;
            }
        }

        public string GetLoggedInUserName(ClaimsPrincipal user)
        {
            return user.Identity != null && user.Identity.IsAuthenticated ? user.Claims.First(x => x.Type == ClaimTypes.Name).Value : string.Empty;
        }

        public string GetLoggedInUserGuid(ClaimsPrincipal user)
        {
            return user.Identity != null && user.Identity.IsAuthenticated ? user.Claims.First(x => x.Type == ClaimTypes.NameIdentifier).Value : string.Empty;
        }
    }
}
