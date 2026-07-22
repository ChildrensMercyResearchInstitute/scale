using CohortTool.Core.Models.Decoration;
using CohortTool.Core.Models.Decoration.Request;
using CohortTool.Core.Models.Derivation;
using CohortTool.Core.Models.Derivation.Request;
using CohortTool.Core.Models.Entities;
using CohortTool.Core.Models.Geocode;
using CohortTool.Core.Services.Decoration;
using CohortTool.Core.Services.Summarization;
using CohortTool.Data.Repositories;
using CohortTool.Models;
using CohortTool.Models.Refresh;
using FluentValidation;
using NetTopologySuite.Features;
using NetTopologySuite.Geometries;
using SCALE.Models.Services;

namespace CohortTool.Controllers
{
    public class FeatureController : AuthorizedController
    {
        private readonly ICohortAnalysisRepository _cohortAnalysisRepository;
        private readonly IDataDecorationService _dataDecorationService;
        private readonly IDataBreaksService _breaksService;
        private readonly ISummarizationService _summarizationService;

        protected static readonly string CONTEXT_PREFIX = "Context";
        protected static readonly string COHORT_PREFIX = "Cohort";
        protected static readonly string SUPPORTED_VINTAGE = "2021";

        protected static readonly Dictionary<string, string> STATES = new()
        {
            { "29", "Missouri" }, { "20", "Kansas" }
        };

        public FeatureController(IDataDecorationService dataDecorationService,
                                 ICohortAnalysisRepository cohortAnalysisRepository,
                                 IDataBreaksService breaksService,
                                 ISummarizationService sumarizationService,
                                 ILogger<FeatureController> logger,
                                 ITokenManagementService tokenManagementService) : base(logger, tokenManagementService)
        {
            _cohortAnalysisRepository = cohortAnalysisRepository;
            _dataDecorationService = dataDecorationService;
            _breaksService = breaksService;
            _summarizationService = sumarizationService;
        }

        protected async Task<FeatureRefreshResponse> SetMinoritizedPopulationData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetMinoritizedPopulationData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SetMinoritizedPopulationData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.EthnicOrigin;
            var contextDataIndex = $"{CONTEXT_PREFIX}:{spec.ShapeType}:{spec.DataType}:{DerivationType.InverseNormalization}";
            var countIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:CohortCount";

            ApplyDataFilter(model, spec, features);

            features = await GetNormalizedShapes(spec, features.ToList(), "NotHispanicOrLatinoWhiteAlone", "TotalPopulation", true);
            model.ContextDataBreaks = _breaksService.GetUniformQuintileDataBreaks<double>(features, contextDataIndex, countIndex, 6, true, true);
            model.ContextDataUnit = AnalysisUnit.Percent.ToString();
            model.ContextLegendTitle = "Racial-Ethnic Minoritized Population (%)";

            await SetAnalysisMetadata(model, spec.DataType);

            if (model.Records != null)
            {
                foreach (var record in model.Records)
                    record.EthnicOriginData = (await _cohortAnalysisRepository.GetEthnicOriginData(e => e.Geoid == record.TractId)).FirstOrDefault();
            }

            StyleFeatures(features, contextDataIndex, model.ContextDataBreaks, spec.ShapeType, CONTEXT_PREFIX, true);
        }

        protected async Task SummaizeMinoritizedPopulationData(AnalysisViewModel model, List<GeoCodedAddress>? records)
        {
            model.Summarization = await _summarizationService.SummarizeRaceEthnicity(records, model.StudyAreaCounties, SUPPORTED_VINTAGE, model.StudyAreaTracts, (ShapeType)model.Geography);
            model.SummarizationColumns = _summarizationService.GetColumns(model.Demographics);
        }

        protected async Task<FeatureRefreshResponse> SetLowIncomeData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetLowIncomeData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SetLowIncomeData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.LowIncome;
            var contextDataIndex = $"{CONTEXT_PREFIX}:{spec.ShapeType}:{spec.DataType}:{DerivationType.SimpleNormalization}";
            var countIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:CohortCount";

            ApplyDataFilter(model, spec, features);

            features = await GetNormalizedShapes(spec, features.ToList(), "PovertyBelow200Percent", "TotalPovertyStatusDetermined", false);
            model.ContextDataBreaks = _breaksService.GetUniformQuintileDataBreaks<double>(features, contextDataIndex, countIndex, 6, true, true);
            model.ContextDataUnit = AnalysisUnit.Percent.ToString();
            model.ContextLegendTitle = "Population with Low Income (%)";

