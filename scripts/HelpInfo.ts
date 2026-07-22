import $ from 'jquery'
import { MapComponent } from "./MapComponent";
import { CohortMap } from './CohortMap';

export class HelpInfo extends MapComponent {
    mapIdentifier: string;
    mapReference: CohortMap;
 
    constructor(mapIdentifier: string, mapReference: CohortMap) {
        super();
        this.mapIdentifier = mapIdentifier;
        this.mapReference = mapReference;
    }

    renderSubComponent = () => {
        let isCohort = this.mapIdentifier === "cohort";

        return isCohort ? `
            <div id="${this.mapIdentifier}-help-info" class="d-flex flex-column help-info">
                <div class="d-flex flex-row">
                    <button id="${this.mapIdentifier}-help-info-btn" class="btn help-info-btn" type="button">
                        <div class="help-info-label"><b>Help</b></div>
                        <div class="help-info-btn-image" title="Help"></div>
                        <div id="${this.mapIdentifier}-help-info-title" class="help-info-title h5">
                            Help
                        </div>
                    </button>
                </div>

                <div id="${this.mapIdentifier}-help-info-content" class="d-flex flex-column help-info-content">
                <b>Analysis Input</b>
                 The expected projection for the lat and lon provided in the input data set is EPSG:4296. 
                 In addition to the required columns lon and lat, you can provide the columns race and ethnicity to compare with the Percent Minoritized Population of the geographies. 
                <hr>                
                <b>Geography Input</b>   
                 <ul>
                    <li>US Census Tracts and US Counties are available for display.</li>
                    <li>Changes to the Geography selection will require you to click 'Update' to see the chosen geographies.</li>
                </ul> 
                <hr>                
                <b>Study Area Selection</b>                   
                The geographies displayed on the map may be refined to a smaller subset of geographies available for display.
                The map may be interacted with to select a study area.
                <hr>                
                <b>Map Controls</b> 
                <ul>
                    <li>Ctrl (⌘) + Click + Drag - Select geographies with a bounding box.</li>
                    <li>Shift + Click - Select/Deselect geographies individually.</li>
                </ul> 
                Click 'Select Features' in the Selection Details dialog to confirm your selection on the map.
                The dropdown in the Study Area Selection section may also be used to select and deselect geographies by state, county, and tract identifiers.
                </div>
            </div>
        `: ``;
    }
  

    public bindCallbacks = () => {
        $(`#${this.mapIdentifier}-help-info-btn`).on("click", this.toggleTransition);
        $(`#${this.mapIdentifier}-help-info`).on("transitionend webkitTransitionEnd oTransitionEnd", this.toggleTransitionEnd);
    }
   
    private toggleTransition = (e) => {
        var styleMenu = $(`#${this.mapIdentifier}-help-info`);
        if (!styleMenu.hasClass("help-info-expanding")) {
            styleMenu.toggleClass("help-info-expanding");
            styleMenu.toggleClass("help-info-expanded");
            styleMenu.toggleClass("help-info");
        }
    }

    private toggleTransitionEnd = (e) => {
        if (e && e.originalEvent && e.originalEvent.propertyName === "height") {
            var styleMenu = $(`#${this.mapIdentifier}-help-info`);
            styleMenu.toggleClass("help-info-expanding");
        }
    }   

}