using CohortTool.Models;
using Microsoft.AspNetCore.Mvc;

namespace CohortTool.Views.Admin.Components.StatsTable
{
    [ViewComponent]
    public class StatsTableViewComponent : ViewComponent
    {
        private readonly ILogger<StatsTableViewComponent> _logger;

        public StatsTableViewComponent(ILogger<StatsTableViewComponent> logger)
        {
            _logger = logger;
        }

        public IViewComponentResult Invoke(AdminViewModel model, string userId)
        {
            return View("StatsTable", model);
        }
    }
}
