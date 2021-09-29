const express = require('express');
const app = express();
const fs = require('fs')

app.get('/', function (req, res) {
    fs.readdir('./files', (err, files) => {
        if (err) {
            res.send({
                result: false
            });
            return;
        }

        let file = files[Math.floor(Math.random() * files.length)];
        fs.readFile('./files/' + file, 'utf8', (err, data) => {
            if (err) {
                res.send({
                    result: false
                });
                return
            }
            res.json({
                fileName: file,
                content: data
            });
        });
    });
})

let server = app.listen(8000, function () {
    let port = server.address().port

    console.log("Service registry listening at port %s.", port)
})
