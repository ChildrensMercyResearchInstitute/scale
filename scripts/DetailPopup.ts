import $ from 'jquery'
import { Overlay } from "ol";
import { FeatureLike } from "ol/Feature";
import { Coordinate } from "ol/coordinate";
import { FeatureDataExtractor } from "./helpers/FeatureDataExtractor";
import { CohortMap } from './CohortMap';
import { StudyAreaSelection } from './StudyAreaSelection';
import { transform } from 'ol/proj';


export class DetailPopup {
    mapIdentifier: string;
    mapReference: CohortMap;

    featureDataExtractor: FeatureDataExtractor;
    popupContainer: HTMLElement;
    popupContent: HTMLElement;
    popupCloser: HTMLElement;
    popupOverlay: Overlay;
    selectedDataPrecision: number = 3;

    constructor(mapIdentifier: string, featureDataTypeFilter: Array<string>, featureDerivationTypeFilter: Array<string>, mapReference: CohortMap) {
        this.mapIdentifier = mapIdentifier;
        this.mapReference = mapReference;
        this.featureDataExtractor = new FeatureDataExtractor(mapIdentifier, featureDataTypeFilter, featureDerivationTypeFilter);
        this.selectedDataPrecision = mapReference.styleMenu.selectedDataPrecision
    }

    renderSubComponent = () => {
        return `
            <div id="${this.mapIdentifier}-popup" class="ol-popup popup-container">
                <a href="#" id="${this.mapIdentifier}-popup-closer" class="ol-popup-closer"></a>
                <div id="${this.mapIdentifier}-popup-content" class="popup-content">
                
                </div>
            </div>
        `
    }

    initializePopupOverlay = () => {
        this.popupContainer = document.getElementById(`${this.mapIdentifier}-popup`);
        this.popupContent = document.getElementById(`${this.mapIdentifier}-popup-content`);
        this.popupCloser = document.getElementById(`${this.mapIdentifier}-popup-closer`);
        this.popupOverlay = new Overlay({ element: this.popupContainer });

        return this.popupOverlay;
    }

    setContent = (stateFeature: FeatureLike, countyFeature: FeatureLike, tractFeature: FeatureLike, addressFeature: FeatureLike) => {
        let content: string = "";

        if (stateFeature) {
            content += `<b>State: ${this.featureDataExtractor.extractFeatureName(stateFeature)}</b> <br>`
        }

        if (countyFeature) {
            content += `<b>County: ${this.featureDataExtractor.extractFeatureName(countyFeature)}</b> <br>`
            let countyData: Array<string> = this.featureDataExtractor.extractDataByTypeIndicator('County', countyFeature, this.selectedDataPrecision);

            for (let data of countyData) {
                content += `${data}<br>`;
            }
        }

        if (tractFeature != undefined) {
            content += `<b>Tract: ${(tractFeature as any).values_.Name}</b> <br>`
            let tractData: Array<string> = this.featureDataExtractor.extractDataByTypeIndicator('CensusTract', tractFeature, this.selectedDataPrecision);

            for (let data of tractData) {
                content += `${data}<br>`;
            }
        }

        if (addressFeature != undefined) {
            content += `<b>Address: ${transform((addressFeature as any).getGeometry().flatCoordinates, 'EPSG:3857', 'EPSG:4326')}</b><br>`
        }

        this.popupContent.innerHTML = `<div class="popup-inner-content">${content}</div>`;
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
                if (selected) {
                    $(tractInput).closest(".nest-parent").find(".county-study-area").prop("checked", true)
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
        this.popupContainer.blur();
    }

    setPosition = (position: Coordinate, mapId: string) => {
        this.popupOverlay.setPosition(position);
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

    isDisplayed = () => {
        if (this.popupOverlay.getPosition())
            return true;
        return false;
    }
}