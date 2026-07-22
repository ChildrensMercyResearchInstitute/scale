using CohortTool.Models;
using Microsoft.AspNetCore.Mvc;

namespace SCALE.Views.Analysis.Components.ExportMapModal;

[ViewComponent]
public class ExportMapModalViewComponent : ViewComponent
{
    public IViewComponentResult Invoke()
    {
        return View("ExportMapModal");
    }
}
