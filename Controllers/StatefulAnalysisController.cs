using CohortTool.Core.Models.Entities;
using CohortTool.Core.Models.Entities.Enumerations;
using CohortTool.Core.Services.Decoration;
using CohortTool.Core.Services.State;
using CohortTool.Core.Services.Summarization;
using CohortTool.Data.Repositories;
using CohortTool.Models;
using CohortTool.Utilities;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using SCALE.Models.Services;
using SCALE.Resources;

namespace CohortTool.Controllers
{
    /// <summary>
    /// Handle userstate and tempdata
    /// </summary>
    /// <typeparam name="T"></typeparam>
    public class StatefulAnalysisController : FeatureController
    {
        private readonly IUserStateService _userStateService;
        private readonly IValidator<AnalysisViewModel> _validator;
        private ILogger<StatefulAnalysisController> _logger;

        public StatefulAnalysisController(IDataDecorationService dataDecorationService,
                                          ICohortAnalysisRepository cohortAnalysisRepository,
                                          IDataBreaksService breaksService,
                                          ISummarizationService summarizationService,
                                          IUserStateService userStateService,
                                          IValidator<AnalysisViewModel> validator,
                                          ILogger<StatefulAnalysisController> logger, ITokenManagementService tokenManagementService) : base(dataDecorationService, cohortAnalysisRepository, breaksService, summarizationService, logger, tokenManagementService)
        {
            _userStateService = userStateService;
            _validator = validator;
            _logger = logger;
        }
        /// <summary>
        /// SaveUserState endpoint will save new or existing analysis to the database. 
        /// </summary>
        /// <param name="model">
        /// Form object is mapped to AnalysisViewModel object. 
        /// </param>
        /// <returns>
        /// Json object with Success flag, errorText, userStateID and redirectUrl. 
        /// </returns>
        [HttpPost]
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> SaveUserState([FromBody] AnalysisViewModel model)
        {
            try
            {
                if (model == null)
                {
                    _logger.LogError(Messages.AnalysisController_SaveState_NullModel);
                    return Problem(Messages.AnalysisController_SaveState_NullModel, null, StatusCodes.Status400BadRequest);
                }
                else if (string.IsNullOrEmpty(model.Name))
                {
                    return Json(new { success = false, errorText = "Analysis Name is Required." });
                }
                else if (model.Name.Length > 50)
                {
                    return Json(new { success = false, errorText = "Analysis Name should not be more than 50 characters." });
                }

                var userEmail = GetLoggedInUserName();
                var existingUserStates = await _userStateService.GetUserStates(userEmail);
                existingUserStates = existingUserStates?.Where(x => x.Name.Equals(model.Name, StringComparison.InvariantCultureIgnoreCase))?.ToList();

                if (existingUserStates != null && existingUserStates.Count > 0 &&
                    (model.AnalysisAction == "NewAnalysis" || !existingUserStates.First().Id.Equals(model.CurrentAnalysisId)))
                {
                    return Json(new { success = false, errorText = "Analysis Name should be unique, please enter a different name." });
                }
                string userStateId = string.Empty;

                if (model.AnalysisAction == "NewAnalysis")
                {
                    userStateId = Guid.NewGuid().ToString();
                    var configToAdd = new UserState()
                    {
                        Id = userStateId,
                        UserId = userEmail
                    };
                    await SetUserState(configToAdd, model);
                    await _userStateService.SaveUserState(configToAdd);
                }
                else
                {
                    UserState? currentAnalysis = await _userStateService.GetUserStateById(model.CurrentAnalysisId);
                    if (currentAnalysis != null)
                    {
                        userStateId = currentAnalysis.Id;
                        await SetUserState(currentAnalysis, model);
                        await _userStateService.SaveUserState(currentAnalysis);
                    }
                }

                TempData.Remove("AnalysisLoadAfterSave");
                TempData.Add("AnalysisLoadAfterSave", true);

                var fullUrl = Url.Action("Index", "Analysis", new { id = userStateId });

                return Json(new { success = true, userStateId = userStateId, redirectUrl = fullUrl });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
                return Problem(ex.Message, null, StatusCodes.Status500InternalServerError);
            }
        }

