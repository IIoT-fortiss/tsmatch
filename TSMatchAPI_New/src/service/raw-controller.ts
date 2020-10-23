/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – bnouhanna@fortiss.org
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { Controller } from "@coaty/core";

import { Subject } from "rxjs";


// Generate a service request based on user input then advertize it as object request
export class RawController extends Controller {

    private _rawSubject = new Subject();

    onInit() {
        super.onInit();
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this.communicationManager
            .observeRaw("INNOVINT/HAMBURG_FACTORY1/REQUEST")
            .subscribe(topicWithPayload => this._rawSubject.next(topicWithPayload));
    }

    get rawObservable() {
        return this._rawSubject.asObservable();
    }
}
