
import $ from 'jquery'
import Map from 'ol/Map.js'
import View from 'ol/View.js'
import XYZ from 'ol/source/XYZ.js'
import Vector from 'ol/source/Vector.js'
import { Heatmap, VectorImage } from 'ol/layer'
import TileLayer from 'ol/layer/Tile.js'
import VectorLayer from 'ol/layer/Vector.js'
import VectorImageLayer from 'ol/layer/VectorImage.js'
import VectorSource from 'ol/source/Vector.js'
import { Icon, Style, Stroke, Fill, RegularShape } from 'ol/style'
import GeoJSON from 'ol/format/GeoJSON.js'
import Feature, { FeatureLike } from 'ol/Feature.js'
import MapBrowserEvent from 'ol/MapBrowserEvent.js'
import Overlay from 'ol/Overlay.js';
import { transform, useGeographic } from 'ol/proj'
import { Geometry, Point } from 'ol/geom'
import { defaults } from 'ol/control'
import { DetailPopup } from './DetailPopup'
import { FeatureDataExtractor } from './helpers/FeatureDataExtractor'
import { Legend } from './Legend'
import { MapToolbox } from './MapToolbox'
import { MapComponent } from './MapComponent'
import { ExportButton } from './ExportButton'
import { StylePreferences } from './models/StylePreferences'
import { StyleMenu } from './StyleMenu'
import { LoadController } from './LoadController'
import { click, platformModifierKey, platformModifierKeyOnly, shiftKeyOnly } from 'ol/events/condition.js';
import { DragBox, Select, defaults as defaultInteraction } from 'ol/interaction.js';
import { getWidth, intersects } from 'ol/extent'
import { transformExtent } from 'ol/proj'
import { defaults as defaultControls, ScaleLine, Attribution } from 'ol/control.js';
import { Compass } from './Compass'
import { AnalysisMetadata } from './models/AnalysisMetadata'
import { MapController } from './MapController'
import { RefreshClient } from './clients/RefreshClient'
import { MapLayer } from './models/MapLayer'
import { MapFeature } from './models/MapFeature'
import { GeographyType } from './models/GeographyType'
import EventType from 'ol/MapBrowserEventType'
import MapBrowserEventType from 'ol/MapBrowserEventType'
import { SelectEvent } from 'ol/interaction/Select'
import { StudyAreaConfirmationDialog } from './StudyAreaConfirmationDialog'
import { HelpInfo } from './HelpInfo'

export class CohortMap {

    public parentId: string;
    public mapIdentifier: string;

    public map: Map;
    public detailPopup: DetailPopup;
    public studyAreaConfirmation: StudyAreaConfirmationDialog;
    public pointer: Feature;
    public legend: Legend;
    public styleMenu: StyleMenu;
    public helpInfo: HelpInfo;
    private highlight: Feature;
    private boxSelectedFeatures: Array<Feature> = [];
    private singleSelectedFeatures: Array<Feature> = [];

    private baseTileLayer: TileLayer<XYZ>;
    private addressLayer: Heatmap;
    private addressBorderLayer: VectorImageLayer<Vector>;
    private tractLayer: VectorImageLayer<Vector>;
    private countyLayer: VectorImageLayer<Vector>;
    private stateBorderLayer: VectorImageLayer<Vector>;

    private dragBox: DragBox;
    public singleSelectStudyArea: Select;
    public singleSelectDetail: Select;
    private popupOverlay: Overlay;
    
    private exportButton: ExportButton;
    private compass: Compass;
    
    private attribution: Attribution;
    private featureDataExtractor: FeatureDataExtractor;
    private loadController: LoadController;

    private scaleControl: ScaleLine = new ScaleLine({
        units: 'us',
        bar: true,
        steps: 4,
        text: true,
        minWidth: 140,
    });

    private bottomRightToolbox: MapToolbox;
    private topRightToolbox: MapToolbox;
    private bottomLeftToolbox: MapToolbox;

    private countyFeatures = [];
    private tractFeatures = [];
    private addrFeatures = [];

    public hasCountyFeatures: boolean = false;
    public hasTractFeatures: boolean = false;

    private analysisMetadata: AnalysisMetadata;

    private _refreshClient: RefreshClient;

