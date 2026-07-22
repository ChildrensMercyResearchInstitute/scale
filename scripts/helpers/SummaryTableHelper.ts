import $ from 'jquery'

export class SummaryTableHelper {
    public static studyAreaChanged = () => {
        if ($("#summary-data-table").length > 0) {

            $("#submit-btn").addClass("glow-primary");

            if ($(".geographiesChanged").is(":visible")) {
                $(".geographiesChanged").hide();
                $(".multipleChanged").show();
            }
            else if ($(".dataTypeChanged").is(":visible")) {
                $(".dataTypeChanged").hide();
                $(".multipleChanged").show();
            }
            else if (!$(".multipleChanged").is(":visible")) {
                $(".studyAreaChanged").show();
            }
        }
    }

    public static geographyChanged = () => {
        if ($("#summary-data-table").length > 0) {

            $("#submit-btn").addClass("glow-primary");

            if ($(".studyAreaChanged").is(":visible")) {
                $(".studyAreaChanged").hide();
                $(".multipleChanged").show();
            }
            else if ($(".dataTypeChanged").is(":visible")) {
                $(".dataTypeChanged").hide();
                $(".multipleChanged").show();
            }
            else if (!$(".multipleChanged").is(":visible")) {
                $(".geographiesChanged").show();
            }
        }
    }

    public static dataTypeChanged = () => {
        if ($("#summary-data-table").length > 0) {

            $("#submit-btn").addClass("glow-primary");

            if ($(".geographiesChanged").is(":visible")) {
                $(".geographiesChanged").hide();
                $(".multipleChanged").show();
            }
            else if ($(".studyAreaChanged").is(":visible")) {
                $(".studyAreaChanged").hide();
                $(".multipleChanged").show();
            }
            else if (!$(".multipleChanged").is(":visible")) {
                $(".dataTypeChanged").show();
            }
        }
    }
}