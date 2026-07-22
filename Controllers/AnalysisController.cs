using CohortTool.Core.Models.Decoration;
using CohortTool.Core.Models.Entities;
using CohortTool.Core.Models.Entities.Enumerations;
using CohortTool.Core.Models.Geocode;
using CohortTool.Core.Services.Decoration;
using CohortTool.Core.Services.Metadata;
using CohortTool.Core.Services.State;
using CohortTool.Core.Services.Summarization;
using CohortTool.Data.Repositories;
using CohortTool.Models;
using CohortTool.Utilities;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.Extensions.Options;
using NetTopologySuite.Features;
using NetTopologySuite.Geometries;
using Newtonsoft.Json;
using SCALE.Models.Clients;
using SCALE.Models.Services;
using SCALE.Resources;

namespace CohortTool.Controllers
{
    public class AnalysisController : StatefulAnalysisController
    {
        private readonly ICohortAnalysisRepository _cohortAnalysisRepository;
        private readonly IMetadataService _metadataService;
        private readonly ISessionService _sessionService;
        private ILogger<AnalysisController> _logger;
        private readonly IValidator<AnalysisViewModel> _validator;
        private readonly GeoMarkerClient _geoMarkerClient;
        private readonly ScreenSizeSettings _screenSizeSettings;
        public List<GeoCodedAddress>? Records { get; set; }
        public string RecordsFileName { get; set; } = string.Empty;
        public AnalysisController(IDataDecorationService dataDecorationService,
                                  ICohortAnalysisRepository cohortAnalysisRepository,
                                  ISummarizationService summarizationService,
                                  IDataBreaksService breaksService,
                                  IValidator<AnalysisViewModel> validator,
                                  IUserStateService userStateService,
                                  IMetadataService metadataService,
                                  ISessionService sessionService,
                                  IOptions<ScreenSizeSettings> screenSizeSettings,
                                  ILogger<AnalysisController> logger,
                                  GeoMarkerClient geoMarkerClient, ITokenManagementService tokenManagementService) : base(dataDecorationService, cohortAnalysisRepository, breaksService, summarizationService, userStateService, validator, logger, tokenManagementService)
        {
            _cohortAnalysisRepository = cohortAnalysisRepository;
            _metadataService = metadataService;
            _validator = validator;
            _geoMarkerClient = geoMarkerClient;
            _sessionService = sessionService;
            _screenSizeSettings = screenSizeSettings.Value;
            _logger = logger;
        }

        /// <summary>
        /// Initialize a new analysis session, or load an existing analysis session if an id is provided.
        /// </summary>
        /// <param name="id">Unique Id for a saved analysis (may be null)</param>
        /// <returns></returns>
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> Index(Guid? id)
        {
            var model = _sessionService.GetSession<AnalysisViewModel>(HttpContext, "AnalysisViewModel", GetLoggedInUserGuid());
            if (model != null && id == null)
                return await Index(model);
            model = new()
            {
                Success = true,
                AlertMessage = "",
                FileErrorMessage = "",
                Geography = ShapeType.County
            };
            SetRecommendedScreenSize(model);

            try
            {
                await LoadUserState(model, id?.ToString());

                // Do not process the analysis if the user saved without uploading any content.
                if (id != null && id != Guid.Empty && model.WorkflowStep > WorkflowStep.NewAnalysis)
                {
                    return await Index(model, isLoad: true);
                }

                await SetGeoMarkerRequests(model);
                SetUploadOptions(model);
            }
            catch (Exception ex)
            {
                model.Success = false;
                model.AlertMessage = "An unexpected error has occurred.";
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
            }

            if (!string.IsNullOrEmpty(TempData["FileContentError"]?.ToString()))
            {
                var errorMessage = TempData["FileContentError"]?.ToString();
                ModelState.AddModelError("File", errorMessage);
                model.Success = false;
                model.AlertMessage = errorMessage;
                return View("Index", model);
            }

            ModelState.SetModelValue("SelectedDataSource", ValueProviderResult.None);

            await UpdateAnalysesProcessed(model);

            return View(model);
        }

