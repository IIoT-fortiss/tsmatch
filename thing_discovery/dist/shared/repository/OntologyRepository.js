"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OntologyRepository = void 0;
var OntologyRepository = (function () {
    function OntologyRepository() {
    }
    OntologyRepository.getListOfSynonyms = function (ontologyNodeList, dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Ontology) where any(item in $ontologyNodeList where item = s.name)\n            return s.name, s.synonyms", {
            ontologyNodeList: ontologyNodeList
        });
    };
    OntologyRepository.getAggregationPoints = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (o:Ontology {aggregationPoint: True}) return o");
    };
    return OntologyRepository;
}());
exports.OntologyRepository = OntologyRepository;

//# sourceMappingURL=OntologyRepository.js.map
