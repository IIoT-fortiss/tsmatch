/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * matching and grouping functions
 * Uses natural and StringSimilarity libraries
 */

import * as natural from "natural";
import * as stringSimilarity from "string-similarity";
import {TaxonomyRepository} from "../shared/repository/TaxonomyRepository";
import {DbContext} from "@coaty/core/db";

// grouping based on the functionality required by the service request e.g. temperature, pressure ...
export function matchBasedOnTFidF(taxonomyNode, deviceDescriptionList: any[]) {
    const results = [];

    for (const deviceDescription of deviceDescriptionList) {
        if (stringSimilarity.compareTwoStrings(taxonomyNode, deviceDescription.sensor.properties.observedProperty_name) > 0.5) {
            results.push(deviceDescription);
        }
    }
    return results;
}

/**
 * find the respective measurement type of a service request in our taxonomy
 * @param serviceDescription
 * @param dbContext
 */
export function findMeasurementType(serviceDescription, dbContext: DbContext) {
    const TfIdf = natural.TfIdf;
    const tfidf = new TfIdf();
    let val = "non";
    let taxonomyNodeList = [
        "Temperature",
        "Humidity",
        "Headcount",
        "Pressure",
        "CO2 concentration",
        "Volume",
        "Particulate"
    ]

    tfidf.addDocument(serviceDescription.FeatureOfInterest.toString());
    return new Promise<any>((resolve, reject) => {
        // get list of synonyms for each of the taxonomy nodes listed above
        TaxonomyRepository.getListOfSynonyms(taxonomyNodeList, dbContext).then(result => {
            result.forEach(item => {
                // calculate the tf-idf score for each of the synonym with the taxonomy nodes listed above
                tfidf.tfidfs(item._fields[1].join(" "), (i, measure) => {
                    if (measure >= 0.2) {
                        val = item._fields[0];
                    }
                });
            })

            resolve(val);
        })
    });
}

/**
 * Match service requests with devices based on string similarity (not used currently)
 * @param serviceDescription
 * @param deviceDescription
 */
export function matchBasedOnStringSimilarity(serviceDescription, deviceDescription: any[]) {
    const results = [];
    for (const deviceDescript of deviceDescription) {
        if (stringSimilarity.compareTwoStrings(serviceDescription.FeatureOfInterest[0], deviceDescript.observedProperty_name) > 0.8) {
            results.push(deviceDescript);
        }
    }
    return results;
}
