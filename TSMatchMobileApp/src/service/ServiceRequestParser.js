/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.1
 * Get an xml file by url, parse it and extract service requests
 */
const xml2js = require('xml2js');
import * as config from '../config/ServiceRequestParserConfig';

import uuid from 'react-native-uuid';

export default class ServiceRequestParser {
    static async getRequestsFromURL(url) {
        let file = await this.getFileFromURL(url);
        if (!file.content) {
            return false;
        }

        let parsedObject = file.content;
        let fileName = file.fileName;
        let fileNameComponents = fileName.split('.');

        const validExtensions = ['xml', 'wsdl', 'owl'];
        const extension = fileNameComponents[fileNameComponents.length - 1];
        const extIsInvalid = (validExtensions.indexOf(extension) === -1);

        if (extIsInvalid) {
            console.log('Invalid file extension')
        } else {
            const wsdlExtensions = ['xml', 'wsdl'];
            if (wsdlExtensions.indexOf(extension) !== -1) {
                let [firstKey] = Object.keys(parsedObject);
                const fileAttributes = parsedObject[firstKey].$;

                const wsdl1 = (fileAttributes['xmlns'] === 'http://schemas.xmlsoap.org/wsdl/');
                const wsdl1Prefix = (fileAttributes['xmlns:wsdl'] === 'http://schemas.xmlsoap.org/wsdl/' && fileAttributes['xmlns:wsdl'] !== fileAttributes['xmlns']);
                const wsdl2 = (fileAttributes['xmlns'] === 'http://www.w3.org/ns/wsdl');
                const wsdl2Prefix = (fileAttributes['xmlns:wsdl'] === 'http://www.w3.org/ns/wsdl' && fileAttributes['xmlns:wsdl'] !== fileAttributes['xmlns']);

                let requests = [];
                let inputs = [];

                if (wsdl1) {
                    for (let i = 0; i < parsedObject['definitions'].portType[0].operation[0].input.length; i++) {
                        let input = [];

                        let operationInput = parsedObject['definitions'].portType[0].operation[0].input[i].$.message;
                        let noprefixOperationInput = operationInput.split(':')[1];

                        let resultMessage = parsedObject.definitions.message.filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        })

                        for (let j = 0; j < resultMessage[0].part.length; j++) {
                            let messageInput = resultMessage[0].part[j].$.element;
                            let noprefixMessageInput = messageInput.split(':')[1];

                            let resultElement = parsedObject.definitions.types[0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                                return obj.$.name === noprefixMessageInput;
                            })

                            let taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'Taxonomy';
                            })[0]['xsd:element'];
                            let QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'QoS';
                            })[0]['xsd:element'];

                            for (let k = 0; k < taxonomy.length; k++) {
                                if (Object.keys(taxonomy[j]['xsd:element'][0]['xsd:element'][0].$).includes('name')) {
                                    input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                                } else {
                                    input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0]['xsd:element'][0].$.name])
                                }
                            }

                            inputs.push(input)
                        }
                    }
                    let error = ``;

                    for (let i = 0; i < inputs.length; i++) {
                        let request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "90",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Domain') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                                    request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Domain'][request["domain"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Monitoring Aspects') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                                    request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Monitoring Aspect'][request["monitoringAspect"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Measurement Types') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                                    let element = config['default']['Taxonomy']['Measurement Type'][inputs[i][j][1].replace(/_|-/g, ' ')];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${inputs[i][j][1].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            }
                        }
                        requests.push(request);
                    }
                    if (error.length > 0) {
                        return error;
                    } else {
                        return requests;
                    }
                } else if (wsdl1Prefix) {
                    for (let i = 0; i < parsedObject['wsdl:definitions']['wsdl:portType'][0]['wsdl:operation'][0]['wsdl:input'].length; i++) {
                        let input = [];

                        let operationInput = parsedObject['wsdl:definitions']['wsdl:portType'][0]['wsdl:operation'][0]['wsdl:input'][i].$.message;
                        let noprefixOperationInput = operationInput.split(':')[1];

                        let resultMessage = parsedObject['wsdl:definitions']['wsdl:message'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        })

                        for (let j = 0; j < resultMessage[0]['wsdl:part'].length; j++) {
                            let messageInput = resultMessage[0]['wsdl:part'][j].$.element;
                            let noprefixMessageInput = messageInput.split(':')[1];

                            let resultElement = parsedObject['wsdl:definitions']['wsdl:types'][0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                                return obj.$.name === noprefixMessageInput;
                            })

                            let taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'Taxonomy';
                            })[0]['xsd:element'];
                            let QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'QoS';
                            })[0]['xsd:element'];

                            for (let k = 0; k < taxonomy.length; k++) {
                                if (Object.keys(taxonomy[j]['xsd:element'][0]['xsd:element'][0].$).includes('name')) {
                                    input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                                } else {
                                    input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0]['xsd:element'][0].$.name])
                                }
                            }

                            inputs.push(input)
                        }
                    }
                    let error = ``;

                    for (let i = 0; i < inputs.length; i++) {
                        let request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "90",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Domain') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                                    request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Domain'][request["domain"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Monitoring Aspects') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                                    request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Monitoring Aspect'][request["monitoringAspect"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Measurement Types') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                                    let element = config['default']['Taxonomy']['Measurement Type'][inputs[i][j][1].replace(/_|-/g, ' ')];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${inputs[i][j][1].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            }
                        }
                        requests.push(request);
                    }
                    if (error.length > 0) {
                        return error;
                    } else {
                        return requests;
                    }
                } else if (wsdl2) {
                    for (let i = 0; i < parsedObject['description'].interface[0].operation[0].input.length; i++) {
                        let input = [];

                        let operationInput = parsedObject['description'].interface[0].operation[0].input[i].$.element;
                        let noprefixOperationInput = operationInput.split(':')[1];

                        let resultElement = parsedObject.description.types[0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        })

                        let taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'Taxonomy';
                        })[0]['xsd:element'];
                        let QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'QoS';
                        })[0]['xsd:element'];

                        for (let j = 0; j < taxonomy.length; j++) {
                            if (Object.keys(taxonomy[j]['xsd:element'][0]['xsd:element'][0].$).includes('name')) {
                                input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                            } else {
                                input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0]['xsd:element'][0].$.name])
                            }
                        }

                        inputs.push(input)
                    }
                    let error = ``;

                    for (let i = 0; i < inputs.length; i++) {
                        let request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "90",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Domain') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                                    request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Domain'][request["domain"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Monitoring Aspects') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                                    request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Monitoring Aspect'][request["monitoringAspect"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Measurement Types') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                                    let element = config['default']['Taxonomy']['Measurement Type'][inputs[i][j][1].replace(/_|-/g, ' ')];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${inputs[i][j][1].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            }
                        }
                        requests.push(request);
                    }
                    if (error.length > 0) {
                        return error;
                    } else {
                        return requests;
                    }
                } else if (wsdl2Prefix) {
                    for (let i = 0; i < parsedObject['wsdl:description']['wsdl:interface'][0]['wsdl:operation'][0]['wsdl:input'].length; i++) {
                        let input = [];

                        let operationInput = parsedObject['wsdl:description']['wsdl:interface'][0]['wsdl:operation'][0]['wsdl:input'][i].$.element;
                        let noprefixOperationInput = operationInput.split(':')[1];

                        let resultElement = parsedObject['wsdl:description']['wsdl:types'][0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        })

                        let taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'Taxonomy';
                        })[0]['xsd:element'];
                        let QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'QoS';
                        })[0]['xsd:element'];

                        for (let j = 0; j < taxonomy.length; j++) {
                            if (Object.keys(taxonomy[j]['xsd:element'][0]['xsd:element'][0].$).includes('name')) {
                                input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                            } else {
                                input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0]['xsd:element'][0].$.name])
                            }
                        }

                        inputs.push(input)
                    }
                    let error = ``;

                    for (let i = 0; i < inputs.length; i++) {
                        let request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "90",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Domain') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                                    request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Domain'][request["domain"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${request["domain"]} Domain\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Monitoring Aspects') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                                    request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                    let element = config['default']['Taxonomy']['Monitoring Aspect'][request["monitoringAspect"]];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${request["monitoringAspect"]} Monitoring Aspect\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            } else if (inputs[i][j][0].replace(/_|-/g, ' ') === 'Measurement Types') {
                                if (inputs[i][j][1].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                                    let element = config['default']['Taxonomy']['Measurement Type'][inputs[i][j][1].replace(/_|-/g, ' ')];
                                    if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                        if (element.includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                            request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                        } else {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${inputs[i][j][1].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    } else {
                                        for (k = 0; k < Object.keys(element).length; k++) {
                                            if (element[Object.keys(element)[j]].includes(inputs[i][j][2].replace(/_|-/g, ' '))) {
                                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                                            } else {
                                                if (k + 1 === Object.keys(element).length) {
                                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                                }
                                            }
                                        }
                                    }
                                } else {
                                    error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                                }
                            }
                        }
                        requests.push(request);
                    }
                    if (error.length > 0) {
                        return error;
                    } else {
                        return requests;
                    }
                } else {
                    return {error: 'Not a valid WSDL file'}
                }
            } else if (extension === 'owl') {
                let xmlns = parsedObject[Object.keys(parsedObject)].$['xmlns'];

                let taxonomyPrefix = parsedObject[Object.keys(parsedObject)].$['xmlns:Taxonomy'];

                let matched = Object.keys(parsedObject[Object.keys(parsedObject)].$).filter(function (key) {
                    return parsedObject[Object.keys(parsedObject)].$[key] === xmlns;
                });

                let serviceAttribute = matched.filter(obj => {
                    return obj !== 'xmlns';
                });
                let serviceName = serviceAttribute[0].split(':')[1];

                let atomicProcess = parsedObject[Object.keys(parsedObject)]['owl:NamedIndividual'].filter(key => {
                    if (Object.keys(key).includes('rdf:type') && Object.keys(key['rdf:type'][0]).includes('$')) {
                        return key['rdf:type'][0].$['rdf:resource'].split('#')[1] === 'AtomicProcess';
                    }
                });
                let inputNames = [];

                for (let i = 0; i < atomicProcess[0]['Process:hasInput'].length; i++) {
                    let inputName = atomicProcess[0]['Process:hasInput'][i].$['rdf:resource'].split('#')[1];
                    inputNames.push(inputName);
                }

                let inputs = [];
                let error = ``;

                for (let i = 0; i < inputNames.length; i++) {
                    let input = {
                        "featureOfInterest": "",
                        "unitOfMeasurement": "unit",
                        "threshold": "90",
                        "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                        "location": "Per-room",
                        "uuid": uuid.v4(),
                        "domain": "",
                        "domainDetail": "",
                        "monitoringAspect": "",
                        "monitoringAspectDetail": ""
                    };

                    let inputIndividual = parsedObject[Object.keys(parsedObject)]['owl:NamedIndividual'].filter(obj => {
                        return obj.$['rdf:about'].split('#')[1] === inputNames[i];
                    });

                    if (typeof (inputIndividual[0][`${serviceName}:hasDomain`]) !== 'undefined') {
                        let domain = inputIndividual[0][`${serviceName}:hasDomain`][0].$['rdf:resource'].split('#')[1];
                        if (domain.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                            input["domain"] = domain.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Domain'][input["domain"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let measurementType = inputIndividual[0][`${serviceName}:hasMeasurementType`][0].$['rdf:resource'].split('#')[1];
                        if (measurementType.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                            let element = config['default']['Taxonomy']['Measurement Type'][measurementType.split(':')[0].replace(/_|-/g, ' ')];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let monitoringAspect = inputIndividual[0][`${serviceName}:hasMonitoringAspect`][0].$['rdf:resource'].split('#')[1];
                        if (monitoringAspect.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                            input["monitoringAspect"] = monitoringAspect.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Monitoring Aspect'][input["monitoringAspect"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                    } else if (typeof (inputIndividual[0][`hasDomain`]) !== 'undefined') {
                        let domain = inputIndividual[0][`hasDomain`][0].$['rdf:resource'].split('#')[1];
                        if (domain.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                            input["domain"] = domain.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Domain'][input["domain"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let measurementType = inputIndividual[0][`hasMeasurementType`][0].$['rdf:resource'].split('#')[1];
                        if (measurementType.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                            let element = config['default']['Taxonomy']['Measurement Type'][measurementType.split(':')[0].replace(/_|-/g, ' ')];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let monitoringAspect = inputIndividual[0][`hasMonitoringAspect`][0].$['rdf:resource'].split('#')[1];
                        if (monitoringAspect.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                            input["monitoringAspect"] = monitoringAspect.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Monitoring Aspect'][input["monitoringAspect"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                    } else if (taxonomyPrefix === "http://www.semanticweb.org/tostes/ontologies/2021/6/Taxonomy#") {
                        let domain = inputIndividual[0][`Taxonomy:hasDomain`][0].$['rdf:resource'].split('#')[1];
                        if (domain.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Domain']) {
                            input["domain"] = domain.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Domain'][input["domain"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(domain.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Domain Detail used in the input ${i + 1} is not included in the ${input["domain"]} Domain\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Domain used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let measurementType = inputIndividual[0][`Taxonomy:hasMeasurementType`][0].$['rdf:resource'].split('#')[1];
                        if (measurementType.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Measurement Type']) {
                            let element = config['default']['Taxonomy']['Measurement Type'][measurementType.split(':')[0].replace(/_|-/g, ' ')];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(measurementType.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Feature of Interest used in the input ${i + 1} is not included in the ${measurementType.split(':')[0].replace(/_|-/g, ' ')} Measurement Type\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Measurement Type used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }

                        let monitoringAspect = inputIndividual[0][`Taxonomy:hasMonitoringAspect`][0].$['rdf:resource'].split('#')[1];
                        if (monitoringAspect.split(':')[0].replace(/_|-/g, ' ') in config['default']['Taxonomy']['Monitoring Aspect']) {
                            input["monitoringAspect"] = monitoringAspect.split(':')[0].replace(/_|-/g, ' ');
                            let element = config['default']['Taxonomy']['Monitoring Aspect'][input["monitoringAspect"]];

                            if (typeof (element[Object.keys(element)[0]]) !== 'object') {
                                if (element.includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                    input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                } else {
                                    error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                }
                            } else {
                                for (let j = 0; j < Object.keys(element).length; j++) {
                                    if (element[Object.keys(element)[j]].includes(monitoringAspect.split(':')[1].replace(/_|-/g, ' '))) {
                                        input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                                    } else {
                                        if (j + 1 === Object.keys(element).length) {
                                            error += `The Monitoring Aspect Detail used in the input ${i + 1} is not included in the ${input["monitoringAspect"]} Monitoring Aspect\n`;
                                        }
                                    }
                                }
                            }
                        } else {
                            error += `The Monitoring Aspect used in the input ${i + 1} is not included in the Taxonomy \n`;
                        }
                    }

                    inputs.push(input);
                }
                if (error.length > 0) {
                    return error;
                } else {
                    return inputs;
                }
            }
        }
    }

    static async getFileFromURL(url) {
        const parser = new xml2js.Parser();
        let res;
        try {
            res = await fetch(url)
                .then((response) => response.json())
                .then((json) => {
                    return json;
                });
        } catch (err) {
            console.log("Error: ", err);
            return err;
        }

        let data;
        try {
            data = await parser.parseStringPromise(res.content);
        } catch (err) {
            return err;
        }

        return {
            fileName: res.fileName,
            content: data
        };
    }
}