        /// <summary>
        /// Save the users current state from the AnalysisViewModel to the database. 
        /// Store File Uploaded in the container file system. 
        /// Root Folder : /app/FileUploads
        /// User Specific File Upload Path: /app/FileUploads/{UserStateID}/{FileName} 
        /// </summary>
        /// <param name="model">Model bound from the request body JSON. (may be null if binding fails)</param>
        /// <returns>
        /// The result for the save action. (200 success, 400 if model is null, 500 if an unexpected error occurs)
        /// 1) We do not store GeoCoded File from GeoMarker.
        /// 2) Directory.CreateDirectory() : If the directory already exists, this method does not create a new directory, 
        ///                                  but it returns a DirectoryInfo object for the existing directory.
        /// </returns>
        [HttpPost]
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> SaveFile([FromForm] IFormFile file, [FromForm] string userStateId)
        {
            try
            {
                if (string.IsNullOrEmpty(userStateId))
                    return BadRequest();

                if (file != null)
                {
                    var model = new AnalysisViewModel() { File = file };

                    var validateResults = await ValidateUserState(model);
                    if (!string.IsNullOrEmpty(validateResults))
                    {
                        TempData.Remove("FileContentError");
                        TempData.Add("FileContentError", validateResults);
                        return Json(new { success = false, errorText = validateResults });
                    }
                    string filePath = await UpsertFilePath(userStateId, file.FileName);
                    using var fileStream = new FileStream(filePath, FileMode.Create);
                    await file.CopyToAsync(fileStream);
                }
                else if (TempData["AllRecords"] != null && TempData["RecordsFileName"] != null)
                {
                    string filePath = await UpsertFilePath(userStateId, TempData["RecordsFileName"] as string);
                    JsonToCsvWriter.WriteJsonToCsv(TempData["AllRecords"] as string, ",", filePath);
                    TempData.Keep();
                }

                TempData.Remove("AnalysisLoadAfterSave");
                TempData.Add("AnalysisLoadAfterSave", true);

                var fullUrl = Url.Action("Index", "Analysis", new { id = userStateId });

                return Json(new { success = true, userStateId = userStateId, redirectUrl = fullUrl });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
                return Json(new { success = false, errorText = Messages.AnalysisController_GeneralError });
            }
        }

        protected virtual async Task<string> ValidateUserState(AnalysisViewModel model)
        {
            ValidationResult fileContentResult = await _validator.ValidateAsync(model, options => options.IncludeRuleSets("FileContent"));

            if (model.File != null && model.File.ContentType != "text/csv")
            {
                return "The file must be a CSV.";
            }
            if (model.FileMetaData == null)
            {
                return "An unexpected error has occurred.";
            }
            if (model.FileMetaData.TotalRecordCount == 0)
            {
                return "There are no valid records in the file.";
            }
            if (!model.FileMetaData.FileAcceptence)
            {
                return "Error count in the file exceeds threshold for analysis.";
            }
            return string.Empty;
        }

