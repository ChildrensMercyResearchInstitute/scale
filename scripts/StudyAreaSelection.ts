import $ from 'jquery'
import { CohortMap } from './CohortMap';
import { LoadController } from './LoadController';
import { FeatureLike } from 'ol/Feature';
import { RefreshClient } from './clients/RefreshClient';
import { FeatureRefreshRequest } from './models/refresh/FeatureRefreshRequest';
import {WorkflowStep } from './clients/BaseAnalysisClient';
import { ViewPane } from './ViewPane';
import { MapController } from './MapController';
import { MapFeature } from './models/MapFeature';
import { SummaryTableHelper } from './helpers/SummaryTableHelper';


export class StudyAreaSelection {

    public static loadController: LoadController;

    private static _countyAddFeatures: FeatureLike[] = []
    private static _countyRemoveFeatures: FeatureLike[] = []
    private static _countyContextAddFeatures: FeatureLike[] = []
    private static _countyContextRemoveFeatures: FeatureLike[] = []
    private static _tractAddFeatures: FeatureLike[] = []
    private static _tractRemoveFeatures: FeatureLike[] = []
    private static _tractContextAddFeatures: FeatureLike[] = []
    private static _tractContextRemoveFeatures: FeatureLike[] = []

    public static InitializeTriggers(cohortMap: CohortMap, contextMap: CohortMap, loadController: LoadController) {

        StudyAreaSelection.loadController = loadController;

        $(".state-study-area").on("change", async (event) => {
            StudyAreaSelection.ResetFeatures()
            StudyAreaSelection.loadController.startLoading()

            ViewPane.UpdateWorkflow(WorkflowStep.StudyAreaSelection);

            SummaryTableHelper.studyAreaChanged();

            let isChecked = event.target.checked;
            $(event.target).closest(".state-options").find(".county-study-area").prop("checked", isChecked)
            $(event.target).closest(".state-options").find(".tract-study-area").prop("checked", isChecked)

            let featureType = cohortMap.hasTractFeatures ? "tract" : "county";
            let cohortFeatures = cohortMap.getFeatures(MapFeature.Geography);
            let contextFeatures = contextMap.getFeatures(MapFeature.Geography);
            const countiesInState = $(event.target).closest("li").find(".county-study-area");

            if (cohortFeatures != undefined && featureType == "county") {

                for (const countyInput of countiesInState) {
                    let filteredFeatures = cohortFeatures.filter(f => f.getProperties()["Geoid"] === countyInput.value);
                    let filteredContextFeatures = contextFeatures.filter(f => f.getProperties()["Geoid"] === countyInput.value);
                    let intersectingAddresses = cohortMap.getIntersectingAddressesBySubset(filteredFeatures, cohortMap.getFeatures(MapFeature.Address));
                    if (isChecked) {
                        StudyAreaSelection._countyAddFeatures = StudyAreaSelection._countyAddFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                        StudyAreaSelection._countyContextAddFeatures = StudyAreaSelection._countyContextAddFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                    }
                    else {
                        StudyAreaSelection._countyRemoveFeatures = StudyAreaSelection._countyRemoveFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                        StudyAreaSelection._countyContextRemoveFeatures = StudyAreaSelection._countyContextRemoveFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                    }
                }
                cohortMap.toggleFeatures(StudyAreaSelection._countyAddFeatures, featureType, "add");
                cohortMap.toggleFeatures(StudyAreaSelection._countyRemoveFeatures, featureType, "remove");
                contextMap.toggleFeatures(StudyAreaSelection._countyContextAddFeatures, featureType, "add");
                contextMap.toggleFeatures(StudyAreaSelection._countyContextRemoveFeatures, featureType, "remove");

                if ($("#CensusTract-id").prop("checked")) {
                    StudyAreaSelection.UpdateTractCount();
                }
                else {
                    StudyAreaSelection.UpdateCountyCount();
                }

                cohortMap.refresh();
                contextMap.refresh();
            }
            else {
                countiesInState.last().addClass("user-selected-trigger-toggle")
                countiesInState.trigger("change")
            }
        })

        $(".county-study-area").on("click", function () {
            StudyAreaSelection.ResetFeatures()
            $(this).addClass("user-selected-trigger-toggle")
        })

        $(".county-study-area").on("change", async (event) => {
            setTimeout(function () { UpdateCounty(event) }, 0)
        })

        async function UpdateCounty(event) {
            StudyAreaSelection.loadController.startLoading();
            SummaryTableHelper.studyAreaChanged();
            let isChecked = event.target.checked;
            let checkedValue = event.target.value;

            ViewPane.UpdateWorkflow(WorkflowStep.StudyAreaSelection);

            $(event.target).closest(".dropdown-item").next().find(".tract-study-area").prop("checked", isChecked)

            let featureType = cohortMap.hasTractFeatures ? "tract" : "county";
            let cohortFeatures = cohortMap.getFeatures(MapFeature.Geography);
            let contextFeatures = contextMap.getFeatures(MapFeature.Geography);

            if (cohortFeatures != undefined) {
                if (featureType === "county") {
                    let geoId = checkedValue;
                    let filteredFeatures = cohortFeatures.filter(f => f.getProperties()["Geoid"] === geoId);
                    let filteredContextFeatures = contextFeatures.filter(f => f.getProperties()["Geoid"] === geoId);
                    let intersectingAddresses = cohortMap.getIntersectingAddressesBySubset(filteredFeatures, cohortMap.getFeatures(MapFeature.Address));

                    if (isChecked) {
                        StudyAreaSelection._countyAddFeatures = StudyAreaSelection._countyAddFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                        StudyAreaSelection._countyContextAddFeatures = StudyAreaSelection._countyContextAddFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                    }
                    else {
                        StudyAreaSelection._countyRemoveFeatures = StudyAreaSelection._countyRemoveFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                        StudyAreaSelection._countyContextRemoveFeatures = StudyAreaSelection._countyContextRemoveFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                    }
                }
                else {
                    const tractsInCounty = $(event.target).closest("li").find(".tract-study-area");
                    for (const tractInput of tractsInCounty) {
                        let filteredFeatures = cohortFeatures.filter(f => f.getProperties()["Geoid"] === tractInput.value);
                        let filteredContextFeatures = contextFeatures.filter(f => f.getProperties()["Geoid"] === tractInput.value);
                        let intersectingAddresses = cohortMap.getIntersectingAddressesBySubset(filteredFeatures, cohortMap.getFeatures(MapFeature.Address));
                        if (isChecked) {
                            StudyAreaSelection._countyAddFeatures = StudyAreaSelection._countyAddFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                            StudyAreaSelection._countyContextAddFeatures = StudyAreaSelection._countyContextAddFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                        }
                        else {
                            StudyAreaSelection._countyRemoveFeatures = StudyAreaSelection._countyRemoveFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                            StudyAreaSelection._countyContextRemoveFeatures = StudyAreaSelection._countyContextRemoveFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                        }
                    }
                }
            }
            if ($(event.target).attr("id") == $(".county-study-area").last().attr("id") || $(event.target).hasClass("user-selected-trigger-toggle")) {
                if ($(".tract-study-area").length > 0 && $('#CensusTract-id').prop("checked"))
                    StudyAreaSelection.UpdateTractCount();
                else
                    StudyAreaSelection.UpdateCountyCount();
                cohortMap.toggleFeatures(StudyAreaSelection._countyAddFeatures, featureType, "add");
                cohortMap.toggleFeatures(StudyAreaSelection._countyRemoveFeatures, featureType, "remove");
                contextMap.toggleFeatures(StudyAreaSelection._countyContextAddFeatures, featureType, "add");
                contextMap.toggleFeatures(StudyAreaSelection._countyContextRemoveFeatures, featureType, "remove");
                $(event.target).removeClass("user-selected-trigger-toggle")
                cohortMap.refresh();
                contextMap.refresh();
            }
        }

        $(".tract-study-area").on("click", function () {
            StudyAreaSelection.ResetFeatures()
            $(this).addClass("user-selected-trigger-toggle")
        })

        $(".tract-study-area").on("change", async (event) => {
            setTimeout(function () { UpdateTract(event) }, 0)
        })

        async function UpdateTract(event) {
            StudyAreaSelection.loadController.startLoading();
            SummaryTableHelper.studyAreaChanged();
            let isChecked = event.target.checked;
            let checkedValue = event.target.value;

            ViewPane.UpdateWorkflow(WorkflowStep.StudyAreaSelection);

            let featureType = cohortMap.hasTractFeatures ? "tract" : "county";
            let cohortFeatures = cohortMap.getFeatures(MapFeature.Geography);
            let contextFeatures = contextMap.getFeatures(MapFeature.Geography);

            if (cohortFeatures != undefined) {
                let geoId = checkedValue;
                let filteredFeatures = cohortFeatures.filter(f => f.getProperties()["Geoid"] === geoId);
                let filteredContextFeatures = contextFeatures.filter(f => f.getProperties()["Geoid"] === geoId);
                let intersectingAddresses = cohortMap.getIntersectingAddressesBySubset(filteredFeatures, cohortMap.getFeatures(MapFeature.Address));
                if (isChecked) {
                    StudyAreaSelection._tractAddFeatures = StudyAreaSelection._tractAddFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                    StudyAreaSelection._tractContextAddFeatures = StudyAreaSelection._tractContextAddFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                }
                else {
                    StudyAreaSelection._tractRemoveFeatures = StudyAreaSelection._tractRemoveFeatures.concat(intersectingAddresses).concat(filteredFeatures)
                    StudyAreaSelection._tractContextRemoveFeatures = StudyAreaSelection._tractContextRemoveFeatures.concat(intersectingAddresses).concat(filteredContextFeatures)
                }
            }
            if ($(event.target).attr("id") == $(".tract-study-area").last().attr("id") || $(event.target).hasClass("user-selected-trigger-toggle")) {
                if ($(".tract-study-area").length > 0 && $('#CensusTract-id').prop("checked"))
                    StudyAreaSelection.UpdateTractCount();
                else
                    StudyAreaSelection.UpdateCountyCount();
                cohortMap.toggleFeatures(StudyAreaSelection._tractAddFeatures, featureType, "add");
                cohortMap.toggleFeatures(StudyAreaSelection._tractRemoveFeatures, featureType, "remove");
                contextMap.toggleFeatures(StudyAreaSelection._tractContextAddFeatures, featureType, "add");
                contextMap.toggleFeatures(StudyAreaSelection._tractContextRemoveFeatures, featureType, "remove");
                $(event.target).removeClass("user-selected-trigger-toggle")
                cohortMap.refresh();
                contextMap.refresh();
            }
        }

        $("#select-all").on("click", async () => {
            StudyAreaSelection.loadController.startLoading();
            setTimeout(function () { SelectAll() }, 0);
        })

        async function SelectAll() {
            ViewPane.UpdateWorkflow(WorkflowStep.StudyAreaSelection);
            SummaryTableHelper.studyAreaChanged();

            let featureType = cohortMap.hasTractFeatures ? "tract" : "county";
            let cohortFeatures = cohortMap.getFeatures(MapFeature.Address).concat(cohortMap.getFeatures(MapFeature.Geography));
            let contextFeatures = contextMap.getFeatures(MapFeature.Address).concat(contextMap.getFeatures(MapFeature.Geography));

            cohortMap.toggleAllFeatures(cohortFeatures, true, featureType);
            contextMap.toggleAllFeatures(contextFeatures, true, featureType);
            cohortMap.refresh();
            contextMap.refresh();
        }

        $(".dropdown-item").on("click", function (e) {
            if (e.target == this || $(e.target).hasClass("form-check-label")) {
                let $checkbox = $(this).find("input")
                $checkbox.trigger("click")
                e.stopPropagation();
            }
        })
    

        $('#CensusTract-id').on('change', function (event, isManual) {
            var value = this.checked;

            if (value) {
                if (!isManual)
                    SummaryTableHelper.geographyChanged();               

                $(".county-caret").show();
                $(".nested").removeClass('active');
                $(".caret-down").removeClass('caret-down');
                let length = $("#study-area-options").find(".tract-study-area:checked").length;
                let totalLength = $("#study-area-options").find(".tract-study-area").length;
                if (length == 0)
                    $("#study-area-text").text("No Tracts Selected");
                else if (length == totalLength)
                    $("#study-area-text").text("All Tracts Selected");
                else
                    $("#study-area-text").text(length + " Tracts Selected");

                $("#demographics-field").find('option[value="Child Opportunity Index"]').removeAttr('disabled')
            }

        }).trigger("change", true);

        $('#County-id').on('change', function (event, isManual) {
            var value = this.checked;
            
            if (value) {
                if (!isManual)
                    SummaryTableHelper.geographyChanged();

                $(".county-caret").hide();
                $(".nested").removeClass('active');
                $(".caret-down").removeClass('caret-down');
                let length = $("#study-area-options").find(".county-study-area:checked").length;
                let totalLength = $("#study-area-options").find(".county-study-area").length;
                if (length == 0)
                    $("#study-area-text").text("No Counties Selected");
                else if (length == totalLength)
                    $("#study-area-text").text("All Counties Selected");
                else
                    $("#study-area-text").text(length + " Counties Selected");

                $("#demographics-field").val('')
                $("#demographics-field").find('option[value="Child Opportunity Index"]').attr('disabled', true)
            }

        }).trigger("change", true);


        $("#demographics-field").on("change", function (event) {
            SummaryTableHelper.dataTypeChanged();
        });

        $('.caret').on('click', function (e) {
            e.stopPropagation();

            $(this).closest(".nest-parent").find(".nested").first().toggleClass("active");

            $(this).toggleClass("caret-down");
        });        
    }