    constructor(parentId: string, mapIdentifier: string, featureDataTypeFilter: Array<string>, featureDerivationTypeFilter: Array<string>, stylePreferences: StylePreferences, analysisMetadata: AnalysisMetadata, loadController: LoadController) {
        this.parentId = parentId;
        this.mapIdentifier = mapIdentifier;

        this.legend = new Legend(mapIdentifier);
        this.exportButton = new ExportButton(mapIdentifier);
        this.styleMenu = new StyleMenu(mapIdentifier, this, stylePreferences);
        this.helpInfo = new HelpInfo(mapIdentifier, this);
        this.compass = new Compass(mapIdentifier);
        this.attribution = new Attribution({
            collapsible: true,
        });
        this.analysisMetadata = analysisMetadata;
        this.studyAreaConfirmation = new StudyAreaConfirmationDialog(mapIdentifier, featureDataTypeFilter, featureDerivationTypeFilter, this);
        this.bottomRightToolbox = new MapToolbox(mapIdentifier, "bottom-right", new Array<MapComponent>(this.helpInfo,this.styleMenu, this.legend));
        this.bottomLeftToolbox = new MapToolbox(mapIdentifier, "bottom-left", new Array<MapComponent>(this.studyAreaConfirmation));
        this.topRightToolbox = new MapToolbox(mapIdentifier, "top-right", new Array<MapComponent>(this.compass, this.exportButton));
        this.detailPopup = new DetailPopup(mapIdentifier, featureDataTypeFilter, featureDerivationTypeFilter, this);
        this.featureDataExtractor = new FeatureDataExtractor(mapIdentifier, featureDataTypeFilter, featureDerivationTypeFilter);
        this.loadController = loadController;
        this._refreshClient = new RefreshClient(this.loadController, this);
    }

    public render = () => {
        $(`#${this.parentId}`).html(`
            <div id='${this.parentId}-map' class='map'"></div>

            ${this.bottomRightToolbox.renderSubComponent()}
            ${this.bottomLeftToolbox.renderSubComponent()}
            ${this.topRightToolbox.renderSubComponent()}
            ${this.detailPopup.renderSubComponent()}
        `);
    }

