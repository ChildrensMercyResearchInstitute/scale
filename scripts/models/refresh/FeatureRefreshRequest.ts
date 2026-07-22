
﻿import { Coordinate } from "ol/coordinate";
import { Point } from "ol/geom";
﻿
export interface FeatureRefreshRequest {
    Geography: number;
    DataType: number;
    StudyArea: Array<string>;
    Target: string;
    AddressPoints: Array<Coordinate>;
}