
import html2canvas from 'html2canvas';
import $ from 'jquery'
import { CohortMap } from './CohortMap'
import Point from 'ol/geom/Point';

export class ExportMap {
    static cohortMap: CohortMap;
    static contextMap: CohortMap;

    constructor(cohortMap: CohortMap, contextMap: CohortMap) {
        ExportMap.cohortMap = cohortMap;
        ExportMap.contextMap = contextMap;
    }

    public draw(mapString: string) {
        let i = 0;

        // make sure the pointer + is not in the export
        (ExportMap.cohortMap.pointer.getGeometry() as Point).setCoordinates([0, 0]);
        (ExportMap.contextMap.pointer.getGeometry() as Point).setCoordinates([0, 0]);

        let isContextShown = $("#cohort-map-container").hasClass("map-container-left")
        let cohortCanvases = Array.from(ExportMap.cohortMap.map.getTargetElement().querySelectorAll("canvas"));
        let contextCanvases = Array.from(ExportMap.contextMap.map.getTargetElement().querySelectorAll("canvas"));
        let isContextActivePointer = cohortCanvases.length > contextCanvases.length;

        if (isContextShown) {
            // The pointer layer is at index 2 when context is the passive map. 4 when context is the active map. 
            if (!isContextActivePointer)
                contextCanvases.pop();
            else
                cohortCanvases.pop();
        }

        const mapWidth = cohortCanvases[0].width
        const mapHeight = cohortCanvases[0].height
        const exportCanvas = document.getElementById("exportMapPreview") as HTMLCanvasElement;
        exportCanvas.width = mapWidth;
        exportCanvas.height = mapHeight;
        const exportContext = exportCanvas.getContext('2d');

        if (mapString == "both") {
            exportCanvas.width = mapWidth * 2 + 4;

            ExportMap.contextMap.map.once('rendercomplete', async function () {
                // the base map is one canvas, and the other layers are another canvas
                for (var canvas of cohortCanvases) {
                    exportContext.drawImage(canvas, 0, 0);
                }

                for (var canvas of contextCanvases) {
                    exportContext.drawImage(canvas, mapWidth + 4, 0);
                }

                // add the center line
                exportContext.lineWidth = 4
                exportContext.strokeStyle = "grey"
                exportContext.moveTo(mapWidth+2, 0)
                exportContext.lineTo(mapWidth+2, mapHeight)
                exportContext.stroke()

                // add titles
                exportContext.font = "bold 30px Segoe UI"
                exportContext.textAlign = 'center'
                exportContext.fillText("Cohort", mapWidth / 2, 30)
                exportContext.fillText("Comparison", mapWidth + mapWidth / 2, 30)

                let compass = await html2canvas(document.getElementById("cohort-map-compass"), { backgroundColor: null });
                exportContext.drawImage(compass, mapWidth - compass.width, 4);
                exportContext.drawImage(compass, exportCanvas.width - compass.width, 4);

                let scalebarHtml = document.getElementsByClassName("ol-scale-bar")[0] as HTMLElement;
                let markers = document.getElementsByClassName("ol-scale-step-text");
                let scalebar = await html2canvas(scalebarHtml, { backgroundColor: null, width: scalebarHtml.clientWidth + markers[markers.length - 1].clientWidth/2, height: 30 });
                exportContext.drawImage(scalebar, 10, mapHeight - scalebar.height - 8)
                exportContext.drawImage(scalebar, mapWidth + 14, mapHeight - scalebar.height - 8);

                let scaleText = document.getElementsByClassName("ol-scale-text")[0];
                exportContext.font = "11px Segoe UI"
                exportContext.fillText(scaleText.textContent, 10 + scalebarHtml.clientWidth / 2, mapHeight - scalebar.height - 13)
                exportContext.fillText(scaleText.textContent, mapWidth + 14 + scalebarHtml.clientWidth / 2, mapHeight - scalebar.height - 13)
                exportContext.textAlign = 'left'
                exportContext.fillText("0", 5.9, mapHeight - scalebar.height + 19)
                exportContext.fillText("0", mapWidth + 9.9, mapHeight - scalebar.height + 19)


                let cohortAttributeHtml = document.getElementsByClassName("ol-attribution")[1] as HTMLElement;
                let cohortAttributeImage = await html2canvas(cohortAttributeHtml, { backgroundColor: null, width: cohortAttributeHtml.clientWidth, height: cohortAttributeHtml.clientHeight });

                if (cohortAttributeImage.width != 0 && cohortAttributeImage.height != 0)
                {
                    exportContext.drawImage(cohortAttributeImage, 10, mapHeight - scalebar.height - cohortAttributeImage.height - 25)
                }
                
                let contextAttributeHtml = document.getElementsByClassName("ol-attribution")[2] as HTMLElement;
                let contextAttributeImage = await html2canvas(contextAttributeHtml, { backgroundColor: null, width: contextAttributeHtml.clientWidth, height: contextAttributeHtml.clientHeight });
                if (contextAttributeImage.width != 0 && contextAttributeImage.height != 0)
                {
                    exportContext.drawImage(contextAttributeImage, mapWidth + 14, mapHeight - scalebar.height - contextAttributeImage.height - 25);
                }  
                if ($(`#cohort-legend-container`).is(":visible")) {
                    let cohortLegend = await html2canvas(document.getElementById("cohort-legend-container"))
                    exportContext.drawImage(cohortLegend, mapWidth - cohortLegend.width, mapHeight - cohortLegend.height);
                }

                if ($(`#context-legend-container`).is(":visible")) {
                    let contextLegend = await html2canvas(document.getElementById("context-legend-container"))
                    exportContext.drawImage(contextLegend, exportCanvas.width - contextLegend.width, mapHeight - contextLegend.height);
                }

                $("#export-map-btn").attr('disabled', false);
            })
            ExportMap.contextMap.map.renderSync();

        }
        else {
            let map = mapString == "context" ? ExportMap.contextMap.map : ExportMap.cohortMap.map;

            map.once('rendercomplete', async function () {

                if (isContextShown && mapString === "context") {
                    for (var canvas of contextCanvases) {
                        exportContext.drawImage(canvas, 0, 0);
                    }
                }
                else {
                    for (var canvas of cohortCanvases) {
                        exportContext.drawImage(canvas, 0, 0);
                    }
                }
                // add title
                exportContext.font = "bold 30px Segoe UI"
                exportContext.textAlign = 'center'
                exportContext.fillText(mapString == "cohort" ? "Cohort" : "Comparison", mapWidth / 2, 30)

                let compass = await html2canvas(document.getElementById("cohort-map-compass"), { backgroundColor: null });
                exportContext.drawImage(compass, exportCanvas.width - compass.width, 4);

                let scalebarHtml = document.getElementsByClassName("ol-scale-bar")[0] as HTMLElement;
                let markers = document.getElementsByClassName("ol-scale-step-text");
                let scalebar = await html2canvas(scalebarHtml, { backgroundColor: null, width: scalebarHtml.clientWidth + markers[markers.length - 1].clientWidth/2, height: 30 });
                exportContext.drawImage(scalebar, 10, mapHeight - scalebar.height - 8)

                let scaleText = document.getElementsByClassName("ol-scale-text")[0];
                exportContext.font = "11px Segoe UI"
                exportContext.fillText(scaleText.textContent, 10 + scalebarHtml.clientWidth / 2, mapHeight - scalebar.height - 13)
                exportContext.textAlign = 'left'
                exportContext.fillText("0", 5.9, mapHeight - scalebar.height + 19)


                let attributeHtml = isContextShown && mapString === "context" ? document.getElementsByClassName("ol-attribution")[2] as HTMLElement :
                                                                                document.getElementsByClassName("ol-attribution")[1] as HTMLElement


                let attributeHtmlImage = await html2canvas(attributeHtml, { backgroundColor: null, width: attributeHtml.clientWidth, height: attributeHtml.clientHeight });

                if (attributeHtmlImage.width != 0 && attributeHtmlImage.height != 0)
                {
                    exportContext.drawImage(attributeHtmlImage, 10, mapHeight - scalebar.height - attributeHtmlImage.height - 25);
                }
                if ($(`#${mapString}-legend-container`).is(":visible")) {
                    let legend = await html2canvas(document.getElementById(`${mapString}-legend-container`));
                    exportContext.drawImage(legend, exportCanvas.width - legend.width, mapHeight - legend.height);
                }

                $("#export-map-btn").attr('disabled', false);
            })
            map.renderSync();
        }
    }

    public export(fileName: string = "SCALE Map Export", fileExtension: string) {
        const link = document.getElementById('image-download') as HTMLAnchorElement;
        const exportCanvas = document.getElementById("exportMapPreview") as HTMLCanvasElement;

        switch (fileExtension) {
            case "jpeg":
                link.href = exportCanvas.toDataURL("image/jpeg");
                break;

            case "gif":
                link.href = exportCanvas.toDataURL("image/gif");
                break;

            case "png":
            default:
                link.href = exportCanvas.toDataURL("image/png");
                break;
        }

        link.download = fileName + "." + fileExtension;
        link.click();
    }
}