using CohortTool.Core.Models.Decoration;
using CohortTool.Core.Models.Entities;
using CohortTool.Core.Services.Metadata;
using CohortTool.Models;
using LinqKit;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CohortTool.Controllers;

[ApiExplorerSettings(IgnoreApi = true)]
public class AdminController : Controller
{
    private readonly ILogger<AdminController> _logger;
    private readonly IMetadataService _metadataService;

    public AdminController(ILogger<AdminController> logger, IMetadataService metadataService)
    {
        _logger = logger;
        _metadataService = metadataService;
    }

    [HttpGet("~/Admin")]
    [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "StatsViewerPolicy")]
    public async Task<IActionResult> Index()
    {
        var model = new AdminViewModel();

        return await Index(model);
    }

    [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "StatsViewerPolicy")]
    public async Task<IActionResult> Index(AdminViewModel model)
    {
        var predicate = PredicateBuilder.New<AnalysesProcessed>(true);

        if (model.StartDate != null)
            predicate = predicate.And(r => r.UploadedDateTime > model.StartDate);

        if (model.EndDate != null)
        {
            var time = model.EndDate?.AddDays(1);
            predicate = predicate.And(r => r.UploadedDateTime < time);
        }

        if (model.UserIds != null && model.UserIds.Count > 0)
            predicate = predicate.And(r => model.UserIds.Contains(r.UserId));

        if (model.GeographyTypes != null && model.GeographyTypes.Count > 0)
        {
            List<ShapeType> geographyTypeEnums = new();
            if (model.GeographyTypes.Contains("Census Tract"))
                geographyTypeEnums.Add(ShapeType.CensusTract);
            if (model.GeographyTypes.Contains("County"))
                geographyTypeEnums.Add(ShapeType.County);
            predicate = predicate.And(r => (r.GeographyType != null) && geographyTypeEnums.Contains((ShapeType)r.GeographyType));
        }

        if (model.AnalysisTypes != null && model.AnalysisTypes.Count > 0)
            predicate = predicate.And(r => (r.SelectedAnalysis != null) && model.AnalysisTypes.Contains(r.SelectedAnalysis));

        model.AllAnalyses = await _metadataService.GetAnalysesProcessed(predicate);
        model.UserIdOptions = await _metadataService.GetAnalysesProcessedUsers();

        return View("Index", model);
    }
}