import $ from 'jquery'
import { SummarizationModel } from './models/SummarizationModel';
import { GeocodedAddress } from './models/GeocodedAddress';
import { EthnicOrigin } from './models/EthnicOrigin';
import { LowIncome } from './models/LowIncome';
import { PovertyStatus } from './models/PovertyStatus';
import { ChildOpportunityIndex } from './models/ChildOpportunityIndex';
import { Legend } from './Legend';

export class ExportData {
    demographics: string;
    summarization: SummarizationModel;
    summarizationColumns: string[];
    records: GeocodedAddress[];

    constructor(demographics: string, summarization: SummarizationModel, summarizationColumns: string[], records: GeocodedAddress[]) {
        this.demographics = demographics;
        this.summarization = summarization;
        this.summarizationColumns = summarizationColumns;
        this.records = records;
    }

    public InitializeTriggers() {
        let klass = this;
        $("#formatted-export, #unformatted-export").on("click", function () {
            klass.exportCsv($(this).attr("id").split("-")[0]);
        })
    }

    private exportCsv = (format: string) => {
        let content = ""

        if (format == "formatted") {
            content += `${this.demographics},"Cohort (${this.summarization.total.toLocaleString()})","Cohort Census Tracts (${this.summarization.cohortTractDataTotalValue.toLocaleString()})","Study Area (${this.summarization.studyAreaDataTotalValue.toLocaleString()})","Kansas (${this.summarization.kansasTotalValue.toLocaleString()})","Missouri (${this.summarization.missouriTotalValue.toLocaleString()})","US (${this.summarization.usTotalValue.toLocaleString()})"\n`
           
            switch (this.demographics)
            {
                case "Percent Minoritized Population":
                    for (let i = 0; i < this.summarizationColumns.length - 2; i++) {
                        content += `${this.summarizationColumns[i]},"${this.summarization.fullCohortTotal[i].toLocaleString()}","${this.summarization.cohortTractData[i].toLocaleString()}","${this.summarization.studyAreaData[i].toLocaleString()}","${this.summarization.kansasTotal[i].toLocaleString()}","${this.summarization.missouriTotal[i].toLocaleString()}","${this.summarization.usTotal[i].toLocaleString()}"\n`
                    }
                    for (let i = this.summarizationColumns.length - 2; i < this.summarizationColumns.length; i++) {
                        content += `${this.summarizationColumns[i]},"${this.summarization.fullCohortTotal[i].toLocaleString()}","${this.summarization.cohortTractData[i].toLocaleString()}","${this.summarization.studyAreaData[i].toLocaleString()}","${this.summarization.kansasTotal[i].toLocaleString()}","${this.summarization.missouriTotal[i].toLocaleString()}","${this.summarization.usTotal[i].toLocaleString()}"\n`
                    }
                    content = content.substring(0, content.length - 1);
                    break;
                case "Low Income Status":
                case "Child Opportunity Index":
                    for (let i = 0; i < this.summarizationColumns.length; i++)
                    {
                        content += `${this.summarizationColumns[i]},"${this.summarization.fullCohortTotal[i].toLocaleString()}","${this.summarization.cohortTractData[i].toLocaleString()}","${this.summarization.studyAreaData[i].toLocaleString()}","${this.summarization.kansasTotal[i].toLocaleString()}","${this.summarization.missouriTotal[i].toLocaleString()}","${this.summarization.usTotal[i].toLocaleString()}"\n`
                    }
                    content = content.substring(0, content.length - 1);
                    break;
            }
        }
        else {
            content = `id,address,lat,lon,race,ethnicity,matched_city,matched_state,matched_street,matched_zip,county,state,tract`;

            let property;
            let attr: string;
            switch (this.demographics) {
                case "Percent Minoritized Population":
                    property = new EthnicOrigin();
                    attr = "ethnicOriginData"
                    break;
                case "Low Income Status":
                    property = new LowIncome();
                    attr = "lowIncomeData"
                    break;
                case "Poverty Status":
                    property = new PovertyStatus();
                    attr = "povertyStatusData"
                    break;
                case "Child Opportunity Index":
                    property = new ChildOpportunityIndex();
                    attr = "childOpportunityIndexData"
                    break;
            }
           
            Object.entries(property).forEach(function ([key, value]) {
                content += `,tract_${key}`
            })
            content += "\n";

            this.records.forEach(function (record) {
                content += `${record.id},${record.address},${record.lat},${record.lon},${record.race},${record.ethnicity},${record.city},${record.state},${record.street},${record.zip},${record.countyName},${record.stateName},${record.tractName}`
                Object.entries(property).forEach(function ([key, value]) {
                    content += record[attr] != null ? key == "coiLevelNational" ? `,${Legend.coiLevels[record[attr][key]]}` : `,${record[attr][key]}` : ","
                })
                content += "\n";
            })
        }

        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const link = $("#data-download")[0]
        link.setAttribute('download', `${format.charAt(0).toUpperCase() + format.slice(1)} ${this.demographics}.csv`);
        let url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.click();
        URL.revokeObjectURL(url);
    }
}
