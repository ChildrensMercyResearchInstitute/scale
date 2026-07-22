import $ from 'jquery'
import Feature, { FeatureLike } from "ol/Feature";
import { Legend } from "../Legend";

export class FeatureDataExtractor {

    prefix: string
    featureDataTypeFilter: Array<string>;
    featureDerivationTypeFilter: Array<string>;

    constructor(mapIdentifier: string, featureDataTypeFilter: Array<string>, featureDerivationTypeFilter: Array<string>) {
        this.prefix = mapIdentifier.charAt(0).toUpperCase() + mapIdentifier.slice(1);
        this.featureDataTypeFilter = featureDataTypeFilter;
        this.featureDerivationTypeFilter = featureDerivationTypeFilter;
    }

    /**
     * Extract the Name from the feature.
     * @param feature
     * @returns The name associated to the feature. Or uknown if no 'Name' is present.
     */
    extractFeatureName = (feature: FeatureLike) => {
        let name: string = "unknown";
        if (!feature)
            return name;

        let nameValue = feature.get("Name");
        if (nameValue)
            name = nameValue;

        return name
    }

    /**
     * Extract data from the provided feature, first passing over the 'dataType' level (e.g. Cohort:County:EthnicOrigin)
     * then by the 'derivationType' level (e.g. Cohort:County:EthnicOrigin:InverseNormalization)
     * @param geometry
     * @param feature
     * @returns A collection of data label + value rows for display. 
     */
    extractDataByTypeIndicator = (geometry: string, feature: FeatureLike, precision: number) => {
        let data: Array<string> = [];
        if (!feature)
            return data;

        for (let dataType of this.featureDataTypeFilter) {
            let index = `${this.prefix}:${geometry}:${dataType}`;
            let value = feature.get(index);
            let label = this.getLabel(dataType, "", geometry);
            if (value !== undefined && label && value !== 'NA') {
                data.push(`${label}${this.format(value, dataType, "", precision)}`);
            }
        }

        for (let derivationType of this.featureDerivationTypeFilter) {
            for (let dataType of this.featureDataTypeFilter) {
                let index = `${this.prefix}:${geometry}:${dataType}:${derivationType}`;
                let value = feature.get(index);
                let label = this.getLabel(dataType, derivationType, geometry);
                if (value && label && value !== 'NA') {
                    data.push(`${label}${this.format(value, dataType, derivationType, precision)}`);
                }
            }
        }
        
        return data;
    }

    copyDataByTypeIndicator = (geometry: string, featureFrom: Feature, featureTo: Feature) => {

        if (!featureFrom || !featureTo)
            return;

        for (let dataType of this.featureDataTypeFilter) {
            let index = `${this.prefix}:${geometry}:${dataType}`;
            let value = featureFrom.get(index);
            if (value) {
                featureTo.set(index, value);
            }
        }

        for (let derivationType of this.featureDerivationTypeFilter) {
            for (let dataType of this.featureDataTypeFilter) {
                let index = `${this.prefix}:${geometry}:${dataType}:${derivationType}`;
                let value = featureFrom.get(index);
                if (value) {
                    featureTo.set(index, value);
                }
            }
        }
    }

    /**
     * Extract defined feature color from feature properties determined server side. 
     * @param feature
     * @returns
     */
    public extractFeatureColor = (feature: FeatureLike, cohortAlt?: boolean, featureType?: string) => {    

        let color = feature.get(`${this.prefix}:Color`);

        let countyCohortCount = feature.get(`${this.prefix}:County:CohortCount`);
        let tractCohortCount = feature.get(`${this.prefix}:CensusTract:CohortCount`);
        if ((typeof countyCohortCount !== "undefined" && countyCohortCount == 0) || (typeof tractCohortCount !== "undefined" && tractCohortCount == 0))
            return 'transparent';  

        if (cohortAlt && this.prefix === 'Cohort')
            color = feature.get(`${this.prefix}:Color:Alt`);        
        if (!color)
            color = feature.get("Color");
        return color;
    }

