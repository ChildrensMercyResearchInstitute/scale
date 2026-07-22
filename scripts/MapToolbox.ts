import $ from 'jquery'
import { Collection, Overlay } from 'ol';
import { Control } from 'ol/control';
import { MapComponent } from './MapComponent';

export class MapToolbox extends MapComponent {
    mapIdentifier: string;
    position: string;
    components: Array<MapComponent>
    container: HTMLElement;
    control: Control;

    constructor(mapIdentifier: string, position: string, components: Array<MapComponent>) {
        super();
        this.mapIdentifier = mapIdentifier;
        this.position = position;
        this.components = components;
    }

    public renderSubComponent = () => {
        let internalContent = "";
        for (let component of this.components) {
            internalContent += component.renderSubComponent();
        }

        return `
            <div id="${this.mapIdentifier}-toolbox-${this.position}" class="toolbox-container-${this.position}">
                ${internalContent}
            </div>
        `
    }

    public initializeControl = () => {
        this.container = document.getElementById(`${this.mapIdentifier}-toolbox-${this.position}`);
        this.control = new Control({ element: this.container });

        return this.control;
    }
}