import $ from 'jquery'
import { JqueryEvent } from 'jquery';
import { MapComponent } from "./MapComponent";
import { CohortMap } from './CohortMap';
import { StylePreferences } from './models/StylePreferences';
import { MapLayer } from './models/MapLayer';
import { Heatmap } from 'ol/layer';
import { GeographyType } from './models/GeographyType';

export class StyleMenu extends MapComponent {
    mapIdentifier: string;
    mapName: string;
    mapReference: CohortMap;
    stylePreferences: StylePreferences;
    siblingMenuReference: StyleMenu;

    swatches: Array<Array<string>> = [
        ["#003a6b", "#3776a1", "#5293bb", "#6eb1d6", "#89cff1"],
        ["#d11411", "#f6e73b", "#59918d", "#45528b", "#380254"],
        ["#648fff", "#785ef0", "#dc267f", "#fe6100", "#ffb000"],
        ["#115f9a", "#22a7f0", "#76c68f", "#c9e52f", "#d0f400"],       
        ["#d8d8d8", "#a2a2a2", "#6c6c6c", "#363636", "#000000"]
    ];
    selectedSwatch: Array<string>;
    selectedGradient: string;
    selectedDataPrecision: number;
    constructor(mapIdentifier: string, mapReference: CohortMap, stylePreferences: StylePreferences) {
        super();
        this.mapIdentifier = mapIdentifier;
        this.mapName = mapIdentifier.charAt(0).toUpperCase() + mapIdentifier.slice(1);
        this.mapReference = mapReference;
        this.stylePreferences = stylePreferences;
        this.selectedSwatch = this.swatches[0];
        this.selectedGradient = `linear-gradient(to left, ${this.swatches[stylePreferences.swatchIndex][0]}, ${this.swatches[stylePreferences.swatchIndex][1]}, ${this.swatches[stylePreferences.swatchIndex][2]}, ${this.swatches[stylePreferences.swatchIndex][3]}, ${this.swatches[stylePreferences.swatchIndex][4]})`;
        this.selectedDataPrecision = stylePreferences.precision;
    }

