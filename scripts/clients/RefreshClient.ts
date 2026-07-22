import $ from 'jquery'
import { LoadController } from '../LoadController';
import { FeatureRefreshResponse } from '../models/refresh/FeatureRefreshResponse';
import { FeatureRefreshRequest } from '../models/refresh/FeatureRefreshRequest';
import { BaseAnalysisClient } from './BaseAnalysisClient';
import { CohortMap } from '../CohortMap';
import { Point } from 'ol/geom';
import { Coordinate } from 'ol/coordinate';
import { transform } from 'ol/proj'
import GeoJSON from 'ol/format/GeoJSON.js'
import { MapLayer } from '../models/MapLayer';
import { Heatmap } from 'ol/layer';

export class RefreshClient extends BaseAnalysisClient {

    private _loadController: LoadController
    private _map: CohortMap

    constructor(loadController: LoadController, map: CohortMap) {
        super();
        this._loadController = loadController;
        this._map = map;
    }

    public InitializeTriggers() {
        
    }

    public PostRefresh = (target: string) => {
        let form = $("#selectForm");

        if (form) {
            let jsonData = this.serializeFormToJson(form);
            jsonData = this.convertSingleValueToArray(jsonData, "StudyAreaCounties");
            jsonData = this.convertSingleValueToArray(jsonData, "StudyAreaTracts");

            let selectedStudyArea;
            if( jsonData["Geography"] === "County")
                selectedStudyArea = jsonData["StudyAreaCounties"];
            if (jsonData["Geography"] === "CensusTract")
                selectedStudyArea = jsonData["StudyAreaTracts"]

            jsonData = this.convertGeographyToEnum(jsonData);
            jsonData = this.convertDataTypeToEnum(jsonData);

            let points: Array<Coordinate> = [];
            let addresses = (this._map.getLayer(MapLayer.Address) as Heatmap).getSource().getFeatures();

            for (const address of addresses) {
                let point = address.getGeometry() as Point;

                if (point) {
                    points.push(transform(point.getCoordinates(), 'EPSG:3857', 'EPSG:4326'));
                }
            }

            if (target === "cohort") {
                const request: FeatureRefreshRequest = {
                    Geography: jsonData["Geography"],
                    DataType: 3,
                    StudyArea: selectedStudyArea,
                    Target: "cohort",
                    AddressPoints: points
                };

                this.StartRefresh(target, request);
            }
            else if (target === "context") {
                const request: FeatureRefreshRequest = {
                    Geography: jsonData["Geography"],
                    DataType: jsonData["Demographics"],
                    StudyArea: selectedStudyArea,
                    Target: "context",
                    AddressPoints: points
                };

                if (request.DataType || request.DataType === 0)
                    this.StartRefresh(target, request);
            }
        }
    }

    private StartRefresh = (target: string, request: FeatureRefreshRequest) => {
        $.ajax({
            type: 'POST',
            url: '/Refresh/RefreshFeatures',
            data: JSON.stringify(request),
            contentType: 'application/json',
            success: (response: FeatureRefreshResponse) => {
                if (response.success) {
                    if (response.features && response.features.length > 0)
                        this.UpdateFeatures(target, response);
                    this._loadController.stopLoading();
                } else {
                    console.error("Unable to refresh map features: " + response.message);
                    this._loadController.stopLoading();
                    return;
                }
            },
            error: () => {
                console.error("Unexpected error encountered while requesting refreshed features.");
                this._loadController.stopLoading();
                return;
            }
        });
    }

    private UpdateFeatures = (target: string, response: FeatureRefreshResponse) => {
        try {
            let geoJson = new GeoJSON();
            let legend = this._map.legend;
            legend.dataBreaksAlt = response.altDataBreaks;
            legend.titleAlt = response.altLegendTitle;
            legend.unitAlt = response.altDataUnit;
            legend.dataBreaks = response.dataBreaks;
            legend.title = response.legendTitle;
            legend.unit = response.dataUnit;

            let features = geoJson.readFeatures(response.features);
                
            this._map.updateFeatureData(features);
            this._map.updateFeatureGradients(this._map.styleMenu.selectedSwatch);
            this._map.updateLegendGradients(this._map.styleMenu.selectedSwatch);
        }
        catch(e) {
            console.error("Unexpected error encountered while refreshing map target.", e);
        }
    }
}
