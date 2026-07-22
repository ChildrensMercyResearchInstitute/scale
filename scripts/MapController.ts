
import View from 'ol/View.js'
import { containsCoordinate } from 'ol/extent'
import { transform } from 'ol/proj'
import $ from 'jquery'
import { CohortMap } from './CohortMap'
import { ExportMap } from './ExportMap'
import MapBrowserEvent from 'ol/MapBrowserEvent'
import Point from 'ol/geom/Point'
import { LoadController } from './LoadController'
import { MapLayer } from './models/MapLayer'

export class MapController {

    /// Control data display filters
    static cohortDataTypes: Array<string> = ['TotalPopulation','CohortCount'];
    static contextDataTypes: Array<string> = ['EthnicOrigin', 'PovertyStatus', 'LowIncome', 'RuralStatus', 'COILevelNational','COIScoreNational','COIZScoreNational'];
    static derivationTypes: Array<string> = ['InverseNormalization', 'SimpleNormalization'];

    static cohortMap: CohortMap;
    static contextMap: CohortMap;
    static sharedView = new View({ center: transform([-94.576270, 39.092903], 'EPSG:4326', 'EPSG:3857'), zoom: 7, maxZoom: 14 });

    InitializeCohortMap = (stateJson: string, countyJson: string, tractJson: string, addrJson: string, stylePreferences, analysisMetadata, loadController: LoadController) => {
        MapController.cohortMap = new CohortMap('cohort-map-container',
            'cohort',
            MapController.cohortDataTypes,
            MapController.derivationTypes,
            stylePreferences,
            analysisMetadata,
            loadController)
        MapController.cohortMap.render();
        MapController.cohortMap.initializeMap(stateJson, countyJson, tractJson, addrJson, MapController.sharedView, true)
    }

    InitializeCohortMapLegend = (title: string, dataBreaks: number[], unit: string, precision: number,
        titleAlt: string, dataAltBreaks: number[], unitAlt: string, geoLabel: string) => {

        MapController.cohortMap.legend.titleAlt = titleAlt;
        MapController.cohortMap.legend.dataBreaksAlt = dataAltBreaks;
        MapController.cohortMap.legend.unitAlt = unitAlt;
        MapController.cohortMap.legend.title = title;
        MapController.cohortMap.legend.dataBreaks = dataBreaks;
        MapController.cohortMap.legend.unit = unit;
        MapController.cohortMap.legend.populateLegend(title, dataBreaks, unit, precision, geoLabel);
    }

    InitializeContextMap = (stateJson: string, countyJson: string, tractJson: string, addrJson: string, stylePreferences, analysisMetadata, loadController: LoadController) => {
        MapController.contextMap = new CohortMap('context-map-container',
            'context',
            MapController.contextDataTypes,
            MapController.derivationTypes,
            stylePreferences,
            analysisMetadata,
            loadController)
        MapController.contextMap.render();
        MapController.contextMap.initializeMap(stateJson, countyJson, tractJson, addrJson, MapController.sharedView, false)
    }

    InitializeStyleMenuMirroring = () => {
        MapController.cohortMap.styleMenu.siblingMenuReference = MapController.contextMap.styleMenu;
        MapController.contextMap.styleMenu.siblingMenuReference = MapController.cohortMap.styleMenu;
    }

    InitializeContextMapLegend = (title: string, dataBreaks: number[], unit: string, precision: number, geoLabel: string) => {
        MapController.contextMap.legend.title = title;
        MapController.contextMap.legend.dataBreaks = dataBreaks;
        MapController.contextMap.legend.unit = unit;
        MapController.contextMap.legend.populateLegend(title, dataBreaks, unit, precision, geoLabel);
    }

