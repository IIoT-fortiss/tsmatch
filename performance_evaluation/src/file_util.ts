import fs from "fs";
import {createObjectCsvWriter} from 'csv-writer';

export const getTestScenarios = () => {
    let scenario_list = [];
    let test_scenarios = fs.readFileSync('test_scenarios', "utf8");
    let lines = test_scenarios.split("\n");
    for (let line of lines) {
        if (line.length > 1) {
            let lineContent = line.split(" ");
            let featureOfInterest = lineContent[0];
            let threshold = lineContent[1];
            let areaOfInterest = lineContent[2];

            scenario_list.push({
                    featureOfInterest: featureOfInterest,
                    threshold: threshold,
                    areaOfInterest: areaOfInterest,
                }
            )
        }
    }

    return scenario_list;
}

export const writeIntoCSV = (content, headers, path) => {
    console.log("CSV")
    const csvWriter = createObjectCsvWriter({
        path: path,
        header: headers
    });

    csvWriter.writeRecords(content).then(r => console.log("CSV file is created!"));
}
