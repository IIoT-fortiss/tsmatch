/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Includes common json operations
 */


/**
 * Common JSON operations
 */
export class JSONUtil {

    /**
     * Linearize a given json object
     * linearize: convert it in a way that it will only include simple key-value pairs
     * excluding other objects or arrays as value
     * @param jsonObject
     */
    public static linearize(jsonObject: JSON) {
        let linearizedJson = {};
        for (let attribute in jsonObject) {
            // check type of the element
            if (typeof jsonObject[attribute] == "object") {
                // object means either an object {} or an array []
                // check if it is an array
                if (Array.isArray(jsonObject[attribute])) {
                    let arrayCounter = 1;
                    // iterate over the array elements
                    for (let element in jsonObject[attribute]) {
                        // array elements can be object as well
                        if (typeof jsonObject[attribute][element] == "object") {
                            // call recursively if it's an object
                            let linearizedInnerJson = this.linearize(jsonObject[attribute][element]);
                            // concat array elements with the linearized json
                            for (let element in linearizedInnerJson) {
                                linearizedJson[attribute + "_" + element] = linearizedInnerJson[element];
                            }
                        } else {
                            // use array index to concat array elements
                            linearizedJson[attribute + "_" + arrayCounter.toString()] = element;
                            arrayCounter++;
                        }
                    }
                } else {
                    // if not an array, then call recursively to get the elements inside
                    let linearizedInnerJson = this.linearize(jsonObject[attribute]);
                    for (let element in linearizedInnerJson) {
                        linearizedJson[attribute + "_" + element] = linearizedInnerJson[element];
                    }
                }
            } else {
                // if not an object then directly put it into linearized json
                linearizedJson[attribute] = jsonObject[attribute];
            }
        }

        return linearizedJson;
    }
}
