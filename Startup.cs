using CohortTool.Core.Models.Derivation;
using CohortTool.Core.Services.Decoration;
using CohortTool.Core.Services.Decoration.Delegate;
using CohortTool.Core.Services.Derivation.Delegate;
using CohortTool.Core.Services.Mapping;
using CohortTool.Core.Services.Metadata;
using CohortTool.Core.Services.State;
using CohortTool.Core.Services.Summarization;
using CohortTool.Core.Utilities;
using CohortTool.Data;
using CohortTool.Data.Repositories;
using CohortTool.Extensions;
using CohortTool.Models;
using CohortTool.Models.Configuration;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Localization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Identity.Web.UI;
using MySqlConnector;
using Quartz;
using SCALE.Extensions;
using SCALE.Jobs;
using SCALE.Models.Clients;
using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text;

namespace CohortTool
{
    [ExcludeFromCodeCoverage]
    public class Startup
    {
        public IConfiguration Configuration { get; }
        public Startup(IConfiguration configuration)
        {
            Configuration = configuration;
            SetCompanyAttributes(Configuration);
        }
        public void ConfigureServices(IServiceCollection services)
        {
            services.Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardLimit = null;
                options.ForwardedHeaders = ForwardedHeaders.All;
                options.KnownProxies.Clear();
                options.KnownNetworks.Clear();
            });
            services.AddMemoryCache();

            AuthMode mode = Configuration.GetValue<AuthMode>("AuthMode");