        protected virtual async Task LoadUserState(AnalysisViewModel model, string? Id)
        {
            try
            {
                if (string.IsNullOrEmpty(GetLoggedInUserName()))
                    return;

                await LoadSaveModalContent(model);

                if (string.IsNullOrWhiteSpace(Id))
                    return;

                var existingConfig = await _userStateService.GetUserStateById(Id);

                if (existingConfig != null)
                {
                    model.SelectedDataSource = existingConfig.GeoMarkerGuid;
                    model.StudyAreaStates = existingConfig.StudyAreaStates;
                    model.StudyAreaCounties = existingConfig.StudyAreaCounties;
                    model.StudyAreaTracts = existingConfig.StudyAreaTracts;
                    model.Demographics = existingConfig.SelectedAnalysis;
                    model.Geography = existingConfig.SelectedGeography;
                    model.ShowContextMap = existingConfig.ShowContextMap;
                    model.ShowCohortDataPoints = existingConfig.ShowCohortDataPoints;
                    model.ShowCohortGeographies = existingConfig.ShowCohortGeographies;
                    model.ShowCohortGeographyData = existingConfig.ShowCohortGeographyData;
                    model.ShowCohortStateOutline = existingConfig.ShowCohortStateOutline;
                    model.ShowContextDataPoints = existingConfig.ShowContextDataPoints;
                    model.ShowContextGeographies = existingConfig.ShowContextGeographies;
                    model.ShowContextGeographyData = existingConfig.ShowContextGeographyData;
                    model.ShowContextDataPointIntersection = existingConfig.ShowContextDataPointIntersection;
                    model.ShowContextStateOutline = existingConfig.ShowContextStateOutline;
                    model.CohortStylePreferences = new StylePreferences()
                    {
                        SwatchIndex = existingConfig.CohortSwatchIndex,
                        Transparency = existingConfig.CohortTransparency,
                        Radius = existingConfig.CohortRadius,
                        Blur = existingConfig.CohortBlur,
                        Mirror = existingConfig.CohortMirror,
                        CohortAltFlag = existingConfig.CohortAltFlag,
                        Precision = existingConfig.CohortPrecision
                    };
                    model.ContextStylePreferences = new StylePreferences()
                    {
                        SwatchIndex = existingConfig.ContextSwatchIndex,
                        Transparency = existingConfig.ContextTransparency,
                        Radius = existingConfig.ContextRadius,
                        Blur = existingConfig.ContextBlur,
                        Mirror = existingConfig.ContextMirror,
                        Precision = existingConfig.ContextPrecision
                    };
                    model.WorkflowStep = existingConfig.WorkflowStep ?? WorkflowStep.AnalysisInput;

                    // When loading in an intermediate step of the workflow, treat the state as having been the preivous step, as we will
                    // process the analysis and re-increment the step if necessary. 
                    if (model.WorkflowStep != WorkflowStep.FinalAnalysis)
                        model.WorkflowStep -= 1;

                    if (!string.IsNullOrEmpty(existingConfig.FilePath))
                    {
                        var filePath = existingConfig.FilePath;
                        MemoryStream fileStream = new(System.IO.File.ReadAllBytes(filePath));
                        model.File = new FormFile(fileStream, 0, fileStream.Length, null, Path.GetFileName(filePath))
                        {
                            Headers = new HeaderDictionary(),
                            ContentType = "text/csv"
                        };
                    }
                }
                return;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
                return;
            }
        }

        protected async Task LoadSaveModalContent(AnalysisViewModel model)
        {
            var userEmail = GetLoggedInUserName();
            var analyses = await _userStateService.GetUserStates(userEmail);

            if (analyses != null)
            {
                model.Analyses.Clear();
                foreach (var analysis in analyses)
                {
                    model.Analyses.Add(analysis.Id, analysis.Name);

                    if (Request.Path.HasValue && Request.Path.Value.Contains(analysis.Id))
                    {
                        model.Name = analysis.Name;
                        model.CurrentAnalysisId = analysis.Id;
                    }

                }
            }
        }

        protected virtual async Task SetUserState(UserState state, AnalysisViewModel model)
        {
            state.GeoMarkerGuid = model.SelectedDataSource;
            state.StudyAreaStates = model.StudyAreaStates;
            state.StudyAreaCounties = model.StudyAreaCounties;
            state.StudyAreaTracts = model.StudyAreaTracts;
            state.SelectedAnalysis = model.Demographics;
            state.SelectedGeography = model.Geography;
            state.ShowContextMap = model.ShowContextMap;
            state.ShowCohortDataPoints = model.ShowCohortDataPoints;
            state.ShowCohortGeographies = model.ShowCohortGeographies;
            state.ShowCohortGeographyData = model.ShowCohortGeographyData;
            state.ShowCohortStateOutline = model.ShowCohortStateOutline;
            state.ShowContextDataPoints = model.ShowContextDataPoints;
            state.ShowContextGeographies = model.ShowContextGeographies;
            state.ShowContextGeographyData = model.ShowContextGeographyData;
            state.ShowContextDataPointIntersection = model.ShowContextDataPointIntersection;
            state.ShowContextStateOutline = model.ShowContextStateOutline;
            state.CohortSwatchIndex = model.CohortStylePreferences.SwatchIndex;
            state.CohortTransparency = model.CohortStylePreferences.Transparency;
            state.CohortRadius = model.CohortStylePreferences.Radius;
            state.CohortBlur = model.CohortStylePreferences.Blur;
            state.CohortMirror = model.CohortStylePreferences.Mirror;
            state.CohortAltFlag = model.CohortStylePreferences.CohortAltFlag;
            state.CohortPrecision = model.CohortStylePreferences.Precision;
            state.ContextSwatchIndex = model.ContextStylePreferences.SwatchIndex;
            state.ContextTransparency = model.ContextStylePreferences.Transparency;
            state.ContextRadius = model.ContextStylePreferences.Radius;
            state.ContextBlur = model.ContextStylePreferences.Blur;
            state.ContextMirror = model.ContextStylePreferences.Mirror;
            state.ContextPrecision = model.ContextStylePreferences.Precision;
            state.Name = model.Name;
            state.WorkflowStep = model.WorkflowStep;

            if (string.IsNullOrEmpty(model.SelectedDataSource))
            {
                state.FilePath = "";

            }
        }

