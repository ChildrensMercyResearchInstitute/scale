
import $ from 'jquery'
import { LoadController } from '../LoadController';
import { BaseAnalysisClient } from './BaseAnalysisClient';

export class AnalysisUserStateClient extends BaseAnalysisClient {

    private _loadNewController: LoadController
    private _loadUpdateController: LoadController
    constructor(loadNewController: LoadController, loadUpdateController: LoadController) {
        super();
        this._loadNewController = loadNewController;
        this._loadUpdateController = loadUpdateController;
    }

    public InitializeTriggers() {
        $("#open-save-user-state").on("click", () => {
            $(document).on("keydown", (event) => {
                if (event.key == "Enter") {
                    event.preventDefault()
                    $("#save-user-state-btn").trigger("click")
                }
            })
        })

        $("#save-user-state-btn").on("click", (e) => {
            this.PostUserState("NewAnalysis");
        });
        $("#update-user-state-btn").on("click", (e) => {           
            this.PostUserState("UpdateAnalysis");
        });

        $("#saveModal").on('hide.bs.modal', function () {
            $(document).unbind("keydown")
        });

        $(".analysis-state").on("click", function (e) {
            let isConfirmed = confirm("Do you want to delete selected item?");

            if (isConfirmed) {
                let form = $("#selectForm");

                if (form) {
                    $.ajax({
                        type: 'DELETE',
                        url: '/Analysis/DeleteUserState',
                        data: {
                            id: $(this).data('id'),
                            currentAnalysis: $("#CurrentAnalysisId").val()
                        },
                        success: (response) => {
                            if (response.success) {
                                $("#ValidationName").show().text("Analysis has been deleted").removeClass("text-danger").addClass("text-success")
                                $(this).closest('tr').remove();
                                $('#analyses-field option[value*=' + response.deletedId + ']').remove();
                                var rowCount = $('#AnalysesTable >tbody >tr').length;
                                $("#AnalysisName").show();
                                $("#save-user-state-btn").show();
                                if (rowCount == 0) 
                                    $("#AnalysesTable").remove();
                                if (response.updatedActionFlag) 
                                    $("#update-user-state-btn").show();                                
                                if (response.isCurrentAnalysis) {
                                    $("#Name").val("");
                                    $("#CurrentAnalysisId").val("");
                                    $("#update-user-state-btn").hide();
                                }
                                e.preventDefault()
                            }
                            else
                            {
                                $("#ValidationName").addClass("text-danger").show().text(response.errorText);  
                                console.error("Unable to delete user state: " + response.errorText);
                                return;
                            }

                        },
                        error: () => {
                            console.error("Unexpected error encountered while delete analysis state.");
                            return;
                        }
                    });
                }
            }

            
        });
    }

    public PostUserState(analysisAction) {
        
        let form = $("#selectForm");

        if (form) {
            let jsonData = this.serializeFormToJson(form);

            // Transform edge case for json data serialization to AnalysiViewModel type
            jsonData["ShowCohortDataPoints"] = $("#show-data-points-cohort-map").prop('checked');
            jsonData["ShowCohortGeographies"] = $("#show-geos-cohort-map").prop('checked');
            jsonData["ShowCohortGeographyData"] = $("#show-geo-data-cohort-map").prop('checked');
            jsonData["ShowCohortStateOutline"] = $("#show-state-cohort-map").prop('checked');
            jsonData["ShowContextDataPoints"] = $("#show-data-points-context-map").prop('checked');
            jsonData["ShowContextGeographies"] = $("#show-geos-context-map").prop('checked');
            jsonData["ShowContextGeographyData"] = $("#show-geo-data-context-map").prop('checked');
            jsonData["ShowContextDataPointIntersection"] = $("#show-intersection-context-map").prop('checked');
            jsonData["ShowContextStateOutline"] = $("#show-state-context-map").prop('checked');
            jsonData["AnalysisAction"] = analysisAction;

            jsonData = this.convertGeographyToEnum(jsonData);
            jsonData = this.convertWorkflowStepToEnum(jsonData);
            jsonData = this.convertSingleValueToArray(jsonData, "StudyAreaStates");
            jsonData = this.convertSingleValueToArray(jsonData, "StudyAreaCounties");
            jsonData = this.convertSingleValueToArray(jsonData, "StudyAreaTracts");

            let jsonString = JSON.stringify(jsonData);

            $.ajax({
                type: 'POST',
                url: '/Analysis/SaveUserState',
                data: jsonString,
                contentType: 'application/json',
                success: (response) => {
                    if (response.success) {
                        $(document).unbind("keydown")
                        $("#ValidationName").hide();
                        this.PostFile(response.userStateId, analysisAction);                        
                    }
                    else {
                        $("#ValidationName").addClass("text-danger").show().text(response.errorText);
                        if (analysisAction == "NewAnalysis") {
                            this._loadNewController.stopBtnLoading();
                        } else {
                            this._loadUpdateController.stopBtnLoading();
                        }
                        console.error("Unable to save user state: " + response.errorText);
                        return;

                    }

                },
                error: () => {
                    if (analysisAction == "NewAnalysis") {
                        this._loadNewController.stopBtnLoading();
                    } else {
                        this._loadUpdateController.stopBtnLoading();
                    }
                    console.error("Unexpected error encountered while saving analysis state.");
                    return;
                }
            });           
        }
    }

    public PostFile(userStateId, analysisAction)
    { 
        let formData = new FormData();
        formData.append('file', $("#File").prop("files")[0]);
        formData.append('userStateId', userStateId);
        $.ajax({
            url: '/Analysis/SaveFile',
            type: 'POST',
            data: formData,
            processData: false,
            contentType: false,
            success: (response) => {
                if (response.success) {
                    $("#ValidationName").hide()
                    window.location.replace(response.redirectUrl);
                }
                else {
                    if (analysisAction == "NewAnalysis") {
                        this._loadNewController.stopBtnLoading();
                    } else {
                        this._loadUpdateController.stopBtnLoading();
                    }
                    $("#ValidationName").text(response.errorText).removeClass("text-success").addClass("text-danger").show();
                }
                return;
            },
            error: (response) => {         
                if (analysisAction == "NewAnalysis") {
                    this._loadNewController.stopBtnLoading();
                } else {
                    this._loadUpdateController.stopBtnLoading();
                }
                console.error("Unexpected error encountered while saving analysis file.");
                return;
            }
        });        
    }
}

