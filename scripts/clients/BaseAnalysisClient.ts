import $ from 'jquery'

export class BaseAnalysisClient {
    protected serializeFormToJson(form) {
        var outValue = {};
        var array = form.serializeArray();
        let clazz = this;
        $.each(array, function () {
            // Unpack object hierarchy, just handles a single layer simple objects
            if (this.name.includes('.')) {
                let names = this.name.split('.');
                let parentname = names[0];
                let name = names[1];

                if (!outValue[parentname])
                    outValue[parentname] = {};

                let value = clazz.stringToBool(this.value);

                outValue[parentname][name] = value;
            }
            // Array type support
            else if (outValue[this.name] !== undefined) {
                if (!outValue[this.name].push) {
                    outValue[this.name] = [outValue[this.name]];
                }
                outValue[this.name].push(this.value || '');
            }
            else {
                let value = clazz.stringToBool(this.value);
                outValue[this.name] = value || '';
            }
        });
        return outValue;
    }

    protected convertSingleValueToArray(jsonData, identifier) {
        if (jsonData[identifier] && typeof jsonData[identifier] === 'string' || jsonData[identifier] instanceof String)
            jsonData[identifier] = [jsonData[identifier]]

        return jsonData;
    }

    protected convertGeographyToEnum(jsonData) {
        if (jsonData["Geography"] === "County")
            jsonData["Geography"] = 2

        if (jsonData["Geography"] === "CensusTract")
            jsonData["Geography"] = 1

        return jsonData;
    }

    protected convertDataTypeToEnum(jsonData) {
        let type = jsonData["Demographics"];

        if (type === "Percent Minoritized Population")
            jsonData["Demographics"] = 0;
        if (type === "Low Income Status")
            jsonData["Demographics"] = 1;
        if (type === "Poverty Status")
            jsonData["Demographics"] = 2;
        if (type === "Total Population")
            jsonData["Demographics"] = 3;
        if (type === "Rural Status")
            jsonData["Demographics"] = 4;

        return jsonData;
    }

    protected convertWorkflowStepToEnum(jsonData) {
        let value = jsonData["WorkflowStep"];
        if (value) {
            jsonData["WorkflowStep"] = WorkflowStep[value];
            jsonData["LastUpdatedWorkflowStep"] = WorkflowStep[value];
        }

        return jsonData;
    }

    protected stringToBool(value) {
        let valueOut = value;
        if (value === 'true')
            valueOut = true
        if (value === 'false')
            valueOut = false
        return valueOut;
    }
}

export enum WorkflowStep {
    AnalysisInput = 0,
    GeographyInput = 1,
    StudyAreaSelection = 2,
    AnalysisTypeInput = 3,
    FinalAnalysis = 99
}