        /// <summary>
        /// Process an analysis submission. Retrieve features annotated with data and styles based on the bound AnalysisViewModel representing the users current state and form selections. 
        /// </summary>
        /// <param name="model">The current model containing UI state and form data (must not be null)</param>
        /// <returns></returns>
        [HttpPost]
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> Index(AnalysisViewModel model, bool isLoad = false)
        {
            try
            {
                TempData.Remove("FileContentError");
                _sessionService.SetSession(model, HttpContext, "AnalysisViewModel", GetLoggedInUserGuid());

                // Get session data
                if (TempData["Records"] != null)
                    Records = JsonConvert.DeserializeObject<List<GeoCodedAddress>?>(TempData["Records"] as string);
                if (TempData["RecordsFileName"] != null)
                    RecordsFileName = TempData["RecordsFileName"] as string;

                await SetGeoMarkerRequests(model);

                if (!string.IsNullOrEmpty(model.SelectedDataSource) &&
                    model.SelectedDataSource != "Manual_File_Upload" &&
                    model.SelectedDataSource != "Current_File")
                {
                    model.File = await GetGeoMarkerFile(model);
                    if (model.File == null)
                    {
                        model.Success = false;
                        model.AlertMessage = "A validation error has occurred.";
                        model.FileErrorMessage = "The GeoMarker file has been removed";
                        SetUploadOptions(model);
                        return View("Index", model);
                    }
                }

                // Validate new file if present
                if (model.File != null)
                {
                    AnalysisViewModel resetModel = new();
                    var validateSchemaResult = await _validator.ValidateAsync(model, options => options.IncludeRuleSets("Base"));
                    if (!validateSchemaResult.IsValid)
                    {
                        ClearTempData();
                        validateSchemaResult.AddToModelState(ModelState);
                        resetModel.Success = false;
                        resetModel.AlertMessage = "A validation error has occurred.";
                        SetUploadOptions(resetModel);
                        await LoadSaveModalContent(resetModel);
                        await SetGeoMarkerRequests(resetModel);
                        return View("Index", resetModel);
                    }

                    var validateResults = await ValidateUserState(model);
                    if (!string.IsNullOrEmpty(validateResults))
                    {
                        ClearTempData();
                        resetModel.FileMetaData = model.FileMetaData;
                        ModelState.AddModelError("File", validateResults);
                        resetModel.Success = false;
                        resetModel.AlertMessage = validateResults;
                        SetUploadOptions(resetModel);
                        await LoadSaveModalContent(resetModel);
                        await SetGeoMarkerRequests(resetModel);
                        return View("Index", resetModel);
                    }

                    await SaveFile(model.File, $"temp/{GetLoggedInUserGuid()}");
                    Records = model.FileMetaData.ValidRecords;
                    RecordsFileName = model.File.FileName;
                    UpdateTempData(model);
                    SetUploadOptions(model);
                    model.FileErrorMessage = "";
                }
                else if (Records == null)
                {
                    model.Success = false;
                    model.AlertMessage = "A validation error has occurred.";
                    model.FileErrorMessage = "The file is required";
                    SetUploadOptions(model);
                }
                else
                {
                    SetUploadOptions(model);
                }

                if (Records != null && Records.Count > 0)
                {
                    if (model.FileMetaData == null)
                        model.FileMetaData = new() { ValidRecords = Records };

                    var stateFeatures = await GetShapeLayer(Records, ShapeType.State);
                    model.StateFeatureCollection = FeatureSerializer.SerializeFeatures(stateFeatures);

                    var addressLayer = await GetShapeLayer(Records, ShapeType.Address);
                    model.AddressFeatureCollection = FeatureSerializer.SerializeFeatures(addressLayer);

                    model.Records = Records;
                    model.RecordsFileName = RecordsFileName;

                    await SetGeoIDsToRecords(Records);

                    if (model.Geography != null)
                    {
                        var featuresToDecorate = await GetShapeLayer(Records, (ShapeType)model.Geography);
                        var shapeSpec = new ShapeDataSpecification()
                        {
                            ShapeType = (ShapeType)model.Geography
                        };

                        switch (model.Demographics)
                        {
                            case "Percent Minoritized Population":
                                var validateSchemaResult = await _validator.ValidateAsync(model, options => options.IncludeRuleSets("RaceEthnicity"));
                                if (!validateSchemaResult.IsValid)
                                {
                                    ModelState.AddModelError("File", validateSchemaResult.Errors.First().ErrorMessage);
                                    model.Success = false;
                                    model.AlertMessage = "A validation error has occurred.";
                                    return View("Index", model);
                                }
                                await SetMinoritizedPopulationData(model, shapeSpec, featuresToDecorate);
                                await SummaizeMinoritizedPopulationData(model, Records);
                                break;
                            case "Low Income Status":
                                await SetLowIncomeData(model, shapeSpec, featuresToDecorate);
                                await SummaizeLowIncomeData(model, Records);
                                break;
                            case "Child Opportunity Index":
                                if (shapeSpec.ShapeType.Equals(ShapeType.CensusTract))
                                {
                                    await SetChildOpportunityIndexData(model, shapeSpec, featuresToDecorate);
                                    await SummarizeChildOpportunityIndexData(model, Records);
                                }
                                else
                                {
                                    ModelState.AddModelError("Demographics", "Child Opportunity Index is only available for census tracts.");
                                    model.Success = false;
                                    model.AlertMessage = "A validation error has occurred.";
                                    return View("Index", model);
                                }
                                break;
                            case "Poverty Status":
                                await SetPovertyStatusData(model, shapeSpec, featuresToDecorate);
                                await SummaizePovertyStatusData(model, Records);
                                break;
                            case "Rural Status":
                                if (shapeSpec.ShapeType.Equals(ShapeType.CensusTract))
                                {
                                    await SetRuralStatusData(model, shapeSpec, featuresToDecorate);
                                }
                                else
                                {
                                    ModelState.AddModelError("Demographics", "Rural Status is only available for census tracts.");
                                    model.Success = false;
                                    model.AlertMessage = "A validation error has occurred.";
                                    return View("Index", model);
                                }
                                break;
                            default:
                                StyleFeatures(featuresToDecorate, "Other", new(), shapeSpec.ShapeType, "Context");
                                break;
                        }

                        await SetTotalPopulationData(model, shapeSpec, featuresToDecorate);

                        switch (model.Geography)
                        {
                            case ShapeType.County:
                                model.CountyFeatureCollection = FeatureSerializer.SerializeFeatures(featuresToDecorate);
                                break;
                            case ShapeType.CensusTract:
                                model.CensusTractFeatureCollection = FeatureSerializer.SerializeFeatures(featuresToDecorate);
                                break;
                        }
                    }

                    if (model.Geography == null && model.WorkflowStep == WorkflowStep.GeographyInput &&
                        (model.LastUpdatedWorkflowStep == null || model.LastUpdatedWorkflowStep >= WorkflowStep.GeographyInput))
                    {
                        ModelState.AddModelError("Geography", "Geography selection is required to continue.");
                        model.Success = false;
                        model.AlertMessage = "A validation error has occurred.";
                        return View("Index", model);
                    }

                    if ((model.StudyAreaCounties.Count == 0 && model.StudyAreaTracts.Count == 0) && model.WorkflowStep >= WorkflowStep.StudyAreaSelection &&
                        (model.LastUpdatedWorkflowStep == null || model.LastUpdatedWorkflowStep >= WorkflowStep.StudyAreaSelection))
                    {
                        ModelState.AddModelError("StudyAreaCounties", "Select at least one geography");
                        model.Success = false;
                        model.AlertMessage = "A validation error has occurred.";
                        return View("Index", model);
                    }

                    if (model.Demographics == null && model.WorkflowStep == WorkflowStep.AnalysisTypeInput &&
                        (model.LastUpdatedWorkflowStep == null || model.LastUpdatedWorkflowStep >= WorkflowStep.AnalysisTypeInput))
                    {
                        ModelState.AddModelError("Demographics", "Analysis type selection is required to continue.");
                        model.Success = false;
                        model.AlertMessage = "A validation error has occurred.";
                        return View("Index", model);
                    }

                    model.Success = true;
                    model.AlertMessage = "Success.";
                }
            }
            catch (Exception ex)
            {
                model.Success = false;
                model.AlertMessage = "An unexpected error has occurred.";
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
            }
            finally
            {
                await LoadSaveModalContent(model);
                await SetWorkflowStep(model, isLoad);
                if (model.WorkflowStep >= WorkflowStep.StudyAreaSelection)
                {
                    await SetStudyAreaOptions(model);

                    if (model.StudyAreaStates.Count == 0 &&
                        model.StudyAreaCounties.Count == 0 &&
                        model.StudyAreaTracts.Count == 0)
                    {
                        await SetDefaultGeoIDs(model);
                    }
                }
                TempData.Keep();
                ModelState.SetModelValue("SelectedDataSource", ValueProviderResult.None);
                await UpdateAnalysesProcessed(model, isLoad);
                SetRecommendedScreenSize(model);
            }

            return View("Index", model);
        }