    renderSubComponent = () => {
        let isContext = this.mapIdentifier === "context";

        return `
            <div id="${this.mapIdentifier}-style-menu" class="d-flex flex-column style-menu">
                <div class="d-flex flex-row">
                    <button id="${this.mapIdentifier}-style-menu-btn" class="btn style-menu-btn" type="button">
                        <div class="style-menu-label"><b>Style</b></div>
                        <div class="style-menu-btn-image" title="Style"></div>
                        <div id="${this.mapIdentifier}-style-menu-title" class="style-menu-title h5">
                            Style Settings
                        </div>
                    </button>
                </div>

                <div id="${this.mapIdentifier}-style-menu-content" class="d-flex flex-column style-menu-content">

                    <div id="${this.mapIdentifier}-color-picker" class="d-flex flex-row color-picker">
                        <div type="button" class="btn dropdown-toggle color-picker-btn" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false"> 
                            Color Gradient
                            <div id="${this.mapIdentifier}-color-indicator" class="color-indicator"> </div>
                        </div>
                        
                        <ul form="selectForm" id="${this.mapIdentifier}-color-picker-dropdown" class="dropdown-menu color-picker-dropdown" name="${this.mapName}StylePreferences.Swatch">
                            <li>
                                <div class="d-flex flex-row color-picker-invert">
                                    <label id="${this.mapIdentifier}-color-picker-invert-label"" class="form-check-label color-picker-label" for="${this.mapIdentifier}-color-picker-invert">Invert Gradients: </label>
                                    <input id="${this.mapIdentifier}-color-picker-invert" class="form-check-input" type="checkbox"> 
                                <div>
                            </li>
                            <li><a type="button" class="dropdown-item color-swatch" href="#"></a></li>
                            <li><a class="dropdown-item color-swatch" href="#"></a></li>
                            <li><a class="dropdown-item color-swatch" href="#"></a></li>
                            <li><a class="dropdown-item color-swatch" href="#"></a></li>
                            <li><a class="dropdown-item color-swatch" href="#"></a></li>
                        </ul>
                        <input form="selectForm" type="text" value=${this.stylePreferences.swatchIndex} id="${this.mapIdentifier}-selected-swatch" name="${this.mapName}StylePreferences.SwatchIndex" hidden>
                    </div>

                    <div id="${this.mapIdentifier}-data-precision-container" class="d-flex flex-row data-precision">                        
                        <div id="${this.mapIdentifier}-data-indicator" type="button" class="btn dropdown-toggle data-precision-btn" data-bs-toggle="dropdown" aria-expanded="false">
                           Data Precision (${this.selectedDataPrecision})
                        </div>
                        <ul id="${this.mapIdentifier}-data-precision-dropdown" class="dropdown-menu data-precision-dropdown">
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=1>1</a></li>
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=2>2</a></li>
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=3>3</a></li>
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=4>4</a></li>
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=5>5</a></li>
                            <li><a class="dropdown-item legend-content-style" href="#" data-value=6>6</a></li>
                        </ul>
                        <input form="selectForm" type="text" value=${this.stylePreferences.precision} id="${this.mapIdentifier}-selected-precision" name="${this.mapName}StylePreferences.Precision" hidden >
                    </div>

                    <div id="${this.mapIdentifier}-transparency-container">
                       <label>Transparency (<span id="${this.mapIdentifier}-current-transparency">${this.stylePreferences.transparency}</span>%)</label>
                       <input form="selectForm" type="range" min=0 max=100 value=${this.stylePreferences.transparency} id="${this.mapIdentifier}-transparency" name="${this.mapName}StylePreferences.Transparency">
                    </div>

                    <div id="${this.mapIdentifier}-pointradius-container">
                        <label>Point Radius (<span id="${this.mapIdentifier}-current-radius">${this.stylePreferences.radius}</span>px)</label>
                        <input form="selectForm" type="range" min=1 max=50 value=${this.stylePreferences.radius} id="${this.mapIdentifier}-radius" name="${this.mapName}StylePreferences.Radius">
                    </div>

                    <div id="${this.mapIdentifier}-pointblur-container">
                        <label>Point Blur (<span id="${this.mapIdentifier}-current-blur">${this.stylePreferences.blur}</span>px)</label>
                        <input form="selectForm" type="range" min=0 max=100 value=${this.stylePreferences.blur} id="${this.mapIdentifier}-blur" name="${this.mapName}StylePreferences.Blur">
                    </div>

                    <div id="${this.mapIdentifier}-mirror-checkbox-container" class="d-flex flex-row mirror-checkbox-container" ${isContext ? 'style="display: none!important;"' : ''}>
                        <label class="form-check-label color-picker-label" for="${this.mapIdentifier}-mirror-checkbox">Apply To Comparison: </label>
                        <input id="${this.mapIdentifier}-mirror-checkbox" class="form-check-input" type="checkbox"/>
                        <input form="selectForm" id="${this.mapIdentifier}-mirror-checkbox-value" type="hidden" value=${this.stylePreferences.mirror} name="${this.mapName}StylePreferences.Mirror">
                    </div>
                </div>
            </div>
        `
    }

    public applyLinearGradients = (inverted: boolean = false) => {
        var items = $(`#${this.mapIdentifier}-color-picker-dropdown a`);
        let i = 0;
        let direction = inverted ? 'to right' : 'to left';
        for (const item of items) {
            let swatch = ` ${this.swatches[i][0]}, ${this.swatches[i][1]}, ${this.swatches[i][2]}, ${this.swatches[i][3]}, ${this.swatches[i][4]}`;
            item.style.background = `linear-gradient(${direction},${swatch})`;
            item.setAttribute("data-swatch", swatch);
            i++;
        }

        $(`#${this.mapIdentifier}-color-indicator`).css("background", this.selectedGradient);
    }

    public applyNewGradientSelection = (e, isMirrorInvocation, isMirrorInverted) => {
        if (e && e.currentTarget) {
           
            let inverted = $(`#${this.mapIdentifier}-color-picker-invert`).prop("checked");
            let mirrored = $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked");
            let swatch: string = e.currentTarget.getAttribute("data-swatch");
            let swatchItems: Array<string> = swatch.replace(/\s/g, '').split(',');

            if (isMirrorInvocation)
                inverted = isMirrorInverted;

            var selectedSwatch: Array<string> = this.swatches.find((element) => {
                return element.sort().toString() === swatchItems.sort().toString();
            });

            var selectedIndex: number = this.swatches.findIndex((element) => {
                return element.sort().toString() === swatchItems.sort().toString();
            });

            if (selectedSwatch) {
                let direction = inverted ? 'to right' : 'to left';
                this.selectedGradient = `linear-gradient(${direction}, ${selectedSwatch[0]}, ${selectedSwatch[1]}, ${selectedSwatch[2]}, ${selectedSwatch[3]}, ${selectedSwatch[4]})`;
                $(`#${this.mapIdentifier}-color-indicator`).css("background", this.selectedGradient);
                $(`#${this.mapIdentifier}-selected-swatch`).val(selectedIndex);

                if (inverted)
                    selectedSwatch = selectedSwatch.slice().reverse();

                this.selectedSwatch = selectedSwatch;
                this.mapReference.updateFeatureGradients(selectedSwatch);
                this.mapReference.updateLegendGradients(selectedSwatch);

                if (mirrored && this.siblingMenuReference && !isMirrorInvocation) {
                    this.siblingMenuReference.applyNewGradientSelection(e, true, inverted);
                } 
            }
        }
    }

