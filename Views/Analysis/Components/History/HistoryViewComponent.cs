using CohortTool.Core.Services.State;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Rendering;
using SCALE.Models.Services;

namespace SCALE.Views.Analysis.Components.History
{
    [ViewComponent]
    public class HistoryViewComponent : ViewComponent
    {
        private readonly IUserStateService _userStateService;
        private ILogger<HistoryViewComponent> _logger;
        private ITokenManagementService _tokenManagementService;

        [BindProperty]
        public string? AnalysisHistory { get; set; }
        public List<SelectListItem> AnalysesHistory;
        public HistoryViewComponent(IUserStateService userStateService, ILogger<HistoryViewComponent> logger, ITokenManagementService tokenManagementService)
        {
            _userStateService = userStateService;
            _tokenManagementService = tokenManagementService;
            _logger = logger;
        }
        public async Task<IViewComponentResult> InvokeAsync()
        {
            try
            {
                var userEmail = _tokenManagementService.GetLoggedInUserName(Request.HttpContext.User);
                var userStates = await _userStateService.GetUserStates(userEmail);

                if (userStates != null && userStates.Count() > 0)
                {
                    AnalysesHistory = new();
                    var newAnalysisUrl = Url.Action("NewAnalysis");
                    if (Request.Path.HasValue && Request.Path.Value == newAnalysisUrl)
                        AnalysesHistory.Add(new SelectListItem { Text = "New Analysis", Value = newAnalysisUrl, Selected = true });
                    else
                        AnalysesHistory.Add(new SelectListItem { Text = "New Analysis", Value = newAnalysisUrl });

                    foreach (var state in userStates)
                    {
                        var fullUrl = Url.Action("Index", "Analysis", new { id = state.Id });
                        if (Request.Path.HasValue && Request.Path.Value == fullUrl)
                        {
                            AnalysesHistory.Add(new SelectListItem { Text = "Current Analysis: " + state.Name, Value = fullUrl, Selected = true });
                        }
                        else
                        {
                            AnalysesHistory.Add(new SelectListItem { Text = state.Name, Value = fullUrl });
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, ex.Message);

            }
            return View("History", this);
        }
    }
}
