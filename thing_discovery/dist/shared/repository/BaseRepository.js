"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (b.hasOwnProperty(p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseRepository = void 0;
var db_1 = require("@coaty/core/db");
var Neo4jAdapter_1 = require("../Neo4jAdapter");
var core_1 = require("@coaty/core");
var BaseRepository = (function (_super) {
    __extends(BaseRepository, _super);
    function BaseRepository() {
        return _super !== null && _super.apply(this, arguments) || this;
    }
    BaseRepository.registerDBAdapter = function () {
        db_1.DbAdapterFactory.registerAdapter("Neo4jAdapter", Neo4jAdapter_1.Neo4jAdapter);
    };
    BaseRepository.initializeDatabase = function (options) {
        var dbContext = new db_1.DbContext(options["neo4j"]);
        return dbContext.callExtension("initDatabase", options["neo4j"]);
    };
    return BaseRepository;
}(core_1.ObjectCacheController));
exports.BaseRepository = BaseRepository;

//# sourceMappingURL=BaseRepository.js.map