    public initializeMap = (stateJson: string, countyJson: string, tractJson: string, addrJson: string, sharedView: View, enableDefaultControls: boolean) => {
        let klass = this
        useGeographic();

        var host = window.location.protocol + "//" + window.location.host;

        var attributions = [];
        if (this.analysisMetadata.dataSource && this.analysisMetadata.vintage) {
            attributions = [
                `Data source: ${this.analysisMetadata.dataSource} Vintage: ${this.analysisMetadata.vintage}<br>${this.analysisMetadata.userState}`
            ]
        }

        this.baseTileLayer = new TileLayer({
            source: new XYZ({
                url: host + '/Tiles/{z}/{x}/{y}.png',
                attributions: attributions
            }),
            preload: Infinity
        });
        let geoJson = new GeoJSON();

        // Feature Layers
        let stateBorderFeatures = [];
        if (stateJson) {
            stateBorderFeatures = geoJson.readFeatures(stateJson);

            for (const feature of stateBorderFeatures) {
                feature.setStyle(
                    new Style({
                        fill: new Fill({
                            color: 'rgba(255,255,255,0.0)'
                        }),
                        stroke: new Stroke({
                            color: feature.getProperties().BorderColor,
                            width: feature.getProperties().BorderWidth,
                        })
                    })
                );
            }
        }

        let isDataHidden = !$(`#show-geo-data-${this.mapIdentifier}-map`).is(':checked');

        if (countyJson) {
            this.hasCountyFeatures = true;
            this.countyFeatures = geoJson.readFeatures(countyJson);
            for (const feature of this.countyFeatures) {
                if (isDataHidden)
                    this.setFeatureUncolored(feature);
                else
                    this.setFeatureMappedColor(feature);
            }
        }

        if (tractJson) {
            this.hasTractFeatures = true;
            this.tractFeatures = geoJson.readFeatures(tractJson);
            for (const feature of this.tractFeatures) {
                if (isDataHidden)
                    this.setFeatureUncolored(feature);
                else
                    this.setFeatureMappedColor(feature);
            }
        }

        if (addrJson) {
            this.addrFeatures = geoJson.readFeatures(addrJson, {
                dataProjection: 'EPSG:4326',
                featureProjection: 'EPSG:3857'
            });
            for (const feature of this.addrFeatures) {
                feature.setStyle(
                    new Style({
                        image: new Icon({
                            color: '#FF0000',
                            crossOrigin: 'anonymous',
                            src: '/icons/dot.svg',
                            width: 10
                        })
                    })
                )
            }
        }

        this.stateBorderLayer = new VectorImageLayer({
            source: new Vector({
                features: stateBorderFeatures
            }),
            zIndex: 90
        });

        this.countyLayer = new VectorImageLayer({
            source: new Vector({
                features: this.countyFeatures
            }),
            zIndex: 30
        });

        this.tractLayer = new VectorImageLayer({
            source: new Vector({
                features: this.tractFeatures
            }),
            zIndex: 40
        });

        this.addressLayer = new Heatmap({
            source: new Vector({
                features: this.addrFeatures,
            }),
            zIndex: 50,
            blur: 0,
            radius: 5,
            weight: function (feature) { return 1 }
        });

        this.popupOverlay = this.detailPopup.initializePopupOverlay();
        this.studyAreaConfirmation.initializePopup();

        this.pointer = new Feature(new Point([0, 0]));
        this.pointer.setStyle(new Style({
            image: new RegularShape({
                radius: 7,
                radius2: 0,
                angle: 0,
                points: 4,
                stroke: new Stroke({
                    color: '#000'
                })
            }),
            zIndex: 100
        }));

        let controls = defaults();
        if (!enableDefaultControls)
            controls.clear();

        this.map = new Map({
            layers: [
                this.baseTileLayer,
                this.stateBorderLayer,
                this.countyLayer,
                this.tractLayer,
                this.addressLayer,
                new VectorLayer({
                    source: new Vector({
                        features: [this.pointer]
                    }),
                    zIndex: 100
                })
            ],
            overlays: [this.popupOverlay, new Overlay({ element: $(`<div class="map-title">${this.mapIdentifier == "cohort" ? "Cohort" : "Comparison"}</div>`).get(0), position: [123, 456] })],
            target: `${this.parentId}-map`,
            view: sharedView,
            controls: controls.extend([this.bottomRightToolbox.initializeControl(), this.bottomLeftToolbox.initializeControl(), this.topRightToolbox.initializeControl(), this.scaleControl, this.attribution]),
            interactions: defaultInteraction({
                shiftDragZoom: false,
                doubleClickZoom: false
            })
        });

        this.singleSelectDetail = new Select({
            layers: [this.countyLayer, this.tractLayer, this.addressLayer],
            condition: (e) => {
                return click(e) && !platformModifierKey(e) && !shiftKeyOnly(e);
            }
        });

        this.map.addInteraction(this.singleSelectDetail);

        if (this.mapIdentifier === "cohort") {
            this.dragBox = new DragBox({
                condition: platformModifierKeyOnly,
            });

            this.singleSelectStudyArea = new Select({
                layers: [this.countyLayer, this.tractLayer],
                condition: (e) => {
                    return click(e) && shiftKeyOnly(e);
                }
            });

            this.dragBox.on('boxstart', this.startDragboxSelect);
            this.dragBox.on('boxend', this.endDragboxSelect);
            this.map.addInteraction(this.dragBox);
            this.map.addInteraction(this.singleSelectStudyArea);

            this.map.once("rendercomplete", (e) => {
                this.restoreLayerState();
                this.styleMenu.initializeStyles();
                this.loadController.stopLoading(); 
            });

            this.helpInfo.bindCallbacks();
        }
        else {
            this.updateInsersectionLayer();
            this.map.once("rendercomplete", (e) => {
                this.restoreLayerState();
                this.styleMenu.initializeStyles();
                this.loadController.stopLoading();
            });
        }

        let featuresUnchecked;
        let featuresToFilter;
        let featureType = this.hasTractFeatures ? "tract" : "county";

        if (featureType === "county") {
            featuresUnchecked = $(".county-study-area:not(:checked)");
            featuresToFilter = this.countyFeatures;
        }
        else if (featureType === "tract") {
            featuresUnchecked = $(".tract-study-area:not(:checked)");
            featuresToFilter = this.tractFeatures;
        }

        if (featuresUnchecked) {
            let filteredFeatures = [];
            for (const featureInput of featuresUnchecked) {
                let feature = featuresToFilter.filter(f => f.getProperties()["Geoid"] === featureInput.value)
                if (feature && feature[0])
                    filteredFeatures.push(feature[0]);
            }
            this.toggleFeatures(filteredFeatures, featureType, "remove");
        }

        this.styleMenu.bindCallbacks();        
    }

    public handleOnMapClick = (event: MapBrowserEvent<PointerEvent>) => {
        let features = this.map.getFeaturesAtPixel(event.pixel, { layerFilter: (layer) => { return layer !== this.stateBorderLayer && layer !== this.addressBorderLayer } })
        if (features.includes(this.highlight)
            && (!event.originalEvent.shiftKey || this.mapIdentifier === "context")) {           
            features.forEach(function (feature)
            {
                if (this && !this.singleSelectedFeatures.includes(feature.getGeometry()) &&
                    !this.boxSelectedFeatures.includes(feature.getGeometry()))
                {
                    this.singleSelectDetail.getFeatures().clear();
                    this.setFeatureMappedColor(this.highlight);
                    this.highlight = undefined;
                }                
            })
            
            if (this.detailPopup.isDisplayed())
                this.closePopup(false);

            event.stopPropagation();
            event.preventDefault();
        }
    }