        /// <summary>
        /// Initialize a new analysis by clearing all TempData and re-directing to the index to initialize the page with a new AnalysisViewModel
        /// </summary>
        /// <returns></returns>
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public IActionResult NewAnalysis()
        {
            TempData.Clear();
            HttpContext.Session.SetString("AnalysisViewModel", string.Empty);
            return RedirectToAction("Index");
        }

        private async Task SetWorkflowStep(AnalysisViewModel model, bool isLoad)
        {
            var prevStep = model.WorkflowStep;
            if (Records != null && Records.Count > 0)
            {
                model.WorkflowStep = WorkflowStep.GeographyInput;
            }

            if (model.Geography != null)
            {
                model.WorkflowStep = WorkflowStep.StudyAreaSelection;
            }

            if ((model.StudyAreaCounties.Count > 0 || model.StudyAreaTracts.Count > 0 || prevStep == WorkflowStep.AnalysisTypeInput)
                && prevStep != WorkflowStep.GeographyInput)
            {
                model.WorkflowStep = WorkflowStep.AnalysisTypeInput;
            }

            if (!string.IsNullOrEmpty(model.Demographics))
            {
                model.WorkflowStep = WorkflowStep.FinalAnalysis;
                if (!isLoad)
                {
                    model.ShowContextMap = true;
                }
            }
        }

