import $ from 'jquery'
import { WorkflowStep } from './clients/BaseAnalysisClient';

export class ViewPane {
    public static InitializeTriggers() {
    

        $("#show-context-map").on("click", function () {
            toggleContext()

            let check = $("#show-context-map-internal");
            check.prop("checked", !check.is(':checked'));
        })

        if ($("#show-context-map").prop("checked")) {
            toggleContext()
        };

        $("#show-context-map-internal").on("click", function () {
            toggleContext()

            let check = $("#show-context-map");
            check.prop("checked", !check.is(':checked'));
        })

        function toggleContext() {
            $("#cohort-map-container").toggleClass("map-container-left")
            $("#context-map-container").toggle()
            $("#show-data-point-flag").toggle()
            $("#cohort-both-export").toggleClass("dropdown-hidden-item");
            $("#context-both-export").toggleClass("dropdown-hidden-item");
            $(".style-menu").toggleClass("max-media-screen-size")
            $(".help-info").toggleClass("max-media-screen-size")
        }

        $("#hidden-sidebar").on("click", function () {
            $("#visible-sidebar").show()
            $("#hidden-sidebar").hide()
        })

        $("#visible-sidebar").on("click", function () {
            $("#hidden-sidebar").show()
            $("#visible-sidebar").hide()
        })


        $('#geomarker-fileselection').on('change', function () {
            var value = $(this).val();
            if (value === 'Manual_File_Upload')
                $("#file-upload").show();
            else
                $("#file-upload").hide();
            ViewPane.UpdateWorkflow(WorkflowStep.AnalysisInput);
        })

        $('#analyses-field').on('change', function () {
            var value = $(this).val();
            window.location = value;
        });
        $('#user-state-field').on('change', function () {
            var value = $(this).find("option:selected").text();
            $("#Name").val(value);
            if (value.indexOf('Empty') != -1) {
                $("#overwritenote").hide();
            } else {
                $("#overwritenote").show();
            }
        }).trigger("change");       

        $("#fullscreenicon").on("click", function (e) {
            e.stopPropagation();
            $("#summaryTableFooter").toggleClass("full-screen")
            $("#summaryTableFooter").removeClass("full-screen-exit")
            $("#fullscreenicon").hide();
            $("#fullscreen-exiticon").show();
            $("#headingOne .accordion-button").attr('disabled', true);
            $("#headingOne .accordion-button").addClass("hide-accordion-arrow");
            $("#collapseOne").addClass(" show")
            $("#headingOne .accordion-button").removeClass("collapsed")
            $("#collapseOne").removeClass("adjustAccordionHeight")
        })

        $("#fullscreen-exiticon").on("click", function (e) {
            e.stopPropagation();
            $("#summaryTableFooter").removeClass("full-screen")
            $("#summaryTableFooter").toggleClass("full-screen-exit")
            $("#fullscreenicon").show();
            $("#fullscreen-exiticon").hide();
            $("#headingOne .accordion-button").attr('disabled', false);
            $("#headingOne .accordion-button").removeClass("hide-accordion-arrow");            
            $("#collapseOne").css("max-height", "40vh !important")
            $("#collapseOne").addClass("adjustAccordionHeight")
        })

        $('#new-analysis').on('click', function () {              
            return confirm('Do you want to start a new analysis? The current analysis will be lost if not saved.');
        });
        
        $('#demographics-field').on('change', function () { 
            ViewPane.UpdateWorkflow(WorkflowStep.AnalysisTypeInput);
        })
        $(document).ready(function () {
            // show the alert
            setTimeout(function () {
                $(".alert").alert('close')
            }, 2000);

            $('[data-toggle="tooltip"]').tooltip()

            $("input[type=radio][name=Geography]").on("change", function () {     

                ViewPane.UpdateWorkflow(WorkflowStep.GeographyInput);
                               
            })          
        });       
    }

    public static UpdateWorkflow(workflowstep: WorkflowStep) {
        var currentWorkflowStep = $("#WorkflowStep").val()

        var UpdatedWorkflowStep = WorkflowStep[workflowstep]        

        if (currentWorkflowStep != UpdatedWorkflowStep) {           
            $("#submit-btn").text("Update")
            $("#LastUpdatedWorkflowStep").val(UpdatedWorkflowStep)
        }
        else {          
            $("#submit-btn").text("Next")
            $("#LastUpdatedWorkflowStep").val("")
        }
    }
}