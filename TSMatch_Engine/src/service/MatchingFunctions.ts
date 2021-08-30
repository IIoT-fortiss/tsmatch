/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * matching and grouping functions
 * Uses natural and StringSimilarity libreries
 */

import * as natural from "natural";
import * as stringSimilarity from "string-similarity";

// grouping based on the functionality required by the service request e.g. temperature, presure ...
export function matchBasedOnTFidF(taxonomyNode, deviceDescription: any[]) {
    const results = [];

    for (const deviceDescript of deviceDescription) {
        if (stringSimilarity.compareTwoStrings(taxonomyNode, deviceDescript.sensor.properties.observedProperty_name) > 0.5) {
            results.push(deviceDescript);
        }
    }
    return results;
}

export function findMeasurementType(serviceDescription) {
    const TfIdf = natural.TfIdf;
    const tfidf = new TfIdf();
    let val = "non";

    tfidf.addDocument(serviceDescription.FeatureOfInterest.toString());
    tfidf.tfidfs("temperature heat climate", (i, measure) => {
        if (measure >= 0.2) {
            val = "Temperature";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("humidity water moisture wetness dampness moistness", (i, measure) => {
        // console.log("humidity", measure);
        if (measure >= 0.2) {
            val = "Humidity";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("people headcount person", (i, measure) => {
        // console.log("Headcount", measure);
        if (measure >= 0.2) {
            val = "Headcount";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("pressure  ", (i, measure) => {
        // console.log("Pressure", measure);
        if (measure >= 0.2) {
            val = "Pressure";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("air CO2 purity pollutant gas", (i, measure) => {
        // console.log("CO2", measure);
        if (measure >= 0.2) {
            val = "CO2 concentration";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("sound volume", (i, measure) => {
        // console.log("Volume", measure);
        if (measure >= 0.2) {
            val = "Volume";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("particulate air quality pm particulate matter", (i, measure) => {
        // console.log("Particulate", measure);
        if (measure >= 0.2) {
            val = "Particulate";
        }
    });

    return val;
}

export function matchBasedOnStringSimilarity(serviceDescription, deviceDescription: any[]) {
    const results = [];
    for (const deviceDescript of deviceDescription) {
        if (stringSimilarity.compareTwoStrings(serviceDescription.FeatureOfInterest[0], deviceDescript.observedProperty_name) > 0.8) {
            results.push(deviceDescript);
        }
    }
    return results;
}
