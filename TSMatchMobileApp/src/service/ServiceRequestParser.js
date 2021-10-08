/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.1
 * Get an xml file by url, parse it and extract service requests
 */
const xml2js = require('xml2js');
import uuid from 'react-native-uuid';

export default class ServiceRequestParser {
    static async getRequestsFromURL(url) {
        let request;
        let QoS;
        let taxonomy;
        let resultElement;
        let noprefixMessageInput;
        let messageInput;
        let resultMessage;
        let noprefixOperationInput;
        let operationInput;
        let input;
        let inputs;

        console.log("URL: ", url);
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
                inputs = [];

                if (wsdl1) {
                    for (let i = 0; i < parsedObject['definitions'].portType[0].operation[0].input.length; i++) {
                        input = [];

                        operationInput = parsedObject['definitions'].portType[0].operation[0].input[i].$.message;
                        noprefixOperationInput = operationInput.split(':')[1];

                        resultMessage = parsedObject.definitions.message.filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        });

                        for (let j = 0; j < resultMessage[0].part.length; j++) {
                            messageInput = resultMessage[0].part[j].$.element;
                            noprefixMessageInput = messageInput.split(':')[1];

                            resultElement = parsedObject.definitions.types[0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                                return obj.$.name === noprefixMessageInput;
                            });

                            taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'Taxonomy';
                            })[0]['xsd:element'];
                            QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'QoS';
                            })[0]['xsd:element'];

                            for (let k = 0; k < taxonomy.length; k++) {
                                input.push([taxonomy[k].$.ref, taxonomy[k]['xsd:element'][0].$.ref, taxonomy[k]['xsd:element'][0]['xsd:element'][0].$.name])
                            }

                            inputs.push(input)
                        }
                    }

                    for (let i = 0; i < inputs.length; i++) {
                        request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "30",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0] === 'Domain') {
                                request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Monitoring-Aspects') {
                                request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Measurement-Types') {
                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            }
                        }

                        requests.push(request);
                    }

                    return requests;
                } else if (wsdl1Prefix) {
                    for (let i = 0; i < parsedObject['wsdl:definitions']['wsdl:portType'][0]['wsdl:operation'][0]['wsdl:input'].length; i++) {
                        input = [];

                        operationInput = parsedObject['wsdl:definitions']['wsdl:portType'][0]['wsdl:operation'][0]['wsdl:input'][i].$.message;
                        noprefixOperationInput = operationInput.split(':')[1];

                        resultMessage = parsedObject['wsdl:definitions']['wsdl:message'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        });

                        for (let j = 0; j < resultMessage[0]['wsdl:part'].length; j++) {
                            messageInput = resultMessage[0]['wsdl:part'][j].$.element;
                            noprefixMessageInput = messageInput.split(':')[1];

                            resultElement = parsedObject['wsdl:definitions']['wsdl:types'][0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                                return obj.$.name === noprefixMessageInput;
                            });

                            taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'Taxonomy';
                            })[0]['xsd:element'];
                            QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                                return obj.$.ref === 'QoS';
                            })[0]['xsd:element'];

                            for (let k = 0; k < taxonomy.length; k++) {
                                input.push([taxonomy[k].$.ref, taxonomy[k]['xsd:element'][0].$.ref, taxonomy[k]['xsd:element'][0]['xsd:element'][0].$.name])
                            }

                            inputs.push(input)
                        }
                    }

                    for (let i = 0; i < inputs.length; i++) {
                        request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "30",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0] === 'Domain') {
                                request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Monitoring-Aspects') {
                                request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Measurement-Types') {
                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            }
                        }

                        requests.push(request);
                    }

                    return requests;
                } else if (wsdl2) {
                    for (let i = 0; i < parsedObject['description'].interface[0].operation[0].input.length; i++) {
                        input = [];

                        operationInput = parsedObject['description'].interface[0].operation[0].input[i].$.element;
                        noprefixOperationInput = operationInput.split(':')[1];

                        resultElement = parsedObject.description.types[0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        });

                        taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'Taxonomy';
                        })[0]['xsd:element'];
                        QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'QoS';
                        })[0]['xsd:element'];

                        for (let j = 0; j < taxonomy.length; j++) {
                            input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                        }

                        inputs.push(input)
                    }

                    for (let i = 0; i < inputs.length; i++) {
                        request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "30",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0] === 'Domain') {
                                request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Monitoring-Aspects') {
                                request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Measurement-Types') {
                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            }
                        }

                        requests.push(request);
                    }

                    return requests;
                } else if (wsdl2Prefix) {
                    for (let i = 0; i < parsedObject['wsdl:description']['wsdl:interface'][0]['wsdl:operation'][0]['wsdl:input'].length; i++) {
                        input = [];

                        operationInput = parsedObject['wsdl:description']['wsdl:interface'][0]['wsdl:operation'][0]['wsdl:input'][i].$.element;
                        noprefixOperationInput = operationInput.split(':')[1];

                        resultElement = parsedObject['wsdl:description']['wsdl:types'][0]['xsd:schema'][0]['xsd:element'].filter(obj => {
                            return obj.$.name === noprefixOperationInput;
                        });

                        taxonomy = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'Taxonomy';
                        })[0]['xsd:element'];
                        QoS = resultElement[0]['xsd:complexType'][0]['xsd:sequence'][0]['xsd:element'].filter(obj => {
                            return obj.$.ref === 'QoS';
                        })[0]['xsd:element'];

                        for (let j = 0; j < taxonomy.length; j++) {
                            input.push([taxonomy[j].$.ref, taxonomy[j]['xsd:element'][0].$.ref, taxonomy[j]['xsd:element'][0]['xsd:element'][0].$.name])
                        }

                        inputs.push(input)
                    }

                    for (let i = 0; i < inputs.length; i++) {
                        request = {
                            "featureOfInterest": "",
                            "unitOfMeasurement": "unit",
                            "threshold": "30",
                            "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                            "location": "Per-room",
                            "uuid": uuid.v4(),
                            "domain": "",
                            "domainDetail": "",
                            "monitoringAspect": "",
                            "monitoringAspectDetail": ""
                        };

                        for (let j = 0; j < inputs[i].length; j++) {
                            if (inputs[i][j][0] === 'Domain') {
                                request["domain"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["domainDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Monitoring-Aspects') {
                                request["monitoringAspect"] = inputs[i][j][1].replace(/_|-/g, ' ');
                                request["monitoringAspectDetail"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            } else if (inputs[i][j][0] === 'Measurement-Types') {
                                request["featureOfInterest"] = inputs[i][j][2].replace(/_|-/g, ' ');
                            }
                        }

                        requests.push(request);
                    }

                    return requests;
                } else {
                    return {error: 'Not a valid WSDL file'}
                }
            } else if (extension.substring(1) === 'owl') {
                let xmlns = parsedObject[Object.keys(parsedObject)].$['xmlns'];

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

                for (i = 0; i < inputNames.length; i++) {
                    let input = {
                        "featureOfInterest": "",
                        "unitOfMeasurement": "unit",
                        "threshold": "30",
                        "creatorId": "FORTISS_IIOTLAB_DESCRIPTION_PARSER",
                        "location": "Per-room",
                        "uuid": "b3e3a6cc-7261-486a-90d2-2e674ec6b0b4",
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
                        input["domain"] = domain.split(':')[0];
                        input["domainDetail"] = domain.split(':')[1];

                        let measurementType = inputIndividual[0][`${serviceName}:hasMeasurementType`][0].$['rdf:resource'].split('#')[1];
                        input["featureOfInterest"] = measurementType.split(':')[1];

                        let monitoringAspect = inputIndividual[0][`${serviceName}:hasMonitoringAspect`][0].$['rdf:resource'].split('#')[1];
                        input["monitoringAspect"] = monitoringAspect.split(':')[0];
                        input["monitoringAspectDetail"] = monitoringAspect.split(':')[1];
                    } else if (typeof (inputIndividual[0][`hasDomain`]) !== 'undefined') {
                        let domain = inputIndividual[0][`hasDomain`][0].$['rdf:resource'].split('#')[1];
                        input["domain"] = domain.split(':')[0].replace(/_|-/g, ' ');
                        input["domainDetail"] = domain.split(':')[1].replace(/_|-/g, ' ');

                        let measurementType = inputIndividual[0][`hasMeasurementType`][0].$['rdf:resource'].split('#')[1];
                        input["featureOfInterest"] = measurementType.split(':')[1].replace(/_|-/g, ' ');

                        let monitoringAspect = inputIndividual[0][`hasMonitoringAspect`][0].$['rdf:resource'].split('#')[1];
                        input["monitoringAspect"] = monitoringAspect.split(':')[0].replace(/_|-/g, ' ');
                        input["monitoringAspectDetail"] = monitoringAspect.split(':')[1].replace(/_|-/g, ' ');
                    }

                    inputs.push(input);
                }

                return inputs;
            }
        }
    }

    static
    async getFileFromURL(url) {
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