    public setTransparency = (e, isMirrorInvocation: boolean) => {
        if (e && e.currentTarget) {
            let mirrored = $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked");
            let transparency = $(e.currentTarget).val()
            let opacity = 1 - transparency / 100

            this.mapReference.getLayer(MapLayer.Address).setOpacity(opacity)
            this.mapReference.getLayerByType(GeographyType.CensusTract).setOpacity(opacity);
            this.mapReference.getLayerByType(GeographyType.County).setOpacity(opacity);

            $(`#${this.mapIdentifier}-current-transparency`).text(transparency);

            if (isMirrorInvocation)
                $(`#${this.mapIdentifier}-transparency`).val(transparency);

            if (mirrored && !isMirrorInvocation && this.siblingMenuReference) {
                this.siblingMenuReference.setTransparency(e, true);
            }
        }
    }

    public setBlur = (e, isMirrorInvocation: boolean) => {
        if (e && e.currentTarget) {
            let mirrored = $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked");
            let blur = parseInt($(e.currentTarget).val());
            (this.mapReference.getLayer(MapLayer.Address) as Heatmap).setBlur(blur);

            $(`#${this.mapIdentifier}-current-blur`).text(blur);
            if (blur > 0)
                $(`#${this.mapIdentifier}-heatmap-legend`).show()
            else
                $(`#${this.mapIdentifier}-heatmap-legend`).hide()

            if (isMirrorInvocation)
                $(`#${this.mapIdentifier}-blur`).val(blur);

            if (mirrored && !isMirrorInvocation && this.siblingMenuReference) {
                this.siblingMenuReference.setBlur(e, true);
            }
        }
    }

    public setRadius = (e, isMirrorInvocation: boolean) => {
        if (e && e.currentTarget) {
            let mirrored = $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked");
            let radius = parseInt($(e.currentTarget).val());
            (this.mapReference.getLayer(MapLayer.Address) as Heatmap).setRadius(radius);

            $(`#${this.mapIdentifier}-current-radius`).text(radius);

            if (isMirrorInvocation)
                $(`#${this.mapIdentifier}-radius`).val(radius);

            if (mirrored && !isMirrorInvocation && this.siblingMenuReference) {
                this.siblingMenuReference.setRadius(e, true);
            }
        }
    }

    public bindCallbacks = () => {
        $(`#${this.mapIdentifier}-style-menu-btn`).on("click", this.toggleTransition);
        $(`#${this.mapIdentifier}-style-menu`).on("transitionend webkitTransitionEnd oTransitionEnd", this.toggleTransitionEnd);
        $(`#${this.mapIdentifier}-color-picker-invert`).on("click", this.toggleInvertColors);
        $(`#${this.mapIdentifier}-color-picker-dropdown a`).on("click", (e) => { this.applyNewGradientSelection(e, false, false) });
        $(`#${this.mapIdentifier}-mirror-checkbox`).on("click", this.toggleMirroring);
        $(`#${this.mapIdentifier}-count-checkbox`).on("click", this.updateCount);
        $(`#${this.mapIdentifier}-data-precision-dropdown a`).on("click", (e) => { this.applyNewDataPrecision(e, false) });
        $(`#${this.mapIdentifier}-transparency`).on("input", (e) => { this.setTransparency(e, false) });
        $(`#${this.mapIdentifier}-radius`).on("input", (e) => { this.setRadius(e, false) });
        $(`#${this.mapIdentifier}-blur`).on("input", (e) => { this.setBlur(e, false) });
    }

