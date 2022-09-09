/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * A simple web service that returns the content of the files in "files" folder by their name
 */

const express = require('express');
const app = express();
const fs = require('fs')

process.title = "registry"

/**
 * A GET API that receive file names and returns the file content
 */
app.get('/:fileName', function (req, res) {
    let fileName = req.params.fileName;
    console.log("Received a GET request for file: ", fileName);

    // look for the file in "files" directory
    fs.readdir('./files', (err, files) => {
        if (err) {
            res.send({
                result: false
            });
            return;
        }

        // read the file content and return
        fs.readFile('./files/' + fileName, 'utf8', (err, data) => {
            if (err) {
                res.send({
                    error: "No file with the given name is found!",
                    result: false
                });
                return
            }
            res.json({
                fileName: fileName,
                content: data
            });
        });
    });
})

/**
 * Create an express web server
 * @type {this}
 */
let server = app.listen(8000, function () {
    let port = server.address().port

    console.log("Service registry listening at port %s.", port)
})
