import $ from 'jquery'
import { Overlay } from "ol";
import { FeatureLike } from "ol/Feature";
import { Coordinate } from "ol/coordinate";
import { FeatureDataExtractor } from "./helpers/FeatureDataExtractor";
import { CohortMap } from './CohortMap';
import { StudyAreaSelection } from './StudyAreaSelection';
import { transform } from 'ol/proj';
import { MapComponent } from './MapComponent';


export class StudyAreaConfirmationDialog extends MapComponent {
    mapIdentifier: string;
    mapReference: CohortMap;

    featureDataExtractor: FeatureDataExtractor;
    popupContainer: HTMLElement;
    popupContent: HTMLElement;
    popupCloser: HTMLElement;
    selectedDataPrecision: number = 3;

    constructor(mapIdentifier: string, featureDataTypeFilter: Array<string>, featureDerivationTypeFilter: Array<string>, mapReference: CohortMap) {
        super();
        this.mapIdentifier = mapIdentifier;
        this.mapReference = mapReference;
        this.featureDataExtractor = new FeatureDataExtractor(mapIdentifier, featureDataTypeFilter, featureDerivationTypeFilter);
        this.selectedDataPrecision = mapReference.styleMenu.selectedDataPrecision
    }

    renderSubComponent = () => {
        return `
            <div id="${this.mapIdentifier}-studyareaconfirmationpopup" class="ol-popup popup-container">
                <a href="#" id="${this.mapIdentifier}-studyareaconfirmationpopup-closer" class="ol-popup-closer"></a>
                <div id="${this.mapIdentifier}-studyareaconfirmationpopup-content" class="popup-content">
                
                </div>
            </div>
        `
    }

    initializePopup = () => {
        this.popupContainer = document.getElementById(`${this.mapIdentifier}-studyareaconfirmationpopup`);
        this.popupContent = document.getElementById(`${this.mapIdentifier}-studyareaconfirmationpopup-content`);
        this.popupCloser = document.getElementById(`${this.mapIdentifier}-studyareaconfirmationpopup-closer`);
        $(`#${this.mapIdentifier}-studyareaconfirmationpopup`).hide();   
    }

    setContent = (selectedFeatures: Array<FeatureLike>, addresses: Array<FeatureLike>, featureType: string) => {
        let content: string = "";
        let featureTypeLabel = featureType === "tract" ? "Census Tracts:" : "Counties:";

        if (selectedFeatures && selectedFeatures.length > 0) {
            content += `
            <div class="popup-inner-content">
                <b>Selection Details</b><br/>
                ${featureTypeLabel} ${selectedFeatures.length}<br/>
                Cohort Count in Selected Area: ${addresses.length}
            </div>
            <div class="popup-actions"> 
                <button id="filter-button" class="btn btn-primary btn-popup-confirm glow-primary">Select Study Area</button>
                <button id="dismiss-button" class="btn btn-popup-dismiss btn-danger">Close</button>
            </div>
            `
        }

        this.popupContent.innerHTML = content;
        $(`#filter-button`).on("click", (e) => {
            this.applySelectedFeatures(e, selectedFeatures, featureType);
            this.popupCloser.click();
            
        });

        $(`#dismiss-button`).on("click", (e) => {
            $(`#submit-btn`).prop('disabled', false);
            $(`#study-area-text`).prop('disabled', false);
            $(`#select-all`).prop('disabled', false);
            this.popupCloser.click();
            this.mapReference.deselectAllFeatures();
        });

        $(`#${this.mapIdentifier}-studyareaconfirmationpopup`).show();
        $(`#submit-btn`).prop('disabled', true);
        $(`#study-area-text`).prop('disabled', true);
        $(`#select-all`).prop('disabled', true);
    }

    applySelectedFeatures = (e, selectedFeatures: Array<FeatureLike>, featureType: string) => {
        this.clearDropdownSelection();       

        if (featureType === "county")
        {
            const countyOptions = $('#study-area-options').find('.county-study-area');
            for (const countyInput of countyOptions) {
                const countyId = countyInput.value;
                const selected = (selectedFeatures.find((feature) => { return feature.getProperties()["Geoid"] === countyId; }) != undefined)

                if (countyInput.checked != selected)
                {
                    countyInput.checked = selected;
                }
            }

            $("#study-area-text").text($("#study-area-options").find(".county-study-area:checked").length + " Counties Selected")
            StudyAreaSelection.ResetFeatures()
            StudyAreaSelection.loadController.startLoading()
            $(".county-study-area").trigger("change")
        }
        else if (featureType === "tract")
        {
            const tractOptions = $('#study-area-options').find('.tract-study-area');
            for (const tractInput of tractOptions) {
                const tractId = tractInput.value;
                const selected = (selectedFeatures.find((feature) => { return feature.getProperties()["Geoid"] === tractId; }) != undefined)

                if (tractInput.checked != selected)
                {
                    tractInput.checked = selected;
                    tractInput.classList.add("changed")
                }
            }
            $("#study-area-text").text($("#study-area-options").find(".tract-study-area:checked").length + " Tracts Selected")
            StudyAreaSelection.ResetFeatures()
            StudyAreaSelection.loadController.startLoading()
            $(".tract-study-area.changed").trigger("change")
            $(".tract-study-area").last().trigger("change")
            $(".tract-study-area.changed").removeClass("changed")
        }
    }

    clearDropdownSelection = () => {
        $(".tract-list").prop("checked", false)
        $(".county-study-area").prop("checked", false);
    }

    blur = () => {
        $(`#submit-btn`).prop('disabled', false);
        $(`#study-area-text`).prop('disabled', false);
        $(`#select-all`).prop('disabled', false);
        $(`#${this.mapIdentifier}-studyareaconfirmationpopup`).hide();
        this.mapReference.deselectAllFeatures();
    }

    setPosition = (position: Coordinate, mapId: string) => {
        let cohortMap = mapId.startsWith("cohort")
        if (cohortMap && position == undefined) {
            $(document).unbind("keyup")
        }
        else if (cohortMap) {
            $(document).on("keyup", (event) => {
                if (event.key == "Escape") {
                    this.popupCloser.click();
                    $(document).unbind("keyup")
                }
            })
        }
    }
}