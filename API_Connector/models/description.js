/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * Validate request components received from external services according to taxonomy
*/

const config = require('../config/taxonomy');
const { v4: uuidv4 } = require('uuid');

//TSMatch currently requires Uppercase letters for the first letter of each word
//Function to transform the first letter of each word in an array into a Uppercase
function titleCase(str) {
    //Separate each word of the string
    let splitStr = str.toLowerCase().split(' ');
    for (var i = 0; i < splitStr.length; i++) {
        // Assign it back to the array
        splitStr[i] = splitStr[i].charAt(0).toUpperCase() + splitStr[i].substring(1);     
    }
    // Directly return the joined string
    return splitStr.join(' '); 
}

//Class for the request object that describes the external service's requirements
class Description {
    constructor({domain, domainDetail, monitoringAspect, monitoringAspectDetail, measurementType, featureOfInterest}) {
        this.domain = domain;
        this.domainDetail = domainDetail;
        this.monitoringAspect = monitoringAspect;
        this.monitoringAspectDetail = monitoringAspectDetail;
        this.measurementType = measurementType;
        this.featureOfInterest = featureOfInterest;
    }

    generateRequestObject() {
        //Assign Request Object
        let request = {
            "featureOfInterest": "",
            "unitOfMeasurement":"unit",
            "threshold":"90",
            "creatorId":"FORTISS_IIOTLAB_API_CONNECTOR",
            "location":"Per-room",
            "uuid":uuidv4(),   //Creates random id for each request
            "domain":"",
            "domainDetail":"",
            "monitoringAspect":"",
            "monitoringAspectDetail":""
        };

        //Assign error values for cases where needed
        let error = {
            "domain": "",
            "domainDetail": "",
            "monitoringAspect": "",
            "monitoringAspectDetail": "",
            "measurementType": "",
            "featureOfInterest": "",
        };
        //Error counter for the Router to identify errors
        let errorCounter = 0;

        //All words in the taxonomy configuration file are in lowercase
        //The methods below checks if the requirements sent by external
        //services follow the taxonomy and generates error messages in
        //case any of them doesn't, turns every input element into lowercase
        //and takes additional spaces on the beginning and end of arrays
        //@param ../config/taxonomy.js

        //Validation Process
        //Check if domain and domainDetail are according to the taxonomy
        if(this.domain.toLowerCase().trim() in config['taxonomy']['domain']) {
            request['domain'] = this.domain.toLowerCase().trim();
            let element = config['taxonomy']['domain'][request["domain"]];

            if(typeof(element[Object.keys(element)[0]]) != 'object') {
                if(element.includes(this.domainDetail.toLowerCase().trim())) {
                    let domainDetail = titleCase(this.domainDetail.toLowerCase().trim())
                    request["domainDetail"] = domainDetail;
                } else {
                    //Generating error messages for validation mistakes
                    error.domainDetail = `The Domain Detail used is not included in the ${request["domain"]} Domain\n`;
                    errorCounter++; //Accounts for erros in the validation process
                }
            } else {
                for(let i=0; i<Object.keys(element).length; i++) {
                    if(element[Object.keys(element)[i]].includes(this.domainDetail.toLowerCase().trim())) {
                        let domainDetail = titleCase(this.domainDetail.toLowerCase().trim())
                        request["domainDetail"] = domainDetail;
                    } else {
                        if(i+1 == Object.keys(element).length) {
                            error.domainDetail = `The Domain Detail used is not included in the ${request["domain"]} Domain\n`;
                            errorCounter++;
                        }
                    }
                }
            }
        } else {
            error.domain = `The Domain used is not included in the Taxonomy \n`;
            errorCounter++;
        }

        //Check if monitoringAspect and monitoringAspectDetail are according to the taxonomy
        if(this.monitoringAspect.toLowerCase().trim() in config['taxonomy']['monitoring aspect']) {
            request['monitoringAspect'] = this.monitoringAspect.toLowerCase().trim();
            let element = config['taxonomy']['monitoring aspect'][request["monitoringAspect"]];

            if(typeof(element[Object.keys(element)[0]]) != 'object') {
                if(element.includes(this.monitoringAspectDetail.toLowerCase().trim())) {
                    request["monitoringAspectDetail"] = this.monitoringAspectDetail.toLowerCase().trim();
                } else {
                    error.monitoringAspectDetail = `The Monitoring Aspect Detail used is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                    errorCounter++;
                }
            } else {
                for(let i=0; i<Object.keys(element).length; i++) {
                    if(element[Object.keys(element)[i]].includes(this.monitoringAspectDetail.toLowerCase().trim())) {
                        request["monitoringAspectDetail"] = this.monitoringAspectDetail.toLowerCase().trim();
                    } else {
                        if(i+1 == Object.keys(element).length) {
                            error.monitoringAspectDetail = `The Monitoring Aspect Detail used is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                            errorCounter++;
                        }
                    }
                }
            }
        } else {
            error.monitoringAspect = `The Monitoring Aspect used is not included in the Taxonomy \n`;
            errorCounter++;
        }

        //Check if measurementType and featureOfInterest follow the taxonomy
        if(this.measurementType.toLowerCase().trim() in config['taxonomy']['measurement type']) {
            let element = config['taxonomy']['measurement type'][this.measurementType.toLowerCase().trim()];

            if(typeof(element[Object.keys(element)[0]]) != 'object') {
                if(element.includes(this.featureOfInterest.toLowerCase().trim())) {
                    request["featureOfInterest"] = this.featureOfInterest.toLowerCase().trim();
                } else {
                    error.featureOfInterest = `The Feature of Interest used is not included in the ${this.measurementType.toLowerCase().trim()} Measurement Type\n`;
                    errorCounter++;
                }
            } else {
                for(let i=0; i<Object.keys(element).length; i++) {
                    if(element[Object.keys(element)[i]].includes(this.featureOfInterest.toLowerCase().trim())) {
                        request["featureOfInterest"] = this.featureOfInterest.toLowerCase().trim();
                    } else {
                        if(i+1 == Object.keys(element).length) {
                            error.featureOfInterest = `The Feature of Interest used is not included in the ${this.measurementType.toLowerCase().trim()} Measurement Type\n`;
                            errorCounter++;
                        }
                    }
                }
            }
        } else {
            error.measurementType = `The Measurement Type used is not included in the Taxonomy \n`;
            errorCounter++;
        }


        //Turning the first letter of every word into uppercase to follow
        //TSMatch's structure
        request['domain'] = titleCase(request['domain']);
        request['domainDetail'] = titleCase(request['domainDetail']);
        request['monitoringAspect'] = titleCase(request['monitoringAspect']);
        request['monitoringAspectDetail'] = titleCase(request['monitoringAspectDetail']);
        request['featureOfInterest'] = titleCase(request['featureOfInterest']); 

        //Check if there are any error messages and builds the error message
        //according to the validation mistakes found
        let errorKeys = 0;
        let errorMessage = [];
        for(let key in error) {
            if(error[key] === "") {
                //deletes an error key if there is no validation mistake related to it
                delete error[key];
            } else {
                errorKeys ++;
                errorMessage.push(error[key]);
            }
        }

        
        if(errorKeys != 0) {
            //If there are validation errors, returns the error message
            return {errorMessage, errorCounter};
        } else {
            //If there are no validation errors, returns the request
            return {request, errorCounter};
        }
    }
}

module.exports = Description;