    public initializeStyles = () => {
        $(`#${this.mapIdentifier}-transparency`).trigger("input");
        $(`#${this.mapIdentifier}-radius`).trigger("input");
        $(`#${this.mapIdentifier}-blur`).trigger("input");
        this.applyLinearGradients();
        this.siblingMenuReference.applyLinearGradients();
        if ($(`#cohort-mirror-checkbox`).prop("checked") && this.mapIdentifier == "context")
            this.stylePreferences.swatchIndex = $("#cohort-selected-swatch").val()
        $(`#${this.mapIdentifier}-color-picker-dropdown a`).eq(this.stylePreferences.swatchIndex).trigger("click");

        if (this.stylePreferences.mirror) {
            $(`#${this.mapIdentifier}-mirror-checkbox`).val(true);
            $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked", true);
        }
        if (this.stylePreferences.cohortAltFlag) {
            $(`#${this.mapIdentifier}-count-checkbox`).val(true);
            $(`#${this.mapIdentifier}-count-checkbox`).prop("checked", true);
            this.mapReference.updateFeatureGradients(this.selectedSwatch);
            this.mapReference.updateLegendGradients(this.selectedSwatch);
        }
        if (!$(`#show-data-points-${this.mapIdentifier}-map`).prop("checked"))
        {
            this.mapReference.toggleLayer(MapLayer.Address, false);
        }
    }

    public toggleMirroring = (e) => {
        if (e && e.currentTarget && this.siblingMenuReference) {
            $(`#${this.siblingMenuReference.mapIdentifier}-mirror-checkbox`).prop("checked", e.currentTarget.checked);
            $(`#${this.siblingMenuReference.mapIdentifier}-mirror-checkbox-value`).val(e.currentTarget.checked);
            $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked", e.currentTarget.checked);
            $(`#${this.mapIdentifier}-mirror-checkbox-value`).val(e.currentTarget.checked);
            $(`#${this.mapIdentifier}-transparency`).trigger("input");
            $(`#${this.mapIdentifier}-radius`).trigger("input");
            $(`#${this.mapIdentifier}-blur`).trigger("input");
        
            if ($(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked")) {
                let selectedIndex: number = this.swatches.findIndex((element) => {
                    return element.sort().toString() === this.selectedSwatch.sort().toString();
                });
                let invert = $(`#${this.mapIdentifier}-color-picker-invert`).prop("checked");

                let cohortDataPrecision = $(`#cohort-selected-precision`).val();
                this.selectedDataPrecision = cohortDataPrecision;

                $(`#${this.siblingMenuReference.mapIdentifier}-color-picker-invert`).prop("checked", invert);
                $(`#${this.siblingMenuReference.mapIdentifier}-color-picker-dropdown a`).eq(selectedIndex).trigger("click");
                $(`#${this.siblingMenuReference.mapIdentifier}-data-precision-dropdown a`).eq(this.selectedDataPrecision - 1).trigger("click", true);
            }
        }
    }
    public updateCount = (e) => {
        if (e && e.currentTarget) {      
            this.mapReference.updateFeatureGradients(this.selectedSwatch);
            this.mapReference.updateLegendGradients(this.selectedSwatch);
        }
    }
    private toggleTransition = (e) => {
        var styleMenu = $(`#${this.mapIdentifier}-style-menu`);
        if (!styleMenu.hasClass("style-menu-expanding")) {
            styleMenu.toggleClass("style-menu-expanding");
            styleMenu.toggleClass("style-menu-expanded");
            styleMenu.toggleClass("style-menu");
        }
    }

    private toggleTransitionEnd = (e) => {
        if (e && e.originalEvent && e.originalEvent.propertyName === "height") {
            var styleMenu = $(`#${this.mapIdentifier}-style-menu`);
            styleMenu.toggleClass("style-menu-expanding");
        }
    }

    private toggleInvertColors = (e) => {
        if (e && e.currentTarget) {
            let mirrored = $(`#${this.mapIdentifier}-color-mirror-checkbox-container`).prop("checked");
            this.applyLinearGradients(e.currentTarget.checked);

            if (mirrored && this.siblingMenuReference)
                this.siblingMenuReference.applyLinearGradients(e.currentTarget.checked);
        }
    }
    public applyNewDataPrecision = (e, isMirrorInvocation) => {
        if (e && e.currentTarget) {

            let dataPrecisionValue: number = e.currentTarget.getAttribute("data-value");
            let mirrored = $(`#${this.mapIdentifier}-mirror-checkbox`).prop("checked");
            if (dataPrecisionValue) {
                document.getElementById(`${this.mapIdentifier}-data-indicator`).innerHTML = "Data Precision (" + dataPrecisionValue.toString() + ")";

                this.selectedDataPrecision = dataPrecisionValue;
                $(`#${this.mapIdentifier}-selected-precision`).val(dataPrecisionValue);
                this.mapReference.updateFeatureDataPrecision(dataPrecisionValue);
                this.mapReference.updateLegendContent(dataPrecisionValue);
            }

            if (mirrored && this.siblingMenuReference && !isMirrorInvocation) {
                this.siblingMenuReference.applyNewDataPrecision(e, true);
            }
        }
    }

}