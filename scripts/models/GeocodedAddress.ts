import { ChildOpportunityIndex } from "./ChildOpportunityIndex";
import { EthnicOrigin } from "./EthnicOrigin";
import { LowIncome } from "./LowIncome";
import { PovertyStatus } from "./PovertyStatus";

export interface GeocodedAddress {
    id: string;
    address: string;
    lat: string;
    lon: string;
    city: string;
    state: string;
    street: string;
    zip: string;
    raceEtnicity: string;
    countyId: string;
    countyName: string;
    stateName: string;
    tractName: string;
    race: string;
    ethnicity: string;
    ethnicOriginData: EthnicOrigin;
    lowIncomeData: LowIncome;
    povertyStatusData: PovertyStatus;
    childOpportunityIndex: ChildOpportunityIndex
}