using CohortTool.Models;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics;

namespace CohortTool.Controllers
{
    public class HomeController : Controller
    {
        private readonly ILogger<HomeController> _logger;

        public HomeController(ILogger<HomeController> logger)
        {
            _logger = logger;
        }

        public IActionResult Index()
        {
            return Redirect("~/Analysis");
        }

        /// <summary>
        /// Error method will catch invalid token error due to State Token Timeout and redirect to home page to renew state token. 
        /// </summary>
        /// <param name="StatusCode"></param>
        /// <returns></returns>
        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error(string StatusCode = "")
        {
            var error = new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier };
            if (!string.IsNullOrEmpty(StatusCode))
            {
                _logger.LogError("StatusCode:" + StatusCode + "; RequestId:" + error.RequestId);             
            }
            return View(error);
        }
    }
}