        protected virtual void SetTempData(AnalysisViewModel model) { }

        protected virtual void ClearTempData()
        {
            TempData.Remove("Records");
            TempData.Remove("RecordsFileName");
            TempData.Remove("AllRecords");
        }

        protected virtual void UpdateTempData(AnalysisViewModel model)
        {
            ClearTempData();
            TempData.Add("AllRecords", JsonConvert.SerializeObject(model.FileMetaData.AllRecords));
            TempData.Add("Records", JsonConvert.SerializeObject(model.FileMetaData.ValidRecords));
            TempData.Add("RecordsFileName", model.File.FileName);

        }

        /// <summary>
        ///  UpsertFilePath method will generate filepath, updates filepath in the database. 
        /// </summary>
        /// <param name="userStateId"></param>
        /// <param name="fileName"></param>
        /// <returns>File Path</returns>
        /// <exception cref="ArgumentNullException"></exception>
        private async Task<string> UpsertFilePath(string userStateId, string fileName)
        {
            if (string.IsNullOrEmpty(userStateId))
                throw new ArgumentNullException(nameof(userStateId));
            if (string.IsNullOrEmpty(fileName))
                throw new ArgumentNullException(nameof(fileName));

            var userEmail = GetLoggedInUserName();
            var existingConfig = await _userStateService.GetUserStateById(userStateId);

            string filePath = string.Empty;

            string fileUploadRootDirectory = Directory.GetCurrentDirectory() + "/FileUploads";

            if (existingConfig != null)
            {
                existingConfig.FilePath = fileUploadRootDirectory + $"/{existingConfig.Id}/{fileName}";
                filePath = existingConfig.FilePath;
                await _userStateService.SaveUserState(existingConfig);
            }
            else if (userStateId.StartsWith("temp"))
            {
                filePath = $"{fileUploadRootDirectory}/{userStateId}/{fileName}";
            }

            var userRequestPath = Directory.GetCurrentDirectory() + $"/FileUploads/{userStateId}";
            Directory.CreateDirectory(userRequestPath);

            return filePath;
        }

        /// <summary>
        /// Delete given User State Id. 
        /// </summary>
        /// <param name="id">Selected user state id.</param>
        /// <param name="currentAnalysis">Current analysis gives us the context of the user.</param>
        /// <returns>
        /// Json object with success flag, isCurrentAnalsis, deletedId, and updatedActionFlag. 
        /// Or Error Text
        /// 500 status on unexpected error. 
        /// </returns>

        [HttpDelete]
        [Authorize(AuthenticationSchemes = CookieAuthenticationDefaults.AuthenticationScheme, Policy = "CohortToolUserPolicy")]
        public async Task<IActionResult> DeleteUserState(string id, string? currentAnalysis)
        {
            try
            {
                if (string.IsNullOrEmpty(id))
                {
                    return Json(new { success = false, errorText = "Id cannot be empty." });
                }

                var userEmail = GetLoggedInUserName();
                var existingConfig = await _userStateService.GetUserStateById(id);

                if (existingConfig != null)
                {
                    bool? isDeleted = await _userStateService.DeleteUserStateById(id);
                }

                bool isCurrentAnalysis = (id == currentAnalysis);

                return Json(new { success = true, isCurrentAnalysis = isCurrentAnalysis, deletedId = id, updatedActionFlag = !string.IsNullOrEmpty(currentAnalysis) });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, Messages.AnalysisController_GeneralError, ex.Message);
                return Problem(ex.Message, null, StatusCodes.Status500InternalServerError);
            }
        }
    }
}
