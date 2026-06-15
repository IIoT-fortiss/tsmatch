"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Db = void 0;
var db_1 = require("@coaty/core/db");
var adapter_postgres_1 = require("@coaty/core/db/adapter-postgres");
var Db = (function () {
    function Db() {
    }
    Db.getConnectionString = function () {
        return "postgres://" + this.DB_USERNAME + ":" + this.DB_PASSWORD + "@" + this.DB_HOST + ":" + this.DB_PORT + "/" + Db.DB_NAME;
    };
    Db.getAdminConnectionString = function () {
        return "postgres://" + this.DB_ADMIN_USERNAME + ":" + this.DB_ADMIN_PASSWORD + "@" + this.DB_HOST + ":" + this.DB_PORT + "/" + Db.DB_NAME;
    };
    Db.initDatabaseAdapters = function () {
        db_1.DbAdapterFactory.registerAdapter("PostgresAdapter", adapter_postgres_1.PostgresAdapter);
    };
    Db.initDatabase = function (options, clearData) {
        if (clearData === void 0) { clearData = true; }
        var dbcAdmin = new db_1.DbContext(options["admindb"]);
        return dbcAdmin.callExtension("initDatabase", options["db"], [Db.COLLECTION_SENSOR, Db.COLLECTION_FEATURE, Db.COLLECTION_THING, Db.COLLECTION_SERIVICE, Db.COLLECTION_GROUPING, Db.COLLECTION_REQUEST], clearData);
    };
    Db.COLLECTION_SENSOR = "sensor";
    Db.COLLECTION_SERIVICE = "service";
    Db.COLLECTION_THING = "thing";
    Db.COLLECTION_FEATURE = "feature";
    Db.COLLECTION_GROUPING = "grouping";
    Db.COLLECTION_REQUEST = "request";
    Db.DB_HOST = process.env.DB_HOST;
    Db.DB_PORT = process.env.DB_PORT;
    Db.DB_NAME = process.env.DB_NAME;
    Db.DB_USERNAME = process.env.DB_USERNAME;
    Db.DB_PASSWORD = process.env.DB_PASSWORD;
    Db.DB_ADMIN_USERNAME = process.env.DB_ADMIN_USERNAME;
    Db.DB_ADMIN_PASSWORD = process.env.DB_ADMIN_PASSWORD;
    return Db;
}());
exports.Db = Db;

//# sourceMappingURL=db.js.map
