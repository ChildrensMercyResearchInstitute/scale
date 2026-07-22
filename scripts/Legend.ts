import $ from 'jquery'
import { MapComponent } from './MapComponent';

export class Legend extends MapComponent {
    mapIdentifier: string
    dataBreaks: number[]
    title: string
    unit: string
    dataBreaksAlt: number[]
    titleAlt: string
    unitAlt: string
    geoLabel: string
  
    static colors = ["#003a6b", "#3776a1", "#5293bb", "#6eb1d6", "#89cff1", "#888888"]
    static heatmapColors = ['#00f', '#0ff', '#0f0', '#ff0', '#f00']
    static coiLevels = ["Very Low", "Low", "Moderate", "High", "Very High"]

    constructor(mapIdentifier) {
        super();
        this.mapIdentifier = mapIdentifier;
    }

    public renderSubComponent = () => {
        return `
            <div id="${this.mapIdentifier}-legend-container" class="accordion legend-container">
                <div id="${this.mapIdentifier}-legend-item" class='accordion-item'>
                    <h2 class="accordion-header" id="${this.mapIdentifier}-legend-title">
                        <button id="${this.mapIdentifier}-legend-title-content" class="accordion-button legend-title" type="button" data-bs-toggle="collapse" data-bs-target="#${this.mapIdentifier}-legend-collapse" aria-expanded="true" aria-controls="${this.mapIdentifier}-legend-content">
                        </button>
                    </h2>
                    <div id="${this.mapIdentifier}-legend-collapse" class="accoridion-collapse show" data-bs-parent="#${this.mapIdentifier}-legend-container" >
                        <div class="accordion-body" id="${this.mapIdentifier}-legend-content">
                        </div>
                    </div>
                </div>
            </div>
        `
    }

    public populateLegend(title: string, dataBreaks: number[], unit: string, precision: number, geoLabel: string) {
        if (!dataBreaks || dataBreaks.length == 0 || !title) {
            $(`#${this.mapIdentifier}-legend-container`).hide();
            return;
        }

        var units = "";
        var step = 1;
        if (unit == "Percent") {
            units = "%";
            step /= (precision**10)
        }
        $(`#${this.mapIdentifier}-legend-title-content`).empty();
        $(`#${this.mapIdentifier}-legend-content`).empty();
        $(`#${this.mapIdentifier}-legend-title-content`).append(`<div class="legend-title-content">${title}</div>`);

        if (this.mapIdentifier === "context") {
            $(`#${this.mapIdentifier}-legend-content`).append(`<div class="row p-1 no-flex-wrap">
            <div class="col-4">
            <div class="border border-dark legend-entry-top" style="background-color: white;border-width:3px!important;"></div>
            </div>
            <div class="col legend-col">
            <b id="${this.mapIdentifier}-outline-label">Cohort ${geoLabel}</b>
            </div>
        </div>
        <hr style="margin: 0.5rem;"/> `)
        }


        for (let i = 0; i < dataBreaks.length - 1; i++) {
            $(`#${this.mapIdentifier}-legend-content`).append(`<div class="row p-1 no-flex-wrap">
              <div class="col-4">
                <div class="border border-dark legend-entry" style="background-color: ${Legend.colors[i]};"></div>
              </div>
              <div class="col legend-col">
                <b id="${this.mapIdentifier}${i}">${this.formatDataBreak(dataBreaks[i], dataBreaks[i + 1], step, precision, i, units, title)}</b>
              </div>
            </div>`)
        }
        $(`#${this.mapIdentifier}-legend-content`).append(`<div class="row p-1 no-flex-wrap">
            <div class="col-4">
            <div class="border border-dark legend-entry" style="background-color: white;"></div>
            </div>
            <div class="col legend-col">
            <b id="${this.mapIdentifier}-no-data">No Data</b>
            </div>
        </div>`)
        let displayHeatmapLegend = $(`#${this.mapIdentifier}-blur`).val() > 0 ? "" : "display:none;"
        $(`#${this.mapIdentifier}-legend-content`).append(`<div id="${this.mapIdentifier}-heatmap-legend" style="${displayHeatmapLegend}">
            <div class="row p-1 no-flex-wrap"><div class="col-12"><b>Cohort Point Density</b></div></div>
            <div class="row p-1 no-flex-wrap">
                <div class="col-2" style="font-size: 12px;"><b id="${this.mapIdentifier}-min-heatmap-data">Low</b></div>
                <div class="col-8" style="padding: 0 5px 0 10px;">
                    <div style="background: linear-gradient(to right, ${Legend.heatmapColors[0]}, ${Legend.heatmapColors[1]}, ${Legend.heatmapColors[2]}, ${Legend.heatmapColors[3]}, ${Legend.heatmapColors[4]});
                            width: 100%; height: 100%;">
                    </div>
                </div>
                <div class="col-2 legend-col"><b id="${this.mapIdentifier}-max-heatmap-data">High</b></div>
            </div>
        </div>`)

        $(`#${this.mapIdentifier}-legend-container`).show();
    }

    public updateLegendColors = (colorMap: Array<string>) => {
        let legendContent = $(`#${this.mapIdentifier}-legend-content`);
        if (legendContent) {
            let legendEntries = legendContent.find('.legend-entry');
            let i = 0;
            for (const entry of legendEntries) {
                entry.style.background = colorMap[i];
                i++;
            }
        }
    }
    public updateLegendData = (selectedDataPrecision: number) => {
        var units = "";
        var step = 1;
        if (this.unit == "Percent") {
            units = "%";
            step /= (selectedDataPrecision ** 10)
        }
        if (this.dataBreaks)
        {
            let title = $(`#${this.mapIdentifier}-legend-title-content`).text()
            for (let i = 0; i < this.dataBreaks.length - 1; i++) {
                document.getElementById(`${this.mapIdentifier}${i}`).innerHTML = `${this.formatDataBreak(this.dataBreaks[i], this.dataBreaks[i + 1], step, selectedDataPrecision, i, units, title)}`;
            }
        }
    }
    private formatDataBreak = (valueLeft: number, valueRight: number, step: number, precision: number, index: number, unit: string, title: string) => {
        if (title.startsWith("Child Opportunity Index"))
            return Legend.coiLevels[index]

        var left = (index == 0 ? valueLeft : valueLeft + step).toFixed(precision)
        var right = (valueRight).toFixed(precision);

        return `${left}${unit}-${right}${unit}`

    }
}