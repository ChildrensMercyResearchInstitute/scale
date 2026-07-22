import { Feature } from "geojson";

export interface FeatureRefreshResponse {
    success: boolean;
    message: string;
    features: string;
    dataBreaks: Array<number>;
    altDataBreaks: Array<number>;
    dataUnit: string;
    altDataUnit: string;
    legendTitle: string;
    altLegendTitle: string;
    target: string;
}