    /**
     * Close the DetailPopup.
     * 
     * @param shouldBlur - Flag for if the popup should remove focus. Default true.
     * @param shouldClearHighlight - Flag fir if the highlighted feature should be reset. Default true.
     * @returns
     */
    public closePopup(shouldBlur: boolean = true, shouldClearHighlight: boolean = true) {
        this.detailPopup.setPosition(undefined, this.parentId);

        if (shouldBlur) {
            this.detailPopup.blur();
        }
   
        if (shouldClearHighlight
            && !this.boxSelectedFeatures.includes(this.highlight) && !this.singleSelectedFeatures.includes(this.highlight)) {
            this.setFeatureMappedColor(this.highlight);
        }

        return false
    }

    public closeStudyAreaConfirmationPopup() {
        this.studyAreaConfirmation.setPosition(undefined, this.parentId);
        this.studyAreaConfirmation.blur();
        this.setFeatureMappedColor(this.highlight);
        return false
    }

    public updateFeatureData = (fromFeatures: Array<Feature>) => {
        let toFeatures : Array<Feature>;
        let geometry = "";
        if (this.hasCountyFeatures) {
            geometry = "County";
            toFeatures = this.countyLayer.getSource().getFeatures();
        }
        else if (this.hasTractFeatures) {
            geometry = "CensusTract";
            toFeatures = this.tractLayer.getSource().getFeatures();
        }
        else {
            return;
        }
            

        for (const feature of fromFeatures) {
            const geoId = feature.get("Geoid");
            let featureSearch = toFeatures.filter(f => f.get("Geoid") === geoId);

            if (featureSearch.length > 0) {
                let toFeature = featureSearch[0];

                this.featureDataExtractor.copyDataByTypeIndicator(geometry, feature as Feature, toFeature);
                this.featureDataExtractor.copyFeatureColor(feature as Feature, toFeature);
            }
        }
    }

    public updateFeatureGradients = (colorMap: Array<string>) => {
        let cohortAlt = $(`#cohort-count-checkbox`).prop("checked");

        let isDataHidden = false;
        if (this.mapIdentifier === "cohort") {
            if (cohortAlt)
                this.legend.populateLegend(this.legend.titleAlt, this.legend.dataBreaksAlt, this.legend.unitAlt, 0, "");
            else
                this.legend.populateLegend(this.legend.title, this.legend.dataBreaks, this.legend.unit, $(`#cohort-selected-precision`).val(), "");
            isDataHidden = !$("#show-geo-data-cohort-map").is(':checked');
        }
        else if (this.mapIdentifier === "context") {
            this.legend.populateLegend(this.legend.title, this.legend.dataBreaks, this.legend.unit, $(`#context-selected-precision`).val(), "");
            isDataHidden = !$("#show-geo-data-cohort-map").is(':checked');
        }

        let layer = this.getLayer(MapLayer.Geography) as VectorImageLayer<Vector>;

        if (!layer)
            return;

        let source = layer.getSource();
        if (source && !isDataHidden) {
            let features = source.getFeatures();
            for (let feature of features) {
                this.setFeatureMappedColor(feature);
            }
        }
        else if (source && isDataHidden) {
            let features = source.getFeatures();
            for (let feature of features) {
                this.setFeatureUncolored(feature);
            }
        }
        this.updateInsersectionLayer();
    }

    public updateLegendGradients = (colorMap: Array<string>) => {
        this.legend.updateLegendColors(colorMap);
    }

    public updateFeatureDataPrecision = (selectedDataPrecision: number) => {
        this.studyAreaConfirmation.selectedDataPrecision = selectedDataPrecision;
    }

    public updateLegendContent = (selectedDataPrecision: number) => {
        let cohortAlt = $(`#cohort-count-checkbox`).prop("checked");
        if (!cohortAlt) 
            this.legend.updateLegendData(selectedDataPrecision);
    }

    public deselectAllFeatures = () => {
        if (this.boxSelectedFeatures) {
            for (const feature of this.boxSelectedFeatures) {
                this.setFeatureMappedColor(feature);
            }
            this.boxSelectedFeatures = [];
        }

        if (this.singleSelectedFeatures) {
            for (const feature of this.singleSelectedFeatures) {
                this.setFeatureMappedColor(feature);
            }
            this.singleSelectedFeatures = [];
        }
    }

    public removeFeatures = (features: Array<FeatureLike>, featureType: string) => {
        let disjointAddresses = [];
        if (featureType === "county") {
            features.forEach((f) => this.countyLayer.getSource().removeFeature(f as Feature<Geometry>));
            disjointAddresses = this.getDisjointAddresses(this.countyLayer.getSource().getFeatures());
        }
        else if (featureType === "tract") {
            features.forEach((f) => this.tractLayer.getSource().removeFeature(f as Feature<Geometry>));
            disjointAddresses = this.getDisjointAddresses(this.tractLayer.getSource().getFeatures());
        }


        let addressesToRemove = this.getIntersectingAddresses(features);
        addressesToRemove = addressesToRemove.concat(disjointAddresses);
        addressesToRemove.forEach((f) => this.addressLayer.getSource().removeFeature(f as Feature<Geometry>));
    }

