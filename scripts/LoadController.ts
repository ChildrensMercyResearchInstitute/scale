import $ from 'jquery'

export class LoadController {

    parentId: string
    toggledElementIds: Array<string>

    originalContent: string

    constructor(parentId: string, toggledElementIds: Array<string>) {
        this.parentId = parentId;
        this.toggledElementIds = toggledElementIds;
    }

    initializeLoadTrigger = (triggerId: string, isBtn: boolean = false) => {
        if (isBtn) {
            $(`#${triggerId}`).on('click', this.startBtnLoading);
        }
        else {
            $(`#${triggerId}`).on('click', this.startLoading);
        }
    }

    startLoading = () => {
        let loadingObject = $(`#${this.parentId}`);

        if (!$(`.loading-dither`).length)
            loadingObject.prepend(`<div class="loading-dither"><div class="lds-dual-ring"></div></div>`);

        for (let id of this.toggledElementIds) {
            if ($('#' + id).length) {
                $('#' + id).prop('disabled', true);
            }
        }
    }

    startBtnLoading = () => {
        let loadingObject = $(`#${this.parentId}`);

        this.originalContent = loadingObject.text();
        loadingObject.html(`<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                               <span class="sr-only">Loading...</span>`)
    }

    stopLoading = () => {
        $(`.loading-dither`).remove();

        for (let id of this.toggledElementIds) {
            if ($('#' + id).length) {
                $('#' + id).prop('disabled', false);
            }
        }
    }

    stopBtnLoading = () => {
        let loadingObject = $(`#${this.parentId}`);

        loadingObject.html(this.originalContent);
    }    
}