    public copyFeatureColor = (featureFrom: Feature, featureTo: Feature) => {
        let basecolor = featureFrom.get("Color");
        let color = featureFrom.get(`${this.prefix}:Color`);
        let colorAlt = featureFrom.get(`${this.prefix}:Color:Alt`);
        let colorIndex = featureFrom.get(`${this.prefix}:Color:Index`);
        let colorIndexAlt = featureFrom.get(`${this.prefix}:Color:Alt:Index`);

        if (basecolor)
            featureTo.set("Color", basecolor);
        if (color)
            featureTo.set(`${this.prefix}:Color`, color);
        if (colorAlt)
            featureTo.set(`${this.prefix}:Color:Alt`, colorAlt);
        if (colorIndex || colorIndex === 0)
            featureTo.set(`${this.prefix}:Color:Index`, colorIndex);
        if (colorIndexAlt || colorIndex === 0)
            featureTo.set(`${this.prefix}:Color:Alt:Index`, colorIndexAlt);
    }

    /**
     * Get a mapped feature color by extracting a color index determined server side and searching
     * the provided color map for the value at that index. 
     * 
     * If no index is present or the color cannot be mapped, default to the server side defined default color. 
     * @param feature
     * @param colorIndex
     */
    public getFeatureColor = (feature: FeatureLike, colorMap: Array<string>, featureType?: string) => {    

        let cohortAlt = $(`#cohort-count-checkbox`).prop("checked");
        let colorIndex : number = feature.get(`${this.prefix}:Color:Index`);

        if (cohortAlt && this.prefix === 'Cohort')
            colorIndex = feature.get(`${this.prefix}:Color:Alt:Index`);        
        if (!colorIndex && colorIndex !== 0)
            return this.extractFeatureColor(feature, cohortAlt, featureType);

        let color = colorMap[colorIndex];

        if(color)
            return color;

        return this.extractFeatureColor(feature, cohortAlt, featureType);
    }

    format = (value: any, dataType: string, derivationType: string, precision: number) => {
        if (dataType === "EthnicOrigin" || dataType === "PovertyStatus" || dataType === "LowIncome")
            return (value * 100).toFixed(precision) + "%";
        else if (dataType === "COILevelNational") {
            return Legend.coiLevels[value]
        }
        else if (dataType === "RuralStatus" || dataType === "COIScoreNational" || dataType === "COIZScoreNational" )
        {
            return value.toLocaleString();
        }
        else if (dataType === "TotalPopulation") {
            if (derivationType === "SimpleNormalization") {
                return (value * 100).toFixed(precision) + "%";
            }
            return value.toLocaleString();
        }
        else
            return value;
    }

    getLabel = (dataType: string, derivationType: string, geometry: string) => {
        var geometryLabel = this.getGeometryLabel(geometry);

        switch (dataType) {
            case "EthnicOrigin":
                return `${geometryLabel} Percent Minoritized Population: `;
            case "PovertyStatus": 
                return `${geometryLabel} Percent Poverty Status Determined: `;
            case "RuralStatus":
                return `${geometryLabel} RUCA value: `;
            case "LowIncome":
                return `${geometryLabel} Percent Low Income: `;
            case "CohortCount":
                return `${geometryLabel} Cohort Count: `
            case "COILevelNational":
                return `${geometryLabel} COI Level (Nationally Normed): `
            case "COIScoreNational":
                return `${geometryLabel} COI Score (Nationally Normed): `
            case "COIZScoreNational":
                return `${geometryLabel} COI Z Score (Nationally Normed): `
            case "TotalPopulation":
                if (derivationType === "")
                    return `${geometryLabel} Total Population: `;
                else if (derivationType === "SimpleNormalization")
                    return `${geometryLabel} Cohort Percent of Population: `
            default:
                return;
        }
    }

    getGeometryLabel = (geometry: string) => {
        switch (geometry) {
            case "CensusTract":
                return "Tract";
            default:
                return geometry;
        }
    }
}