        private async Task SetGeoIDsToRecords(IEnumerable<GeoCodedAddress> records)
        {
            var countyFeatures = await _cohortAnalysisRepository.GetCountyGeometries(c => STATES.Keys.Contains(c.State));
            foreach (var feature in countyFeatures)
            {
                var geoId = feature.Attributes["Geoid"] as string;
                var countyName = feature.Attributes["Name"] as string;
                var stateName = STATES[feature.Attributes["State"] as string];
                var intersectingPoints = records.Where(record => feature.Geometry.Contains(new Point(record.Lon, record.Lat)));
                foreach (var record in intersectingPoints)
                {
                    record.CountyId = geoId;
                    record.CountyName = countyName;
                    record.StateName = stateName;
                }
            }
            var tractFeatures = await _cohortAnalysisRepository.GetTractGeometries(c => STATES.Keys.Contains(c.State));
            foreach (var feature in tractFeatures)
            {
                var geoId = feature.Attributes["Geoid"] as string;
                var tractName = feature.Attributes["Name"] as string;
                var intersectingPoints = records.Where(record => feature.Geometry.Contains(new Point(record.Lon, record.Lat)));
                foreach (var record in intersectingPoints)
                {
                    record.TractId = geoId;
                    record.TractName = tractName;
                }
            }
        }
        private async Task SetDefaultGeoIDs(AnalysisViewModel model)
        {
            foreach (string stateGeoId in STATES.Keys)
                model.StudyAreaStates.Add(stateGeoId);

            var countyFeatures = await _cohortAnalysisRepository.GetCountyGeometries(c => STATES.Keys.Contains(c.State));
            foreach (var feature in countyFeatures)
            {
                var countyGeoId = feature.Attributes["Geoid"] as string;
                model.StudyAreaCounties.Add(countyGeoId);
            }
            var tractFeatures = await _cohortAnalysisRepository.GetTractGeometries(c => STATES.Keys.Contains(c.State));
            foreach (var feature in tractFeatures)
            {
                var tractGeoId = feature.Attributes["Geoid"] as string;
                model.StudyAreaTracts.Add(tractGeoId);
            }
        }
        private async Task SetStudyAreaOptions(AnalysisViewModel model)
        {
            var stateCountyTract = new Dictionary<Feature, Dictionary<Feature, FeatureCollection>>();
            var states = await _cohortAnalysisRepository.GetStateGeometries();
            foreach (var state in states)
            {
                FeatureCollection counties = await _cohortAnalysisRepository.GetCountyGeometries(c => c.State == state.Attributes["Geoid"].ToString());


                var countyTracts = new Dictionary<Feature, FeatureCollection>();

                foreach (var countyFeature in counties)
                {
                    FeatureCollection tracts = await _cohortAnalysisRepository.GetTractGeometries(c => c.Geoid.StartsWith(countyFeature.Attributes["Geoid"].ToString()));
                    countyTracts.Add((Feature)countyFeature, tracts);
                }
                stateCountyTract.Add((Feature)state, countyTracts);
            }
            model.StudyAreaOptions = stateCountyTract;
        }