    public getFeatures = (feature: MapFeature) => {
        switch (feature) {
            case MapFeature.Address:
                return this.addrFeatures;
            case MapFeature.Geography:
                if (this.hasCountyFeatures) {
                    return this.countyFeatures;
                }
                else if (this.hasTractFeatures) {
                    return this.tractFeatures;
                }
                break;
        }
    }

    public toggleAllFeatures = (features: Array<FeatureLike>, checked: boolean, featureType: string) => {
        if (checked) {
            let layer = featureType === "county" ? this.countyLayer : this.tractLayer;
            // Normalize feature list
            features.forEach((f) => {
                if (f.getGeometry().getType() == "Point") {
                    this.addressLayer.getSource().removeFeature(f as Feature<Geometry>)
                    this.addressLayer.getSource().addFeature(f as Feature<Geometry>)
                }
                else {
                    layer.getSource().removeFeature(f as Feature<Geometry>)
                    layer.getSource().addFeature(f as Feature<Geometry>)
                }
            });
        }
        else {
            this.removeFeatures(features, featureType)
        }

        this.updateInsersectionLayer();
        var text = checked ? "All" : "No";

        $('#study-area-options').find('.state-study-area').prop('checked', checked);
        $('#study-area-options').find('.county-study-area').prop('checked', checked);
        $("#study-area-options").find('.tract-study-area').prop('checked', checked);

        $('#CensusTract-id').prop("checked") ?
            $("#study-area-text").text(`${text} Tracts Selected`) : $("#study-area-text").text(`${text} Counties Selected`);
    }

    public toggleFeatures = (features: Array<FeatureLike>, featureType: string, action: string) => {
        if (features != undefined && features.length > 0) {
            let layer = featureType === "county" ? this.countyLayer : this.tractLayer;

            if (action === "add") {
                features.forEach((f) => {
                    if (f.getGeometry().getType() == "Point") {
                        this.addressLayer.getSource().removeFeature(f as Feature<Geometry>)
                        this.addressLayer.getSource().addFeature(f as Feature<Geometry>)
                    }
                    else {
                        layer.getSource().removeFeature(f as Feature<Geometry>)
                        layer.getSource().addFeature(f as Feature<Geometry>)
                    }
                });
            }
            else if (action == "remove") {
                this.removeFeatures(features, featureType)
            }
            this.updateInsersectionLayer();
        }
    }

    public getLayer = (layer: MapLayer) => {
        switch (layer) {
            case MapLayer.Base:
                return this.baseTileLayer;
            case MapLayer.Address:
                return this.addressLayer;
            case MapLayer.Geography:
                if (this.hasCountyFeatures) {
                    return this.countyLayer;
                }
                else if (this.hasTractFeatures) {
                    return this.tractLayer;
                }
                break;
            case MapLayer.GeographyData:
                break;
            case MapLayer.GeographyIntersectionOutline:
                return this.addressBorderLayer;
            case MapLayer.StateOutline:
                return this.stateBorderLayer;
        }
    }

    public getLayerByType = (type: GeographyType) => {
        switch (type) {
            case GeographyType.Address:
                return this.addressLayer;
            case GeographyType.CensusTract:
                return this.tractLayer;
            case GeographyType.County:
                return this.countyLayer;
            case GeographyType.State:
                return this.stateBorderLayer;
        }
    } 

    public toggleLayer = (layer: MapLayer, checked: boolean) => {
        switch (layer) {
            case MapLayer.Base:
                this.baseTileLayer.setVisible(checked);
                break;
            case MapLayer.Address:
                this.addressLayer.setVisible(checked);
                break;
            case MapLayer.Geography:
                if (this.hasCountyFeatures) {
                    this.countyLayer.setVisible(checked);
                }
                else if (this.hasTractFeatures) {
                    this.tractLayer.setVisible(checked);
                }
                break;
            case MapLayer.GeographyData:
                if (this.hasCountyFeatures) {
                    for (let feature of this.countyLayer.getSource().getFeatures()) {
                        if (checked) {
                            this.setFeatureMappedColor(feature);
                        }
                        else {
                            this.setFeatureUncolored(feature);
                        }
                    }
                }
                else if (this.hasTractFeatures) {
                    for (let feature of this.tractLayer.getSource().getFeatures()) {
                        if (checked) {
                            this.setFeatureMappedColor(feature);
                        }
                        else {
                            this.setFeatureUncolored(feature);
                        }
                    }
                }
                break;
            case MapLayer.GeographyIntersectionOutline:
                this.addressBorderLayer.setVisible(checked);
                break;
            case MapLayer.StateOutline:
                this.stateBorderLayer.setVisible(checked);
                break;
        }
    }