    InitializeMapTriggers = () => {
        MapController.InitializePointerTriggers(MapController.contextMap, MapController.cohortMap);
        MapController.InitializePointerTriggers(MapController.cohortMap, MapController.contextMap);
        MapController.InitializePopupTriggers(MapController.cohortMap, MapController.contextMap, true);
        MapController.InitializePopupTriggers(MapController.contextMap, MapController.cohortMap, false);
        MapController.IntializeExportTriggers();

        $("#show-data-points-cohort-map").on('change', async (e) => {
            MapController.cohortMap.toggleLayer(MapLayer.Address, $(e.currentTarget).is(':checked'));
        });

        $("#show-geos-cohort-map").on('change', async (e) => {
            MapController.cohortMap.toggleLayer(MapLayer.Geography, $(e.currentTarget).is(':checked'));
        });

        $("#show-geo-data-cohort-map").on('change', async (e) => {
            MapController.cohortMap.toggleLayer(MapLayer.GeographyData, $(e.currentTarget).is(':checked'));
        });

        $("#show-state-cohort-map").on('change', async (e) => {
            MapController.cohortMap.toggleLayer(MapLayer.StateOutline, $(e.currentTarget).is(':checked'));
        });

        $("#show-data-points-context-map").on('change', async (e) => {
            MapController.contextMap.toggleLayer(MapLayer.Address, $(e.currentTarget).is(':checked'));
        });

        $("#show-geos-context-map").on('change', async (e) => {
            MapController.contextMap.toggleLayer(MapLayer.Geography, $(e.currentTarget).is(':checked'));
        });

        $("#show-geo-data-context-map").on('change', async (e) => {
            MapController.contextMap.toggleLayer(MapLayer.GeographyData, $(e.currentTarget).is(':checked'));
        });

        $("#show-intersection-context-map").on('change', async (e) => {
            MapController.contextMap.toggleLayer(MapLayer.GeographyIntersectionOutline, $(e.currentTarget).is(':checked'));
        });

        $("#show-state-context-map").on('change', async (e) => {
            MapController.contextMap.toggleLayer(MapLayer.StateOutline, $(e.currentTarget).is(':checked'));
        });
    }

    private static InitializePointerTriggers(activeMap: CohortMap, pointerMap: CohortMap) {
        activeMap.map.on('pointermove', function (event) {
            (pointerMap.pointer.getGeometry() as Point).setCoordinates(event.coordinate);
        });

        $(`#${activeMap.parentId}`).on('mouseout', function () {
            (pointerMap.pointer.getGeometry() as Point).setCoordinates([0, 0]);
        });
    }

    private static InitializePopupTriggers(activeMap: CohortMap, passiveMap: CohortMap, registerStudyAreaEvent : boolean) {
        activeMap.map.on('click', function (event: MapBrowserEvent<PointerEvent>) {
            activeMap.handleOnMapClick(event);
            passiveMap.handleOnMapClick(event);
        });

        activeMap.singleSelectDetail.on('select', (event) => {
            activeMap.handleSingleDetailSelect(event);
            passiveMap.handleSingleDetailSelect(event);
        });

        if (registerStudyAreaEvent) {
            activeMap.singleSelectStudyArea.on('select', (event) => {
                activeMap.handleSingleStudyAreaSelect(event);
                passiveMap.handleSingleStudyAreaSelect(event);
            });
        }

        activeMap.map.on('moveend', (event) => {
            if (activeMap.mapIdentifier == "cohort" && $("#context-map-container").is(":visible")) return

            const overlayPosition = activeMap.detailPopup.popupOverlay.getPosition();
            if (overlayPosition == null || overlayPosition == undefined) return;

            if (containsCoordinate(activeMap.map.getView().calculateExtent(activeMap.map.getSize()), overlayPosition))
                activeMap.detailPopup.popupOverlay.panIntoView()
            else {
                activeMap.closePopup()
                passiveMap.closePopup()
            }
        })

        activeMap.detailPopup.popupCloser.onclick = function () {
            activeMap.closePopup()
            passiveMap.closePopup()
        }

        activeMap.studyAreaConfirmation.popupCloser.onclick = function () {
            activeMap.closeStudyAreaConfirmationPopup()
            passiveMap.closeStudyAreaConfirmationPopup()
        }
    }

    private static IntializeExportTriggers() {
        let exportMap = new ExportMap(MapController.cohortMap, MapController.contextMap)
        $("#cohort-export, #context-export, #cohort-both-export, #context-both-export").on("click", function () {
            $("#export-map-btn").attr('disabled', true);
            $("#validationFileName").hide();
            $("#mapExportFileName").val("");

            $("#exportMapModal").modal('show');

            if ($(this).attr("id").includes("both")) {
                exportMap.draw("both");
            } else {
                exportMap.draw($(this).attr("id").split("-")[0]);
            }
        });

        $("#export-map-btn").on("click", function () {
            var exportFileName = $("#mapExportFileName").val();
            var exportFileExt = $("#mapExportFileExtension").val();

            // Check for any non-whitespace characters
            if (/\S/.test(exportFileName)) {
                $("#exportMapModal").modal('hide');
                exportMap.export(exportFileName, exportFileExt);
            }
            else {
                $("#validationFileName").show();
            }
        })
    }  
}