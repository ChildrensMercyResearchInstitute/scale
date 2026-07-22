using CohortTool.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Identity.Web;
using Microsoft.IdentityModel.Tokens;
using OpenIddict.Client;
using SCALE.Extensions;
using SCALE.Models.Services;

namespace CohortTool.Extensions
{
    public static class IdentityServerServices
    {

        public static void AddCohortToolIdentityServer(this IServiceCollection services, IConfiguration configuration, AuthMode mode)
        {
            if (mode == AuthMode.OpenIddict)
            {
                AddOpenIddict(services, configuration);
            }
            else if (mode == AuthMode.EntraId)
            {
                AddEntraId(services, configuration);
            }
        }

        public static void AddEntraId(this IServiceCollection services, IConfiguration configuration)
        {
            services.AddMicrosoftIdentityWebAppAuthentication(configuration);
            services.AddScoped<ITokenManagementService, EntraTokenManagementService>();
        }

        public static void AddOpenIddict(this IServiceCollection services, IConfiguration configuration)
        {
            ApplicationRegistration applicationRegistration = new ApplicationRegistration();

            applicationRegistration.Issuer = configuration.GetValue<string>("AuthUrl");

            configuration.GetSection("CohortToolAppRegistration").Bind(applicationRegistration);
            services.AddSingleton<ApplicationRegistration>(applicationRegistration);
            var clientRegistration = new OpenIddictClientRegistration();
            clientRegistration.Issuer = new Uri(applicationRegistration.Issuer, UriKind.Absolute);
            clientRegistration.ClientId = applicationRegistration.ClientId;
            clientRegistration.ClientSecret = applicationRegistration.ClientSecret;
            if (applicationRegistration.ClientSecret != null)
                foreach (var item in applicationRegistration.Scopes)
                {
                    clientRegistration.Scopes.Add(item);
                }
            clientRegistration.RedirectUri = new Uri(applicationRegistration.RedirectUri, UriKind.Relative);
            clientRegistration.PostLogoutRedirectUri = new Uri(applicationRegistration.PostLogoutRedirectUri, UriKind.Relative);

            services.AddAuthentication(options =>
                    {
                        options.DefaultScheme = CookieAuthenticationDefaults.AuthenticationScheme;

                    })
                   .AddCookie(options =>
                   {
                       options.LoginPath = "/login";
                       options.LogoutPath = "/logout";
                       options.ExpireTimeSpan = TimeSpan.FromMinutes(50);
                       options.SlidingExpiration = false;

                       options.Events.OnRedirectToAccessDenied = new Func<RedirectContext<CookieAuthenticationOptions>, Task>(context =>
                       {
                           context.Response.Redirect($"/AccessDenied?statusCode=403&failedUrl={context.Request.Path}");
                           return context.Response.CompleteAsync();
                       });
                   });

            services.AddOpenIddict()
                    .AddClient(options =>
                    {
                        options.DisableTokenStorage();
                        options.AllowAuthorizationCodeFlow().AllowRefreshTokenFlow();

                        options.AddEncryptionKey(new SymmetricSecurityKey(
                                 Convert.FromBase64String(configuration.GetValue<string>("SymmetricSecurityKey"))));
                        options.AddSigningKey(new SymmetricSecurityKey(
                                Convert.FromBase64String(configuration.GetValue<string>("SymmetricSecurityKey"))));

                        options.UseAspNetCore()
                                .EnableStatusCodePagesIntegration()
                                .EnableRedirectionEndpointPassthrough()
                                .EnablePostLogoutRedirectionEndpointPassthrough();
                        bool isDevelopment = (Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Development") == "Development";
                        if (isDevelopment)
                        {
                            options.UseAspNetCore().DisableTransportSecurityRequirement();
                        }
                        options.UseSystemNetHttp()
                               .SetProductInformation(typeof(Startup).Assembly);
                        options.AddRegistration(clientRegistration);
                    }).AddValidation();

            services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(@"temp-keys")).SetApplicationName("CohortTool");
            services.AddScoped<ITokenManagementService, TokenManagementService>();
        }
    }
}
