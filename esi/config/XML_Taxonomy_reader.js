const fsPromises = require('fs/promises');
const xml2js = require('xml2js');
const parser = new xml2js.Parser();
const taxonomy = require('./taxonomy');

module.exports = async (filePath) => {    
    if(filePath) {
        let newObject = await XmlToObject(filePath);
        let taxonomyObject = ObjectToLowercase(newObject);

        return taxonomyObject;
    } else {
        let taxonomyObject = ObjectToLowercase(taxonomy);

        return taxonomyObject;
    }
}

function ObjectToLowercase(object) {
    let obj = object;
    let key;
    let keys = Object.keys(obj);
    let n = keys.length;
    let counter = 0;
    let newobj = {};
    while (counter < n) {
        key = keys[counter];
        if(typeof(obj[key]) == "object"){
            if(Array.isArray(obj[key]) == false){
                newobj[key.toLowerCase()] = ObjectToLowercase(obj[key]);
            } else {
                newobj[key.toLowerCase()] = obj[key].map(value => value.toLowerCase());
            }            
        } else {
            newobj[key.toLowerCase()] = obj[key].toLowerCase();
        }
        counter ++;
    }
    
    return newobj;
}

async function XmlToObject(filePath) {

    let res;
    try {
        res = await fsPromises.readFile(filePath, 'utf-8');
    } catch (err) {
        return err;
    }

    let data;
    try{
        data = await parser.parseStringPromise(res);
    } catch(err) {
        return err;
    }

    return data;
}