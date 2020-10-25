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
        // this.communicationManager
        //     .publishRaw("INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1", message);
    }

    get rawObservable() {
        return this._rawSubject.asObservable();
    }

    registerResponse(rawResponse) {
        rawResponse.subscribe((response) => {
            this.communicationManager
            .publishRaw("INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(response));
        });
    }

    registerResults(rawResults) {
        rawResults.subscribe((results) => {
            this.communicationManager
            .publishRaw("INNOVINT/OBSERVATION/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(results));
        });
    }

    registerSensorDiscovery(rawSensorDiscovery) {
        rawSensorDiscovery.subscribe((sensorDiscovery) => {
            this.communicationManager
            .publishRaw("INNOVINT/DISCOVERY/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(sensorDiscovery));
        });
    }
}
