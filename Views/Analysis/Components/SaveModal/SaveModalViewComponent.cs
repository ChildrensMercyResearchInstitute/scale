using CohortTool.Models;
using Microsoft.AspNetCore.Mvc;

namespace CohortTool.Views.Analysis.Components.SaveModal
{
    [ViewComponent]
    public class SaveModalViewComponent : ViewComponent
    {
        public IViewComponentResult Invoke(AnalysisViewModel model)
        {
            return View("SaveModal", model);
        }
    }
}
