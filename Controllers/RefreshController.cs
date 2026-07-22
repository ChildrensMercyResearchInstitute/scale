using CohortTool.Core.Models.Decoration;
using CohortTool.Core.Models.Geocode;
using CohortTool.Core.Services.Decoration;
using CohortTool.Core.Services.Summarization;
using CohortTool.Data.Repositories;
using CohortTool.Models.Refresh;
using CohortTool.Utilities;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SCALE.Models.Services;

namespace CohortTool.Controllers
{
    public class RefreshController : FeatureController
    {
        public RefreshController(IDataDecorationService dataDecorationService,
                                 ICohortAnalysisRepository cohortAnalysisRepository,
                                 IDataBreaksService breaksService,
                                 ISummarizationService sumarizationService,
                                 ILogger<FeatureController> logger,
                                 ITokenManagementService tokenManagementService) : base(dataDecorationService, cohortAnalysisRepository, breaksService, sumarizationService, logger,tokenManagementService)
        {
        }

        /// <summary>
        /// Refresh the data stored on the feature based on parameters provided as a FeatureRefreshRequest. 
        /// </summary>
        /// <param name="request">Request object specifying what data and shapes should be retrieved. (must not be null)</param>
        /// <returns></returns>
        [HttpPost]
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> RefreshFeatures([FromBody] FeatureRefreshRequest request)
        {
            var addresses = new List<GeoCodedAddress>();
            foreach (var point in request.AddressPoints)
            {
                addresses.Add(new GeoCodedAddress()
                {
                    Lat = point[1],
                    Lon = point[0]
                });
            }

            var shapes = await GetShapeLayer(addresses, request.Geography);

            var spec = new ShapeDataSpecification()
            {
                ShapeType = request.Geography
            };

            FeatureRefreshResponse response = new();
            switch (request.DataType)
            {
                case ShapeDataType.EthnicOrigin:
                    response = await SetMinoritizedPopulationData(request, spec, shapes);
                    break;
                case ShapeDataType.LowIncome:
                    response = await SetLowIncomeData(request, spec, shapes);
                    break;
                case ShapeDataType.TotalPopulation:
                    response = await SetTotalPopulationData(request, spec, shapes);
                    break;
                case ShapeDataType.COI:
                    response = await SetChildOpportunityIndexData(request, spec, shapes);
                    break;
            }

            switch (request.Geography)
            {
                case ShapeType.County:
                    response.Features = FeatureSerializer.SerializeFeatures(shapes);
                    break;
                case ShapeType.CensusTract:
                    response.Features = FeatureSerializer.SerializeFeatures(shapes);
                    break;
            }

            return Json(response);
        }
    }
}