            await SetAnalysisMetadata(model, spec.DataType);

            if (model.Records != null)
            {
                foreach (var record in model.Records)
                    record.LowIncomeData = (await _cohortAnalysisRepository.GetLowIncomeData(e => e.Geoid == record.TractId)).FirstOrDefault();
            }

            StyleFeatures(features, contextDataIndex, model.ContextDataBreaks, spec.ShapeType, CONTEXT_PREFIX, true);

        }

        protected async Task SummaizeLowIncomeData(AnalysisViewModel model, List<GeoCodedAddress>? records)
        {
            model.Summarization = await _summarizationService.SummarizeLowIncome(records, model.StudyAreaCounties, SUPPORTED_VINTAGE, model.StudyAreaTracts, (ShapeType)model.Geography);
            model.SummarizationColumns = _summarizationService.GetColumns(model.Demographics);
        }

        protected async Task<FeatureRefreshResponse> SetPovertyStatusData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetPovertyStatusData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SetPovertyStatusData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.PovertyStatus;
            var contextDataIndex = $"{CONTEXT_PREFIX}:{spec.ShapeType}:{spec.DataType}:{DerivationType.SimpleNormalization}";
            var countIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:CohortCount";

            ApplyDataFilter(model, spec, features);

            features = await GetNormalizedShapes(spec, features.ToList(), "BelowPovertyLevel", "TotalPovertyStatusDetermined", false);
            model.ContextDataBreaks = _breaksService.GetUniformQuintileDataBreaks<double>(features, contextDataIndex, countIndex, 6, true, true);
            model.ContextDataUnit = AnalysisUnit.Percent.ToString();
            model.ContextLegendTitle = "Population Below Poverty Level (%)";

            await SetAnalysisMetadata(model, spec.DataType);

            StyleFeatures(features, contextDataIndex, model.ContextDataBreaks, spec.ShapeType, CONTEXT_PREFIX, true);
        }

        protected async Task SummaizePovertyStatusData(AnalysisViewModel model, List<GeoCodedAddress>? records)
        {
            model.Summarization = await _summarizationService.SummarizePovertyStatus(records, model.StudyAreaCounties, SUPPORTED_VINTAGE, model.StudyAreaTracts, (ShapeType)model.Geography);
            model.SummarizationColumns = _summarizationService.GetColumns(model.Demographics);
        }

        protected async Task<FeatureRefreshResponse> SetRuralStatusData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetRuralStatusData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SetRuralStatusData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.RuralStatus;
            var contextDataIndex = $"{CONTEXT_PREFIX}:{spec.ShapeType}:{spec.DataType}:{DerivationType.SimpleNormalization}";
            var countIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:CohortCount";
            var shapesToDecorate = features.ToList().Where(s => s.Attributes.Exists(countIndex) && s.Attributes[countIndex] as double? > 0).ToList();

            var rawDataShapeResponse = await _dataDecorationService.GetDataDecoratedShapes(new DataDecorationRequest()
            {
                Shapes = shapesToDecorate,
                ShapeType = spec.ShapeType,
                DataType = spec.DataType,
                TargetPrefix = CONTEXT_PREFIX,
                Vintage = 2021
            });

            await SetAnalysisMetadata(model, spec.DataType);

            model.ContextDataBreaks = new List<double> { 0.00, 2.00, 4.00, 6.00, 8.00, 10.00 };
            model.ContextDataUnit = AnalysisUnit.None.ToString();
            model.ContextLegendTitle = "RUCA Codes";
            StyleFeatures(features, contextDataIndex, model.ContextDataBreaks, spec.ShapeType, CONTEXT_PREFIX, false);
        }

        protected async Task<FeatureRefreshResponse> SetTotalPopulationData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetTotalPopulationData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SetTotalPopulationData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.TotalPopulation;
            var cohortDataIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:{spec.DataType}:{DerivationType.SimpleNormalization}";
            var countIndex = $"{COHORT_PREFIX}:{spec.ShapeType}:CohortCount";

            features = await GetTotalPopulationShapes(spec, features.ToList());
            await SetAnalysisMetadata(model, spec.DataType);

            model.CohortDataBreaks = _breaksService.GetUniformQuintileDataBreaks<double>(features, cohortDataIndex, countIndex, 6, true, false);
            model.CohortDataUnit = AnalysisUnit.Percent.ToString();
            model.CohortLegendTitle = "Cohort Members per the Total Population (%)";
            StyleFeatures(features, cohortDataIndex, model.CohortDataBreaks, spec.ShapeType, COHORT_PREFIX, true);

            model.CohortAltDataBreaks = _breaksService.GetUniformQuintileDataBreaks<double>(features, countIndex, countIndex, 0, false, false);
            model.CohortAltDataUnit = AnalysisUnit.None.ToString();
            model.CohortAltLegendTitle = "Cohort Count";
            StyleFeatures(features, countIndex, model.CohortAltDataBreaks, spec.ShapeType, COHORT_PREFIX, false, 0, true);
        }

        /// <summary>
        /// Get the normalized ethnic origin data and derivations to support the demographic display for 
        /// "Percent Minoritized Population"
        /// </summary>
        /// <param name="shapeSpec"></param>
        /// <param name="shapes"></param>
        /// <returns></returns>
        protected async Task<FeatureCollection> GetNormalizedShapes(ShapeDataSpecification shapeSpec, List<IFeature> shapes, string metric, string normalizeBy, bool isInverse)
        {
            var rawDataShapeResponse = await _dataDecorationService.GetDataDecoratedShapes(new DataDecorationRequest()
            {
                Shapes = shapes,
                ShapeType = shapeSpec.ShapeType,
                DataType = shapeSpec.DataType,
                TargetPrefix = CONTEXT_PREFIX,
                Vintage = 2021
            });

            var normalizedFeatures = await _dataDecorationService.GetDataDerivedShapes(new DataDerivationRequest()
            {
                DerivationType = isInverse ? DerivationType.InverseNormalization : DerivationType.SimpleNormalization,
                ShapeDataSpecification = shapeSpec,
                Shapes = rawDataShapeResponse.DecoratedShapes,
                OperandTags = new()
                            {
                                { OperandRole.Numerator, $"{CONTEXT_PREFIX}:{shapeSpec.ShapeType}:{metric}"},
                                { OperandRole.Denominator, $"{CONTEXT_PREFIX}:{shapeSpec.ShapeType}:{normalizeBy}"}
                            },
                TargetPrefix = CONTEXT_PREFIX
            });

            var features = new FeatureCollection();
            normalizedFeatures.DecoratedShapes.ForEach(item => features.Add(item));

            return features;
        }

        /// <summary>
        /// Get the total population and derivations to support the display for "Cohort Total Population Percent" 
        /// </summary>
        /// <param name="shapeSpec"></param>
        /// <param name="shapes"></param>
        /// <returns></returns>
        protected async Task<FeatureCollection> GetTotalPopulationShapes(ShapeDataSpecification shapeSpec, List<IFeature> shapes)
        {
            var rawDataShapeResponse = await _dataDecorationService.GetDataDecoratedShapes(new DataDecorationRequest()
            {
                Shapes = shapes,
                ShapeType = shapeSpec.ShapeType,
                DataType = shapeSpec.DataType,
                TargetPrefix = COHORT_PREFIX,
                Vintage = 2021
            });

            var normalizedFeatures = await _dataDecorationService.GetDataDerivedShapes(new DataDerivationRequest()
            {
                DerivationType = DerivationType.SimpleNormalization,
                ShapeDataSpecification = shapeSpec,
                Shapes = rawDataShapeResponse.DecoratedShapes,
                OperandTags = new()
                            {
                                { OperandRole.Numerator, $"{COHORT_PREFIX}:{shapeSpec.ShapeType}:CohortCount"},
                                { OperandRole.Denominator, $"{COHORT_PREFIX}:{shapeSpec.ShapeType}:TotalPopulation"}
                            },
                TargetPrefix = COHORT_PREFIX
            });

            var features = new FeatureCollection();
            normalizedFeatures.DecoratedShapes.ForEach(item => features.Add(item));
            return features;
        }

        protected async Task<FeatureCollection> GetShapeLayer(IEnumerable<GeoCodedAddress> records, ShapeType type)
        {
            var features = new FeatureCollection();

            switch (type)
            {
                case ShapeType.State:
                    features = await _cohortAnalysisRepository.GetStateGeometries();
                    break;
                case ShapeType.County:
                    features = await _cohortAnalysisRepository.GetCountyGeometries();
                    break;
                case ShapeType.CensusTract:
                    features = await _cohortAnalysisRepository.GetTractGeometries();
                    break;
                case ShapeType.Address:
                    records.Select(record => new Feature()
                    {
                        Attributes = new AttributesTable(),
                        Geometry = new Point(record.Lon, record.Lat)
                    }).ToList().ForEach(features.Add);
                    return features;
            }

            foreach (var feature in features)
            {
                var geoId = feature.Attributes["Geoid"] as string;
                var intersectingPoints = records.Where(record => feature.Geometry.Contains(new Point(record.Lon, record.Lat)));
                feature.Attributes.Add($"{COHORT_PREFIX}:{type}:CohortCount", (double)intersectingPoints.Count());
            }

            return features;
        }

        protected async Task SetAnalysisMetadata(AnalysisViewModel model, ShapeDataType selectedDataType)
        {
            var availableSpecs = await _dataDecorationService.GetAvailableShapeDataSpecfications();
            var spec = availableSpecs.Where(s => s.DataType.Equals(selectedDataType)).FirstOrDefault();

            if (spec != null)
            {
                if (selectedDataType == ShapeDataType.TotalPopulation)
                {
                    model.CohortAnalysisMetadata.DataSource = spec.DataSource;
                    model.CohortAnalysisMetadata.Vintage = spec.Vintage == null ? "" : spec.Vintage.ToString();
                }
                else
                {
                    model.ContextAnalysisMetadata.DataSource = spec.DataSource;
                    model.ContextAnalysisMetadata.Vintage = spec.Vintage == null ? "" : spec.Vintage.ToString();
                }
            }
        }
        /// <summary>
        /// Assign Default colors to features based on index value. 
        /// </summary>
        /// <param name="features"></param>
        /// <param name="attribute"></param>
        /// <param name="breaks"></param>
        /// <param name="type"></param>
        /// <param name="prefix"></param>
        /// <param name="percent"></param>
        /// <param name="precision"></param>
        /// <param name="cohortAlt"></param>
        protected void StyleFeatures(FeatureCollection features, string attribute, List<double> breaks, ShapeType type,
                           string prefix = "", bool percent = false, int precision = 6, bool cohortAlt = false)
        {
            var index = "Color";
            if (!string.IsNullOrEmpty(prefix))
            {
                index = $"{prefix}:Color";
            }

            if (cohortAlt)
            {
                index = index + ":Alt";
            }
            var metaIndex = $"{index}:Index";

            foreach (var feature in features)
            {
                if (!feature.Attributes.Exists("BorderWidth"))
                {
                    if (type == ShapeType.State)
                    {
                        feature.Attributes.Add("BorderWidth", 3);
                        feature.Attributes.Add("BorderColor", "#000000");
                    }
                    else
                    {
                        feature.Attributes.Add("BorderWidth", 1);
                        feature.Attributes.Add("BorderColor", "#888888");
                    }
                }

                if (!feature.Attributes.Exists(attribute))
                {
                    feature.Attributes.Add(index, "#FFFFFF");
                    continue;
                }

                var stringData = feature.Attributes[attribute].ToString();

                if (string.IsNullOrEmpty(stringData) || stringData.Equals("NA") || stringData.Equals("0"))
                {
                    feature.Attributes.Add(index, "#FFFFFF");
                    continue;
                }

                if (attribute.Contains("COILevelNational"))
                {
                    if (stringData == CoiLevel.VeryLow.ToString())
                    {
                        feature.Attributes.Add(index, "#89cff1");
                        feature.Attributes.Add(metaIndex, 0);
                    }
                    else if (stringData == CoiLevel.Low.ToString())
                    {
                        feature.Attributes.Add(index, "#6eb1d6");
                        feature.Attributes.Add(metaIndex, 1);
                    }
                    else if (stringData == CoiLevel.Moderate.ToString())
                    {
                        feature.Attributes.Add(index, "#5293bb");
                        feature.Attributes.Add(metaIndex, 2);
                    }
                    else if (stringData == CoiLevel.High.ToString())
                    {
                        feature.Attributes.Add(index, "#3776a1");
                        feature.Attributes.Add(metaIndex, 3);
                    }
                    else if (stringData == CoiLevel.VeryHigh.ToString())
                    {
                        feature.Attributes.Add(index, "#003a6b");
                        feature.Attributes.Add(metaIndex, 4);
                    }
                    else
                        feature.Attributes.Add(index, "#888888");
                }
                else
                {
                    double data = double.Parse(stringData);
                    data = double.Round(percent ? data * 100 : data, precision);
                    if (data == null || breaks.Count < 6 || data < breaks.First())
                        feature.Attributes.Add(index, "#888888");
                    else if (data < breaks[1])
                    {
                        feature.Attributes.Add(index, "#89cff1");
                        feature.Attributes.Add(metaIndex, 0);
                    }
                    else if (data < breaks[2])
                    {
                        feature.Attributes.Add(index, "#6eb1d6");
                        feature.Attributes.Add(metaIndex, 1);
                    }
                    else if (data < breaks[3])
                    {
                        feature.Attributes.Add(index, "#5293bb");
                        feature.Attributes.Add(metaIndex, 2);
                    }
                    else if (data < breaks[4])
                    {
                        feature.Attributes.Add(index, "#3776a1");
                        feature.Attributes.Add(metaIndex, 3);
                    }
                    else if (data <= breaks[5])
                    {
                        feature.Attributes.Add(index, "#003a6b");
                        feature.Attributes.Add(metaIndex, 4);
                    }
                    else
                        feature.Attributes.Add(index, "#888888");
                }
            }
        }

        private void ApplyDataFilter(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            foreach (var feature in features)
            {
                var geoId = feature.Attributes["Geoid"] as string;
                if (spec.ShapeType == ShapeType.County && !model.StudyAreaCounties.Contains(geoId))
                    feature.Attributes.Add("Ignore", true);
                else if (spec.ShapeType == ShapeType.CensusTract && !model.StudyAreaTracts.Contains(geoId))
                    feature.Attributes.Add("Ignore", true);
            }
        }

        /// <summary>
        /// Decorate shapes with COI attributes.
        /// </summary>
        /// <param name="shapeSpec"></param>
        /// <param name="shapes"></param>
        /// <returns>Features with COI attributes.</returns>
        protected async Task<FeatureCollection> GetShapes(ShapeDataSpecification shapeSpec, List<IFeature> shapes)
        {
            var rawDataShapeResponse = await _dataDecorationService.GetDataDecoratedShapes(new DataDecorationRequest()
            {
                Shapes = shapes,
                ShapeType = shapeSpec.ShapeType,
                DataType = shapeSpec.DataType,
                TargetPrefix = CONTEXT_PREFIX,
                Vintage = 2020
            });

            var features = new FeatureCollection();
            rawDataShapeResponse.DecoratedShapes.ForEach(item => features.Add(item));

            return features;
        }
        protected async Task SetChildOpportunityIndexData(AnalysisViewModel model, ShapeDataSpecification spec, FeatureCollection features)
        {
            spec.DataType = ShapeDataType.COI;
            var contextDataIndex = $"{CONTEXT_PREFIX}:{spec.ShapeType}:COILevelNational";

            ApplyDataFilter(model, spec, features);            

            features = await GetShapes(spec, features.ToList());

            await SetAnalysisMetadata(model, spec.DataType);

            if (model.Records != null)
            {
                foreach (var record in model.Records)
                    record.ChildOpportunityIndexData = (await _cohortAnalysisRepository.GetChildOpportunityIndexData(e => e.Geoid == record.TractId)).FirstOrDefault();
            }

            model.ContextDataBreaks = Enumerable.Range(0, Enum.GetValues(typeof(CoiLevel)).Length).Select(i => (double)i).ToList();
            model.ContextDataUnit = AnalysisUnit.None.ToString();
            model.ContextLegendTitle = "Child Opportunity Index (Nationally Normed)";

            StyleFeatures(features, contextDataIndex, model.ContextDataBreaks, spec.ShapeType, CONTEXT_PREFIX, false);
        }

        protected async Task<FeatureRefreshResponse> SetChildOpportunityIndexData(FeatureRefreshRequest model, ShapeDataSpecification spec, FeatureCollection features)
        {
            var transferModel = AnalysisViewModel.ConvertFromRefreshRequest(model);
            await SetChildOpportunityIndexData(transferModel, spec, features);

            return AnalysisViewModel.ConvertToRefreshResponse(transferModel, model);
        }

        protected async Task SummarizeChildOpportunityIndexData(AnalysisViewModel model, List<GeoCodedAddress>? records)
        {
            model.Summarization = await _summarizationService.SummarizeChildOpportunityIndex(records, "2020", model.StudyAreaTracts);
            model.SummarizationColumns = _summarizationService.GetColumns(model.Demographics);
        }

    }
}