    public getDisjointAddresses = (selectedFeatures: Array<FeatureLike>) => {
        const disjointAddresses = new Array<FeatureLike>();
        const addressFeatures = this.addressLayer.getSource().getFeatures();

        for (const address of addressFeatures) {
            const addrLatLon = transform((address.getGeometry() as Point).getCoordinates(), 'EPSG:3857', 'EPSG:4326');
            if (!selectedFeatures.some(feature => (feature.getGeometry() as Geometry).intersectsCoordinate(addrLatLon))) {
                disjointAddresses.push(address);
            }
        }

        return disjointAddresses;
    }

    /// Get addresses from the maps address layer that intersect the given features. 
    public getIntersectingAddresses = (selectedFeatures: Array<FeatureLike>) => {
        const intersectingAddresses = new Array<FeatureLike>();
        const addressFeatures = this.addressLayer.getSource().getFeatures();

        for (const address of addressFeatures) {
            const addrLatLon = transform((address.getGeometry() as Point).getCoordinates(), 'EPSG:3857', 'EPSG:4326');
            if (selectedFeatures.some(feature => (feature.getGeometry() as Geometry).intersectsCoordinate(addrLatLon))) {
                intersectingAddresses.push(address);
            }
        }

        return intersectingAddresses;
    }

    /// Get addresses from a given address subset that intersects the given features.
    public getIntersectingAddressesBySubset = (selectedFeatures: Array<FeatureLike>, addressFeatures: Array<FeatureLike>) => {
        const intersectingAddresses = new Array<FeatureLike>();
        for (const address of addressFeatures) {
            const addrLatLon = transform((address.getGeometry() as Point).getCoordinates(), 'EPSG:3857', 'EPSG:4326');
            if (selectedFeatures.some(feature => (feature.getGeometry() as Geometry).intersectsCoordinate(addrLatLon))) {
                intersectingAddresses.push(address);
            }
        }

        return intersectingAddresses;
    }

    public getIntersectingFeatures = (baseFeatures: Array<FeatureLike>, addressFeatures: Array<FeatureLike>) => {
        const intersectingFeatures = new Array<FeatureLike>();
        for (const address of addressFeatures) {
            const addrLatLon = transform((address.getGeometry() as Point).getCoordinates(), 'EPSG:3857', 'EPSG:4326');
            let feature = baseFeatures.filter(feature => (feature.getGeometry() as Geometry).intersectsCoordinate(addrLatLon));

            if (feature && feature[0] && !intersectingFeatures.includes(feature[0]))
                intersectingFeatures.push(new Feature(feature[0].getGeometry()));
        }
        return intersectingFeatures;
    }

    public refresh = () => {
        this._refreshClient.PostRefresh(this.mapIdentifier);
    }

    private setFeatureMappedColor(feature: Feature) {
        if (feature == undefined)
            return
        if (feature.getGeometry().getType() == "Point") {
            feature.setStyle(
                new Style({
                    image: new Icon({
                        color: '#FF0000',
                        crossOrigin: 'anonymous',
                        src: '/icons/dot.svg',
                        width: 10
                    })
                })
            )
        }
        else {
            feature.setStyle(
                new Style({
                    fill: new Fill({
                        color: this.featureDataExtractor.getFeatureColor(feature, this.styleMenu.selectedSwatch)
                    }),
                    stroke: new Stroke({
                        color: feature.getProperties().BorderColor,
                        width: feature.getProperties().BorderWidth,
                    })
                })
            )
        }
    }

    private setFeatureHighlightColor(feature: Feature, shouldStoreHighlight: boolean = true) {
        if (feature == undefined)
            return

        if (feature.getGeometry().getType() === "Point") {
            feature.setStyle(
                new Style({
                    image: new Icon({
                        color: '#8bc968',
                        crossOrigin: 'anonymous',
                        src: '/icons/dot.svg',
                        width: 10
                    })
                })
            )
        }
        else {
            feature.setStyle(new Style({
                fill: new Fill({
                    color: '#8bc968'
                }),
                stroke: new Stroke({
                    color: feature.getProperties().BorderColor,
                    width: feature.getProperties().BorderWidth,
                })
            }));
        }

        if (shouldStoreHighlight )
            this.highlight = feature
    }

    private setFeatureUncolored(feature: Feature) {
        feature.setStyle(new Style({
            fill: new Fill({
                color: 'transparent'
            }),
            stroke: new Stroke({
                color: feature.getProperties().BorderColor,
                width: feature.getProperties().BorderWidth,
            })
        }));
    }

    private startDragboxSelect = () => {
        this.deselectAllFeatures();
    }

