"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JSONUtil = void 0;
var JSONUtil = (function () {
    function JSONUtil() {
    }
    JSONUtil.linearize = function (jsonObject) {
        var linearizedJson = {};
        for (var attribute in jsonObject) {
            if (typeof jsonObject[attribute] == "object") {
                if (Array.isArray(jsonObject[attribute])) {
                    var arrayCounter = 1;
                    for (var element in jsonObject[attribute]) {
                        if (typeof jsonObject[attribute][element] == "object") {
                            var linearizedInnerJson = this.linearize(jsonObject[attribute][element]);
                            for (var element_1 in linearizedInnerJson) {
                                linearizedJson[attribute + "_" + element_1] = linearizedInnerJson[element_1];
                            }
                        }
                        else {
                            linearizedJson[attribute + "_" + arrayCounter.toString()] = element;
                            arrayCounter++;
                        }
                    }
                }
                else {
                    var linearizedInnerJson = this.linearize(jsonObject[attribute]);
                    for (var element in linearizedInnerJson) {
                        linearizedJson[attribute + "_" + element] = linearizedInnerJson[element];
                    }
                }
            }
            else {
                linearizedJson[attribute] = jsonObject[attribute];
            }
        }
        return linearizedJson;
    };
    return JSONUtil;
}());
exports.JSONUtil = JSONUtil;

//# sourceMappingURL=JSONUtil.js.map