        private void SetUploadOptions(AnalysisViewModel model)
        {
            model.DataSourceOptions.Add(new DataSourceOption { Display = "New File Upload", Value = "Manual_File_Upload" });

            if (RecordsFileName != null && Records != null && (model.SelectedDataSource == "Manual_File_Upload" || model.SelectedDataSource == "Current_File"))
            {
                var selectedFile = new DataSourceOption()
                {
                    Display = $"Current File: {RecordsFileName}",
                    Value = $"Current_File"
                };

                model.DataSourceOptions.Add(selectedFile);
                model.SelectedDataSource = selectedFile.Value;
            }
        }

        private async Task SetGeoMarkerRequests(AnalysisViewModel model)
        {
            try
            {
                if (UserInRole("GeoMarker") || UserInRole("Admin"))
                {
                    string email = GetLoggedInUserName();

                    if (email != null)
                    {
                        var accessToken = await GetAccessToken();
                        if (!string.IsNullOrWhiteSpace(accessToken))
                        {
                            _geoMarkerClient.SetBearerToken(accessToken);
                            var requests = await _geoMarkerClient.GetGeoMarkerRequestsAsync(email);

                            if (requests != null && requests.Any())
                            {
                                foreach (var item in requests)
                                {
                                    model.DataSourceOptions.Add(new DataSourceOption
                                    {
                                        Display = $"{item.InputFileName} ({item.UploadDateTime.ToString("yyyy-MM-dd HH:mm")})",
                                        Value = item.Guid
                                    });
                                }
                            }
                        }
                        else
                        {
                            _logger.LogWarning("GeoMarker integration not supported. Access token was empty");
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "An error has occurred while requesting GeoMarker User Requests API - error:" + ex.Message);
            }
        }

        private void SetRecommendedScreenSize(AnalysisViewModel model)
        {
            model.RecommendedHeight = _screenSizeSettings.RecommendedHeight;
            model.RecommendedWidth = _screenSizeSettings.RecommendedWidth;
        }

        private async Task<IFormFile?> GetGeoMarkerFile(AnalysisViewModel model)
        {
            _geoMarkerClient.SetBearerToken(await GetAccessToken());
            var degaussRequest = new DeGaussAsyncRequest();
            degaussRequest.Guid = model.SelectedDataSource;
            var response = await _geoMarkerClient.GetGeocodesResultAsync(degaussRequest);


            if (response == null)
                return null;

            var request = model.DataSourceOptions.Where(r => r.Value.Equals(model.SelectedDataSource)).FirstOrDefault();
            var fileName = "geocoded.csv";
            if (request != null && !string.IsNullOrEmpty(request.Display))
                fileName = request.Display.Substring(0, request.Display.IndexOf('('));

            Stream geocodedFileStream = new MemoryStream();
            try
            {
                await response.Stream.CopyToAsync(geocodedFileStream);
                geocodedFileStream.Position = 0;

                return new FormFile(geocodedFileStream, 0, geocodedFileStream.Length, null, fileName)
                {
                    Headers = new HeaderDictionary(),
                    ContentType = "text/csv"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, Messages.AnalysisController_GeoMarkerFileUploadError, ex.Message);
                geocodedFileStream.Dispose();
                throw;
            }
        }

        private async Task UpdateAnalysesProcessed(AnalysisViewModel model, bool isLoad = false)
        {
            string existingAnalysisProcessedId = "";
            bool isLoadAfterSave = false;

            if (TempData["AnalysisLoadAfterSave"] != null)
            {
                isLoadAfterSave = TempData["AnalysisLoadAfterSave"] as bool? ?? false;
            }

            if (TempData["AnalysisProcessedId"] != null)
            {
                // Update existing analysesProcessed if this was a completed analysis step or loading an analysis following a save
                // Loading an existing save consititutes a new analysesProcessed (new analysis to track)
                if (!isLoad || isLoadAfterSave)
                    existingAnalysisProcessedId = TempData["AnalysisProcessedId"]?.ToString() ?? string.Empty;
            }

            AnalysesProcessed analysesProcessed = await _metadataService.GetAnalysesProcessedById(existingAnalysisProcessedId) ?? new()
            {
                Id = Guid.NewGuid().ToString(),
                StartDateTime = DateTime.UtcNow,
                UserId = GetLoggedInUserName()
            };

            if (model.File != null)
            {
                analysesProcessed.UploadedDateTime = DateTime.UtcNow;
                analysesProcessed.FileAddresses = model.FileMetaData?.ValidRecords.Count;
            }

            if (model.Geography != null)
            {
                analysesProcessed.GeographyType = model.Geography;
                if (model.WorkflowStep > WorkflowStep.StudyAreaSelection)
                {
                    switch (model.Geography)
                    {
                        case ShapeType.CensusTract:
                            analysesProcessed.StudyAreaGeographies = model.StudyAreaTracts.Count();
                            break;
                        case ShapeType.County:
                            analysesProcessed.StudyAreaGeographies = model.StudyAreaCounties.Count();
                            break;
                        default:
                            analysesProcessed.StudyAreaGeographies = 0;
                            break;
                    }
                }
            }

            analysesProcessed.SelectedAnalysis = model.Demographics;

            if (!string.IsNullOrEmpty(model.CurrentAnalysisId))
            {
                analysesProcessed.UserStateId = model.CurrentAnalysisId;
            }

            await _metadataService.SaveAnalysesProcessed(analysesProcessed);

            TempData.Remove("AnalysisLoadAfterSave");
            TempData.Remove("AnalysisProcessedId");
            TempData.Add("AnalysisProcessedId", analysesProcessed.Id);
        }
    }
}