            if (mode == AuthMode.EntraId)
            {
                services.AddControllersWithViews()
                        .AddMicrosoftIdentityUI()
                        .AddSessionStateTempDataProvider();

                services.Configure<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme, options =>
                {
                    options.AccessDeniedPath = new PathString("/AccessDenied");
                    options.LoginPath = new PathString("/MicrosoftIdentity/Account/SignIn");
                });
            }
            else
            {
                services.AddControllersWithViews()
                    .AddSessionStateTempDataProvider();
            }

            services.AddCohortToolIdentityServer(Configuration, mode);

            services.Configure<FormOptions>(options =>
            {
                options.MultipartBodyLengthLimit = int.MaxValue;
                options.ValueCountLimit = int.MaxValue;
            });
            services.AddHttpContextAccessor();
            services.AddHttpClient();
            Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
            services.AddLocalization();
            services.AddSession();
            services.Configure<RequestLocalizationOptions>(options =>
            {
                var cultures = new[]
                {
                    new CultureInfo("en-US")
                };

                options.SupportedCultures = cultures;
                options.SupportedUICultures = cultures;
                options.DefaultRequestCulture = new RequestCulture("en-US");
            });

            if (Configuration.GetValue<bool>("NO_DATA"))
                AddInMemDbContext(services, Configuration);
            else
                AddDbContext(services, Configuration);

            services.AddSingleton((provider) =>
            {
                var baseUrl = Configuration.GetValue<string>("GeoMarker_Url");
                return new GeoMarkerClient(baseUrl, new HttpClient());
            });

            services.AddAuthorization(options =>
            {
                options.AddPolicy("CohortToolUserPolicy", builder =>
                {
                    builder.RequireAuthenticatedUser();
                    builder.RequireRole("Admin", "CohortTool");
                });

                options.AddPolicy("AdminUserPolicy", builder =>
                {
                    builder.RequireAuthenticatedUser();
                    builder.RequireRole("Admin");
                });

                options.AddPolicy("StatsViewerPolicy", builder =>
                {
                    builder.RequireAuthenticatedUser();
                    builder.RequireRole("Admin", "CohortToolStatsViewer");
                });
            });

            services.AddScoped<ICohortAnalysisRepository, CohortAnalysisRepository>();
            services.AddScoped<IDataDecorationService, DataDecorationService>();
            services.AddScoped<IDataSourceMappingService, DataSourceMappingService>();
            services.AddScoped<IDataBreaksService, DataBreaksService>();
            services.AddScoped<IDataDerivationMappingService, DataDerivationMappingService>();
            services.AddScoped<ISummarizationService, SummarizationService>();
            services.AddSingleton<IHttpContextAccessor, HttpContextAccessor>();
            services.AddSingleton<ITimerFactory, TimerFactory>();
            services.AddOptions<FileUploadConfig>()
                    .Configure<IConfiguration>((settings, configuration) => Configuration.Bind("FileUploadConfig", settings));
            services.AddScoped<IValidator<AnalysisViewModel>, AnalyzeRequestValidator>();
            services.AddScoped<IUserStateService, UserStateService>();
            services.AddScoped<IMetadataService, MetadataService>();
            services.AddScoped<ISessionService, AuthorizedSessionService>();
            AddDataSourceRegistry(services, Configuration);
            AddDerivations(services, Configuration);
            services.AddQuartz(q =>
            {
                var cron = Configuration.GetValue<string>("QuartzRemoveTempFolder");

                if (string.IsNullOrEmpty(cron))
                    throw new Exception("No Quartz Cron schedule found for Remove Temp Folder Job.");

                q.AddJob<RemoveTempFolderJob>(opt => opt.WithIdentity("RemoveTempFolderJob"));
                q.AddTrigger(opt =>
                    opt.ForJob("RemoveTempFolderJob")
                       .WithIdentity("RemoveTempFolderJob-Trigger")
                       .WithCronSchedule(cron));
            }).AddQuartzHostedService(q => q.WaitForJobsToComplete = true);
            services.Configure<ScreenSizeSettings>(Configuration);

        }

        public void Configure(IApplicationBuilder app, IWebHostEnvironment env, IMemoryCache memoryCache)
        {
            app.UseForwardedHeaders();
            if (env.IsDevelopment())
            {
                app.UseDeveloperExceptionPage();
            }
            else
            {
                app.UseExceptionHandler("/Error");
                app.UseHsts();
            }
            app.UseMiddleware<CustomErrorHandler>();
            app.UseStaticFiles();
            app.UseRouting();
            app.UseAuthentication();
            app.UseAuthorization();
            app.UseSession();
            app.UseEndpoints(endpoints =>
            {
                endpoints.MapDefaultControllerRoute();

            });
            using (var scope = app.ApplicationServices.CreateScope())
            using (var context = scope.ServiceProvider.GetService<CohortAnalysisDbContext>())
            {
                context.Database.EnsureCreated();
            }

            CacheReadOnlyDbTablesAsync(app, memoryCache);
        }

        private static void CacheReadOnlyDbTablesAsync(IApplicationBuilder app, IMemoryCache memoryCache)
        {
            Task.Run(async () =>
            {
                using (var scope = app.ApplicationServices.CreateScope())
                {
                    var dbContext = scope.ServiceProvider.GetRequiredService<ICohortAnalysisRepository>();

                    MemoryCacheEntryOptions memoryCacheEntryOption = new MemoryCacheEntryOptions().SetPriority(CacheItemPriority.NeverRemove);

                    var cacheTracts = await dbContext.GetTracts();
                    var cacheCounties = await dbContext.GetCounties();
                    var cacheStates = await dbContext.GetStates();
                    var cacheRuralStatus = await dbContext.GetRuralStatusData();
                    var cachePovertyStatus = await dbContext.GetPovertyStatusData();
                    var cacheLowIncome = await dbContext.GetLowIncomeData();
                    var cacheEthnicOrigin = await dbContext.GetEthnicOriginData();
                    var cacheCOI = await dbContext.GetChildOpportunityIndexData();
                    memoryCache.Set("cacheCounties", cacheCounties, memoryCacheEntryOption);
                    memoryCache.Set("cacheTracts", cacheTracts, memoryCacheEntryOption);
                    memoryCache.Set("cacheStates", cacheStates, memoryCacheEntryOption);
                    memoryCache.Set("cacheEthnicOrigin", cacheEthnicOrigin, memoryCacheEntryOption);
                    memoryCache.Set("cacheRuralStatus", cacheRuralStatus, memoryCacheEntryOption);
                    memoryCache.Set("cachePovertyStatus", cachePovertyStatus, memoryCacheEntryOption);
                    memoryCache.Set("cacheLowIncome", cacheLowIncome, memoryCacheEntryOption);
                    memoryCache.Set("cacheChildOpportunityIndex", cacheCOI, memoryCacheEntryOption);
                }
            });
        }

        private static void AddDbContext(IServiceCollection services, IConfiguration configuration)
        {
            var connectionString = "server=" + configuration.GetValue<string>("DBServer") + ";user=" + configuration.GetValue<string>("DBUser") +
                                   ";password=" + configuration.GetValue<string>("DBPassword") + ";database=" + configuration.GetValue<string>("Database");

            WaitForConnection(connectionString);

            var serverVersion = ServerVersion.AutoDetect(connectionString);

            services.AddDbContext<CohortAnalysisDbContext>(options =>
            {
                options.UseMySql(connectionString, serverVersion, x => x.UseNetTopologySuite());
            }, ServiceLifetime.Transient);
        }

        private static void AddInMemDbContext(IServiceCollection services, IConfiguration configuration)
        {
            services.AddDbContext<CohortAnalysisDbContext>(options =>
            {
                options.UseInMemoryDatabase("CohortToolDb");
            }, ServiceLifetime.Transient);
        }

        private static void AddDataSourceRegistry(IServiceCollection services, IConfiguration configuration)
        {

            services.AddScoped<Dictionary<string, IDataSourceDelegate>>((provider) =>
            {
                var contextAccessor = provider.GetRequiredService<IHttpContextAccessor>();
                var context = contextAccessor.HttpContext;
                var repository = context.RequestServices.GetService<ICohortAnalysisRepository>();

                var ethnicOriginDelegate = new EthnicOriginDelegate(repository);
                var lowIncomeDelegate = new LowIncomeDelegate(repository);
                var povertyStatusDelegate = new PovertyStatusDelegate(repository);
                var ruralStatusDelegate = new RuralStatusDelegate(repository);
                var coiDelegate = new ChildOpportunityIndexDelegate(repository);
                return new Dictionary<string, IDataSourceDelegate>()
                {
                    {ethnicOriginDelegate.Identifier, ethnicOriginDelegate},
                    {lowIncomeDelegate.Identifier, lowIncomeDelegate},
                    {povertyStatusDelegate.Identifier, povertyStatusDelegate},
                    {ruralStatusDelegate.Identifier, ruralStatusDelegate},
                    {coiDelegate.Identifier, coiDelegate}
                };
            });
        }

        private static void AddDerivations(IServiceCollection services, IConfiguration configuration)
        {
            services.AddScoped<Dictionary<DerivationType, IDataDerivationDelegate>>((provider) =>
            {
                var simpleNormalizationDelegate = new SimpleNormalizationDelegate();
                return new Dictionary<DerivationType, IDataDerivationDelegate>()
                {
                    {DerivationType.SimpleNormalization, simpleNormalizationDelegate},
                    {DerivationType.InverseNormalization, simpleNormalizationDelegate}
                };
            });

        }

        private static void WaitForConnection(string connectionString)
        {
            var connection = new MySqlConnection(connectionString);

            int retryCounter = 1;

            while (retryCounter < 5)
            {
                try
                {
                    connection.Open();
                    connection.Close();
                    break;
                }
                catch (MySqlException)
                {
                    Thread.Sleep(1000);
                    retryCounter++;
                }
            }
        }
        private static void SetCompanyAttributes(IConfiguration configuration)
        {
            Company.Name = configuration.GetValue<string>("COMPANY_NAME");
            Company.LogoURL = configuration.GetValue<string>("COMPANY_LOGO_URL");
            Company.LogoWidth = configuration.GetValue<string>("COMPANY_LOGO_WIDTH");
            Company.LogoHeight = configuration.GetValue<string>("COMPANY_LOGO_HEIGHT");
            Company.FaviconUrl = configuration.GetValue<string>("COMPANY_FAVICON_URL");
            Company.SupportContactInformation = configuration.GetValue<string>("COMPANY_SupportContactInformation");
        }
    }
}
