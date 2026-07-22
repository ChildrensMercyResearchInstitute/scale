using CohortTool.Core.Models.Decoration;
using CohortTool.Core.Models.Entities.Enumerations;
using CohortTool.Core.Models.Geocode;
using CohortTool.Core.Models.Summarization;
using CohortTool.Models.Refresh;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Rendering;
using NetTopologySuite.Features;
using SCALE.Core.Services.State;
using System.Collections.ObjectModel;
using System.Diagnostics.CodeAnalysis;

namespace CohortTool.Models
{
    [ExcludeFromCodeCoverage]
    public class AnalysisViewModel : ISessionViewModel
    {
        [BindProperty]
        public WorkflowStep WorkflowStep { get; set; } = WorkflowStep.AnalysisInput;

        [BindProperty]
        public WorkflowStep? LastUpdatedWorkflowStep { get; set; }

        [BindProperty]
        public IFormFile? File { get; set; }

        [BindProperty]
        public List<string> StudyAreaStates { get; set; } = new List<string>();
        [BindProperty]
        public List<string> StudyAreaCounties { get; set; } = new List<string>();
        [BindProperty]
        public List<string> StudyAreaTracts { get; set; } = new List<string>();

        [BindProperty]
        public string? Demographics { get; set; }
        public string? FilePath { get; set; }
        public List<SelectListItem> DemographicOptions => new List<SelectListItem>()
        {
            new SelectListItem {Text = "Percent Minoritized Population", Value = "Percent Minoritized Population"},           
            new SelectListItem {Text = "Low Income Status", Value = "Low Income Status"},
            new SelectListItem {Text = "Census Tract COI", Value = "Child Opportunity Index"}
        };

        [BindProperty]
        public ShapeType? Geography { get; set; }
        public ReadOnlyCollection<ShapeType> GeographyOptions { get; set; } = new ReadOnlyCollection<ShapeType>(
            new List<ShapeType>() {
                ShapeType.County,
                ShapeType.CensusTract
            });

        public List<double>? ContextDataBreaks { get; set; }
        public string ContextDataUnit { get; set; } = string.Empty;
        public string ContextLegendTitle { get; set; } = string.Empty;

        [BindProperty]
        public StylePreferences ContextStylePreferences { get; set; } = new();

        public List<double>? CohortDataBreaks { get; set; }
        public List<double>? CohortAltDataBreaks { get; set; }
        public string CohortAltDataUnit { get; set; } = string.Empty;
        public string CohortAltLegendTitle { get; set; } = string.Empty;

        public string CohortDataUnit { get; set; } = string.Empty;
        public string CohortLegendTitle { get; set; } = string.Empty;

        [BindProperty]
        public StylePreferences CohortStylePreferences { get; set; } = new();

        public bool ShowContextMap { get; set; }
        public bool ShowCohortDataPoints { get; set; } = true;
        public bool ShowCohortGeographies { get; set; } = true;
        public bool ShowCohortGeographyData { get; set; } = true;
        public bool ShowCohortStateOutline { get; set; } = true;
        public bool ShowContextDataPoints { get; set; } = true;
        public bool ShowContextGeographies { get; set; } = true;
        public bool ShowContextGeographyData { get; set; } = true;
        public bool ShowContextStateOutline { get; set; } = true;
        public bool ShowContextDataPointIntersection { get; set; } = true;

        public Dictionary<Feature, Dictionary<Feature, FeatureCollection>> StudyAreaOptions { get; set; } = new();

        public string CensusTractFeatureCollection { get; set; } = string.Empty;

        public string AddressFeatureCollection { get; set; } = string.Empty;

        public string StateFeatureCollection { get; set; } = string.Empty;

        public string CountyFeatureCollection { get; set; } = string.Empty;

        public string? FileErrorMessage { get; set; } = string.Empty;

        public List<string> SummarizationColumns { get; set; } = new();

        public Summary Summarization { get; set; } = new();

        public bool Success { get; set; } = true;
        public string? AlertMessage { get; set; } = string.Empty;

        public List<GeoCodedAddress>? Records { get; set; }
        public string RecordsFileName { get; set; } = string.Empty;
        public FileMetaData? FileMetaData { get; set; }

        public AnalysisMetadata CohortAnalysisMetadata { get; set; } = new AnalysisMetadata();

        public AnalysisMetadata ContextAnalysisMetadata { get; set; } = new AnalysisMetadata();

        [BindProperty]
        public string? SelectedDataSource { get; set; }
        public List<DataSourceOption> DataSourceOptions { get; set; } = new List<DataSourceOption>();

        [BindProperty]
        public string Name { get; set; } = string.Empty;
        [BindProperty]
        public string CurrentAnalysisId { get; set; } = string.Empty;
        public Dictionary<string, string> Analyses { get; set; } = new();       
        public string AnalysisAction { get; set; } = string.Empty;
        public int RecommendedWidth { get; set; } = 0;
        public int RecommendedHeight { get; set; } = 0;

        public static FeatureRefreshResponse ConvertToRefreshResponse(AnalysisViewModel model, FeatureRefreshRequest request)
        {
            var isCohort = request.Target == "cohort";

            return new FeatureRefreshResponse()
            {
                DataBreaks = isCohort ? model.CohortDataBreaks : model.ContextDataBreaks,
                AltDataBreaks = isCohort ? model.CohortAltDataBreaks : new List<double>(),
                DataUnit = request.Target == "cohort" ? model.CohortDataUnit : model.ContextDataUnit,
                AltDataUnit = isCohort ? model.CohortAltDataUnit : string.Empty,
                LegendTitle = isCohort ? model.CohortLegendTitle : model.ContextLegendTitle,
                AltLegendTitle = isCohort ? model.CohortAltLegendTitle : string.Empty,
                Target = request.Target,
                Success = true
            };
        }

        public static AnalysisViewModel ConvertFromRefreshRequest(FeatureRefreshRequest request)
        {
            var partialModel = new AnalysisViewModel()
            {
                Geography = request.Geography,
                Demographics = request.DataType.ToString()
            };

            switch (request.Geography)
            {
                case ShapeType.County:
                    partialModel.StudyAreaCounties = request.StudyArea;
                    break;
                case ShapeType.CensusTract:
                    partialModel.StudyAreaTracts = request.StudyArea;
                    break;
            }

            return partialModel;
        }
    }
}
