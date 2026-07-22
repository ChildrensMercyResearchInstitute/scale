import $ from 'jquery'
import { MapComponent } from "./MapComponent";

export class ExportButton extends MapComponent {
    mapIdentifier: string;

    constructor(mapIdentifier) {
        super();
        this.mapIdentifier = mapIdentifier;
    }

    renderSubComponent = () => {
        let inner = "";
        let tableExportHidden = "dropdown-hidden-item"
        if (this.mapIdentifier === "cohort") {
            inner = `<a id="image-download" crossorigin="anonymous" download="map.png" style="display: none"></a>`
            if ($("#demographics-field").val())
                inner += `<a id="data-download" download="cohortData.csv" style="display: none"></a>`;
        }
        if ($("#demographics-field").val())
            tableExportHidden = ""
        

        return `
        <div id="${this.mapIdentifier}-map-options" >

            <div class="dropdown">
              <button type="button" class="btn btn-primary export-btn" data-bs-toggle="dropdown" aria-haspopup="true" aria-expanded="false">                          
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="#000000" viewBox="0 0 20 20" >
                <path d="M15 15H2V6h2.595s.689-.896 2.17-2H1a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1v-3.746l-2 1.645V15zm-1.639-6.95v3.551L20 6.4l-6.639-4.999v3.131C5.3 4.532 5.3 12.5 5.3 12.5c2.282-3.748 3.686-4.45 8.061-4.45z"/>
                </svg>
              </button>
              <ul class="dropdown-menu right-dropdown">
                <button class="dropdown-item" id="${this.mapIdentifier}-export" type="button">Export Map</button>
                <button class="dropdown-item dropdown-hidden-item" id="${this.mapIdentifier}-both-export" type="button">Export Both Maps</button>
                <button class="dropdown-item ${tableExportHidden}" id="formatted-export" type="button">Export Formatted Table</button>
                <button class="dropdown-item ${tableExportHidden}" id="unformatted-export" type="button">Export Unformatted Table</button>
              </ul>
            </div>

            ${inner}
        </div>
        `
    }
}