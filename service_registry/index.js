const express = require('express');
const app = express();
const fs = require('fs')

app.get('/:fileName', function (req, res) {
    let fileName = req.params.fileName;
    console.log("Received a GET request for file: ", fileName);
    fs.readdir('./files', (err, files) => {
        if (err) {
            res.send({
                result: false
            });
            return;
        }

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

let server = app.listen(8000, function () {
    let port = server.address().port

    console.log("Service registry listening at port %s.", port)
})
