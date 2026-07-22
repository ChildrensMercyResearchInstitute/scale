using CohortTool.Models;
using Microsoft.AspNetCore.Mvc;

namespace CohortTool.Views.Analysis.Components.ErrorContentsModal
{
    [ViewComponent]
    public class ErrorContentsModalViewComponent : ViewComponent
    {
        public IViewComponentResult Invoke(AnalysisViewModel model)
        {            
            return View("ErrorContentsModal", model);
        }
    }
}