    public static ResetFeatures() {
        StudyAreaSelection._countyAddFeatures = []
        StudyAreaSelection._countyRemoveFeatures = []
        StudyAreaSelection._countyContextAddFeatures = []
        StudyAreaSelection._countyContextRemoveFeatures = []
        StudyAreaSelection._tractAddFeatures = []
        StudyAreaSelection._tractRemoveFeatures = []
        StudyAreaSelection._tractContextAddFeatures = []
        StudyAreaSelection._tractContextRemoveFeatures = []
    }

    private static UpdateTractCount() {
        let length = $("#study-area-options").find(".tract-study-area:checked").length;
        let totalLength = $("#study-area-options").find(".tract-study-area").length;
        if (length == 0)
            $("#study-area-text").text("No Tracts Selected");
        else if (length == totalLength)
            $("#study-area-text").text("All Tracts Selected");
        else
            $("#study-area-text").text(length + " Tracts Selected");

        this.SyncStudyAreaSelection();
    }

    private static UpdateCountyCount() {
        let length = $("#study-area-options").find(".county-study-area:checked").length;
        let totalLength = $("#study-area-options").find(".county-study-area").length;
        if (length == 0)
            $("#study-area-text").text("No Counties Selected");
        else if (length == totalLength)
            $("#study-area-text").text("All Counties Selected");
        else
            $("#study-area-text").text(length + " Counties Selected");

        this.SyncStudyAreaSelection();
    }
    private static SyncStudyAreaSelection()
    {
        const stateCheckboxs = document.querySelectorAll('li.state-options input.state-study-area');
        stateCheckboxs.forEach(stateCheckBox => this.updateStateCheckBox(stateCheckBox as HTMLInputElement));
    }       
    private static updateStateCheckBox(stateCheckbox: HTMLInputElement)
    {
        const countyCheckboxes = stateCheckbox.closest('li')?.querySelectorAll('li.county-list input.county-study-area') as NodeListOf<HTMLInputElement>;
        const allCountiesChecked = Array.from(countyCheckboxes).every(county => county.checked);
        stateCheckbox.checked = allCountiesChecked;
        countyCheckboxes.forEach(countyCheckboxes => this.updateCountyCheckBox(countyCheckboxes));
    }
    private static updateCountyCheckBox(countyCheckbox: HTMLInputElement)
    {
        const tractCheckboxes = countyCheckbox.closest('li')?.querySelectorAll('li.tract-list input.tract-study-area') as NodeListOf<HTMLInputElement>;
        const allTractsChecked = Array.from(tractCheckboxes).every(tract => tract.checked);
        countyCheckbox.checked = allTractsChecked;
    }
}