    private endDragboxSelect = (e) => {
        const layer = this.hasCountyFeatures ? this.countyLayer : this.tractLayer;
        const featureType = this.hasCountyFeatures ? "county" : "tract";
        const boxExtent = this.dragBox.getGeometry().getExtent();
        const extent = transformExtent(boxExtent, 'EPSG:3857', 'EPSG:4326');

        const projWidth = getWidth(this.map.getView().getProjection().getExtent());
        const worldsAway = Math.round(extent[0] / projWidth);
        extent[0] = extent[0] - worldsAway * projWidth;
        extent[2] = extent[2] - worldsAway * projWidth;

        const features = [];
        const unselectedFeatures = [];

        layer.getSource().forEachFeatureIntersectingExtent(extent, (feature) => {
            features.push(feature);
        });

        layer.getSource().forEachFeature((feature) => {
            if (!features.includes(feature)) {
                unselectedFeatures.push(feature);
            }
        });

        if (features && features.length > 0) {
            this.boxSelectedFeatures = features;
            for (const feature of this.boxSelectedFeatures) {
                feature.setStyle(new Style({
                    fill: new Fill({
                        color: '#8bc968'
                    }),
                    stroke: new Stroke({
                        color: feature.getProperties().BorderColor,
                        width: feature.getProperties().BorderWidth,
                    })
                }))
            }

            let addresses = this.getIntersectingAddresses(this.boxSelectedFeatures);
            this.studyAreaConfirmation.setContent(this.boxSelectedFeatures, addresses, featureType);
            this.studyAreaConfirmation.setPosition(e.coordinate, this.parentId);
        }
    }

    /**
     * Handle the selection of a single feature for the display of feature details. 
     * Highlights the selected feautre and displays a detail dialog (DetailPopup) with information unpacked from the 
     * features properties. Exposed publicly to orchestrate dialog display between multiple mirrored maps. 
     * 
     * @param e - The SelectEvent created by OpenLayers wrapping the details for the map interation. (No action if undefined)
     */
    public handleSingleDetailSelect = (e: SelectEvent) => {
        const isMapShown = $(`#${this.mapIdentifier}-map-container`).is(":visible");

        if (e && isMapShown) {

            let mapFeatures: Array<Feature<Geometry>>;
            if (this.hasCountyFeatures)
                mapFeatures = this.countyLayer.getSource().getFeatures();
            else if (this.hasTractFeatures)
                mapFeatures = this.tractLayer.getSource().getFeatures();

            if (e.selected && e.selected.length === 1) {
                const features = mapFeatures.filter(f => f.get("Geoid") === e.selected[0].get("Geoid"))
                let stateFeature;
                let countyFeature;
                let tractFeature;
                let addressFeature;

                if (features && features.length === 1) {
                    if (this.hasTractFeatures)
                        tractFeature = features[0];
                    else if (this.hasCountyFeatures)
                        countyFeature = features[0];

                    this.setFeatureHighlightColor(features[0]);
                    this.detailPopup.setContent(stateFeature, countyFeature, tractFeature, addressFeature);
                    this.detailPopup.setPosition(e.mapBrowserEvent.coordinate, this.parentId);
                }
                else if (e.selected[0].getGeometry().getType() === "Point") {
                    addressFeature = e.selected[0];
                    this.detailPopup.setContent(stateFeature, countyFeature, tractFeature, addressFeature);
                    this.detailPopup.setPosition(e.mapBrowserEvent.coordinate, this.parentId);
                }
                if (this.mapIdentifier == "context" || $("#context-map-container").is(":hidden"))
                    this.detailPopup.popupOverlay.panIntoView();
            }

            if (e.deselected && e.deselected.length === 1) {
                const features = mapFeatures.filter(f => f.get("Geoid") === e.deselected[0].get("Geoid"));
                if (features && features.length === 1) {
                    if (!this.boxSelectedFeatures.includes(features[0]) && !this.singleSelectedFeatures.includes(features[0])) {
                        this.setFeatureMappedColor(features[0]);
                    }
                    else {
                        this.setFeatureHighlightColor(features[0]);
                    }

                    if (!e.selected || e.selected.length === 0) {
                        if (this.highlight) {
                            this.setFeatureMappedColor(this.highlight);
                        }

                        this.closePopup();
                    }
                }
            }
        }
    }

    /**
     * Handle the selection of a single feature to be added to the study area selection. 
     * Highlights the selected feature and displays a detail dialog (DetailPopup) with controls for study area selection, or
     * simply moves the dialog if already displayed. 
     * 
     * @param e - The SelectEvent created by OpenLayers wrapping the details for the map interaction. (No action if undefined)
     */
    public handleSingleStudyAreaSelect = (e: SelectEvent) => {
        if (e) {
            if (this.highlight) {
                this.setFeatureMappedColor(this.highlight);
                this.highlight = undefined;
                this.closePopup(false, false);
            }

            const featureType = this.hasCountyFeatures ? "county" : "tract";
            let shouldSetContent = false;

            if (this.mapIdentifier === "cohort") {
                if (e.selected && e.selected.length === 1) {
                    
                    this.setFeatureHighlightColor(e.selected[0], false);
                    if (!this.singleSelectedFeatures.includes(e.selected[0]) && !this.boxSelectedFeatures.includes(e.selected[0])) {
                        this.singleSelectedFeatures.push(e.selected[0]);
                        shouldSetContent = true;
                    }
                    else if (this.singleSelectedFeatures.includes(e.selected[0])) {
                        this.setFeatureMappedColor(e.selected[0]);
                        this.singleSelectedFeatures.splice(this.singleSelectedFeatures.indexOf(e.selected[0]), 1);
                        shouldSetContent = true;
                    }
                    else if (this.boxSelectedFeatures.includes(e.selected[0])) {
                        this.setFeatureMappedColor(e.selected[0]);
                        this.boxSelectedFeatures.splice(this.boxSelectedFeatures.indexOf(e.selected[0]), 1);
                        shouldSetContent = true;
                    }
                }
                else if (e.deselected && e.deselected.length === 1) {
                    if (this.singleSelectedFeatures.includes(e.deselected[0])) {
                        this.setFeatureMappedColor(e.deselected[0]);
                        this.singleSelectedFeatures.splice(this.singleSelectedFeatures.indexOf(e.deselected[0]), 1);
                        shouldSetContent = true;
                    }
                    else if (this.boxSelectedFeatures.includes(e.deselected[0])) {
                        this.setFeatureMappedColor(e.deselected[0]);
                        this.boxSelectedFeatures.splice(this.boxSelectedFeatures.indexOf(e.deselected[0]), 1);
                        shouldSetContent = true;
                    }
                }

                if (shouldSetContent) {
                    let allSelectedFeatures = this.singleSelectedFeatures;
                    if (this.boxSelectedFeatures && this.boxSelectedFeatures.length > 0)
                        allSelectedFeatures = allSelectedFeatures.concat(this.boxSelectedFeatures);

                    if (allSelectedFeatures.length === 0) {
                        this.studyAreaConfirmation.blur();
                    }
                    else {
                        let addresses = this.getIntersectingAddresses(allSelectedFeatures);
                        this.studyAreaConfirmation.setContent(allSelectedFeatures, addresses, featureType);
                        this.studyAreaConfirmation.setPosition(e.mapBrowserEvent.coordinate, this.parentId);
                    }
                }
            }
        } 
    }

    private updateInsersectionLayer() {
        if (this.mapIdentifier === "context") {
            let addressBorderFeatures = []
            if (this.hasTractFeatures) {
                addressBorderFeatures = this.getIntersectingFeatures(this.tractLayer.getSource().getFeatures(), this.addrFeatures);
            }
            else if (this.hasCountyFeatures) {
                addressBorderFeatures = this.getIntersectingFeatures(this.countyLayer.getSource().getFeatures(), this.addrFeatures);
            }

            for (const feature of addressBorderFeatures) {
                feature.setStyle(
                    new Style({
                        fill: new Fill({
                            color: 'rgba(255,255,255,0.0)'
                        }),
                        stroke: new Stroke({
                            color: '#000000',
                            width: 3,
                        })
                    })
                )
            }

            if (this.addressBorderLayer) {
                this.map.removeLayer(this.addressBorderLayer);
            }

            this.addressBorderLayer = new VectorImageLayer({
                source: new Vector({
                    features: addressBorderFeatures
                }),
                zIndex: 91
            });
            this.map.addLayer(this.addressBorderLayer);

            if (!$("#show-intersection-context-map").is(':checked')) {
                this.addressBorderLayer.setVisible(false);
            }
        }
    }

    private restoreLayerState = () => {
        if (this.mapIdentifier === "cohort") {
            this.toggleLayer(MapLayer.Address, $("#show-data-points-cohort-map").is(':checked'));
            this.toggleLayer(MapLayer.Geography, $("#show-geos-cohort-map").is(':checked'));
            this.toggleLayer(MapLayer.GeographyData, $("#show-geo-data-cohort-map").is(':checked'));
            this.toggleLayer(MapLayer.StateOutline, $("#show-state-cohort-map").is(':checked'));
        }
        else if (this.mapIdentifier === "context") {
            this.toggleLayer(MapLayer.Address, $("#show-data-points-context-map").is(':checked'));
            this.toggleLayer(MapLayer.Geography, $("#show-geos-context-map").is(':checked'));
            this.toggleLayer(MapLayer.GeographyData, $("#show-geo-data-context-map").is(':checked'));
            this.toggleLayer(MapLayer.GeographyIntersectionOutline, $("#show-intersection-context-map").is(':checked'));
            this.toggleLayer(MapLayer.StateOutline, $("#show-state-context-map").is(':checked'));
        }
    }
}